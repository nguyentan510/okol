import assert from "node:assert/strict";
import { test } from "node:test";
import { createImage, decodePng, encodePng } from "./png.ts";
import { buildFrameStrip, buildLastFrameSheet, drawNumber, selectStripFrames } from "./strip.ts";

test("khung lấy ở mốc lời và giữa các mốc", () => {
  assert.deepEqual(selectStripFrames([30, 0, 60, 30], 90), [0, 15, 30, 45, 60]);
});

test("hai mốc liền kề không có khung ở giữa thì không thêm khung", () => {
  assert.deepEqual(selectStripFrames([10, 11, 20], 30), [10, 11, 15, 20]);
});

test("mốc ngoài đoạn bị bỏ", () => {
  assert.deepEqual(selectStripFrames([5, 99, -1], 30), [5]);
  assert.throws(() => selectStripFrames([1], 0), /VERIFY_STRIP_DURATION/);
});

test("ghi số khung lên ảnh: các điểm ảnh trong ô nhãn đổi, ngoài ô giữ nguyên", () => {
  const image = createImage(200, 100, [200, 200, 200, 255]);
  drawNumber(image, 0, 0, 42);
  assert.equal(image.data[0], 0);
  const label = image.data.slice(0, 20 * 200 * 4);
  assert.ok(label.some((v, i) => i % 4 === 0 && v === 255), "có điểm ảnh trắng của chữ số");
  assert.equal(image.data[(60 * 200 + 150) * 4], 200);
  assert.throws(() => drawNumber(createImage(50, 50, [0, 0, 0, 255]), 0, 0, -1), /VERIFY_STRIP_LABEL/);
});

test("dải khung và ảnh ghép khung cuối ra PNG đọc lại được, đúng kích thước và mỗi ô có nhãn", () => {
  const cell = (label: number, shade: number) => ({ label, image: createImage(640, 360, [shade, shade, shade, 255]) });
  const strip = buildFrameStrip([cell(0, 40), cell(15, 120), cell(30, 200), cell(45, 240), cell(60, 90)], { columns: 3, cellWidth: 160 });
  // 3 cột, 2 hàng, ô 160x90, khoảng cách 8.
  assert.equal(strip.width, 3 * 168 + 8);
  assert.equal(strip.height, 2 * 98 + 8);
  const round = decodePng(encodePng(strip));
  assert.equal(round.width, strip.width);
  // Góc trên trái của ô thứ hai là nhãn đen.
  assert.equal(round.data[(8 * strip.width + 8 + 168) * 4], 0);
  const sheet = buildLastFrameSheet([cell(29, 100), cell(59, 150)], { columns: 3, cellWidth: 160 });
  assert.equal(sheet.width, 2 * 168 + 8);
  assert.throws(() => buildFrameStrip([]), /VERIFY_STRIP_EMPTY/);
});
