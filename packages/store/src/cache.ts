import { existsSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";
import { copyFileAtomic, isTempName } from "./atomic.ts";
import { StoreError } from "./canonical.ts";

const KEY = /^[0-9a-f]{64}$/;

// Bộ nhớ đệm clip theo nội dung dưới `.cache/`. Khoá là clipCacheKey: có file là trúng,
// không cần kiểm thêm. Xoá được bất cứ lúc nào; mọi thứ trong đây dựng lại được từ tạo tác.
export class ClipCache {
  readonly root: string;

  // root thường là `<gốc repo>/.cache` (đã gitignore).
  constructor(root: string) {
    this.root = path.resolve(root);
  }

  clipPath(key: string): string {
    if (!KEY.test(key)) throw new StoreError("STORE_CACHE_KEY", `khoá bộ nhớ đệm không hợp lệ: ${key}`);
    return path.join(this.root, "clips", key.slice(0, 2), `${key}.mp4`);
  }

  has(key: string): boolean {
    return existsSync(this.clipPath(key));
  }

  // Trả đường dẫn clip nếu trúng, ngược lại null.
  get(key: string): string | null {
    const file = this.clipPath(key);
    return existsSync(file) ? file : null;
  }

  // Đưa một clip đã dựng vào bộ nhớ đệm (nguyên tử); trả đường dẫn trong bộ nhớ đệm.
  put(key: string, clipFile: string): string {
    const file = this.clipPath(key);
    copyFileAtomic(clipFile, file);
    return file;
  }

  keys(): string[] {
    const dir = path.join(this.root, "clips");
    if (!existsSync(dir)) return [];
    return readdirSync(dir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .flatMap((shard) =>
        readdirSync(path.join(dir, shard.name))
          .filter((name) => !isTempName(name) && name.endsWith(".mp4"))
          .map((name) => name.slice(0, -".mp4".length)),
      )
      .sort();
  }

  clear(): void {
    rmSync(this.root, { recursive: true, force: true });
  }
}
