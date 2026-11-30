import type { TimelineCue } from "@okol/contracts";
import { groupByActor } from "./boxes.ts";
import type { BoxRow } from "./boxes.ts";

export interface MotionOptions {
  // Một hộp coi là chuyển động khi x, y, w, h đổi quá ngưỡng này (điểm ảnh) hoặc độ mờ đổi quá opacityEpsilon.
  readonly moveEpsilon?: number;
  readonly opacityEpsilon?: number;
}

export interface MotionMetrics {
  // Số khung đã xét (từ khung đầu tới khung cuối có trong boxes.jsonl).
  readonly frames: number;
  // Số khung liên tiếp dài nhất không diễn viên nào chuyển động.
  readonly longestIdleFrames: number;
  // Số diễn viên chuyển động cùng lúc, lớn nhất ở một khung.
  readonly maxSimultaneousMovers: number;
}

function changed(a: BoxRow | undefined, b: BoxRow | undefined, moveEps: number, opacityEps: number): boolean {
  if (a === undefined && b === undefined) return false;
  // Xuất hiện hoặc biến mất cũng là thay đổi của diễn viên.
  if (a === undefined || b === undefined) return true;
  return (
    Math.abs(a.x - b.x) > moveEps ||
    Math.abs(a.y - b.y) > moveEps ||
    Math.abs(a.w - b.w) > moveEps ||
    Math.abs(a.h - b.h) > moveEps ||
    Math.abs(a.opacity - b.opacity) > opacityEps
  );
}

export function motionMetrics(rows: readonly BoxRow[], options: MotionOptions = {}): MotionMetrics {
  if (rows.length === 0) return { frames: 0, longestIdleFrames: 0, maxSimultaneousMovers: 0 };
  const moveEps = options.moveEpsilon ?? 0.5;
  const opacityEps = options.opacityEpsilon ?? 0.02;
  const byActor = groupByActor(rows);
  const first = Math.min(...rows.map((r) => r.frame));
  const last = Math.max(...rows.map((r) => r.frame));
  const lookup = new Map<string, BoxRow>();
  for (const row of rows) lookup.set(`${row.actor}@${row.frame}`, row);
  let idle = 0;
  let longestIdle = 0;
  let maxMovers = 0;
  for (let frame = first + 1; frame <= last; frame++) {
    let movers = 0;
    for (const actor of byActor.keys()) {
      if (changed(lookup.get(`${actor}@${frame - 1}`), lookup.get(`${actor}@${frame}`), moveEps, opacityEps)) movers += 1;
    }
    maxMovers = Math.max(maxMovers, movers);
    idle = movers === 0 ? idle + 1 : 0;
    longestIdle = Math.max(longestIdle, idle);
  }
  return { frames: last - first + 1, longestIdleFrames: longestIdle, maxSimultaneousMovers: maxMovers };
}

// Diễn viên bám vào mốc lời nào: cảnh khai, kit không đoán.
export interface ActorCue {
  readonly actor: string;
  readonly beatId: string;
  readonly wordIndex: number;
}

export interface CueTiming {
  readonly actor: string;
  readonly cueFrame: number | null;
  // Khung đầu tiên diễn viên hiện rõ (độ mờ >= visibleOpacity); null nếu không bao giờ hiện.
  readonly appearFrame: number | null;
  // appearFrame trừ cueFrame: dương là tới muộn, âm là tới sớm.
  readonly lateBy: number | null;
}

export function cueTimings(
  rows: readonly BoxRow[],
  cues: readonly Pick<TimelineCue, "beatId" | "wordIndex" | "frame">[],
  actorCues: readonly ActorCue[],
  visibleOpacity = 0.5,
): CueTiming[] {
  const byActor = groupByActor(rows);
  return actorCues.map((ref) => {
    const cue = cues.find((c) => c.beatId === ref.beatId && c.wordIndex === ref.wordIndex);
    const appear = (byActor.get(ref.actor) ?? []).find((r) => r.opacity >= visibleOpacity && r.w > 0 && r.h > 0);
    const cueFrame = cue === undefined ? null : cue.frame;
    const appearFrame = appear === undefined ? null : appear.frame;
    return {
      actor: ref.actor,
      cueFrame,
      appearFrame,
      lateBy: cueFrame === null || appearFrame === null ? null : appearFrame - cueFrame,
    };
  });
}

export interface CueThresholds {
  readonly maxFramesFromCue: number;
  readonly shareOfCuesWithin: number;
  readonly lateAllowed: boolean;
}

export interface CueVerdict {
  readonly ok: boolean;
  readonly shareWithin: number;
  // Diễn viên tới muộn, hoặc thiếu mốc, hoặc không bao giờ hiện.
  readonly late: readonly string[];
  readonly unresolved: readonly string[];
}

// Khớp lời (docs/design.md, "Chấm chất lượng"): hình tới trong maxFramesFromCue khung quanh mốc ở shareOfCuesWithin mốc; không mốc nào tới muộn.
export function checkCueTimings(timings: readonly CueTiming[], thresholds: CueThresholds): CueVerdict {
  const unresolved = timings.filter((t) => t.lateBy === null).map((t) => t.actor);
  const late = timings.filter((t) => t.lateBy !== null && t.lateBy > 0).map((t) => t.actor);
  const within = timings.filter((t) => t.lateBy !== null && Math.abs(t.lateBy) <= thresholds.maxFramesFromCue).length;
  const shareWithin = timings.length === 0 ? 1 : within / timings.length;
  const ok = shareWithin >= thresholds.shareOfCuesWithin && unresolved.length === 0 && (thresholds.lateAllowed || late.length === 0);
  return { ok, shareWithin, late, unresolved };
}

export interface BoxDiscrepancy {
  readonly frame: number;
  readonly actor: string;
  readonly kind: "missing" | "extra" | "moved" | "opacity";
}

// So hai boxes.jsonl của cùng một cảnh: bắt chữ biến mất, vật thừa, vật lệch vị trí hoặc độ mờ.
export function diffBoxes(expected: readonly BoxRow[], actual: readonly BoxRow[], tolerance = 0.5): BoxDiscrepancy[] {
  const key = (r: BoxRow): string => `${r.frame}|${r.actor}`;
  const exp = new Map(expected.map((r) => [key(r), r]));
  const act = new Map(actual.map((r) => [key(r), r]));
  const out: BoxDiscrepancy[] = [];
  for (const [k, e] of exp) {
    const a = act.get(k);
    if (a === undefined) out.push({ frame: e.frame, actor: e.actor, kind: "missing" });
    else if (Math.abs(a.x - e.x) > tolerance || Math.abs(a.y - e.y) > tolerance || Math.abs(a.w - e.w) > tolerance || Math.abs(a.h - e.h) > tolerance) {
      out.push({ frame: e.frame, actor: e.actor, kind: "moved" });
    } else if (Math.abs(a.opacity - e.opacity) > 0.02) out.push({ frame: e.frame, actor: e.actor, kind: "opacity" });
  }
  for (const [k, a] of act) if (!exp.has(k)) out.push({ frame: a.frame, actor: a.actor, kind: "extra" });
  return out.sort((p, q) => p.frame - q.frame || p.actor.localeCompare(q.actor));
}
