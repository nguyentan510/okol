import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { luma, readPng } from "./png.ts";
import type { Image } from "./png.ts";

export function listFrameFiles(dir: string): string[] {
  return readdirSync(dir).filter((name) => name.toLowerCase().endsWith(".png")).sort().map((name) => path.join(dir, name));
}

export function hashFile(file: string): string {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

export interface HashComparison {
  readonly frameCount: number;
  // Chỉ số các khung có hash PNG khác nhau (determinism: exact).
  readonly differingFrames: readonly number[];
}

export function compareHashes(dirA: string, dirB: string): HashComparison {
  const a = listFrameFiles(dirA);
  const b = listFrameFiles(dirB);
  if (a.length !== b.length) {
    throw new Error(`VERIFY_FRAME_COUNT: ${dirA} có ${a.length} khung, ${dirB} có ${b.length}`);
  }
  const differingFrames = a.flatMap((file, i) => (hashFile(file) === hashFile(b[i] as string) ? [] : [i]));
  return { frameCount: a.length, differingFrames };
}

export interface GridSsimOptions {
  // Số ô theo chiều ngang và dọc.
  readonly columns: number;
  readonly rows: number;
}

export interface FrameDiff {
  readonly frame: number;
  // SSIM nhỏ nhất trong các ô lưới, 1 = giống hệt.
  readonly minCellSsim: number;
  // Ô (cột, hàng) có SSIM nhỏ nhất.
  readonly worstCell: { readonly column: number; readonly row: number };
  // Sai khác tuyệt đối lớn nhất của một kênh ở một điểm ảnh (0–255).
  readonly maxPixelDiff: number;
}

const C1 = (0.01 * 255) ** 2;
const C2 = (0.03 * 255) ** 2;

// SSIM của một ô, tính bằng thống kê cả ô (một cửa sổ mỗi ô) trên độ chói.
function cellSsim(a: Float32Array, b: Float32Array, width: number, x0: number, y0: number, x1: number, y1: number): number {
  let n = 0;
  let sumA = 0;
  let sumB = 0;
  let sumAA = 0;
  let sumBB = 0;
  let sumAB = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const va = a[y * width + x] as number;
      const vb = b[y * width + x] as number;
      sumA += va;
      sumB += vb;
      sumAA += va * va;
      sumBB += vb * vb;
      sumAB += va * vb;
      n += 1;
    }
  }
  const meanA = sumA / n;
  const meanB = sumB / n;
  const varA = sumAA / n - meanA * meanA;
  const varB = sumBB / n - meanB * meanB;
  const cov = sumAB / n - meanA * meanB;
  return ((2 * meanA * meanB + C1) * (2 * cov + C2)) / ((meanA * meanA + meanB * meanB + C1) * (varA + varB + C2));
}

export function diffFrames(a: Image, b: Image, grid: GridSsimOptions, frame = 0): FrameDiff {
  if (a.width !== b.width || a.height !== b.height) {
    throw new Error(`VERIFY_FRAME_SIZE: ${a.width}x${a.height} khác ${b.width}x${b.height}`);
  }
  const la = luma(a);
  const lb = luma(b);
  let min = 1;
  let worst = { column: 0, row: 0 };
  for (let row = 0; row < grid.rows; row++) {
    for (let column = 0; column < grid.columns; column++) {
      const x0 = Math.floor((column * a.width) / grid.columns);
      const x1 = Math.floor(((column + 1) * a.width) / grid.columns);
      const y0 = Math.floor((row * a.height) / grid.rows);
      const y1 = Math.floor(((row + 1) * a.height) / grid.rows);
      const value = cellSsim(la, lb, a.width, x0, y0, x1, y1);
      if (value < min) {
        min = value;
        worst = { column, row };
      }
    }
  }
  let maxPixelDiff = 0;
  for (let i = 0; i < a.data.length; i++) {
    const d = Math.abs((a.data[i] as number) - (b.data[i] as number));
    if (d > maxPixelDiff) maxPixelDiff = d;
  }
  return { frame, minCellSsim: min, worstCell: worst, maxPixelDiff };
}

export interface RelaxedThresholds {
  // Khung đạt khi SSIM nhỏ nhất theo ô >= minCellSsim và sai khác điểm ảnh tối đa <= maxPixelDiff.
  readonly minCellSsim: number;
  readonly maxPixelDiff: number;
}

export interface RelaxedComparison {
  readonly frameCount: number;
  readonly diffs: readonly FrameDiff[];
  // Các khung không đạt ngưỡng (determinism: relaxed).
  readonly failingFrames: readonly number[];
}

// Ngưỡng do người gọi truyền vào: okol.thresholds.json chưa chốt giá trị (determinism.*), gói này không tự đặt.
export function compareRelaxed(dirA: string, dirB: string, grid: GridSsimOptions, thresholds: RelaxedThresholds): RelaxedComparison {
  const a = listFrameFiles(dirA);
  const b = listFrameFiles(dirB);
  if (a.length !== b.length) {
    throw new Error(`VERIFY_FRAME_COUNT: ${dirA} có ${a.length} khung, ${dirB} có ${b.length}`);
  }
  const diffs = a.map((file, i) => diffFrames(readPng(file), readPng(b[i] as string), grid, i));
  const failingFrames = diffs
    .filter((d) => d.minCellSsim < thresholds.minCellSsim || d.maxPixelDiff > thresholds.maxPixelDiff)
    .map((d) => d.frame);
  return { frameCount: a.length, diffs, failingFrames };
}
