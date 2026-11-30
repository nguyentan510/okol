// Lõi của `pnpm check:owns`, tách khỏi cli.ts để ca thử gọi được trên một repo git tạm.
// Mã thoát: 0 mọi file đổi nằm trong owns; 1 có vi phạm; 2 gọi sai hoặc lỗi môi trường.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { parse as parseYaml } from "yaml";
import { changedSince, readFileAtRef } from "./git.ts";
import { type ChangedFile, PACKAGE_ID_PATTERN, findViolations } from "./owns.ts";

export interface CheckResult {
  code: 0 | 1 | 2;
  stdout: string[];
  stderr: string[];
}

class UsageError extends Error {}

export function packageFilePath(packageId: string): string {
  return `build/packages/${packageId}.yaml`;
}

function parseOwns(source: string, label: string): string[] {
  let data: unknown;
  try {
    data = parseYaml(source);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new UsageError(`OWNS_BAD_PACKAGE_FILE: ${label} không phải YAML hợp lệ: ${detail}`);
  }
  const owns = (data as { owns?: unknown } | null)?.owns;
  if (!Array.isArray(owns) || owns.length === 0 || !owns.every((entry) => typeof entry === "string")) {
    throw new UsageError(`OWNS_BAD_PACKAGE_FILE: ${label} thiếu danh sách owns gồm các chuỗi`);
  }
  return owns as string[];
}

// Có --base: owns đọc từ file gói ở <base>, không bao giờ từ HEAD hay cây làm việc,
// để nhánh đang kiểm không tự nới được owns của mình.
// Chỉ có --files (kiểm thử nhanh cục bộ, không có base để đối chiếu): đọc từ cây làm việc.
function readOwns(repoRoot: string, packageId: string, base: string | undefined): string[] {
  const relative = packageFilePath(packageId);
  if (base !== undefined) {
    const source = readFileAtRef(repoRoot, base, relative);
    if (source === null) {
      throw new UsageError(
        `OWNS_PACKAGE_NOT_ON_BASE: không thấy ${relative} trên "${base}"; ` +
          "file gói phải được gộp vào base trước khi kiểm, owns không được đọc từ nhánh đang kiểm",
      );
    }
    return parseOwns(source, `${base}:${relative}`);
  }
  const file = path.join(repoRoot, relative);
  if (!existsSync(file)) {
    throw new UsageError(`OWNS_PACKAGE_NOT_FOUND: không thấy file gói việc ${file}`);
  }
  return parseOwns(readFileSync(file, "utf8"), file);
}

function check(argv: readonly string[], repoRoot: string): CheckResult {
  // pnpm chuyển nguyên dấu "--" vào script; bỏ nó để hai cách gọi đều chạy.
  const args = argv[0] === "--" ? argv.slice(1) : [...argv];
  const { values } = parseArgs({
    args,
    options: {
      package: { type: "string" },
      base: { type: "string" },
      files: { type: "string", multiple: true },
      local: { type: "boolean" },
    },
    strict: true,
    allowPositionals: false,
  });

  const packageId = values.package;
  if (packageId === undefined || !PACKAGE_ID_PATTERN.test(packageId)) {
    throw new UsageError("OWNS_BAD_ARGS: cần --package <id>, ví dụ --package WP-K0-05");
  }
  // Thiếu --base mà vẫn thoát 0 là lỗ hổng: owns sẽ đọc từ nhánh đang kiểm. Nên --base là bắt buộc,
  // trừ khi người gọi nói rõ --local (chế độ thử tại máy, chỉ đi cùng --files).
  if (values.base === undefined) {
    if (values.local !== true) {
      throw new UsageError(
        "OWNS_BAD_ARGS: thiếu --base <git ref>; không có base thì owns không đọc được từ nguồn tin cậy. " +
          "Chỉ khi thử tại máy mới dùng --local --files <a,b,c>",
      );
    }
    if (values.files === undefined) {
      throw new UsageError("OWNS_BAD_ARGS: --local cần --files <a,b,c>");
    }
  } else if (values.local === true) {
    throw new UsageError("OWNS_BAD_ARGS: --local và --base không đi cùng nhau");
  }

  const owns = readOwns(repoRoot, packageId, values.base);
  const changes: ChangedFile[] = [];
  if (values.base !== undefined) {
    changes.push(...changedSince(repoRoot, values.base));
  }
  for (const list of values.files ?? []) {
    for (const file of list.split(",")) {
      if (file.trim() !== "") {
        changes.push({ path: file, status: "unknown" });
      }
    }
  }

  const source = values.base === undefined ? "cây làm việc" : values.base;
  const violations = findViolations(packageId, owns, changes);
  if (violations.length > 0) {
    return {
      code: 1,
      stdout: [],
      stderr: [
        `OWNS_VIOLATION: ${violations.length} file đổi nằm ngoài owns của ${packageId} ` +
          `(owns đọc từ ${source}: ${owns.join(", ")}):`,
        ...violations.map((file) => `  ${file}`),
      ],
    };
  }
  return {
    code: 0,
    stdout: [`Đạt: ${changes.length} file đổi đều nằm trong owns của ${packageId} (owns đọc từ ${source}).`],
    stderr: [],
  };
}

export function runCheck(argv: readonly string[], repoRoot: string): CheckResult {
  try {
    return check(argv, repoRoot);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const line = error instanceof UsageError || /^OWNS_/.test(message) ? message : `OWNS_BAD_ARGS: ${message}`;
    return { code: 2, stdout: [], stderr: [line] };
  }
}
