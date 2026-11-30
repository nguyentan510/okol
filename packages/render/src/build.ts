import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import type { EncodeProfile } from "@okol/contracts";
import { ClipCache, clipCacheKey, fingerprintSegment, readDockerDigest, writeFileAtomic } from "@okol/store";
import type { ProjectInputs } from "@okol/store";
import { renderSegment } from "./segment.ts";
import type { RenderedSegment, RenderSegmentOptions } from "./segment.ts";

// Hash nội dung một thư mục mã (bỏ node_modules), để đổi kit làm cũ clip của phân đoạn import kit.
export function hashDirectory(dir: string): string {
  const files: string[] = [];
  const walk = (current: string): void => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      if (entry.name === "node_modules") continue;
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) files.push(full);
    }
  };
  walk(dir);
  const hash = createHash("sha256");
  for (const file of files.sort()) {
    hash.update(path.relative(dir, file));
    hash.update("\0");
    hash.update(readFileSync(file));
    hash.update("\0");
  }
  return hash.digest("hex");
}

function installedVersion(name: string): string {
  const require = createRequire(import.meta.url);
  return (JSON.parse(readFileSync(require.resolve(`${name}/package.json`), "utf8")) as { version: string }).version;
}

// Digest các gói ngoài mà mã cảnh được phép import (docs/conventions.md mục 5.2): kit theo nội dung, remotion và react theo phiên bản.
export function packageDigests(kitDir: string): Record<string, string> {
  return {
    "@okol/kit": hashDirectory(kitDir),
    remotion: installedVersion("remotion"),
    react: installedVersion("react"),
  };
}

// Khoá bộ nhớ đệm của clip = vân tay phân đoạn + hồ sơ dựng + digest ảnh nền trong Dockerfile (dạng @sha256:).
// Không dùng hash cả Dockerfile (mặc định của dockerCacheDigest) vì đó không phải digest ảnh; xem docs/adr/0007.
export function clipKey(project: ProjectInputs, segmentId: string, profile: EncodeProfile, dockerfile: string, kitDir: string): string {
  return clipCacheKey({
    segmentFingerprint: fingerprintSegment(project, segmentId, { packageDigests: packageDigests(kitDir) }).fingerprint,
    encodeProfile: profile,
    dockerDigest: readDockerDigest(dockerfile).baseImage,
  });
}

export interface BuildClipOptions {
  readonly project: ProjectInputs;
  readonly segmentId: string;
  readonly profile: EncodeProfile;
  readonly dockerfile: string;
  readonly kitDir: string;
  readonly cache: ClipCache;
  readonly sceneFrames?: readonly number[];
  readonly concurrency?: number;
  readonly timeoutMs?: number;
  // Hàm dựng; mặc định là renderSegment. Ca thử thay bằng hàm đếm để chứng minh lần hai không dựng lại.
  readonly renderClip?: (options: RenderSegmentOptions) => Promise<RenderedSegment>;
}

export interface BuiltClip {
  readonly key: string;
  readonly cacheHit: boolean;
  readonly clipFile: string;
  // boxes.jsonl nằm cạnh clip trong bộ nhớ đệm; null nếu clip được đưa vào đệm bởi nơi khác.
  readonly boxesFile: string | null;
}

function boxesPathFor(cache: ClipCache, key: string): string {
  return cache.clipPath(key).replace(/\.mp4$/, ".boxes.jsonl");
}

// Dựng clip của một phân đoạn, hoặc lấy từ bộ nhớ đệm nếu khoá đã có: trúng thì không dựng gì.
export async function buildSegmentClip(options: BuildClipOptions): Promise<BuiltClip> {
  const { project, segmentId, profile, cache } = options;
  const key = clipKey(project, segmentId, profile, options.dockerfile, options.kitDir);
  const hit = cache.get(key);
  if (hit !== null) {
    const boxes = boxesPathFor(cache, key);
    return { key, cacheHit: true, clipFile: hit, boxesFile: existsSync(boxes) ? boxes : null };
  }
  const index = project.segments.findIndex((segment) => segment.id === segmentId);
  const spec = project.segments[index];
  const timeline = project.timeline.segments.find((segment) => segment.id === segmentId);
  if (spec === undefined || timeline === undefined) throw new Error(`RENDER_UNKNOWN_SEGMENT: không có phân đoạn ${segmentId}`);
  const scratch = mkdtempSync(path.join(os.tmpdir(), "okol-render-"));
  try {
    const out = path.join(scratch, "out");
    mkdirSync(out, { recursive: true });
    const rendered = await (options.renderClip ?? renderSegment)({
      projectDir: project.dir,
      spec,
      timeline,
      profile,
      outputFile: path.join(out, `${segmentId}.mp4`),
      workDir: path.join(scratch, "work"),
      ...(options.sceneFrames === undefined ? {} : { sceneFrames: options.sceneFrames }),
      ...(options.concurrency === undefined ? {} : { concurrency: options.concurrency }),
      ...(options.timeoutMs === undefined ? {} : { timeoutMs: options.timeoutMs }),
    });
    // Ghi boxes trước clip: có clip trong đệm thì boxes chắc chắn đã có.
    const boxesFile = boxesPathFor(cache, key);
    writeFileAtomic(boxesFile, readFileSync(rendered.boxesFile));
    const clipFile = cache.put(key, rendered.clipFile);
    return { key, cacheHit: false, clipFile, boxesFile };
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

