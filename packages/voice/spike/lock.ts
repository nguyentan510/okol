// Khoá máy dùng chung với bench: cùng file bench/.lock (kiểu O_EXCL, nội dung giống bench/src/lock.ts),
// nên phép đo giọng không chồng lên phép đo dựng hình. File khoá không vào git (bench/.gitignore).
import { closeSync, openSync, readFileSync, rmSync, writeSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const LOCK_FILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../bench/.lock");

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

export function acquireLock(label: string): () => void {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const fd = openSync(LOCK_FILE, "wx");
      writeSync(fd, `${JSON.stringify({ pid: process.pid, label, since: new Date().toISOString() })}\n`);
      closeSync(fd);
      let released = false;
      const release = (): void => {
        if (released) return;
        released = true;
        rmSync(LOCK_FILE, { force: true });
      };
      process.once("exit", release);
      return release;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      let holder: { pid?: number; label?: string } = {};
      try {
        holder = JSON.parse(readFileSync(LOCK_FILE, "utf8")) as { pid?: number; label?: string };
      } catch {
        throw new Error(`BENCH_LOCKED: ${LOCK_FILE} đang được tạo bởi tiến trình khác`);
      }
      if (typeof holder.pid === "number" && alive(holder.pid)) {
        throw new Error(`BENCH_LOCKED: khoá máy do pid ${holder.pid} (${holder.label ?? "?"}) giữ; hai lần đo không được chồng nhau`);
      }
      rmSync(LOCK_FILE, { force: true });
    }
  }
  throw new Error("BENCH_LOCKED: không lấy được khoá sau khi thu hồi khoá cũ");
}
