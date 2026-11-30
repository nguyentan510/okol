// Kiểm SVG minh hoạ (WP-K1-04, ADR 0018). Không phụ thuộc thư viện ngoài.
// Quy tắc đọc ở docs/adr/0018-*. Mỗi lỗi có mã VERIFY_ART_*.
import fs from "node:fs";
import path from "node:path";

export type ArtIssue = { code: string; file: string; message: string };

const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SVG_NS = "http://www.w3.org/2000/svg";
// Phần tử không được có: chữ, nhúng ngoài, bitmap, mã.
const FORBIDDEN_TEXT = new Set(["text", "tspan", "textpath", "foreignobject", "font", "font-face", "glyph"]);
const FORBIDDEN_OTHER = new Set(["image", "script", "iframe", "audio", "video", "object", "embed"]);

type Tag = { name: string; attrs: Map<string, string>; line: number };

// Bộ tách XML tối giản: đủ để bắt thẻ lệch, thuộc tính hỏng, nhiều gốc.
function parseXml(src: string): { tags: Tag[]; texts: string[]; error: string | null } {
  const tags: Tag[] = [];
  const texts: string[] = [];
  const stack: string[] = [];
  let roots = 0;
  let i = 0;
  const lineAt = (pos: number) => src.slice(0, pos).split("\n").length;
  const fail = (msg: string, pos: number) => ({ tags, texts, error: `${msg} (dòng ${lineAt(pos)})` });
  while (i < src.length) {
    const lt = src.indexOf("<", i);
    const chunk = src.slice(i, lt === -1 ? src.length : lt);
    if (chunk.trim() !== "") {
      if (stack.length === 0) return fail("nội dung ngoài phần tử gốc", i);
      texts.push(chunk);
    }
    if (lt === -1) break;
    if (src.startsWith("<!--", lt)) {
      const end = src.indexOf("-->", lt + 4);
      if (end === -1) return fail("chú thích không đóng", lt);
      i = end + 3;
      continue;
    }
    if (src.startsWith("<?", lt)) {
      const end = src.indexOf("?>", lt);
      if (end === -1) return fail("chỉ thị xử lý không đóng", lt);
      i = end + 2;
      continue;
    }
    if (src.startsWith("<![CDATA[", lt)) {
      const end = src.indexOf("]]>", lt);
      if (end === -1) return fail("CDATA không đóng", lt);
      texts.push(src.slice(lt + 9, end));
      i = end + 3;
      continue;
    }
    if (src.startsWith("<!", lt)) {
      const end = src.indexOf(">", lt);
      if (end === -1) return fail("khai báo không đóng", lt);
      i = end + 1;
      continue;
    }
    // Tìm dấu > đóng thẻ, bỏ qua > trong giá trị thuộc tính có nháy.
    let j = lt + 1;
    let quote: string | null = null;
    while (j < src.length) {
      const c = src[j];
      if (quote) {
        if (c === quote) quote = null;
      } else if (c === '"' || c === "'") quote = c;
      else if (c === ">") break;
      j++;
    }
    if (j >= src.length) return fail("thẻ không đóng", lt);
    const body = src.slice(lt + 1, j);
    i = j + 1;
    if (body.startsWith("/")) {
      const name = body.slice(1).trim();
      if (stack.pop() !== name) return fail(`thẻ đóng </${name}> không khớp`, lt);
      continue;
    }
    const selfClose = body.endsWith("/");
    const inner = selfClose ? body.slice(0, -1) : body;
    const m = /^([A-Za-z_][\w:.-]*)((?:\s+[A-Za-z_][\w:.-]*\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*$/.exec(inner);
    if (!m) return fail("thẻ hoặc thuộc tính sai cú pháp", lt);
    const attrs = new Map<string, string>();
    for (const a of (m[2] ?? "").matchAll(/([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      const key = a[1] as string;
      if (attrs.has(key)) return fail(`thuộc tính ${key} lặp`, lt);
      attrs.set(key, a[2] ?? a[3] ?? "");
    }
    if (stack.length === 0) roots++;
    if (roots > 1) return fail("nhiều hơn một phần tử gốc", lt);
    tags.push({ name: m[1] as string, attrs, line: lineAt(lt) });
    if (!selfClose) stack.push(m[1] as string);
  }
  if (stack.length > 0) return { tags, texts, error: `thẻ <${stack.at(-1)}> không đóng` };
  if (tags.length === 0) return { tags, texts, error: "không có phần tử nào" };
  return { tags, texts, error: null };
}

export type SvgInfo = { ids: string[]; issues: ArtIssue[] };

export function checkSvg(file: string, src: string): SvgInfo {
  const issues: ArtIssue[] = [];
  const add = (code: string, message: string) => issues.push({ code, file, message });
  const { tags, texts, error } = parseXml(src);
  if (error) {
    add("VERIFY_ART_INVALID_XML", error);
    return { ids: [], issues };
  }
  const root = tags[0] as Tag;
  if (root.name !== "svg") add("VERIFY_ART_NOT_SVG", `phần tử gốc là <${root.name}>, cần <svg>`);
  else {
    if (root.attrs.get("xmlns") !== SVG_NS) add("VERIFY_ART_NO_NAMESPACE", `thiếu xmlns="${SVG_NS}" ở <svg>`);
    if (!root.attrs.has("viewBox")) add("VERIFY_ART_NO_VIEWBOX", "thiếu viewBox ở <svg>");
  }
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const t of tags) {
    const lname = t.name.toLowerCase();
    if (FORBIDDEN_TEXT.has(lname)) add("VERIFY_ART_TEXT_ELEMENT", `dòng ${t.line}: phần tử <${t.name}> chứa chữ, không được có`);
    if (FORBIDDEN_OTHER.has(lname)) add("VERIFY_ART_FORBIDDEN_ELEMENT", `dòng ${t.line}: phần tử <${t.name}> không được có`);
    for (const [k, v] of t.attrs) {
      if (/^(xlink:)?href$/.test(k) && !v.startsWith("#")) add("VERIFY_ART_EXTERNAL_REF", `dòng ${t.line}: ${k}="${v}" trỏ ra ngoài file`);
      if (k === "xmlns" || k.startsWith("xmlns:")) continue;
      if (/^on/i.test(k)) add("VERIFY_ART_FORBIDDEN_ELEMENT", `dòng ${t.line}: thuộc tính sự kiện ${k}`);
      if (/https?:\/\/|\/\/[\w.-]+\.\w/.test(v)) add("VERIFY_ART_EXTERNAL_REF", `dòng ${t.line}: ${k} có địa chỉ ngoài`);
      if (/url\(\s*['"]?(?!#)/i.test(v)) add("VERIFY_ART_EXTERNAL_REF", `dòng ${t.line}: ${k} có url() không trỏ vào #id trong file`);
      if (/data:/i.test(v)) add("VERIFY_ART_EXTERNAL_REF", `dòng ${t.line}: ${k} có data: URI`);
      if (k === "font-family" || k === "font" || /font-family|@font-face/.test(v)) add("VERIFY_ART_FONT", `dòng ${t.line}: dùng font (${k})`);
    }
    const id = t.attrs.get("id");
    if (id !== undefined) {
      if (!KEBAB.test(id)) add("VERIFY_ART_BAD_ID", `dòng ${t.line}: id "${id}" không phải kebab-case`);
      if (seen.has(id)) add("VERIFY_ART_DUPLICATE_ID", `dòng ${t.line}: id "${id}" lặp`);
      seen.add(id);
      ids.push(id);
    }
  }
  for (const body of texts) {
    if (/@import|@font-face|font-family/.test(body)) add("VERIFY_ART_FONT", "khối <style> dùng font hoặc @import");
    if (/url\(\s*['"]?(?!#)/i.test(body) || /https?:\/\//.test(body)) add("VERIFY_ART_EXTERNAL_REF", "khối <style> trỏ ra ngoài file");
  }
  return { ids, issues };
}

export type PartsManifest = { actors: { id: string; parts: string[] }[] };

type Board = { actors: { id: string }[]; designText?: { actor: string }[] };

// Diễn viên cần minh hoạ = diễn viên của bảng phác trừ diễn viên chữ thiết kế (có mục trong designText).
export function requiredActors(boards: Board[]): string[] {
  const out: string[] = [];
  for (const b of boards) {
    const textActors = new Set((b.designText ?? []).map((d) => d.actor));
    for (const a of b.actors) if (!textActors.has(a.id) && !out.includes(a.id)) out.push(a.id);
  }
  return out;
}

// Mỗi diễn viên cần file art/<id>.svg có phần tử id=<id> và các bộ phận khai trong manifest.
export function checkCoverage(
  required: string[],
  manifest: PartsManifest,
  files: Map<string, SvgInfo>,
  artDir: string,
): ArtIssue[] {
  const issues: ArtIssue[] = [];
  const partsOf = new Map(manifest.actors.map((a) => [a.id, a.parts]));
  for (const actor of required) {
    const file = path.join(artDir, `${actor}.svg`);
    const info = files.get(`${actor}.svg`);
    if (!info) {
      issues.push({ code: "VERIFY_ART_MISSING_ACTOR", file, message: `thiếu file minh hoạ cho diễn viên "${actor}"` });
      continue;
    }
    if (!info.ids.includes(actor)) issues.push({ code: "VERIFY_ART_MISSING_PART", file, message: `thiếu phần tử id="${actor}"` });
    const parts = partsOf.get(actor);
    if (!parts) {
      issues.push({ code: "VERIFY_ART_NO_MANIFEST", file, message: `diễn viên "${actor}" chưa khai bộ phận trong manifest` });
      continue;
    }
    for (const p of parts) if (!info.ids.includes(p)) issues.push({ code: "VERIFY_ART_MISSING_PART", file, message: `thiếu bộ phận id="${p}"` });
  }
  for (const a of manifest.actors) {
    if (!required.includes(a.id)) issues.push({ code: "VERIFY_ART_UNKNOWN_ACTOR", file: "manifest", message: `manifest có "${a.id}" không thuộc bảng phác` });
  }
  return issues;
}

export function checkProject(repoRoot: string, project: string, manifestPath: string): { issues: ArtIssue[]; checked: number } {
  const boardDir = path.join(repoRoot, "projects", project, "board");
  const artDir = path.join(repoRoot, "projects", project, "art");
  const boards: Board[] = fs
    .readdirSync(boardDir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => JSON.parse(fs.readFileSync(path.join(boardDir, f), "utf8")) as Board);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as PartsManifest;
  const files = new Map<string, SvgInfo>();
  const issues: ArtIssue[] = [];
  const names = fs.existsSync(artDir) ? fs.readdirSync(artDir).filter((f) => f.endsWith(".svg")).sort() : [];
  for (const f of names) {
    const info = checkSvg(path.join(artDir, f), fs.readFileSync(path.join(artDir, f), "utf8"));
    files.set(f, info);
    issues.push(...info.issues);
  }
  issues.push(...checkCoverage(requiredActors(boards), manifest, files, artDir));
  return { issues, checked: names.length };
}
