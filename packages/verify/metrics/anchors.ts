// Dòng người: khuôn so cặp và clip neo. Repo chỉ lưu link, mốc khung và hash; clip nằm ngoài repo (build/human.md, 30/11/2026).
import { MetricsError, readJson, result } from "./lib.ts";
import type { MetricResult } from "./lib.ts";

export const HUMAN_ROW_IDS = ["reason", "depth", "understand", "slide-test"] as const;
export const PAIR_OUTCOMES = ["win", "tie", "loss"] as const;
const HASH = /^[0-9a-f]{64}$/;
const LINK = /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/;

export interface Anchor {
  readonly id: string;
  readonly title: string;
  readonly link: string;
  // Mốc theo số khung nguyên ở 30 khung/giây, tính từ đầu clip tham chiếu; null là chưa đánh dấu.
  readonly startFrame: number | null;
  readonly endFrame: number | null;
  // sha256 của file đã tải, ghi khi chủ dự án tải; null là chưa tải.
  readonly contentHash: string | null;
}

export interface HumanRow {
  readonly id: string;
  readonly name: string;
  readonly question: string;
  readonly pairing: string;
  readonly anchors: readonly string[];
}

export interface PairsFile {
  readonly version: string;
  readonly rows: readonly HumanRow[];
  readonly anchors: readonly Anchor[];
}

export function checkAnchors(file: PairsFile, strict: boolean): MetricResult {
  const failures: string[] = [];
  const ids = new Set(file.anchors.map((a) => a.id));
  for (const id of HUMAN_ROW_IDS) if (!file.rows.some((r) => r.id === id)) failures.push(`ANCHORS_ROW_MISSING: thiếu dòng người ${id}`);
  for (const row of file.rows) {
    if (row.anchors.length === 0) failures.push(`ANCHORS_NONE: dòng ${row.id} không có clip neo`);
    for (const ref of row.anchors) if (!ids.has(ref)) failures.push(`ANCHORS_UNKNOWN: dòng ${row.id} trỏ tới neo ${ref} không có`);
  }
  let unmarked = 0;
  let unhashed = 0;
  for (const a of file.anchors) {
    if (!LINK.test(a.link)) failures.push(`ANCHORS_LINK: neo ${a.id} có link không đúng dạng`);
    const marks = [a.startFrame, a.endFrame];
    if (marks.some((m) => m !== null && (!Number.isInteger(m) || m < 0))) failures.push(`ANCHORS_MARK: mốc của neo ${a.id} phải là số khung nguyên không âm`);
    if (a.startFrame !== null && a.endFrame !== null && a.endFrame <= a.startFrame) failures.push(`ANCHORS_MARK: neo ${a.id} có mốc kết thúc không sau mốc bắt đầu`);
    if (a.contentHash !== null && !HASH.test(a.contentHash)) failures.push(`ANCHORS_HASH: neo ${a.id} có hash không phải sha256`);
    if (a.startFrame === null || a.endFrame === null) unmarked += 1;
    if (a.contentHash === null) unhashed += 1;
  }
  if (strict) {
    if (unmarked > 0) failures.push(`ANCHORS_UNMARKED: ${unmarked} neo chưa có mốc bắt đầu và kết thúc (cần người xem clip)`);
    if (unhashed > 0) failures.push(`ANCHORS_UNHASHED: ${unhashed} neo chưa có hash nội dung (cần tải clip ngoài repo)`);
  }
  return result("anchors", { rows: file.rows.length, anchors: file.anchors.length, unmarked, unhashed }, failures);
}

export function checkAnchorFile(path: string, strict: boolean): MetricResult {
  return checkAnchors(readJson<PairsFile>(path), strict);
}

export interface PairResultFile {
  readonly round: number;
  readonly clip: string;
  readonly results: readonly { readonly row: string; readonly anchor: string; readonly outcome: string | null }[];
}

// Kết quả một lượt so cặp: đạt khi mọi dòng thắng hoặc hoà. Còn dòng chưa chấm thì chưa kết luận được (mã 2).
export function checkPairResult(file: PairResultFile): MetricResult {
  const failures: string[] = [];
  let pending = 0;
  for (const r of file.results) {
    if (r.outcome === null) pending += 1;
    else if (!(PAIR_OUTCOMES as readonly string[]).includes(r.outcome)) failures.push(`PAIR_OUTCOME: dòng ${r.row} có kết quả ${r.outcome}, chỉ nhận win, tie, loss`);
    else if (r.outcome === "loss") failures.push(`PAIR_LOSS: dòng ${r.row} thua clip neo ${r.anchor}`);
  }
  for (const id of HUMAN_ROW_IDS) if (!file.results.some((r) => r.row === id)) failures.push(`PAIR_MISSING: thiếu dòng ${id}`);
  if (pending > 0 && failures.length === 0) throw new MetricsError("PAIR_PENDING", `${pending} dòng chưa được chủ dự án chấm`);
  return result("pair", { round: file.round, rows: file.results.length, pending }, failures);
}
