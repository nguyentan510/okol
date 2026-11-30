// Đo một phân đoạn theo từng pha, dùng lại đúng các bước của renderSegment (packages/render/src/segment.ts) nhưng có đồng hồ:
//   bundle     : webpack gói harness + cảnh (chi phí cố định mỗi phân đoạn)
//   mở Chrome  : selectComposition (khởi động Chrome, nạp trang, calculateMetadata)
//   khởi động  : renderFrames tới onStart (mở thêm tab/trình duyệt theo concurrency, nạp trang)
//   dựng khung : từ onStart tới hết khung PNG (đây là mẫu số của khung/giây)
//   mã hoá     : FFmpeg PNG → mp4 theo hồ sơ
// Không sửa module; nếu renderSegment đổi, bản sao này phải đổi theo (ghi trong báo cáo).
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import type { EncodeProfile } from "../../packages/contracts/src/index.ts";
import { assertClip, encodeArgs } from "../../packages/render/src/profile.ts";
import { ffmpeg } from "../../packages/render/src/ffmpeg.ts";
import type { SliceProject } from "./workspace.ts";
import { REPO_ROOT } from "./workspace.ts";

const RENDER_DIR = path.join(REPO_ROOT, "packages", "render");
const requireFromRender = createRequire(path.join(RENDER_DIR, "package.json"));
const bundler = (await import(requireFromRender.resolve("@remotion/bundler"))) as typeof import("../../packages/render/node_modules/@remotion/bundler/dist/index.js");
const renderer = (await import(requireFromRender.resolve("@remotion/renderer"))) as typeof import("../../packages/render/node_modules/@remotion/renderer/dist/index.js");

export interface PhaseResult {
  readonly segmentId: string;
  readonly concurrency: number;
  readonly frames: number;
  readonly bundleMs: number;
  readonly openChromeMs: number;
  readonly startupMs: number;
  readonly framesMs: number;
  readonly encodeMs: number;
  readonly totalMs: number;
  readonly fps: number;
  // SHA-256 của chuỗi hash PNG theo thứ tự khung; so giữa các lần chạy để thấy tất định.
  readonly frameDigest: string;
  readonly frameHashes: readonly string[];
}

const ms = (a: number, b: number): number => Math.round(b - a);

export async function measureSegment(project: SliceProject, segmentId: string, concurrency: number, profile: EncodeProfile, workDir: string): Promise<PhaseResult> {
  const spec = project.inputs.segments.find((s) => s.id === segmentId);
  const timeline = project.inputs.timeline.segments.find((s) => s.id === segmentId);
  const sceneFrames = project.sceneFrames[segmentId];
  if (spec === undefined || timeline === undefined || sceneFrames === undefined) throw new Error(`BENCH_UNKNOWN_SEGMENT: ${segmentId}`);
  rmSync(workDir, { recursive: true, force: true });
  mkdirSync(workDir, { recursive: true });
  const tStart = performance.now();

  const entries = spec.scenes.map((scene) => path.resolve(project.dir, scene.entry ?? ""));
  const genFile = path.join(workDir, "scenes.generated.ts");
  writeFileSync(
    genFile,
    `${entries.map((file, i) => `import { Scene as Scene${i} } from ${JSON.stringify(file)};`).join("\n")}\nexport const SCENES = [${entries.map((_, i) => `Scene${i}`).join(", ")}];\n`,
  );
  const serveUrl = await bundler.bundle({
    entryPoint: path.join(RENDER_DIR, "harness", "index.ts"),
    rootDir: RENDER_DIR,
    enableCaching: false,
    webpackOverride: (config: any) => ({
      ...config,
      resolve: {
        ...config.resolve,
        alias: { ...(config.resolve?.alias as Record<string, string> | undefined), "okol-scenes": genFile },
        modules: [path.join(RENDER_DIR, "node_modules"), ...(config.resolve?.modules ?? ["node_modules"])],
      },
    }),
  });
  const tBundled = performance.now();

  const inputProps = { durationFrames: timeline.durationFrames, cues: timeline.cues, sceneFrames: [...sceneFrames] };
  const browserExecutable = process.env["OKOL_BROWSER_EXECUTABLE"] ?? null;
  const composition = await renderer.selectComposition({ serveUrl, id: "segment", inputProps, browserExecutable, logLevel: "warn" });
  const tOpened = performance.now();

  const framesDir = path.join(workDir, "frames");
  mkdirSync(framesDir, { recursive: true });
  let tStarted = 0;
  await renderer.renderFrames({
    serveUrl,
    composition,
    inputProps,
    outputDir: framesDir,
    imageFormat: "png",
    concurrency,
    browserExecutable,
    logLevel: "warn",
    onBrowserLog: () => undefined,
    onStart: () => {
      tStarted = performance.now();
    },
    onFrameUpdate: () => undefined,
  });
  const tFramesDone = performance.now();

  const files = readdirSync(framesDir).filter((n) => /^element-\d+\.png$/.test(n)).sort();
  const digits = /^element-(\d+)\.png$/.exec(files[0] ?? "")?.[1]?.length ?? 1;
  const clip = path.join(workDir, `${segmentId}.mp4`);
  await ffmpeg(
    [
      "-framerate", String(profile.fps),
      "-start_number", "0",
      "-i", path.join(framesDir, `element-%0${digits}d.png`),
      "-vf", `scale=in_range=pc:out_range=${profile.colorRange}:out_color_matrix=${profile.colorSpace}`,
      ...encodeArgs(profile),
      clip,
    ],
    { timeoutMs: 300_000 },
  );
  const tEncoded = performance.now();
  const frameCount = await assertClip(clip, profile);
  if (frameCount !== timeline.durationFrames) throw new Error(`BENCH_FRAME_COUNT: ${segmentId} có ${frameCount} khung, timeline ${timeline.durationFrames}`);

  // Băm sau khi đã đo xong, ngoài các pha.
  const frameHashes = files.map((n) => createHash("sha256").update(readFileSync(path.join(framesDir, n))).digest("hex"));
  rmSync(workDir, { recursive: true, force: true });
  const framesMs = ms(tStarted, tFramesDone);
  return {
    segmentId,
    concurrency,
    frames: frameCount,
    bundleMs: ms(tStart, tBundled),
    openChromeMs: ms(tBundled, tOpened),
    startupMs: ms(tOpened, tStarted),
    framesMs,
    encodeMs: ms(tFramesDone, tEncoded),
    totalMs: ms(tStart, tEncoded),
    fps: Math.round((frameCount / (framesMs / 1000)) * 100) / 100,
    frameDigest: createHash("sha256").update(frameHashes.join("\n")).digest("hex"),
    frameHashes,
  };
}
