import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { sha256Hex, StoreError } from "./canonical.ts";

export interface ClosureFile {
  // Đường dẫn tương đối trong dự án, dấu gạch chéo xuôi.
  path: string;
  sha256: string;
}

export interface ImportClosure {
  // Đúng các file mã mà các entry kéo vào (kể cả entry), sắp theo đường dẫn.
  files: ClosureFile[];
  // Tên các gói ngoài (react, remotion, @okol/kit...), sắp, không trùng.
  external: string[];
}

const CODE_EXTENSIONS = [".tsx", ".ts", ".jsx", ".js", ".mjs"];
const SCANNED = new Set(CODE_EXTENSIONS);

// Bỏ chú thích, giữ nguyên chuỗi. `inString[i]` cho biết ký tự i của `code` nằm trong một chuỗi,
// để "import" trong chuỗi hay trong chú thích không bị tính.
function stripComments(source: string): { code: string; inString: Uint8Array } {
  let code = "";
  const mask: number[] = [];
  const push = (text: string, flag: number): void => {
    code += text;
    for (let k = 0; k < text.length; k += 1) mask.push(flag);
  };
  let i = 0;
  while (i < source.length) {
    const c = source[i] as string;
    const next = source[i + 1];
    if (c === "/" && next === "/") {
      while (i < source.length && source[i] !== "\n") i += 1;
    } else if (c === "/" && next === "*") {
      i += 2;
      while (i < source.length && !(source[i] === "*" && source[i + 1] === "/")) i += 1;
      i += 2;
      push(" ", 0);
    } else if (c === '"' || c === "'" || c === "`") {
      let j = i + 1;
      while (j < source.length && source[j] !== c) {
        if (source[j] === "\\") j += 1;
        j += 1;
      }
      push(source.slice(i, j + 1), 1);
      i = j + 1;
    } else {
      push(c, 0);
      i += 1;
    }
  }
  return { code, inString: Uint8Array.from(mask) };
}

// Trả về mọi specifier chuỗi của import tĩnh, re-export, import() và require().
export function scanSpecifiers(source: string): string[] {
  const { code, inString } = stripComments(source);
  const found = new Set<string>();
  const patterns = [
    /\b(?:import|export)\b[^'"`;]*?\bfrom\s*["']([^"']+)["']/g,
    /\bimport\s*["']([^"']+)["']/g,
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
    /\brequire\s*\(\s*["']([^"']+)["']\s*\)/g,
  ];
  for (const pattern of patterns) {
    for (const match of code.matchAll(pattern)) {
      if (inString[match.index] === 1) continue;
      found.add(match[1] as string);
    }
  }
  return [...found];
}

function isFile(file: string): boolean {
  return existsSync(file) && statSync(file).isFile();
}

function candidates(base: string): string[] {
  const out = [base];
  const ext = path.extname(base);
  // NodeNext viết "./x.js" cho file x.ts hoặc x.tsx.
  if (ext === ".js" || ext === ".jsx" || ext === ".mjs") {
    const stem = base.slice(0, -ext.length);
    out.push(`${stem}.ts`, `${stem}.tsx`);
  }
  for (const e of CODE_EXTENSIONS) out.push(`${base}${e}`);
  for (const e of CODE_EXTENSIONS) out.push(path.join(base, `index${e}`));
  out.push(`${base}.json`);
  return out;
}

function toRelative(root: string, file: string): string {
  const relative = path.relative(root, file);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new StoreError("STORE_IMPORT_OUTSIDE_PROJECT", `${file} nằm ngoài thư mục dự án ${root}`);
  }
  return relative.split(path.sep).join("/");
}

// Bao đóng import của các file mã cảnh. entries là đường dẫn tương đối trong dự án.
export function collectImportClosure(projectDir: string, entries: readonly string[]): ImportClosure {
  const root = path.resolve(projectDir);
  const seen = new Map<string, string>();
  const external = new Set<string>();
  const queue: string[] = [];
  for (const entry of entries) {
    const abs = path.resolve(root, entry);
    if (!isFile(abs)) throw new StoreError("STORE_MISSING_INPUT", `thiếu file mã cảnh ${entry}`);
    queue.push(abs);
  }
  while (queue.length > 0) {
    const file = queue.pop() as string;
    const rel = toRelative(root, file);
    if (seen.has(rel)) continue;
    const bytes = readFileSync(file);
    seen.set(rel, sha256Hex(bytes));
    if (!SCANNED.has(path.extname(file))) continue;
    for (const specifier of scanSpecifiers(bytes.toString("utf8"))) {
      if (!specifier.startsWith(".")) {
        external.add(specifier.startsWith("@") ? specifier.split("/").slice(0, 2).join("/") : (specifier.split("/")[0] as string));
        continue;
      }
      const resolved = candidates(path.resolve(path.dirname(file), specifier)).find(isFile);
      if (resolved === undefined) {
        throw new StoreError("STORE_UNRESOLVED_IMPORT", `${rel} import "${specifier}" nhưng không tìm thấy file`);
      }
      queue.push(resolved);
    }
  }
  const files = [...seen.entries()]
    .map(([p, sha256]) => ({ path: p, sha256 }))
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  return { files, external: [...external].sort() };
}
