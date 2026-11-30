// Phía Node: dựng một cảnh có BoxProbe ra PNG từng khung và boxes.jsonl.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderFrames, selectComposition } from "@remotion/renderer";
import { serializeBoxes } from "./boxes.ts";
import type { BoxRow } from "./boxes.ts";
import { listFrameFiles } from "./compare.ts";
import { PROBE_PREFIX } from "./probe-protocol.ts";

export function bundleEntry(entryPoint: string, rootDir: string): Promise<string> {
  return bundle({ entryPoint, rootDir, enableCaching: false });
}

export interface RenderProbedOptions {
  readonly serveUrl: string;
  readonly compositionId: string;
  readonly inputProps?: Record<string, unknown>;
  readonly outputDir: string;
  readonly concurrency: number;
  // Khoảng khung [đầu, cuối] (gồm cả hai đầu) cần dựng và đo; bỏ trống là cả cảnh.
  readonly frameRange?: readonly [number, number];
  // Chỉ dùng khi máy không tải được Chrome Headless Shell của Remotion.
  readonly browserExecutable?: string | null;
}

export interface RenderProbedResult {
  readonly boxes: readonly BoxRow[];
  readonly frameFiles: readonly string[];
}

export async function renderProbed(options: RenderProbedOptions): Promise<RenderProbedResult> {
  const browserExecutable = options.browserExecutable ?? process.env["OKOL_BROWSER_EXECUTABLE"] ?? null;
  const inputProps = options.inputProps ?? {};
  const composition = await selectComposition({ serveUrl: options.serveUrl, id: options.compositionId, inputProps, browserExecutable, logLevel: "warn" });
  rmSync(options.outputDir, { recursive: true, force: true });
  mkdirSync(options.outputDir, { recursive: true });
  const probed = new Map<number, BoxRow[]>();
  await renderFrames({
    serveUrl: options.serveUrl,
    composition,
    inputProps,
    outputDir: options.outputDir,
    imageFormat: "png",
    concurrency: options.concurrency,
    ...(options.frameRange === undefined ? {} : { frameRange: [options.frameRange[0], options.frameRange[1]] as [number, number] }),
    browserExecutable,
    logLevel: "warn",
    onBrowserLog: (log) => {
      if (!log.text.startsWith(PROBE_PREFIX)) return;
      const payload = JSON.parse(log.text.slice(PROBE_PREFIX.length)) as { frame: number; rows: BoxRow[] };
      probed.set(payload.frame, payload.rows);
    },
    onStart: () => undefined,
    onFrameUpdate: () => undefined,
  });
  const frameFiles = listFrameFiles(options.outputDir);
  const first = options.frameRange === undefined ? 0 : options.frameRange[0];
  const missing = Array.from({ length: frameFiles.length }, (_, i) => first + i).filter((i) => !probed.has(i));
  if (missing.length > 0) {
    throw new Error(`VERIFY_PROBE_MISSING: ${missing.length} khung không có dữ liệu hộp (BoxProbe chưa được gắn vào cảnh?), đầu tiên là khung ${missing[0]}`);
  }
  const boxes = [...probed.entries()].sort((a, b) => a[0] - b[0]).flatMap(([, rows]) => rows);
  return { boxes, frameFiles };
}

export function writeBoxesJsonl(file: string, rows: readonly BoxRow[]): void {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, serializeBoxes(rows));
}
