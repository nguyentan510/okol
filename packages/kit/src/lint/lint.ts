import { sanitize } from "./lexer.ts";

// Mã lỗi: LINT_CLOCK, LINT_RANDOM, LINT_NETWORK, LINT_IMPORT.
export type LintCode = "LINT_CLOCK" | "LINT_RANDOM" | "LINT_NETWORK" | "LINT_IMPORT";

export interface LintViolation {
  readonly code: LintCode;
  readonly line: number;
  readonly message: string;
}

export type LintMode = "kit" | "scene";

// Mã cảnh chỉ được import từ ba nơi này (docs/conventions.md mục 5.2).
export const SCENE_ALLOWED_IMPORTS: readonly string[] = ["@okol/kit", "react", "remotion"];

interface ApiRule {
  readonly code: LintCode;
  readonly pattern: RegExp;
  readonly message: string;
}

const API_RULES: readonly ApiRule[] = [
  { code: "LINT_CLOCK", pattern: /\bDate\s*\??\.\s*now\b/g, message: "Date.now là đồng hồ thật; dùng số khung từ useCurrentFrame" },
  { code: "LINT_CLOCK", pattern: /\bnew\s+Date\s*\(\s*\)/g, message: "new Date() không tham số là đồng hồ thật; dùng số khung từ useCurrentFrame" },
  { code: "LINT_CLOCK", pattern: /\bperformance\s*\??\.\s*now\b/g, message: "performance.now là đồng hồ thật; dùng số khung từ useCurrentFrame" },
  { code: "LINT_RANDOM", pattern: /\bMath\s*\??\.\s*random\b/g, message: "Math.random không có seed; dùng random(seed) của remotion" },
  { code: "LINT_RANDOM", pattern: /\bcrypto\s*\??\.\s*(?:randomUUID|getRandomValues)\b/g, message: "crypto ngẫu nhiên không có seed; dùng random(seed) của remotion" },
  // fetch bị bắt dưới mọi dạng: gọi trực tiếp, gán cho biến, hoặc qua đối tượng toàn cục.
  // Khoá đối tượng `{ fetch: ... }` không bị bắt vì không truy cập mạng.
  { code: "LINT_NETWORK", pattern: /(?<![.\w$])fetch\b(?!\s*:)/g, message: "fetch truy cập mạng; mọi tài nguyên phải nằm trong repo" },
  { code: "LINT_NETWORK", pattern: /\b(?:globalThis|window|self)\s*\??\.\s*fetch\b/g, message: "fetch truy cập mạng; mọi tài nguyên phải nằm trong repo" },
  { code: "LINT_NETWORK", pattern: /\b(?:XMLHttpRequest|WebSocket|EventSource)\b/g, message: "API mạng bị cấm trong mã dựng" },
  { code: "LINT_NETWORK", pattern: /\bsendBeacon\b/g, message: "sendBeacon truy cập mạng" },
];

