// node packages/verify/metrics/cli.ts <dòng> [cờ]
// Dòng máy: cue, stagger, rhythm, curve, sound, focus, carry, text. Thêm: determinism (so hai thư mục khung), anchors (kiểm khuôn so cặp).
// Thoát 0: đạt. Thoát 1: đo xong và hỏng. Thoát 2: gọi sai hoặc ngưỡng chưa chốt (null).
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BoardSegmentSchema, TimelineSchema } from "@okol/contracts";
import type { BoardSegment, Timeline } from "@okol/contracts";
import { compareHashes, compareRelaxed } from "../src/compare.ts";
import { actorCuesFromBoard, beatWindows, checkCarry, checkCue, checkCurve, checkFocus, checkRhythm, checkSound, checkStagger, checkText } from "./checks.ts";
import type { SoundEvent, SpokenBeat, StaggerGroup } from "./checks.ts";
import { checkAnchorFile, checkPairResult } from "./anchors.ts";
import { MetricsError, loadThresholds, paramsFrom, need, readBoxes, readJson, result } from "./lib.ts";
import type { MetricResult, Params } from "./lib.ts";
import type { ActorCue } from "../src/metrics.ts";

export const ROW_NAMES = ["cue", "stagger", "rhythm", "curve", "sound", "focus", "carry", "text", "determinism", "anchors", "pair"] as const;
export type RowName = (typeof ROW_NAMES)[number];

const GRID = { columns: 16, rows: 9 };

function parseFlags(args: readonly string[]): Map<string, string> {
  const flags = new Map<string, string>();
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i];
    const value = args[i + 1];
    if (key === undefined || !key.startsWith("--") || value === undefined) throw new MetricsError("METRICS_USAGE", `cờ sai gần "${key ?? ""}": dạng đúng là --tên giá-trị`);
    flags.set(key.slice(2), value);
  }
  return flags;
}

function required(flags: Map<string, string>, name: string): string {
  const value = flags.get(name);
  if (value === undefined) throw new MetricsError("METRICS_USAGE", `thiếu cờ --${name}`);
  return value;
}

function segmentOf(flags: Map<string, string>): { timeline: Timeline["segments"][number] } {
  const timeline = TimelineSchema.parse(readJson(required(flags, "timeline")));
  const id = required(flags, "segment");
  const found = timeline.segments.find((s) => s.id === id);
  if (found === undefined) throw new MetricsError("METRICS_USAGE", `timeline không có phân đoạn ${id}`);
  return { timeline: found };
}

