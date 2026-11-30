// Đo một phân đoạn theo từng pha bằng chính renderSegment (packages/render/src/segment.ts) qua onPhase; không sao chép các bước dựng:
//   bundle : lấy gói webpack chung của cả dự án (gói một lần, các phân đoạn sau trúng đệm)
//   render : mở Chrome + khởi động + dựng khung PNG (renderProbed của verify không tách được các bước này)
//   encode : FFmpeg PNG → mp4 theo hồ sơ + kiểm clip
// Băm khung PNG làm ở onFrames, ngoài mọi pha.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import type { EncodeProfile } from "../../packages/contracts/src/index.ts";
import { ensureSceneBundle, renderSegment } from "../../packages/render/src/index.ts";
import type { SliceProject } from "./workspace.ts";
import { OUT_DIR } from "./workspace.ts";

export const BUNDLE_DIR = path.join(OUT_DIR, "bundles");

export interface PhaseResult {
  readonly segmentId: string;
  readonly concurrency: number;
  readonly frames: number;
  readonly bundleMs: number;
  readonly bundleCacheHit: boolean;
  readonly renderMs: number;
  readonly encodeMs: number;
  readonly totalMs: number;
  readonly fps: number;
  // SHA-256 của chuỗi hash PNG theo thứ tự khung; so giữa các lần chạy để thấy tất định.
  readonly frameDigest: string;
  readonly frameHashes: readonly string[];
}

export async function measureSegment(project: SliceProject, segmentId: string, concurrency: number, profile: EncodeProfile, workDir: string): Promise<PhaseResult> {
  const spec = project.inputs.segments.find((s) => s.id === segmentId);
  const timeline = project.inputs.timeline.segments.find((s) => s.id === segmentId);
  const sceneFrames = project.sceneFrames[segmentId];
  if (spec === undefined || timeline === undefined || sceneFrames === undefined) throw new Error(`BENCH_UNKNOWN_SEGMENT: ${segmentId}`);
  const phases: Record<string, number> = {};
  const entries = project.inputs.segments.flatMap((s) => s.scenes.flatMap((sc) => (sc.kind === "code" && sc.entry !== null ? [path.resolve(project.dir, sc.entry)] : [])));
  const bundleStart = performance.now();
  const sceneBundle = await ensureSceneBundle({ entries, projectDir: project.dir, bundleDir: BUNDLE_DIR });
  phases["bundle"] = Math.round(performance.now() - bundleStart);
  let frameHashes: string[] = [];
  const clip = path.join(workDir, "..", `${segmentId}.measure.mp4`);
  const rendered = await renderSegment({
    projectDir: project.dir,
    spec,
    timeline,
    profile,
    outputFile: clip,
    workDir,
    sceneFrames,
    concurrency,
    sceneBundle,
    onPhase: (name, ms) => {
      // Gói đã lấy ở trên (đo riêng); pha "bundle" của renderSegment ở đây chỉ là việc nhận gói có sẵn.
      if (name !== "bundle") phases[name] = ms;
    },
    onFrames: (framesDir) => {
      const files = readdirSync(framesDir).filter((n) => /^element-\d+\.png$/.test(n)).sort();
      frameHashes = files.map((n) => createHash("sha256").update(readFileSync(path.join(framesDir, n))).digest("hex"));
    },
  });
  rmSync(clip, { force: true });
  rmSync(clip.replace(/\.mp4$/, ".boxes.jsonl"), { force: true });
  const bundleMs = phases["bundle"] ?? 0;
  const renderMs = phases["render"] ?? 0;
  const encodeMs = phases["encode"] ?? 0;
  return {
    segmentId,
    concurrency,
    frames: rendered.frameCount,
    bundleMs,
    bundleCacheHit: sceneBundle.cacheHit,
    renderMs,
    encodeMs,
    totalMs: bundleMs + renderMs + encodeMs,
    fps: Math.round((rendered.frameCount / (renderMs / 1000)) * 100) / 100,
    frameDigest: createHash("sha256").update(frameHashes.join("\n")).digest("hex"),
    frameHashes,
  };
}
