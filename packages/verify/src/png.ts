import { readFileSync, writeFileSync } from "node:fs";
import pngjs from "pngjs";

const { PNG } = pngjs;

export interface Image {
  readonly width: number;
  readonly height: number;
  // RGBA, 4 byte mỗi điểm ảnh.
  readonly data: Uint8Array;
}

export function decodePng(buffer: Uint8Array): Image {
  const png = PNG.sync.read(Buffer.from(buffer));
  return { width: png.width, height: png.height, data: new Uint8Array(png.data) };
}

export function readPng(file: string): Image {
  return decodePng(readFileSync(file));
}

export function encodePng(image: Image): Buffer {
  const png = new PNG({ width: image.width, height: image.height });
  png.data = Buffer.from(image.data);
  return PNG.sync.write(png);
}

export function writePng(file: string, image: Image): void {
  writeFileSync(file, encodePng(image));
}

export function createImage(width: number, height: number, rgba: readonly [number, number, number, number]): Image {
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = rgba[0];
    data[i + 1] = rgba[1];
    data[i + 2] = rgba[2];
    data[i + 3] = rgba[3];
  }
  return { width, height, data };
}

// Độ chói 0–255 (Rec. 601), một số thực mỗi điểm ảnh.
export function luma(image: Image): Float32Array {
  const out = new Float32Array(image.width * image.height);
  for (let i = 0, p = 0; i < out.length; i++, p += 4) {
    out[i] = 0.299 * (image.data[p] as number) + 0.587 * (image.data[p + 1] as number) + 0.114 * (image.data[p + 2] as number);
  }
  return out;
}

// Thu nhỏ bằng trung bình hộp, kích thước đích nguyên.
export function downscale(image: Image, width: number, height: number): Image {
  const out = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const y0 = Math.floor((y * image.height) / height);
    const y1 = Math.max(y0 + 1, Math.floor(((y + 1) * image.height) / height));
    for (let x = 0; x < width; x++) {
      const x0 = Math.floor((x * image.width) / width);
      const x1 = Math.max(x0 + 1, Math.floor(((x + 1) * image.width) / width));
      const sum = [0, 0, 0, 0];
      let count = 0;
      for (let yy = y0; yy < y1; yy++) {
        for (let xx = x0; xx < x1; xx++) {
          const p = (yy * image.width + xx) * 4;
          for (let c = 0; c < 4; c++) sum[c] = (sum[c] as number) + (image.data[p + c] as number);
          count += 1;
        }
      }
      for (let c = 0; c < 4; c++) out[(y * width + x) * 4 + c] = Math.round((sum[c] as number) / count);
    }
  }
  return { width, height, data: out };
}
