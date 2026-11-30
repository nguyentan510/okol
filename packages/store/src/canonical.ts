import { createHash } from "node:crypto";

export type Json = null | boolean | number | string | readonly Json[] | { readonly [key: string]: Json };

export class StoreError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(`${code}: ${message}`);
    this.name = "StoreError";
    this.code = code;
  }
}

function normalize(value: unknown, at: string): Json {
  if (value === null) return null;
  switch (typeof value) {
    case "boolean":
      return value;
    case "number":
      if (!Number.isFinite(value)) throw new StoreError("STORE_NOT_JSON", `${at}: số không hữu hạn`);
      // JSON không phân biệt -0 với 0.
      return Object.is(value, -0) ? 0 : value;
    case "string":
      if (!value.isWellFormed()) throw new StoreError("STORE_NOT_JSON", `${at}: chuỗi chứa surrogate lẻ`);
      return value.normalize("NFC");
    case "object": {
      if (Array.isArray(value)) return value.map((item, i) => normalize(item, `${at}[${i}]`));
      const proto = Object.getPrototypeOf(value) as unknown;
      if (proto !== Object.prototype && proto !== null) {
        throw new StoreError("STORE_NOT_JSON", `${at}: không phải object thuần`);
      }
      const out: Record<string, Json> = {};
      const keys = Object.keys(value).map((key) => {
        if (!key.isWellFormed()) throw new StoreError("STORE_NOT_JSON", `${at}: khoá chứa surrogate lẻ`);
        return [key.normalize("NFC"), key] as const;
      });
      // Sắp theo điểm mã, không theo locale.
      keys.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
      for (const [nfc, original] of keys) {
        if (nfc in out) throw new StoreError("STORE_NOT_JSON", `${at}: hai khoá trùng nhau sau khi chuẩn hoá NFC (${nfc})`);
        const child = (value as Record<string, unknown>)[original];
        if (child === undefined) continue;
        out[nfc] = normalize(child, `${at}.${nfc}`);
      }
      return out;
    }
    default:
      throw new StoreError("STORE_NOT_JSON", `${at}: kiểu ${typeof value} không có trong JSON`);
  }
}

// Dạng chuẩn hoá: khoá sắp theo điểm mã, chuỗi NFC, thụt hai dấu cách, kết thúc bằng đúng một "\n".
export function canonicalJson(value: unknown): string {
  return `${JSON.stringify(normalize(value, "$"), null, 2)}\n`;
}

export function sha256Hex(data: string | Uint8Array): string {
  return createHash("sha256").update(data).digest("hex");
}

// Vân tay của một giá trị: hash của dạng chuẩn hoá.
export function hashJson(value: unknown): string {
  return sha256Hex(canonicalJson(value));
}
