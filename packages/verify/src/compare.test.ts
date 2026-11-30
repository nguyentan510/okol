import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { compareHashes, compareRelaxed, diffFrames } from "./compare.ts";
import { createImage, writePng } from "./png.ts";
import type { Image } from "./png.ts";

const GRID = { columns: 16, rows: 9 };
// Ngưỡng của riêng ca thử; okol.thresholds.json chưa chốt giá trị determinism.* và gói này không tự đặt.
const TEST_THRESHOLDS = { minCellSsim: 0.98, maxPixelDiff: 16 };

// Nền xám có một hình chữ nhật chữ để SSIM có cấu trúc để đo.
function baseFrame(): Image {
  const image = createImage(640, 360, [244, 239, 230, 255]);
  paint(image, 40, 24, 200, 30, [31, 27, 22]);
  paint(image, 40, 240, 560, 4, [31, 27, 22]);
  return image;
}

function paint(image: Image, x0: number, y0: number, w: number, h: number, rgb: readonly [number, number, number]): void {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      const p = (y * image.width + x) * 4;
      image.data[p] = rgb[0];
      image.data[p + 1] = rgb[1];
      image.data[p + 2] = rgb[2];
    }
  }
}

function writeSequence(dir: string, frames: readonly Image[]): void {
  mkdirSync(dir, { recursive: true });
  frames.forEach((image, i) => writePng(path.join(dir, `element-${String(i).padStart(2, "0")}.png`), image));
}

function withTemp(run: (root: string) => void): void {
  const root = mkdtempSync(path.join(os.tmpdir(), "okol-verify-"));
  try {
    run(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test("hai ảnh giống hệt: SSIM 1 và sai khác 0", () => {
  const diff = diffFrames(baseFrame(), baseFrame(), GRID);
  assert.equal(diff.minCellSsim, 1);
  assert.equal(diff.maxPixelDiff, 0);
});

test("đổi một ô nhỏ: SSIM nhỏ nhất theo ô tụt mạnh dù SSIM trung bình cả khung gần 1", () => {
  const changed = baseFrame();
  paint(changed, 300, 290, 24, 24, [124, 58, 237]);
  const diff = diffFrames(baseFrame(), changed, GRID);
  assert.ok(diff.minCellSsim < 0.9, `minCellSsim=${diff.minCellSsim}`);
  assert.deepEqual(diff.worstCell, { column: 7, row: 7 });
  assert.ok(diff.maxPixelDiff > 100);
  // Lý do bỏ SSIM trung bình cả khung (docs/design.md): cùng ngưỡng, cả khung cho qua còn lưới ô thì bắt.
  const whole = diffFrames(baseFrame(), changed, { columns: 1, rows: 1 });
  assert.ok(whole.minCellSsim >= TEST_THRESHOLDS.minCellSsim, `whole=${whole.minCellSsim}`);
  assert.ok(diff.minCellSsim < TEST_THRESHOLDS.minCellSsim);
});

test("chữ biến mất bị bắt bởi ô lưới", () => {
  const gone = baseFrame();
  paint(gone, 40, 24, 200, 30, [244, 239, 230]);
  assert.ok(diffFrames(baseFrame(), gone, GRID).minCellSsim < 0.9);
});

test("đổi nhỏ dưới ngưỡng không bị báo sai", () => {
  const noisy = baseFrame();
  for (let i = 0; i < noisy.data.length; i += 4) noisy.data[i] = (noisy.data[i] as number) + 1;
  const diff = diffFrames(baseFrame(), noisy, GRID);
  assert.ok(diff.minCellSsim >= TEST_THRESHOLDS.minCellSsim);
  assert.equal(diff.maxPixelDiff, 1);
});

test("khác kích thước thì ném lỗi", () => {
  assert.throws(() => diffFrames(createImage(4, 4, [0, 0, 0, 255]), createImage(8, 4, [0, 0, 0, 255]), { columns: 1, rows: 1 }), /VERIFY_FRAME_SIZE/);
});

test("so thư mục: hash bắt đúng khung bị đổi, và thư mục giống nhau thì không báo gì", () =>
  withTemp((root) => {
    const clean = [baseFrame(), baseFrame(), baseFrame()];
    const faulty = [baseFrame(), baseFrame(), baseFrame()];
    paint(faulty[1] as Image, 300, 290, 24, 24, [124, 58, 237]);
    writeSequence(path.join(root, "clean-a"), clean);
    writeSequence(path.join(root, "clean-b"), clean);
    writeSequence(path.join(root, "faulty"), faulty);
    assert.deepEqual(compareHashes(path.join(root, "clean-a"), path.join(root, "clean-b")).differingFrames, []);
    assert.deepEqual(compareHashes(path.join(root, "clean-a"), path.join(root, "faulty")).differingFrames, [1]);
    const relaxedClean = compareRelaxed(path.join(root, "clean-a"), path.join(root, "clean-b"), GRID, TEST_THRESHOLDS);
    assert.deepEqual(relaxedClean.failingFrames, []);
    const relaxedFaulty = compareRelaxed(path.join(root, "clean-a"), path.join(root, "faulty"), GRID, TEST_THRESHOLDS);
    assert.deepEqual(relaxedFaulty.failingFrames, [1]);
  }));

test("số khung khác nhau giữa hai thư mục thì ném lỗi", () =>
  withTemp((root) => {
    writeSequence(path.join(root, "a"), [baseFrame(), baseFrame()]);
    writeSequence(path.join(root, "b"), [baseFrame()]);
    assert.throws(() => compareHashes(path.join(root, "a"), path.join(root, "b")), /VERIFY_FRAME_COUNT/);
  }));
