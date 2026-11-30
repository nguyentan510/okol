import { createImage, downscale } from "./png.ts";
import type { Image } from "./png.ts";

// Khung lấy cho dải khung: mọi mốc lời và khung giữa hai mốc liền kề (khi cách nhau từ 2 khung).
export function selectStripFrames(cueFrames: readonly number[], durationFrames: number): number[] {
  if (!Number.isInteger(durationFrames) || durationFrames < 1) {
    throw new RangeError(`VERIFY_STRIP_DURATION: durationFrames phải là số nguyên từ 1, nhận ${String(durationFrames)}`);
  }
  const cues = [...new Set(cueFrames)].filter((f) => Number.isInteger(f) && f >= 0 && f < durationFrames).sort((a, b) => a - b);
  const frames = new Set<number>(cues);
  for (let i = 0; i + 1 < cues.length; i++) {
    const a = cues[i] as number;
    const b = cues[i + 1] as number;
    if (b - a >= 2) frames.add(Math.floor((a + b) / 2));
  }
  return [...frames].sort((a, b) => a - b);
}

// Chữ số 3x5, mỗi hàng là 3 bit (bit cao nhất ở bên trái).
const DIGITS: Readonly<Record<string, readonly number[]>> = {
  "0": [7, 5, 5, 5, 7],
  "1": [2, 6, 2, 2, 7],
  "2": [7, 1, 7, 4, 7],
  "3": [7, 1, 7, 1, 7],
  "4": [5, 5, 7, 1, 1],
  "5": [7, 4, 7, 1, 7],
  "6": [7, 4, 7, 5, 7],
  "7": [7, 1, 1, 1, 1],
  "8": [7, 5, 7, 5, 7],
  "9": [7, 5, 7, 1, 7],
};

const SCALE = 4;
const PAD = 3;

function fill(image: Image, x0: number, y0: number, w: number, h: number, rgb: readonly [number, number, number]): void {
  for (let y = y0; y < Math.min(y0 + h, image.height); y++) {
    for (let x = x0; x < Math.min(x0 + w, image.width); x++) {
      const p = (y * image.width + x) * 4;
      image.data[p] = rgb[0];
      image.data[p + 1] = rgb[1];
      image.data[p + 2] = rgb[2];
      image.data[p + 3] = 255;
    }
  }
}

// Ghi số nguyên lên ảnh, nền đen chữ trắng, ở góc trên trái của ô.
export function drawNumber(image: Image, x0: number, y0: number, value: number): void {
  const text = String(value);
  const width = text.length * 4 * SCALE - SCALE + 2 * PAD;
  fill(image, x0, y0, width, 5 * SCALE + 2 * PAD, [0, 0, 0]);
  [...text].forEach((ch, index) => {
    const rows = DIGITS[ch];
    if (rows === undefined) throw new Error(`VERIFY_STRIP_LABEL: chỉ ghi được chữ số, nhận "${ch}"`);
    rows.forEach((bits, r) => {
      for (let c = 0; c < 3; c++) {
        if ((bits >> (2 - c)) & 1) {
          fill(image, x0 + PAD + (index * 4 + c) * SCALE, y0 + PAD + r * SCALE, SCALE, SCALE, [255, 255, 255]);
        }
      }
    });
  });
}

export interface StripCell {
  // Số ghi ở góc ô: số khung.
  readonly label: number;
  readonly image: Image;
}

export interface StripOptions {
  readonly columns: number;
  readonly cellWidth: number;
}

const GAP = 8;

// Ảnh ghép các ô theo hàng, mỗi ô thu nhỏ về cellWidth và ghi số khung.
export function buildMosaic(cells: readonly StripCell[], options: StripOptions): Image {
  if (cells.length === 0) throw new Error("VERIFY_STRIP_EMPTY: không có khung nào để ghép");
  const first = cells[0] as StripCell;
  const cellHeight = Math.round((options.cellWidth * first.image.height) / first.image.width);
  const columns = Math.min(options.columns, cells.length);
  const rows = Math.ceil(cells.length / columns);
  const sheet = createImage(columns * (options.cellWidth + GAP) + GAP, rows * (cellHeight + GAP) + GAP, [64, 64, 64, 255]);
  cells.forEach((cell, index) => {
    const x = GAP + (index % columns) * (options.cellWidth + GAP);
    const y = GAP + Math.floor(index / columns) * (cellHeight + GAP);
    const thumb = downscale(cell.image, options.cellWidth, cellHeight);
    for (let row = 0; row < cellHeight; row++) {
      const src = row * options.cellWidth * 4;
      sheet.data.set(thumb.data.subarray(src, src + options.cellWidth * 4), ((y + row) * sheet.width + x) * 4);
    }
    drawNumber(sheet, x, y, cell.label);
  });
  return sheet;
}

// Dải khung: khung lấy ở mốc lời và giữa các mốc, mỗi ô ghi số khung.
export function buildFrameStrip(frames: readonly StripCell[], options: StripOptions = { columns: 4, cellWidth: 480 }): Image {
  return buildMosaic(frames, options);
}

// Ảnh ghép khung cuối mỗi cảnh; nhãn là số khung cuối của cảnh đó.
export function buildLastFrameSheet(lastFrames: readonly StripCell[], options: StripOptions = { columns: 3, cellWidth: 480 }): Image {
  return buildMosaic(lastFrames, options);
}
