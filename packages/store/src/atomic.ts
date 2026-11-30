import { randomBytes } from "node:crypto";
import { closeSync, copyFileSync, fsyncSync, mkdirSync, openSync, readdirSync, renameSync, unlinkSync, writeSync } from "node:fs";
import path from "node:path";

// Điểm trong quá trình ghi; ca thử ngắt tiến trình dùng chúng để giết tiến trình ở từng điểm.
export type WritePoint =
  | "after-open"
  | "mid-write"
  | "after-write"
  | "after-fsync"
  | "after-rename"
  | "after-dir-fsync";

export interface AtomicWriteOptions {
  // Số byte mỗi lần write; nhỏ để ca thử có điểm "ghi dở".
  chunkBytes?: number;
  onPoint?: (point: WritePoint) => void;
}

const TEMP_MARK = ".okol-tmp-";
const DEFAULT_CHUNK = 64 * 1024;

export function isTempName(name: string): boolean {
  return name.includes(TEMP_MARK);
}

// Ghi ra file tạm cùng thư mục, fsync, rồi đổi tên nguyên tử lên đường dẫn đích.
// Đường dẫn đích hoặc không đổi, hoặc có đủ nội dung mới; không bao giờ ở trạng thái giữa.
export function writeFileAtomic(target: string, data: string | Uint8Array, options: AtomicWriteOptions = {}): void {
  const dir = path.dirname(target);
  mkdirSync(dir, { recursive: true });
  const bytes = typeof data === "string" ? Buffer.from(data, "utf8") : data;
  const temp = path.join(dir, `.${path.basename(target)}${TEMP_MARK}${process.pid}-${randomBytes(4).toString("hex")}`);
  const point = options.onPoint ?? (() => {});
  const chunk = options.chunkBytes ?? DEFAULT_CHUNK;
  const fd = openSync(temp, "wx", 0o644);
  let renamed = false;
  try {
    point("after-open");
    let offset = 0;
    while (offset < bytes.length) {
      const end = Math.min(offset + chunk, bytes.length);
      let written = offset;
      while (written < end) written += writeSync(fd, bytes, written, end - written);
      offset = end;
      if (offset < bytes.length) point("mid-write");
    }
    point("after-write");
    fsyncSync(fd);
    point("after-fsync");
    closeSync(fd);
    renameSync(temp, target);
    renamed = true;
    point("after-rename");
  } catch (error) {
    try {
      closeSync(fd);
    } catch {
      // fd đã đóng.
    }
    if (!renamed) {
      try {
        unlinkSync(temp);
      } catch {
        // file tạm có thể chưa tồn tại.
      }
    }
    throw error;
  }
  // fsync thư mục để việc đổi tên bền qua mất điện; một số hệ file không hỗ trợ.
  try {
    const dirFd = openSync(dir, "r");
    try {
      fsyncSync(dirFd);
    } finally {
      closeSync(dirFd);
    }
  } catch {
    // bỏ qua: chỉ ảnh hưởng độ bền khi mất điện, không ảnh hưởng tính nguyên tử.
  }
  point("after-dir-fsync");
}

// Xoá file tạm do tiến trình bị ngắt bỏ lại. Trả về số file đã xoá.
export function removeStaleTempFiles(dir: string): number {
  let removed = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isFile() && isTempName(entry.name)) {
      unlinkSync(path.join(dir, entry.name));
      removed += 1;
    }
  }
  return removed;
}

// Sao chép file lớn (clip) lên đường dẫn đích theo cách nguyên tử: sao ra file tạm rồi đổi tên.
export function copyFileAtomic(source: string, target: string): void {
  const dir = path.dirname(target);
  mkdirSync(dir, { recursive: true });
  const temp = path.join(dir, `.${path.basename(target)}${TEMP_MARK}${process.pid}-${randomBytes(4).toString("hex")}`);
  try {
    copyFileSync(source, temp);
    const fd = openSync(temp, "r");
    try {
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    renameSync(temp, target);
  } catch (error) {
    try {
      unlinkSync(temp);
    } catch {
      // file tạm có thể chưa tồn tại.
    }
    throw error;
  }
}
