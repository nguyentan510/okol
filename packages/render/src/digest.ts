import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

// Hash nội dung một thư mục mã (bỏ node_modules), để đổi kit làm cũ clip của phân đoạn import kit.
export function hashDirectory(dir: string): string {
  const files: string[] = [];
  const walk = (current: string): void => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      if (entry.name === "node_modules") continue;
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) files.push(full);
    }
  };
  walk(dir);
  const hash = createHash("sha256");
  for (const file of files.sort()) {
    hash.update(path.relative(dir, file));
    hash.update("\0");
    hash.update(readFileSync(file));
    hash.update("\0");
  }
  return hash.digest("hex");
}

export function installedVersion(name: string): string {
  const require = createRequire(import.meta.url);
  return (JSON.parse(readFileSync(require.resolve(`${name}/package.json`), "utf8")) as { version: string }).version;
}

// Digest các gói ngoài mà mã cảnh được phép import (docs/conventions.md mục 5.2): kit theo nội dung, remotion và react theo phiên bản.
export function packageDigests(kitDir: string): Record<string, string> {
  return {
    "@okol/kit": hashDirectory(kitDir),
    remotion: installedVersion("remotion"),
    react: installedVersion("react"),
  };
}