export function runRow(row: string, args: readonly string[]): MetricResult {
  const flags = parseFlags(args);
  const thresholds = (): ReturnType<typeof loadThresholds> => loadThresholds(flags.get("thresholds"));
  const params = (): Params => paramsFrom(thresholds().motion);
  const board = (): BoardSegment => BoardSegmentSchema.parse(readJson(required(flags, "board")));
  switch (row) {
    case "cue": {
      const t = thresholds().cue;
      const { timeline } = segmentOf(flags);
      const actorCues = flags.has("actor-cues") ? readJson<ActorCue[]>(required(flags, "actor-cues")) : actorCuesFromBoard(board());
      return checkCue(readBoxes(required(flags, "boxes")), timeline.cues, actorCues, {
        maxFramesFromCue: need(t.maxFramesFromCue, "cue.maxFramesFromCue"),
        shareOfCuesWithin: need(t.shareOfCuesWithin, "cue.shareOfCuesWithin"),
        lateAllowed: need(t.lateAllowed, "cue.lateAllowed"),
      }, params());
    }
    case "stagger":
      return checkStagger(readBoxes(required(flags, "boxes")), readJson<StaggerGroup[]>(required(flags, "groups")), params());
    case "rhythm": {
      const t = thresholds().motion;
      return checkRhythm(readBoxes(required(flags, "boxes")), {
        maxIdleSeconds: need(t.maxIdleSeconds, "motion.maxIdleSeconds"),
        maxSimultaneousMovers: need(t.maxSimultaneousMovers, "motion.maxSimultaneousMovers"),
      });
    }
    case "curve":
      return checkCurve(readBoxes(required(flags, "boxes")), params());
    case "sound": {
      const t = thresholds().cue;
      return checkSound(readBoxes(required(flags, "boxes")), readJson<SoundEvent[]>(required(flags, "events")), {
        maxFramesFromCue: need(t.maxFramesFromCue, "cue.maxFramesFromCue"),
        shareOfCuesWithin: need(t.shareOfCuesWithin, "cue.shareOfCuesWithin"),
      });
    }
    case "focus": {
      const { timeline } = segmentOf(flags);
      return checkFocus(readBoxes(required(flags, "boxes")), board(), beatWindows(timeline.cues, timeline.durationFrames), need(thresholds().cue.maxFramesFromCue, "cue.maxFramesFromCue"));
    }
    case "carry": {
      const spec = readJson<{ scenes: { frames: number | null }[] }>(required(flags, "spec"));
      const { timeline } = segmentOf(flags);
      const sceneFrames = spec.scenes.length === 1 ? [timeline.durationFrames] : spec.scenes.map((s) => s.frames as number);
      const handoffs = (flags.get("handoffs") ?? "").split(",").filter((s) => s !== "").map(Number);
      return checkCarry(readBoxes(required(flags, "boxes")), board().actors.map((a) => a.id), sceneFrames, handoffs, { minCarryRatio: need(thresholds().motion.minCarryRatio, "motion.minCarryRatio") }, params());
    }
    case "text": {
      const script = readJson<{ chapters: { beats: SpokenBeat[] }[] }>(required(flags, "script"));
      return checkText(readBoxes(required(flags, "boxes")), board(), script.chapters.flatMap((c) => c.beats), params());
    }
    case "determinism": {
      const a = required(flags, "a");
      const b = required(flags, "b");
      const mode = required(flags, "mode");
      if (mode === "exact") {
        const cmp = compareHashes(a, b);
        return result("determinism", { mode, frames: cmp.frameCount, differing: cmp.differingFrames.length }, cmp.differingFrames.map((f) => `DETERMINISM_EXACT: khung ${f} khác hash`));
      }
      if (mode !== "relaxed") throw new MetricsError("METRICS_USAGE", "--mode phải là exact hoặc relaxed");
      const t = thresholds().determinism;
      const cmp = compareRelaxed(a, b, GRID, { minCellSsim: need(t.relaxedMinGridSsim, "determinism.relaxedMinGridSsim"), maxPixelDiff: need(t.relaxedMaxPixelDiff, "determinism.relaxedMaxPixelDiff") });
      const minSsim = Math.min(...cmp.diffs.map((d) => d.minCellSsim));
      const maxDiff = Math.max(...cmp.diffs.map((d) => d.maxPixelDiff));
      return result("determinism", { mode, frames: cmp.frameCount, minCellSsim: Math.round(minSsim * 10000) / 10000, maxPixelDiff: maxDiff }, cmp.failingFrames.map((f) => `DETERMINISM_RELAXED: khung ${f} vượt ngưỡng`));
    }
    case "anchors":
      return checkAnchorFile(flags.get("file") ?? path.join(path.dirname(fileURLToPath(import.meta.url)), "human", "pairs.json"), flags.get("strict") === "true");
    case "pair":
      return checkPairResult(readJson(required(flags, "file")));
    default:
      throw new MetricsError("METRICS_USAGE", `dòng không có: ${row}; có ${ROW_NAMES.join(", ")}`);
  }
}

export function main(argv: readonly string[]): number {
  try {
    const [row, ...rest] = argv;
    if (row === undefined) throw new MetricsError("METRICS_USAGE", `thiếu tên dòng (${ROW_NAMES.join(", ")})`);
    const r = runRow(row, rest);
    console.log(JSON.stringify(r, null, 2));
    for (const line of r.failures) console.error(line);
    return r.ok ? 0 : 1;
  } catch (error) {
    console.error(error instanceof MetricsError ? error.message : `METRICS_ERROR: ${error instanceof Error ? error.message : String(error)}`);
    return 2;
  }
}

if (process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
