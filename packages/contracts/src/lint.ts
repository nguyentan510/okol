// Lint hợp đồng: các mục [lint] của docs/conventions.md áp cho schema Zod.
import type { z } from "zod";
import type { Contract } from "./contract.ts";
import { CONTRACT_NAME, CONTRACT_VERSION } from "./ids.ts";

export interface LintIssue {
  contract: string;
  code: string;
  path: string;
  message: string;
}

export const CAMEL_CASE_KEY = /^[a-z][a-zA-Z0-9]*$/;
export const KEBAB_CASE_VALUE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// Tạo tác chỉ lưu thời gian bằng số khung (docs/conventions.md mục 1.4).
// Khớp hậu tố camelCase ("delayMs", "durationSeconds") hoặc cả khoá ("seconds"), không khớp "claims".
const WALL_TIME_KEY =
  /(?:Seconds?|Secs?|Ms|Millis|Milliseconds|Minutes?|Duration)$|^(?:seconds?|secs?|ms|millis|milliseconds|minutes?|duration)$/;
// Tạo tác do tác nhân viết không mang vân tay (docs/conventions.md mục 4).
const FINGERPRINT_KEY = /fingerprint|hash/i;

interface ZodDef {
  type: string;
  shape?: Record<string, z.ZodType>;
  catchall?: z.ZodType;
  element?: z.ZodType;
  innerType?: z.ZodType;
  options?: readonly z.ZodType[];
  entries?: Record<string, string | number>;
  values?: readonly unknown[];
  in?: z.ZodType;
  out?: z.ZodType;
}

function defOf(schema: z.ZodType): ZodDef {
  return (schema as unknown as { _zod: { def: ZodDef } })._zod.def;
}

const LEAF_TYPES = new Set(["string", "number", "int", "boolean", "null", "never"]);

export function lintContract(contract: Contract): LintIssue[] {
  const issues: LintIssue[] = [];
  const report = (code: string, path: string, message: string): void => {
    issues.push({ contract: contract.name, code, path, message });
  };

  if (!CONTRACT_NAME.test(contract.name)) {
    report("CONTRACTS_LINT_NAME", "", `tên hợp đồng "${contract.name}" không theo mẫu <miền>.<thứ>`);
  }
  if (!CONTRACT_VERSION.test(contract.version)) {
    report("CONTRACTS_LINT_VERSION", "", `phiên bản "${contract.version}" không theo mẫu <chính>.<phụ>`);
  }

  const checkStringValue = (value: unknown, path: string): void => {
    if (typeof value === "string" && !KEBAB_CASE_VALUE.test(value)) {
      report("CONTRACTS_LINT_ENUM", path, `giá trị enum "${value}" không phải kebab-case`);
    }
  };

  const walk = (schema: z.ZodType, path: string): void => {
    const def = defOf(schema);
    switch (def.type) {
      case "object": {
        const catchall = def.catchall === undefined ? undefined : defOf(def.catchall).type;
        if (catchall !== "never") {
          report("CONTRACTS_LINT_OPEN_OBJECT", path, "object phải là strictObject (không nhận khoá lạ)");
        }
        for (const [key, child] of Object.entries(def.shape ?? {})) {
          const childPath = path === "" ? key : `${path}.${key}`;
          if (!CAMEL_CASE_KEY.test(key)) {
            report("CONTRACTS_LINT_KEY", childPath, `khoá "${key}" không phải camelCase`);
          }
          if (contract.artifact && WALL_TIME_KEY.test(key)) {
            report("CONTRACTS_LINT_TIME_UNIT", childPath, `khoá "${key}" gợi ý thời gian không tính bằng khung`);
          }
          if (contract.writer === "agent" && FINGERPRINT_KEY.test(key)) {
            report("CONTRACTS_LINT_FINGERPRINT", childPath, `hợp đồng do tác nhân viết có khoá vân tay "${key}"`);
          }
          walk(child, childPath);
        }
        return;
      }
      case "array":
        walk(def.element as z.ZodType, `${path}[]`);
        return;
      case "nullable":
        walk(def.innerType as z.ZodType, path);
        return;
      case "union":
        (def.options ?? []).forEach((option, i) => walk(option, `${path}|${i}`));
        return;
      case "enum":
        for (const value of Object.values(def.entries ?? {})) checkStringValue(value, path);
        return;
      case "literal":
        for (const value of def.values ?? []) checkStringValue(value, path);
        return;
      case "optional":
      case "default":
      case "prefault":
        report("CONTRACTS_LINT_OPTIONAL", path, "trường tuỳ chọn phải viết thành kiểu cho phép null và nằm trong required");
        return;
      case "record":
      case "map":
        report("CONTRACTS_LINT_DYNAMIC_KEY", path, "không được có khoá động; dùng mảng phần tử có id");
        return;
      default:
        if (!LEAF_TYPES.has(def.type)) {
          report("CONTRACTS_LINT_UNSUPPORTED", path, `kiểu Zod "${def.type}" không được phép trong hợp đồng`);
        }
    }
  };

  walk(contract.schema, "");
  return issues;
}

export function lintContracts(contracts: readonly Contract[]): LintIssue[] {
  const issues = contracts.flatMap(lintContract);
  const seen = new Set<string>();
  for (const contract of contracts) {
    if (seen.has(contract.name)) {
      issues.push({ contract: contract.name, code: "CONTRACTS_LINT_DUPLICATE", path: "", message: "tên hợp đồng bị trùng" });
    }
    seen.add(contract.name);
  }
  return issues;
}
