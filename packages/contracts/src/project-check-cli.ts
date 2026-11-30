// Lệnh kiểm cả dự án: node packages/contracts/src/project-check-cli.ts --project <thư mục dự án>
// Đọc brief, script, board/, và nếu có thì segments/, timeline.json, project.lock.json; kiểm schema từng file rồi kiểm chéo (checkProject).
// Phần chưa có (dự án đang dựng dở) được báo "chưa có" và bỏ qua kiểm cần nó; không báo hỏng.
// Thoát 0: đạt. Thoát 1: có lỗi. Thoát 2: gọi sai hoặc thiếu brief/script/board.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BoardSegmentSchema } from "./board.ts";
import type { BoardSegment } from "./board.ts";
import { ProjectBriefSchema } from "./brief.ts";
import { LockSchema } from "./lock.ts";
import { checkProject } from "./project-check.ts";
import { ScriptSchema } from "./script.ts";
import { SegmentSpecSchema } from "./segment.ts";
import type { SegmentSpec } from "./segment.ts";
import { TimelineSchema } from "./timeline.ts";

export interface ProjectCheckReport {
  readonly project: string;
  readonly ok: boolean;
  // File hoặc thư mục chưa có trong dự án; không phải lỗi.
  readonly missing: readonly string[];
  readonly errors: readonly string[];
}

class UsageError extends Error {}

function readJson(dir: string, file: string): unknown {
  return JSON.parse(readFileSync(path.join(dir, file), "utf8"));
}

function jsonFiles(dir: string, sub: string): string[] {
  const full = path.join(dir, sub);
  return existsSync(full) ? readdirSync(full).filter((f) => f.endsWith(".json")).sort().map((f) => `${sub}/${f}`) : [];
}

export function checkProjectDir(dir: string): ProjectCheckReport {
  const errors: string[] = [];
  const missing: string[] = [];
  const parse = <T>(file: string, schema: { parse: (v: unknown) => T }): T | null => {
    try {
      return schema.parse(readJson(dir, file));
    } catch (error) {
      const issues = (error as { issues?: { path: PropertyKey[]; message: string }[] }).issues;
      if (issues === undefined) errors.push(`${file}: ${error instanceof Error ? error.message : String(error)}`);
      else for (const i of issues) errors.push(`${file}: ${i.path.map(String).join(".") || "(gốc)"}: ${i.message}`);
      return null;
    }
  };
  for (const required of ["brief.json", "script.json"]) {
    if (!existsSync(path.join(dir, required))) throw new UsageError(`thiếu ${required} trong ${dir}`);
  }
  const brief = parse("brief.json", ProjectBriefSchema);
  const script = parse("script.json", ScriptSchema);
  const boardFiles = jsonFiles(dir, "board");
  if (boardFiles.length === 0) throw new UsageError(`thiếu board/*.json trong ${dir}`);
  const boardsRaw = boardFiles.flatMap((f) => { const b = parse(f, BoardSegmentSchema); return b === null ? [] : [b]; });

  const segmentFiles = jsonFiles(dir, "segments");
  const specsRaw = segmentFiles.flatMap((f) => { const s = parse(f, SegmentSpecSchema); return s === null ? [] : [s]; });
  const timeline = existsSync(path.join(dir, "timeline.json")) ? parse("timeline.json", TimelineSchema) : (missing.push("timeline.json"), null);
  const lock = existsSync(path.join(dir, "project.lock.json")) ? parse("project.lock.json", LockSchema) : (missing.push("project.lock.json"), null);
  if (segmentFiles.length === 0) missing.push("segments/");

  if (brief !== null && script !== null && errors.length === 0) {
    const order = new Map(script.chapters.flatMap((c) => c.beats).map((b, i) => [b.id, i]));
    const firstBeat = (beats: readonly string[]): number => order.get(beats[0] ?? "") ?? Infinity;
    const boards: BoardSegment[] = [...boardsRaw].sort((a, b) => firstBeat(a.stages.map((s) => s.beatId)) - firstBeat(b.stages.map((s) => s.beatId)));
    // Chưa có đặc tả phân đoạn: dựng khung từ chính bảng phác (beat, hệ hình, handoff) để các kiểm chéo giữa kịch bản và bảng phác vẫn chạy.
    const segments: SegmentSpec[] = segmentFiles.length > 0
      ? [...specsRaw].sort((a, b) => firstBeat(a.beats) - firstBeat(b.beats))
      : boards.map((b) => ({
          id: b.segment,
          beats: b.stages.map((s) => s.beatId),
          tableau: b.tableau,
          scenes: [],
          handoffIn: b.handoffIn,
          handoffOut: b.handoffOut,
          assets: [],
        }) as unknown as SegmentSpec);
    for (const issue of checkProject({ brief, script, segments, boards, timeline, lock })) errors.push(`${issue.code}: ${issue.message}`);
  }
  return { project: path.basename(path.resolve(dir)), ok: errors.length === 0, missing, errors };
}

export function main(argv: readonly string[]): number {
  try {
    const args = argv[0] === "--" ? argv.slice(1) : argv;
    const dir = args[0] === "--project" ? args[1] : undefined;
    if (dir === undefined || args.length !== 2) throw new UsageError("dạng đúng: --project <thư mục dự án>");
    if (!existsSync(dir)) throw new UsageError(`không có thư mục ${dir}`);
    const report = checkProjectDir(dir);
    for (const m of report.missing) console.log(`chưa có: ${m}`);
    for (const e of report.errors) console.error(e);
    console.log(report.ok ? `project-check: OK (${report.project})` : `project-check: ${report.errors.length} lỗi (${report.project})`);
    return report.ok ? 0 : 1;
  } catch (error) {
    console.error(error instanceof UsageError ? `PROJECT_CHECK_USAGE: ${error.message}` : `PROJECT_CHECK_ERROR: ${error instanceof Error ? error.message : String(error)}`);
    return 2;
  }
}

if (process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
