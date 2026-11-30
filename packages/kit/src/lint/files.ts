import { readFileSync } from "node:fs";
import { lintSource } from "./lint.ts";
import type { LintMode, LintViolation } from "./lint.ts";

export interface FileViolation extends LintViolation {
  readonly file: string;
}

export function lintFiles(files: readonly string[], mode: LintMode): FileViolation[] {
  return files.flatMap((file) =>
    lintSource(readFileSync(file, "utf8"), mode).map((violation) => ({ ...violation, file })),
  );
}
