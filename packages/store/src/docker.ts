import { readFileSync } from "node:fs";
import { sha256Hex, StoreError } from "./canonical.ts";

export interface DockerDigest {
  // Digest của ảnh nền ghi sau "FROM ...@sha256:".
  baseImage: string;
  // Hash của toàn bộ Dockerfile: đổi phiên bản Node hay gói hệ thống cũng đổi, dù ảnh nền giữ nguyên.
  recipe: string;
}

export function readDockerDigest(dockerfile: string): DockerDigest {
  const bytes = readFileSync(dockerfile);
  const match = /^FROM\s+\S+@sha256:([0-9a-f]{64})\b/m.exec(bytes.toString("utf8"));
  if (match === null) {
    throw new StoreError("STORE_DOCKER_DIGEST", `${dockerfile} không có dòng FROM ghim digest sha256`);
  }
  return { baseImage: match[1] as string, recipe: sha256Hex(bytes) };
}

// Giá trị đưa vào khoá bộ nhớ đệm khi người gọi không tự cung cấp digest ảnh đã dựng.
export function dockerCacheDigest(dockerfile: string): string {
  return readDockerDigest(dockerfile).recipe;
}
