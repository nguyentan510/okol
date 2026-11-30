// Dựng thử composition `Empty` không tiếng rồi dùng ffprobe đếm khung.
// Thoát 0 khi luồng hình đúng số khung, kích thước và tốc độ khung; thoát 1 khi sai.
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import {
  COMPOSITION_ID,
  DURATION_IN_FRAMES,
  FPS,
  HEIGHT,
  WIDTH,
} from "../src/constants.ts";

const SMOKE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REPO_ROOT = path.resolve(SMOKE_DIR, "..", "..");
const OUTPUT_FILE = path.join(REPO_ROOT, "out", "smoke", "empty.mp4");

// Chỉ dùng khi máy không tải được Chrome Headless Shell của Remotion (ví dụ sau proxy).
// CI không đặt biến này, nên CI luôn dùng trình duyệt Remotion tự tải.
const browserExecutable = process.env["OKOL_BROWSER_EXECUTABLE"] ?? null;

interface ProbeStream {
  codec_type?: string;
  width?: number;
  height?: number;
  r_frame_rate?: string;
  avg_frame_rate?: string;
  nb_read_frames?: string;
}

function probe(file: string): ProbeStream[] {
  // ffprobe đi kèm Remotion: phiên bản được ghim cùng lockfile, không phụ thuộc máy.
  const require = createRequire(import.meta.url);
  const cliEntry = path.join(
    path.dirname(require.resolve("@remotion/cli/package.json")),
    "remotion-cli.js",
  );
  const stdout = execFileSync(
    process.execPath,
    [
      cliEntry,
      "ffprobe",
      "-v",
      "error",
      "-count_frames",
      "-show_entries",
      "stream=codec_type,width,height,r_frame_rate,avg_frame_rate,nb_read_frames",
      "-of",
      "json",
      file,
    ],
    { cwd: SMOKE_DIR, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] },
  );
  const jsonStart = stdout.indexOf("{");
  if (jsonStart === -1) {
    throw new Error(`SMOKE_PROBE_FAILED: ffprobe không trả JSON: ${stdout}`);
  }
  const parsed = JSON.parse(stdout.slice(jsonStart)) as { streams?: ProbeStream[] };
  return parsed.streams ?? [];
}

function check(errors: string[], name: string, actual: unknown, expected: unknown): void {
  const ok = actual === expected;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}: ${String(actual)} (cần ${String(expected)})`);
  if (!ok) {
    errors.push(name);
  }
}

async function main(): Promise<number> {
  rmSync(OUTPUT_FILE, { force: true });
  mkdirSync(path.dirname(OUTPUT_FILE), { recursive: true });

  const serveUrl = await bundle({
    entryPoint: path.join(SMOKE_DIR, "src", "index.ts"),
    rootDir: SMOKE_DIR,
    enableCaching: false,
  });

  const composition = await selectComposition({
    serveUrl,
    id: COMPOSITION_ID,
    browserExecutable,
    logLevel: "warn",
  });

  await renderMedia({
    serveUrl,
    composition,
    codec: "h264",
    muted: true,
    enforceAudioTrack: false,
    concurrency: 1,
    outputLocation: OUTPUT_FILE,
    browserExecutable,
    logLevel: "warn",
  });

  const streams = probe(OUTPUT_FILE);
  const video = streams.filter((stream) => stream.codec_type === "video");
  const first = video[0];
  const errors: string[] = [];

  check(errors, "streams", streams.length, 1);
  check(errors, "videoStreams", video.length, 1);
  check(errors, "frames", first?.nb_read_frames, String(DURATION_IN_FRAMES));
  check(errors, "width", first?.width, WIDTH);
  check(errors, "height", first?.height, HEIGHT);
  check(errors, "rFrameRate", first?.r_frame_rate, `${FPS}/1`);
  check(errors, "avgFrameRate", first?.avg_frame_rate, `${FPS}/1`);

  if (errors.length > 0) {
    console.error(`SMOKE_RENDER_MISMATCH: sai ở ${errors.join(", ")} (${OUTPUT_FILE})`);
    return 1;
  }
  console.log(`Dựng thử đạt: ${OUTPUT_FILE}`);
  return 0;
}

main().then(
  (code) => {
    process.exit(code);
  },
  (error: unknown) => {
    console.error("SMOKE_RENDER_FAILED: dựng hoặc kiểm thất bại.");
    console.error(error);
    process.exit(1);
  },
);
