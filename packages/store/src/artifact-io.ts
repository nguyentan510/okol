import { readFileSync } from "node:fs";
import type { Contract } from "@okol/contracts";
import { writeFileAtomic, type AtomicWriteOptions } from "./atomic.ts";
import { canonicalJson, StoreError } from "./canonical.ts";

// Ghi một tạo tác: kiểm bằng hợp đồng trước, ghi dạng chuẩn hoá, rồi đọc lại và kiểm lần nữa.
export function writeArtifact(file: string, value: unknown, contract: Contract, options?: AtomicWriteOptions): void {
  const parsed = contract.schema.safeParse(value);
  if (!parsed.success) {
    throw new StoreError("STORE_CONTRACT_VIOLATION", `${file} không đạt hợp đồng ${contract.name}: ${parsed.error.message}`);
  }
  writeFileAtomic(file, canonicalJson(parsed.data), options);
  readArtifact(file, contract);
}

// Đọc luôn kiểm bằng hợp đồng. Không đòi file ở dạng chuẩn hoá: file do tác nhân viết có thể định dạng khác.
export function readArtifact<T = unknown>(file: string, contract: Contract): T {
  let json: unknown;
  try {
    json = JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    throw new StoreError("STORE_READ_FAILED", `${file} không đọc được hoặc không phải JSON: ${(error as Error).message}`);
  }
  const parsed = contract.schema.safeParse(json);
  if (!parsed.success) {
    throw new StoreError("STORE_CONTRACT_VIOLATION", `${file} không đạt hợp đồng ${contract.name}: ${parsed.error.message}`);
  }
  return parsed.data as T;
}

export function isCanonicalFile(file: string): boolean {
  const text = readFileSync(file, "utf8");
  try {
    return canonicalJson(JSON.parse(text)) === text;
  } catch {
    return false;
  }
}