// API cấm truy cập bằng dấu ngoặc vuông với khoá là chuỗi hằng: Math["random"], globalThis["fetch"].
// Chuỗi đã bị thay bằng dấu mốc nên đối chiếu nội dung qua `strings`.
const BRACKET_RULES: readonly { readonly object: string; readonly key: string; readonly code: LintCode; readonly message: string }[] = [
  { object: "Math", key: "random", code: "LINT_RANDOM", message: "Math.random không có seed; dùng random(seed) của remotion" },
  { object: "Date", key: "now", code: "LINT_CLOCK", message: "Date.now là đồng hồ thật; dùng số khung từ useCurrentFrame" },
  { object: "performance", key: "now", code: "LINT_CLOCK", message: "performance.now là đồng hồ thật; dùng số khung từ useCurrentFrame" },
  { object: "crypto", key: "randomUUID", code: "LINT_RANDOM", message: "crypto ngẫu nhiên không có seed; dùng random(seed) của remotion" },
  { object: "crypto", key: "getRandomValues", code: "LINT_RANDOM", message: "crypto ngẫu nhiên không có seed; dùng random(seed) của remotion" },
  { object: "globalThis", key: "fetch", code: "LINT_NETWORK", message: "fetch truy cập mạng; mọi tài nguyên phải nằm trong repo" },
  { object: "window", key: "fetch", code: "LINT_NETWORK", message: "fetch truy cập mạng; mọi tài nguyên phải nằm trong repo" },
  { object: "self", key: "fetch", code: "LINT_NETWORK", message: "fetch truy cập mạng; mọi tài nguyên phải nằm trong repo" },
];
const BRACKET_ACCESS = /\b(Math|Date|performance|crypto|globalThis|window|self)\s*(?:\?\.)?\s*\[\s*["'`]\u0001(\d+)\u0001["'`]\s*\]/g;

// ---- Bí danh: `const g = globalThis; g.fetch(...)`, `const D = Date; D.now()`, `const { random } = Math` ----
// Không có cây cú pháp: theo dõi phép gán `tên = <đối tượng cấm>` (kể cả `g.Date`, `g["Date"]`, ép kiểu `as`)
// và phép tách `{ khoá: tên } = <đối tượng cấm>` trên văn bản đã bỏ chuỗi, lặp tới khi hết bí danh mới.
// Không bắt: tham số hàm (`(g => g.fetch())(globalThis)`), khoá tính toán (`Math[k]`), Reflect, eval, tách lồng nhau.
const IDENT = "[A-Za-z_$][\\w$]*";
const TRACKED: ReadonlySet<string> = new Set(BRACKET_RULES.map((r) => r.object));
const GLOBAL_OBJECTS: ReadonlySet<string> = new Set(["globalThis", "window", "self"]);
const STR_KEY = `["'\`]\\u0001(\\d+)\\u0001["'\`]`;

interface Binding {
  readonly object: string;
  readonly key: string;
  readonly local: string | null;
  readonly index: number;
}

function parseProps(body: string, strings: readonly string[]): { key: string; local: string | null }[] {
  const props: { key: string; local: string | null }[] = [];
  for (const raw of body.split(",")) {
    const part = raw.trim().replace(/^\.\.\./, "");
    const m = new RegExp(`^(?:(${IDENT})|${STR_KEY})\\s*(?::\\s*(${IDENT}))?\\s*(?:=.*)?$`, "s").exec(part);
    if (m === null) continue;
    const key = m[1] ?? strings[Number(m[2])] ?? "";
    props.push({ key, local: m[3] ?? (m[1] !== undefined ? m[1] : null) });
  }
  return props;
}

function scanBindings(code: string, strings: readonly string[], aliases: ReadonlyMap<string, string>): Binding[] {
  const resolve = (name: string): string | undefined => (aliases.has(name) ? aliases.get(name) : TRACKED.has(name) ? name : undefined);
  const out: Binding[] = [];
  const destructure = new RegExp(`\\{([^{}]*)\\}\\s*(?::[^=;]*?)?=(?!=)\\s*\\(*\\s*(${IDENT})\\b(?!\\s*\\??\\.|\\s*\\[|\\s*\\()`, "g");
  for (const m of code.matchAll(destructure)) {
    const object = resolve(m[2] as string);
    if (object === undefined) continue;
    for (const { key, local } of parseProps(m[1] as string, strings)) out.push({ object, key, local, index: m.index });
  }
  return out;
}

function findAliases(code: string, strings: readonly string[]): Map<string, string> {
  const aliases = new Map<string, string>();
  const resolve = (name: string): string | undefined => (aliases.has(name) ? aliases.get(name) : TRACKED.has(name) ? name : undefined);
  const assign = new RegExp(
    `(?<![.\\w$])(${IDENT})\\s*(?::[^=;(){}]*?)?=(?!=)\\s*\\(*\\s*(${IDENT})` +
      `(?:\\s*\\??\\.\\s*(${IDENT})|\\s*\\[\\s*${STR_KEY}\\s*\\])?` +
      `(?:\\s+as\\s+[\\w$.]+(?:<[^<>;]*>)?)?\\s*\\)*\\s*(?=[;,\\n})]|$)`,
    "g",
  );
  for (let pass = 0; pass < 8; pass++) {
    const before = aliases.size;
    for (const m of code.matchAll(assign)) {
      const name = m[1] as string;
      let object = resolve(m[2] as string);
      if (object === undefined) continue;
      const member = m[3] ?? (m[4] === undefined ? undefined : strings[Number(m[4])]);
      if (member !== undefined) object = GLOBAL_OBJECTS.has(object) && TRACKED.has(member) ? member : undefined;
      if (object !== undefined && name !== object && !aliases.has(name)) aliases.set(name, object);
    }
    for (const b of scanBindings(code, strings, aliases)) {
      if (b.local !== null && GLOBAL_OBJECTS.has(b.object) && TRACKED.has(b.key) && !aliases.has(b.local) && b.local !== b.key) {
        aliases.set(b.local, b.key);
      }
    }
    if (aliases.size === before) break;
  }
  return aliases;
}

// Viết lại `g["Date"]` thành `g.Date` (g là đối tượng toàn cục hoặc bí danh của nó) để mẫu thường bắt tiếp.
function normalizeGlobalMembers(code: string, strings: readonly string[], aliases: ReadonlyMap<string, string>): string {
  const names = ["globalThis", "window", "self", ...[...aliases].filter(([, o]) => GLOBAL_OBJECTS.has(o)).map(([n]) => n)];
  const pattern = new RegExp(`(?<![.\\w$])(${names.map((n) => n.replace(/\$/g, "\\$")).join("|")})\\s*(?:\\?\\.)?\\s*\\[\\s*${STR_KEY}\\s*\\]`, "g");
  return code.replace(pattern, (whole, name: string, n: string) => {
    const key = strings[Number(n)] ?? "";
    return TRACKED.has(key) ? `${name}.${key}` : whole;
  });
}

const URL_SPECIFIER = /^(?:[a-z][a-z0-9+.-]*:)?\/\//i;
const URL_IN_CSS = /url\(\s*['"]?(?:https?:)?\/\//i;

function lineOf(code: string, index: number): number {
  let line = 1;
  for (let k = 0; k < index; k++) if (code[k] === "\n") line += 1;
  return line;
}

const MARK = "\u0001(\\d+)\u0001";

export function lintSource(source: string, mode: LintMode): LintViolation[] {
  const sanitized = sanitize(source);
  const strings = sanitized.strings;
  const aliases = findAliases(sanitized.code, strings);
  const code = normalizeGlobalMembers(sanitized.code, strings, aliases);
  const violations: LintViolation[] = [];
  const add = (v: LintCode, index: number, message: string): void => {
    violations.push({ code: v, line: lineOf(code, index), message });
  };

  for (const rule of API_RULES) {
    for (const match of code.matchAll(rule.pattern)) add(rule.code, match.index, rule.message);
  }

  for (const match of code.matchAll(BRACKET_ACCESS)) {
    const key = strings[Number(match[2])];
    const rule = BRACKET_RULES.find((r) => r.object === match[1] && r.key === key);
    if (rule !== undefined) add(rule.code, match.index, rule.message);
  }

  for (const [alias, object] of aliases) {
    const name = alias.replace(/\$/g, "\\$");
    for (const rule of BRACKET_RULES.filter((r) => r.object === object)) {
      const note = `${rule.message} (qua bí danh \`${alias}\`)`;
      for (const m of code.matchAll(new RegExp(`(?<![.\\w$])${name}\\s*\\??\\.\\s*${rule.key}\\b`, "g"))) add(rule.code, m.index, note);
      for (const m of code.matchAll(new RegExp(`(?<![.\\w$])${name}\\s*(?:\\?\\.)?\\s*\\[\\s*${STR_KEY}\\s*\\]`, "g"))) {
        if (strings[Number(m[1])] === rule.key) add(rule.code, m.index, note);
      }
    }
    if (object === "Date") {
      for (const m of code.matchAll(new RegExp(`\\bnew\\s+${name}\\s*\\(\\s*\\)`, "g"))) add("LINT_CLOCK", m.index, `new Date() không tham số là đồng hồ thật (qua bí danh \`${alias}\`)`);
    }
  }
  for (const b of scanBindings(code, strings, aliases)) {
    const rule = BRACKET_RULES.find((r) => r.object === b.object && r.key === b.key);
    if (rule !== undefined) add(rule.code, b.index, rule.message);
  }

  strings.forEach((text, n) => {
    if (URL_IN_CSS.test(text)) {
      const at = code.indexOf(`\u0001${String(n)}\u0001`);
      add("LINT_NETWORK", Math.max(at, 0), "url() trỏ ra ngoài repo; font và ảnh phải là file cục bộ");
    }
  });

  const specifiers: { readonly value: string; readonly index: number }[] = [];
  const specifierPatterns = [
    new RegExp(`\\bimport\\s+(?:[^;'"\`]*?\\s+from\\s+)?["']${MARK}["']`, "g"),
    new RegExp(`\\bexport\\s+[^;'"\`]*?\\s+from\\s+["']${MARK}["']`, "g"),
    new RegExp(`\\brequire\\s*\\(\\s*["']${MARK}["']`, "g"),
    new RegExp(`\\bimport\\s*\\(\\s*["']${MARK}["']`, "g"),
  ];
  for (const pattern of specifierPatterns) {
    for (const match of code.matchAll(pattern)) {
      const value = strings[Number(match[1])] ?? "";
      specifiers.push({ value, index: match.index });
    }
  }
  for (const { value, index } of specifiers) {
    if (URL_SPECIFIER.test(value)) {
      add("LINT_NETWORK", index, `import từ URL "${value}" truy cập mạng`);
    } else if (mode === "scene" && !SCENE_ALLOWED_IMPORTS.includes(value)) {
      add("LINT_IMPORT", index, `mã cảnh không được import "${value}"; chỉ được ${SCENE_ALLOWED_IMPORTS.join(", ")}`);
    }
  }
  if (mode === "scene") {
    // import() hoặc require() với đối số không phải chuỗi hằng không kiểm được.
    for (const match of code.matchAll(/\b(?:import|require)\s*\(\s*(?!["'])/g)) {
      add("LINT_IMPORT", match.index, "import() hoặc require() động trong mã cảnh không kiểm được");
    }
  }
  const seen = new Set<string>();
  return violations
    .filter((v) => {
      const id = `${v.code}:${String(v.line)}:${v.message}`;
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    })
    .sort((a, b) => a.line - b.line);
}
