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

function runGit(repoRoot: string, args: string[]): { ok: true; stdout: string } | { ok: false; stderr: string } {
  try {
    const stdout = execFileSync("git", args, { cwd: repoRoot, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return { ok: true, stdout };
  } catch (error) {
    return { ok: false, stderr: (error as { stderr?: string }).stderr?.trim() ?? String(error) };
  }
}

// Đọc một file đúng như nó nằm ở <ref>, không qua cây làm việc hay HEAD.
// Dùng cho file gói việc: owns phải lấy từ base, nếu không một nhánh có thể tự nới owns của mình.
// Trả null khi ref có thật nhưng file không có ở ref đó; ref không có thì ném OWNS_GIT_FAILED.
export function readFileAtRef(repoRoot: string, ref: string, file: string): string | null {
  if (ref === "" || ref.startsWith("-")) {
    throw new Error(`OWNS_BAD_ARGS: --base không hợp lệ: "${ref}"`);
  }
  const commit = runGit(repoRoot, ["rev-parse", "--verify", "--quiet", "--end-of-options", `${ref}^{commit}`]);
  if (!commit.ok) {
    throw new Error(`OWNS_GIT_FAILED: không tìm thấy commit "${ref}"${commit.stderr ? `: ${commit.stderr}` : ""}`);
  }
  const sha = commit.stdout.trim();
  const blob = `${sha}:${file}`;
  const type = runGit(repoRoot, ["cat-file", "-t", blob]);
  if (!type.ok || type.stdout.trim() !== "blob") {
    return null;
  }
  const content = runGit(repoRoot, ["cat-file", "blob", blob]);
  if (!content.ok) {
    throw new Error(`OWNS_GIT_FAILED: không đọc được ${file} ở "${ref}": ${content.stderr}`);
  }
  return content.stdout;
}
