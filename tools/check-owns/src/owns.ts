// Luật "diff nằm trong owns" (docs/plan.md, mục "Đội xây dựng").
// File này chỉ chứa hàm thuần; đọc git và đọc đĩa nằm ở cli.ts.

export const PACKAGE_ID_PATTERN = /^WP-K\d+-(?:\d{2}|N\d+)$/;

// Thư mục hạ tầng thuộc về chủ của gốc repo. Mục owns "./ (gốc repo)" chỉ phủ
// file nằm ngay ở gốc cộng các thư mục liệt kê ở đây, không phủ thư mục con bất kỳ.
export const ROOT_OWNED_DIRS: readonly string[] = ["tools/"];

export const LOCKFILE = "pnpm-lock.yaml";

const ADR_FILE_PATTERN = /^docs\/adr\/\d{4}-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;

export type ChangeStatus = "added" | "modified" | "deleted" | "unknown";

export interface ChangedFile {
  path: string;
  status: ChangeStatus;
}

export type OwnsRule =
  | { kind: "root" }
  | { kind: "prefix"; prefix: string };

export function normalizePath(raw: string): string {
  return raw.trim().replaceAll("\\", "/").replace(/^(?:\.\/)+/, "");
}

// Một mục owns có thể kèm chú thích trong ngoặc, ví dụ "./ (gốc repo)".
export function parseOwnsEntry(entry: string): OwnsRule {
  const bare = normalizePath(entry.replace(/\s*\(.*\)\s*$/, ""));
  if (bare === "" || bare === ".") {
    return { kind: "root" };
  }
  if (bare.startsWith("/") || bare.split("/").includes("..")) {
    throw new Error(`OWNS_BAD_ENTRY: mục owns không hợp lệ: "${entry}"`);
  }
  return { kind: "prefix", prefix: bare };
}

function matchesRule(file: string, rule: OwnsRule): boolean {
  if (rule.kind === "root") {
    return !file.includes("/") || ROOT_OWNED_DIRS.some((dir) => file.startsWith(dir));
  }
  if (rule.prefix.endsWith("/")) {
    return file.startsWith(rule.prefix);
  }
  // Mục không có "/" cuối là một file hoặc một thư mục: khớp trọn tên,
  // để "bench" không nuốt "bench2/".
  return file === rule.prefix || file.startsWith(`${rule.prefix}/`);
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isAlwaysAllowed(packageId: string, change: ChangedFile): boolean {
  const id = escapeRegExp(packageId);
  if (change.path === `build/handoff/${packageId}.md`) {
    return true;
  }
  if (new RegExp(`^build/review/${id}(?:\\.r\\d+)?\\.md$`).test(change.path)) {
    return true;
  }
  // Chỉ việc THÊM một ADR là luôn được phép; sửa hay xoá ADR có sẵn thì không.
  if (ADR_FILE_PATTERN.test(change.path)) {
    return change.status === "added" || change.status === "unknown";
  }
  return false;
}

export function findViolations(
  packageId: string,
  owns: readonly string[],
  changes: readonly ChangedFile[],
): string[] {
  if (!PACKAGE_ID_PATTERN.test(packageId)) {
    throw new Error(`OWNS_BAD_PACKAGE_ID: id gói việc không hợp lệ: "${packageId}"`);
  }
  const rules = owns.map(parseOwnsEntry);
  const normalized: ChangedFile[] = changes.map((raw) => ({
    path: normalizePath(raw.path),
    status: raw.status,
  }));
  // Lockfile là file dẫn xuất: nó chỉ được đổi khi gói đổi một package.json mà gói sở hữu.
  const ownedManifestChanged = normalized.some(
    (change) =>
      (change.path === "package.json" || change.path.endsWith("/package.json")) &&
      rules.some((rule) => matchesRule(change.path, rule)),
  );
  const violations = new Set<string>();
  for (const change of normalized) {
    if (change.path === "") {
      continue;
    }
    const allowed =
      rules.some((rule) => matchesRule(change.path, rule)) ||
      isAlwaysAllowed(packageId, change) ||
      (change.path === LOCKFILE && ownedManifestChanged);
    if (!allowed) {
      violations.add(change.path);
    }
  }
  return [...violations].sort();
}

// Đọc đầu ra của `git diff --name-status --no-renames -z`: STATUS\0path\0...
export function parseNameStatus(output: string): ChangedFile[] {
  const fields = output.split("\0");
  const changes: ChangedFile[] = [];
  for (let index = 0; index + 1 < fields.length; index += 2) {
    const code = fields[index] ?? "";
    const file = fields[index + 1] ?? "";
    if (file === "") {
      continue;
    }
    const status: ChangeStatus =
      code === "A" ? "added" : code === "D" ? "deleted" : code === "M" ? "modified" : "unknown";
    changes.push({ path: file, status: code === "T" ? "modified" : status });
  }
  return changes;
}
