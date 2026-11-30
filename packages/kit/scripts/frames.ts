// Dựng PNG từng khung rồi băm; dùng chung cho phép thử tất định và spike API.
import { createHash } from "node:crypto";
import os from "node:os";
import { mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { renderFrames, selectComposition } from "@remotion/renderer";

export const KIT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const REPO_ROOT = path.resolve(KIT_DIR, "..", "..");
export const OUT_DIR = path.join(REPO_ROOT, "out", "kit");

// Concurrency của phía so với concurrency 1: tối đa 3, nhưng không vượt số lõi được dùng
// (Remotion từ chối concurrency lớn hơn số lõi). Dưới 2 lõi thì không so được: lỗi rõ, không bỏ qua im lặng.
export class CompareConcurrencyError extends Error {}

export function compareConcurrency(): number {
  const n = Math.min(3, os.availableParallelism());
  if (n < 2) {
    throw new CompareConcurrencyError(
      `KIT_CONCURRENCY_TOO_LOW: cần ít nhất 2 lõi để so concurrency 1 với N, máy này chỉ có ${String(os.availableParallelism())}`,
    );
  }
  return n;
}

// Chỉ dùng khi máy không tải được Chrome Headless Shell của Remotion (ví dụ sau proxy).
export const browserExecutable = process.env["OKOL_BROWSER_EXECUTABLE"] ?? null;

export function bundleHarness(): Promise<string> {
  return bundle({
    entryPoint: path.join(KIT_DIR, "harness", "index.ts"),
    rootDir: KIT_DIR,
    enableCaching: false,
  });
}

export interface FrameHashes {
  readonly compositionId: string;
  readonly concurrency: number;
  readonly hashes: readonly string[];
  // Dòng console của trình duyệt (đã bỏ trùng), để biết API có thật sự chạy hay rơi về bản dự phòng.
  readonly browserLog: readonly string[];
}

export async function renderHashes(
  serveUrl: string,
  compositionId: string,
  concurrency: number,
  label: string,
): Promise<FrameHashes> {
  const composition = await selectComposition({ serveUrl, id: compositionId, browserExecutable, logLevel: "warn" });
  const outputDir = path.join(OUT_DIR, `${compositionId}-${label}`);
  rmSync(outputDir, { recursive: true, force: true });
  mkdirSync(outputDir, { recursive: true });
  const browserLog = new Set<string>();
  await renderFrames({
    serveUrl,
    composition,
    outputDir,
    imageFormat: "png",
    concurrency,
    browserExecutable,
    logLevel: "warn",
    inputProps: {},
    onBrowserLog: (log) => {
      browserLog.add(`${log.type}: ${log.text}`);
    },
    onStart: () => undefined,
    onFrameUpdate: () => undefined,
  });
  const files = readdirSync(outputDir).filter((name) => name.endsWith(".png")).sort();
  if (files.length !== composition.durationInFrames) {
    throw new Error(`KIT_FRAME_COUNT: ${compositionId} cần ${composition.durationInFrames} khung, có ${files.length}`);
  }
  const hashes = files.map((name) => createHash("sha256").update(readFileSync(path.join(outputDir, name))).digest("hex"));
  return { compositionId, concurrency, hashes, browserLog: [...browserLog] };
}

// Chỉ số các khung khác nhau giữa hai lần dựng.
export function differingFrames(a: FrameHashes, b: FrameHashes): number[] {
  return a.hashes.flatMap((hash, index) => (hash === b.hashes[index] ? [] : [index]));
}
