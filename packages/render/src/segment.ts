import { existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import type { EncodeProfile, SegmentSpec, TimelineSegment } from "@okol/contracts";
import { renderProbed, writeBoxesJsonl } from "@okol/verify";
import { ensureSceneBundle, sceneKey } from "./bundle.ts";
import type { SceneBundle } from "./bundle.ts";
import { RenderError } from "./errors.ts";
import { ffmpeg } from "./ffmpeg.ts";
import { assertClip, encodeArgs } from "./profile.ts";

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
  // Gói webpack chung đã có (buildSegmentClip gói một lần cho cả dự án). Bỏ trống thì gói riêng cho các cảnh của phân đoạn này,
  // vẫn qua bộ nhớ đệm theo hash nên lần gọi sau không gói lại.
  readonly sceneBundle?: SceneBundle | (() => Promise<SceneBundle>);
  // Nơi giữ các gói khi renderSegment tự lấy gói; xem ensureSceneBundle.
  readonly bundleDir?: string;
  // Đồng hồ theo pha: "bundle" (lấy gói), "render" (mở Chrome + dựng khung PNG, không tách được vì renderProbed là API của verify), "encode" (FFmpeg + kiểm clip).
  readonly onPhase?: (name: string, ms: number) => void;
  // Gọi sau pha render, trước pha encode, khi khung PNG còn nguyên (bench băm khung ở đây; thời gian của hàm này không tính vào pha nào).
  readonly onFrames?: (framesDir: string) => void | Promise<void>;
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
    const bundleStart = performance.now();
    const sceneBundle =
      (typeof options.sceneBundle === "function" ? await options.sceneBundle() : options.sceneBundle) ??
      (await ensureSceneBundle({ entries: scenes.entries, projectDir: options.projectDir, ...(options.bundleDir === undefined ? {} : { bundleDir: options.bundleDir }) }));
    options.onPhase?.("bundle", Math.round(performance.now() - bundleStart));
    const serveUrl = sceneBundle.serveUrl;
    const sceneKeys = scenes.entries.map((file) => sceneKey(options.projectDir, file));
    const missing = sceneKeys.filter((key) => !sceneBundle.keys.includes(key));
    if (missing.length > 0) throw new RenderError("RENDER_SCENE_MISSING", `gói chung không chứa cảnh ${missing.join(", ")}`);
    const framesDir = path.join(workDir, "frames");
    const renderStart = performance.now();
    const rendered = await withTimeout(
      renderProbed({
        serveUrl,
        compositionId: SEGMENT_COMPOSITION_ID,
        inputProps: { durationFrames: timeline.durationFrames, cues: timeline.cues, sceneFrames: scenes.sceneFrames, scenes: sceneKeys },
        outputDir: framesDir,
        concurrency,
      }),
      options.timeoutMs ?? DEFAULT_RENDER_TIMEOUT_MS,
      `dựng khung phân đoạn ${spec.id}`,
    );
    options.onPhase?.("render", Math.round(performance.now() - renderStart));
    await options.onFrames?.(framesDir);
    const encodeStart = performance.now();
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
    options.onPhase?.("encode", Math.round(performance.now() - encodeStart));
    return { clipFile: options.outputFile, boxesFile, frameCount };
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}
