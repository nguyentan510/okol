// pnpm check:owns -- --package WP-K0-05 --base <git ref> [--files a,b,c]
// Thoát 0: mọi file đổi nằm trong owns. Thoát 1: có vi phạm. Thoát 2: gọi sai hoặc lỗi môi trường.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { parse as parseYaml } from "yaml";
import { changedSince } from "./git.ts";
import { type ChangedFile, PACKAGE_ID_PATTERN, findViolations } from "./owns.ts";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

class UsageError extends Error {}

function readOwns(packageId: string): string[] {
  const file = path.join(REPO_ROOT, "build", "packages", `${packageId}.yaml`);
  if (!existsSync(file)) {
    throw new UsageError(`OWNS_PACKAGE_NOT_FOUND: không thấy file gói việc ${file}`);
  }
  const data: unknown = parseYaml(readFileSync(file, "utf8"));
  const owns = (data as { owns?: unknown } | null)?.owns;
  if (!Array.isArray(owns) || owns.length === 0 || !owns.every((entry) => typeof entry === "string")) {
    throw new UsageError(`OWNS_BAD_PACKAGE_FILE: ${file} thiếu danh sách owns gồm các chuỗi`);
  }
  return owns as string[];
}

function main(argv: string[]): number {
  // pnpm chuyển nguyên dấu "--" vào script; bỏ nó để hai cách gọi đều chạy.
  const args = argv[0] === "--" ? argv.slice(1) : argv;
  const { values } = parseArgs({
    args,
    options: {
      package: { type: "string" },
      base: { type: "string" },
      files: { type: "string", multiple: true },
    },
    strict: true,
    allowPositionals: false,
  });

  const packageId = values.package;
  if (packageId === undefined || !PACKAGE_ID_PATTERN.test(packageId)) {
    throw new UsageError("OWNS_BAD_ARGS: cần --package <id>, ví dụ --package WP-K0-05");
  }
  if (values.base === undefined && values.files === undefined) {
    throw new UsageError("OWNS_BAD_ARGS: cần --base <git ref> hoặc --files <a,b,c>");
  }

  const owns = readOwns(packageId);
  const changes: ChangedFile[] = [];
  if (values.base !== undefined) {
    changes.push(...changedSince(REPO_ROOT, values.base));
  }
  for (const list of values.files ?? []) {
    for (const file of list.split(",")) {
      if (file.trim() !== "") {
        changes.push({ path: file, status: "unknown" });
      }
    }
  }

  const violations = findViolations(packageId, owns, changes);
  if (violations.length > 0) {
    console.error(
      `OWNS_VIOLATION: ${violations.length} file đổi nằm ngoài owns của ${packageId} (${owns.join(", ")}):`,
    );
    for (const file of violations) {
      console.error(`  ${file}`);
    }
    return 1;
  }
  console.log(`Đạt: ${changes.length} file đổi đều nằm trong owns của ${packageId}.`);
  return 0;
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(error instanceof UsageError || /^OWNS_/.test(message) ? message : `OWNS_BAD_ARGS: ${message}`);
  process.exitCode = 2;
}
