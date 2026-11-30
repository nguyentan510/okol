import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { EncodeProfile, SegmentSpec, TimelineSegment } from "@okol/contracts";
import { bundle } from "@remotion/bundler";
import { renderProbed, writeBoxesJsonl } from "@okol/verify";
import { RenderError } from "./errors.ts";
import { ffmpeg } from "./ffmpeg.ts";
import { assertClip, encodeArgs } from "./profile.ts";

const PACKAGE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const SEGMENT_COMPOSITION_ID = "segment";

// Số lõi dùng được cho dựng song song. Remotion từ chối concurrency lớn hơn số lõi và để lại máy chủ mở (docs/adr/0006).
export function resolveConcurrency(requested?: number): number {
  const cap = Math.max(1, Math.min(os.availableParallelism(), os.cpus().length));
  if (requested === undefined) return cap;
  if (!Number.isInteger(requested) || requested < 1) {
    throw new RenderError("RENDER_CONCURRENCY", `concurrency phải là số nguyên từ 1, nhận ${String(requested)}`);
  }
  return Math.min(requested, cap);
}

export async function withTimeout<T>(work: Promise<T>, ms: number, what: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new RenderError("RENDER_TIMEOUT", `${what} quá ${ms} ms`)), ms);
  });
  try {
    return await Promise.race([work, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

export interface SceneFiles {
  // Đường dẫn tuyệt đối tới file mã của từng cảnh theo thứ tự trong đặc tả.
  readonly entries: readonly string[];
  // Số khung của từng cảnh.
  readonly sceneFrames: readonly number[];
}

// Chỉ cảnh bằng mã dựng được ở K0; mốc K3 thêm cảnh ngữ pháp và cảnh mẫu. Đặc tả v0 không nói mỗi cảnh dài bao nhiêu khung,
// nên phân đoạn nhiều cảnh phải được người gọi chia khung rõ ràng.
export function resolveScenes(projectDir: string, spec: SegmentSpec, durationFrames: number, sceneFrames?: readonly number[]): SceneFiles {
  const entries = spec.scenes.map((scene) => {
    if (scene.kind !== "code" || scene.entry === null) {
      throw new RenderError("RENDER_SCENE_KIND", `cảnh ${scene.id} thuộc loại ${scene.kind}; K0 chỉ dựng cảnh bằng mã`);
    }
    const file = path.resolve(projectDir, scene.entry);
    if (!existsSync(file)) throw new RenderError("RENDER_SCENE_MISSING", `thiếu file mã của cảnh ${scene.id}: ${scene.entry}`);
    return file;
  });
  if (sceneFrames === undefined) {
    if (entries.length !== 1) {
      throw new RenderError("RENDER_SCENE_SPLIT", `${spec.id} có ${entries.length} cảnh nhưng đặc tả v0 không ghi số khung mỗi cảnh; truyền sceneFrames`);
    }
    return { entries, sceneFrames: [durationFrames] };
  }
  const total = sceneFrames.reduce((sum, n) => sum + n, 0);
  if (sceneFrames.length !== entries.length || sceneFrames.some((n) => !Number.isInteger(n) || n < 1) || total !== durationFrames) {
    throw new RenderError("RENDER_SCENE_SPLIT", `sceneFrames phải có ${entries.length} số nguyên dương cộng đúng ${durationFrames}, nhận [${sceneFrames.join(", ")}]`);
  }
  return { entries, sceneFrames };
}

export interface RenderSegmentOptions {
  readonly projectDir: string;
  readonly spec: SegmentSpec;
  readonly timeline: TimelineSegment;
  readonly profile: EncodeProfile;
  readonly outputFile: string;
  // Thư mục làm việc (khung PNG, mô-đun sinh); xoá khi xong.
  readonly workDir: string;
  readonly sceneFrames?: readonly number[];
  readonly concurrency?: number;
  // Hạn chót cho riêng bước dựng khung bằng Remotion.
  readonly timeoutMs?: number;
}

export interface RenderedSegment {
  readonly clipFile: string;
  readonly boxesFile: string;
  readonly frameCount: number;
}

const DEFAULT_RENDER_TIMEOUT_MS = 600_000;

// Dựng một phân đoạn thành mp4 không tiếng theo hồ sơ, và boxes.jsonl của nó.
export async function renderSegment(options: RenderSegmentOptions): Promise<RenderedSegment> {
  const { spec, timeline, profile, workDir } = options;
  const scenes = resolveScenes(options.projectDir, spec, timeline.durationFrames, options.sceneFrames);
  const concurrency = resolveConcurrency(options.concurrency);
  rmSync(workDir, { recursive: true, force: true });
  mkdirSync(workDir, { recursive: true });
  try {
    // Mô-đun ảo "okol-scenes": import tuyệt đối từng file cảnh. Mã cảnh tìm kia, react, remotion qua node_modules của gói này.
    const genFile = path.join(workDir, "scenes.generated.ts");
    writeFileSync(
      genFile,
      `${scenes.entries.map((file, i) => `import { Scene as Scene${i} } from ${JSON.stringify(file)};`).join("\n")}\nexport const SCENES = [${scenes.entries.map((_, i) => `Scene${i}`).join(", ")}];\n`,
    );
    const serveUrl = await bundle({
      entryPoint: path.join(PACKAGE_DIR, "harness", "index.ts"),
      rootDir: PACKAGE_DIR,
      enableCaching: false,
      webpackOverride: (config) => ({
        ...config,
        resolve: {
          ...config.resolve,
          alias: { ...(config.resolve?.alias as Record<string, string> | undefined), "okol-scenes": genFile },
          modules: [path.join(PACKAGE_DIR, "node_modules"), ...(config.resolve?.modules ?? ["node_modules"])],
        },
      }),
    });
    const framesDir = path.join(workDir, "frames");
    const rendered = await withTimeout(
      renderProbed({
        serveUrl,
        compositionId: SEGMENT_COMPOSITION_ID,
        inputProps: { durationFrames: timeline.durationFrames, cues: timeline.cues, sceneFrames: scenes.sceneFrames },
        outputDir: framesDir,
        concurrency,
      }),
      options.timeoutMs ?? DEFAULT_RENDER_TIMEOUT_MS,
      `dựng khung phân đoạn ${spec.id}`,
    );
    const boxesFile = `${options.outputFile.replace(/\.mp4$/, "")}.boxes.jsonl`;
    writeBoxesJsonl(boxesFile, rendered.boxes);
    // Remotion đặt tên element-<khung>.png, đệm số 0 theo số chữ số của khung cuối.
    const first = readdirSync(framesDir).find((name) => /^element-\d+\.png$/.test(name));
    if (first === undefined) throw new RenderError("RENDER_FFMPEG_FAILED", `Remotion không ra khung nào trong ${framesDir}`);
    const digits = /^element-(\d+)\.png$/.exec(first)?.[1]?.length ?? 1;
    mkdirSync(path.dirname(path.resolve(options.outputFile)), { recursive: true });
    await ffmpeg([
      "-framerate", String(profile.fps),
      "-start_number", "0",
      "-i", path.join(framesDir, `element-%0${digits}d.png`),
      "-vf", `scale=in_range=pc:out_range=${profile.colorRange}:out_color_matrix=${profile.colorSpace}`,
      ...encodeArgs(profile),
      options.outputFile,
    ], { timeoutMs: 300_000 });
    const frameCount = await assertClip(options.outputFile, profile);
    if (frameCount !== timeline.durationFrames) {
      throw new RenderError("RENDER_CONCAT_COUNT", `clip ${spec.id} có ${frameCount} khung, timeline ghi ${timeline.durationFrames}`);
    }
    return { clipFile: options.outputFile, boxesFile, frameCount };
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}
