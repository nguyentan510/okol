import { execFileSync } from "node:child_process";
import { type ChangedFile, parseNameStatus } from "./owns.ts";

// Tập file gói việc đã đổi: so HEAD với điểm rẽ nhánh (merge-base) của <base> và HEAD.
// Ba chấm là bắt buộc: với hai chấm, commit mới trên <base> sau điểm rẽ sẽ bị tính
// nhầm là thay đổi của gói.
// --no-renames: một lần đổi tên hiện ra thành xoá ở đường dẫn cũ và thêm ở đường dẫn mới.
export function changedSince(repoRoot: string, base: string): ChangedFile[] {
  if (base === "" || base.startsWith("-")) {
    throw new Error(`OWNS_BAD_ARGS: --base không hợp lệ: "${base}"`);
  }
  try {
    const output = execFileSync(
      "git",
      ["diff", "--name-status", "--no-renames", "-z", `${base}...HEAD`, "--"],
      { cwd: repoRoot, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    );
    return parseNameStatus(output);
  } catch (error) {
    const detail = (error as { stderr?: string }).stderr?.trim() ?? String(error);
    throw new Error(`OWNS_GIT_FAILED: không lấy được diff so với "${base}": ${detail}`);
  }
}
