// Phần dùng chung của các lệnh đo: đọc ngưỡng, kết quả có mã thoát, hộp chuyển động.
// Mã thoát của mọi lệnh: 0 đạt, 1 hỏng (đo xong và không đạt), 2 gọi sai hoặc ngưỡng chưa chốt.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseThresholdsFile } from "@okol/contracts";
import type { Thresholds } from "@okol/contracts";
import { groupByActor, parseBoxes } from "../src/boxes.ts";
import type { BoxRow } from "../src/boxes.ts";

export const METRICS_DIR = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(METRICS_DIR, "../../..");
export const FPS = 30;

export class MetricsError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(`${code}: ${message}`);
    this.code = code;
  }
}

export type Measure = number | string | boolean | null;

export interface MetricResult {
  readonly row: string;
  readonly ok: boolean;
  readonly measures: Readonly<Record<string, Measure>>;
  // Mỗi lỗi một dòng, nêu diễn viên hoặc khung.
  readonly failures: readonly string[];
}

export function result(row: string, measures: Record<string, Measure>, failures: string[]): MetricResult {
  return { row, ok: failures.length === 0, measures, failures };
}

export function readJson<T = unknown>(file: string): T {
  return JSON.parse(readFileSync(file, "utf8")) as T;
}

export function readBoxes(file: string): BoxRow[] {
  return parseBoxes(readFileSync(file, "utf8"));
}

export function loadThresholds(file?: string): Thresholds {
  return parseThresholdsFile(readJson(file ?? path.join(REPO_ROOT, "okol.thresholds.json")));
}

// Ngưỡng null là chưa chốt: lệnh dừng với mã 2, không đoán giá trị.
export function need<T>(value: T | null, key: string): T {
  if (value === null) throw new MetricsError("METRICS_THRESHOLD_UNSET", `ngưỡng ${key} chưa chốt (null); dùng --thresholds <file> để thử giá trị đề xuất`);
  return value;
}

// Ngưỡng điều chỉnh của số đo, đọc từ file ngưỡng (motion.*); chỉ đọc khi dòng dùng tới nó, để khoá null chỉ dừng dòng cần khoá đó.
export interface Params {
  readonly staggerMinSpreadFrames: number;
  readonly curveMinRunFrames: number;
  readonly curveMinSpeedVariation: number;
  readonly textBaseFrames: number;
  readonly textFramesPerWord: number;
  readonly visibleOpacity: number;
}

// Độ mờ tối thiểu để coi một vật là đang hiện; hằng số của phép đo, cùng giá trị cueTimings dùng ở WP-K0-04.
export const VISIBLE_OPACITY = 0.5;

export function paramsFrom(motion: Thresholds["motion"]): Params {
  return {
    get staggerMinSpreadFrames() { return need(motion.staggerMinSpreadFrames, "motion.staggerMinSpreadFrames"); },
    get curveMinRunFrames() { return need(motion.curveMinRunFrames, "motion.curveMinRunFrames"); },
    get curveMinSpeedVariation() { return need(motion.curveMinSpeedVariation, "motion.curveMinSpeedVariation"); },
    get textBaseFrames() { return need(motion.textBaseFrames, "motion.textBaseFrames"); },
    get textFramesPerWord() { return need(motion.textFramesPerWord, "motion.textFramesPerWord"); },
    visibleOpacity: VISIBLE_OPACITY,
  };
}

const MOVE_EPS = 0.5;
const OPACITY_EPS = 0.02;

export function rowChanged(a: BoxRow | undefined, b: BoxRow | undefined): boolean {
  if (a === undefined && b === undefined) return false;
  if (a === undefined || b === undefined) return true;
  return (
    Math.abs(a.x - b.x) > MOVE_EPS || Math.abs(a.y - b.y) > MOVE_EPS || Math.abs(a.w - b.w) > MOVE_EPS || Math.abs(a.h - b.h) > MOVE_EPS ||
    Math.abs(a.opacity - b.opacity) > OPACITY_EPS
  );
}

export interface FrameSpan {
  readonly first: number;
  readonly last: number;
}

export function frameSpan(rows: readonly BoxRow[]): FrameSpan {
  let first = Infinity;
  let last = -Infinity;
  for (const row of rows) {
    first = Math.min(first, row.frame);
    last = Math.max(last, row.frame);
  }
  return { first, last };
}

// Khung f là khung chuyển động của diễn viên khi hộp ở f khác hộp ở f-1.
export function moverFrames(rows: readonly BoxRow[]): Map<string, number[]> {
  const out = new Map<string, number[]>();
  if (rows.length === 0) return out;
  const { first, last } = frameSpan(rows);
  for (const [actor, list] of groupByActor(rows)) {
    const at = new Map(list.map((r) => [r.frame, r]));
    const frames: number[] = [];
    for (let f = first + 1; f <= last; f++) if (rowChanged(at.get(f - 1), at.get(f))) frames.push(f);
    out.set(actor, frames);
  }
  return out;
}

// Chia các khung chuyển động thành đoạn liên tiếp.
export function runsOf(frames: readonly number[]): FrameSpan[] {
  const runs: FrameSpan[] = [];
  for (const f of frames) {
    const run = runs[runs.length - 1];
    if (run !== undefined && run.last === f - 1) runs[runs.length - 1] = { first: run.first, last: f };
    else runs.push({ first: f, last: f });
  }
  return runs;
}

export function isVisible(row: BoxRow | undefined, minOpacity: number): boolean {
  return row !== undefined && row.opacity >= minOpacity && row.w > 0 && row.h > 0;
}

export function rowsAt(rows: readonly BoxRow[]): Map<string, Map<number, BoxRow>> {
  const out = new Map<string, Map<number, BoxRow>>();
  for (const [actor, list] of groupByActor(rows)) out.set(actor, new Map(list.map((r) => [r.frame, r])));
  return out;
}
