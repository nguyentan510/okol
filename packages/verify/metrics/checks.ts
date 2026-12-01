// Tám dòng máy của bảng chấm (docs/design.md, "Chấm chất lượng"), mỗi dòng một hàm trả MetricResult.
// Hàm thuần: đọc file và mã thoát nằm ở cli.ts.
import type { BoardSegment, TimelineCue } from "@okol/contracts";
import type { BoxRow } from "../src/boxes.ts";
import { checkCueTimings, motionMetrics } from "../src/metrics.ts";
import type { ActorCue, CueTiming } from "../src/metrics.ts";
import { FPS, frameSpan, isVisible, moverFrames, result, rowsAt, runsOf } from "./lib.ts";
import type { MetricResult, Params } from "./lib.ts";

type Cue = Pick<TimelineCue, "beatId" | "wordIndex" | "frame">;

// Khung hình "tới" của diễn viên: khung bắt đầu một đoạn chuyển động (kể cả hiện ra từ độ mờ 0) gần mốc nhất.
// Diễn viên đã có sẵn từ đầu rồi mới được mốc gọi (ví dụ ly phóng to) vẫn đo được; nếu chỉ lấy khung hiện đầu tiên thì sai.
// Diễn viên không bao giờ chuyển động thì không có khung tới (lateBy null, tính là chưa giải được).
// Mốc ở khung đầu phân đoạn: vật đã hiện (có hộp, đủ độ mờ) ở khung đó được tính là đã tới ở khung đó, kể cả khi giữ yên sau đó
// (moverFrames chỉ xét từ khung đầu + 1 nên không tự thấy trường hợp này). Vật chưa hiện ở khung đầu thì vẫn theo khung bắt đầu chuyển động.
export function arrivalTimings(rows: readonly BoxRow[], cues: readonly Cue[], actorCues: readonly ActorCue[], params: Params): CueTiming[] {
  const movers = moverFrames(rows);
  const at = rowsAt(rows);
  const segmentFirst = rows.length === 0 ? null : frameSpan(rows).first;
  return actorCues.map((ref) => {
    const cue = cues.find((c) => c.beatId === ref.beatId && c.wordIndex === ref.wordIndex);
    if (cue !== undefined && cue.frame === segmentFirst && isVisible(at.get(ref.actor)?.get(cue.frame), params.visibleOpacity)) {
      return { actor: ref.actor, cueFrame: cue.frame, appearFrame: cue.frame, lateBy: 0 };
    }
    const onsets = runsOf(movers.get(ref.actor) ?? []).map((r) => r.first);
    const cueFrame = cue === undefined ? null : cue.frame;
    if (cueFrame === null || onsets.length === 0) return { actor: ref.actor, cueFrame, appearFrame: null, lateBy: null };
    const appearFrame = onsets.reduce((best, f) => (Math.abs(f - cueFrame) < Math.abs(best - cueFrame) ? f : best));
    return { actor: ref.actor, cueFrame, appearFrame, lateBy: appearFrame - cueFrame };
  });
}

// 1. Khớp lời: hình tới trong maxFramesFromCue khung quanh mốc ở shareOfCuesWithin mốc; không mốc nào tới muộn.
export function checkCue(
  rows: readonly BoxRow[],
  cues: readonly Cue[],
  actorCues: readonly ActorCue[],
  thresholds: { maxFramesFromCue: number; shareOfCuesWithin: number; lateAllowed: boolean },
  params: Params,
): MetricResult {
  const timings = arrivalTimings(rows, cues, actorCues, params);
  const verdict = checkCueTimings(timings, thresholds);
  const failures = [
    ...verdict.late.map((a) => `CUE_LATE: ${a} tới muộn so với mốc lời`),
    ...verdict.unresolved.map((a) => `CUE_UNRESOLVED: ${a} thiếu mốc lời hoặc không bao giờ hiện`),
  ];
  if (verdict.shareWithin < thresholds.shareOfCuesWithin) {
    failures.push(`CUE_SHARE: ${(verdict.shareWithin * 100).toFixed(1)}% mốc trong ${thresholds.maxFramesFromCue} khung, cần ${(thresholds.shareOfCuesWithin * 100).toFixed(1)}%`);
  }
  const lateBy = timings.flatMap((t) => (t.lateBy === null ? [] : [t.lateBy]));
  return result("cue", { cues: timings.length, shareWithin: verdict.shareWithin, worstLateFrames: lateBy.length === 0 ? null : Math.max(...lateBy) }, failures);
}

// Diễn viên bám mốc từ đầu beat (text null) suy từ bảng phác; mốc theo cụm chữ cần khai tay vì wordIndex do voice cấp.
export function actorCuesFromBoard(board: BoardSegment): ActorCue[] {
  return board.cueBindings.filter((b) => b.text === null).map((b) => ({ actor: b.actor, beatId: b.beatId, wordIndex: 0 }));
}

export interface StaggerGroup {
  readonly object: string;
  readonly parts: readonly string[];
}

// 2. So le: các bộ phận của một vật không cùng bắt đầu và cùng dừng.
export function checkStagger(rows: readonly BoxRow[], groups: readonly StaggerGroup[], params: Params): MetricResult {
  const movers = moverFrames(rows);
  const failures: string[] = [];
  let worst: number | null = null;
  for (const group of groups) {
    const starts: number[] = [];
    const stops: number[] = [];
    for (const part of group.parts) {
      const frames = movers.get(part) ?? [];
      if (frames.length === 0) continue;
      starts.push(frames[0] as number);
      stops.push(frames[frames.length - 1] as number);
    }
    if (starts.length < 2) continue;
    const startSpread = Math.max(...starts) - Math.min(...starts);
    const stopSpread = Math.max(...stops) - Math.min(...stops);
    const spread = Math.max(startSpread, stopSpread);
    worst = worst === null ? spread : Math.min(worst, spread);
    if (spread < params.staggerMinSpreadFrames) {
      failures.push(`STAGGER_TOGETHER: các bộ phận của ${group.object} bắt đầu cùng khung ${Math.min(...starts)} và dừng cùng khung ${Math.max(...stops)}`);
    }
  }
  return result("stagger", { groups: groups.length, minSpreadFrames: worst }, failures);
}

// 3. Nhịp: thời gian đứng yên dài nhất và số vật chuyển động cùng lúc.
export function checkRhythm(rows: readonly BoxRow[], thresholds: { maxIdleSeconds: number; maxSimultaneousMovers: number }): MetricResult {
  const m = motionMetrics(rows);
  const idleSeconds = m.longestIdleFrames / FPS;
  const failures: string[] = [];
  if (idleSeconds > thresholds.maxIdleSeconds) failures.push(`RHYTHM_IDLE: đứng yên ${m.longestIdleFrames} khung (${idleSeconds.toFixed(2)} giây), tối đa ${thresholds.maxIdleSeconds} giây`);
  if (m.maxSimultaneousMovers > thresholds.maxSimultaneousMovers) failures.push(`RHYTHM_MOVERS: ${m.maxSimultaneousMovers} vật chuyển động cùng lúc, tối đa ${thresholds.maxSimultaneousMovers}`);
  return result("rhythm", { frames: m.frames, longestIdleFrames: m.longestIdleFrames, longestIdleSeconds: Math.round(idleSeconds * 100) / 100, maxSimultaneousMovers: m.maxSimultaneousMovers }, failures);
}

function speedVector(a: BoxRow | undefined, b: BoxRow | undefined): number {
  if (a === undefined || b === undefined) return 0;
  return Math.hypot(b.x - a.x, b.y - a.y, b.w - a.w, b.h - a.h, (b.opacity - a.opacity) * 100);
}

// 4. Đường cong (một phần): đoạn chuyển động liên tục đủ dài mà vận tốc hằng là hỏng.
// Khung vật đang hiện ra (độ mờ dưới visibleOpacity) và khung đầu tiên vật có hộp không tính vào tốc độ của đoạn: khung hiện ra không có khung trước
// nên tốc độ tính 0 và kéo độ biến thiên lên khoảng 1, che chuyển động đều của vật vừa hiện ra (ADR 0021, phát hiện 1).
// Đoạn còn dưới curveMinRunFrames khung tính được thì không xét, như đoạn ngắn.
export function checkCurve(rows: readonly BoxRow[], params: Params): MetricResult {
  const movers = moverFrames(rows);
  const at = rowsAt(rows);
  const failures: string[] = [];
  let runsChecked = 0;
  let minVariation: number | null = null;
  for (const [actor, frames] of movers) {
    const lookup = at.get(actor) as Map<number, BoxRow>;
    for (const run of runsOf(frames)) {
      const length = run.last - run.first + 1;
      if (length < params.curveMinRunFrames) continue;
      const speeds: number[] = [];
      for (let f = run.first; f <= run.last; f++) {
        const prev = lookup.get(f - 1);
        const cur = lookup.get(f);
        if (prev === undefined || cur === undefined || cur.opacity < params.visibleOpacity) continue;
        speeds.push(speedVector(prev, cur));
      }
      if (speeds.length < params.curveMinRunFrames) continue;
      const mean = speeds.reduce((s, v) => s + v, 0) / speeds.length;
      const variation = mean === 0 ? 0 : (Math.max(...speeds) - Math.min(...speeds)) / mean;
      runsChecked += 1;
      minVariation = minVariation === null ? variation : Math.min(minVariation, variation);
      if (variation < params.curveMinSpeedVariation) failures.push(`CURVE_CONSTANT: ${actor} chuyển động đều ở khung ${run.first}–${run.last}`);
    }
  }
  return result("curve", { runsChecked, minSpeedVariation: minVariation === null ? null : Math.round(minVariation * 1000) / 1000 }, failures);
}

export interface SoundEvent {
  readonly frame: number;
  readonly label: string;
}

// 5. Tiếng theo hình (một phần): mỗi tiếng động trùng một mốc bắt đầu chuyển động trong maxFramesFromCue khung. Chưa kiểm tiếng có đúng loại.
export function checkSound(rows: readonly BoxRow[], events: readonly SoundEvent[], thresholds: { maxFramesFromCue: number; shareOfCuesWithin: number }): MetricResult {
  const onsets: number[] = [];
  for (const frames of moverFrames(rows).values()) for (const run of runsOf(frames)) onsets.push(run.first);
  const failures: string[] = [];
  let within = 0;
  for (const event of events) {
    const nearest = onsets.length === 0 ? null : onsets.reduce((best, f) => (Math.abs(f - event.frame) < Math.abs(best - event.frame) ? f : best));
    if (nearest !== null && Math.abs(nearest - event.frame) <= thresholds.maxFramesFromCue) within += 1;
    else failures.push(`SOUND_UNMATCHED: tiếng ${event.label} ở khung ${event.frame} không có chuyển động bắt đầu trong ${thresholds.maxFramesFromCue} khung`);
  }
  const share = events.length === 0 ? 1 : within / events.length;
  return result("sound", { events: events.length, shareWithin: share }, share >= thresholds.shareOfCuesWithin ? [] : failures);
}

export interface BeatWindow {
  readonly beatId: string;
  readonly first: number;
  // Khung đầu của beat kế hoặc khung cuối phân đoạn + 1.
  readonly end: number;
}

// Cửa sổ khung của từng beat suy từ mốc từ đầu beat (wordIndex 0) trong timeline.
export function beatWindows(cues: readonly Cue[], durationFrames: number): BeatWindow[] {
  const starts = cues.filter((c) => c.wordIndex === 0).sort((a, b) => a.frame - b.frame);
  return starts.map((c, i) => ({ beatId: c.beatId, first: c.frame, end: i + 1 < starts.length ? (starts[i + 1] as Cue).frame : durationFrames }));
}

// 6. Dẫn mắt: mỗi beat đúng một focus; vật tiêu điểm là vật đang động trong beat đó.
// leadFrames: kit cho phép hình tới sớm tới maxFramesFromCue khung trước mốc (useCue lead), nên cửa sổ beat mở sớm chừng đó.
export function checkFocus(rows: readonly BoxRow[], board: BoardSegment, windows: readonly BeatWindow[], leadFrames: number): MetricResult {
  const movers = moverFrames(rows);
  const at = rowsAt(rows);
  const span = frameSpan(rows);
  const failures: string[] = [];
  let moving = 0;
  for (const stage of board.stages) {
    const focus = stage.placements.filter((p) => p.role === "focus");
    if (focus.length !== 1) {
      failures.push(`FOCUS_COUNT: beat ${stage.beatId} có ${focus.length} tiêu điểm`);
      continue;
    }
    const window = windows.find((w) => w.beatId === stage.beatId);
    if (window === undefined) {
      failures.push(`FOCUS_NO_WINDOW: beat ${stage.beatId} không có mốc đầu beat trong timeline`);
      continue;
    }
    const actor = (focus[0] as { actor: string }).actor;
    // Beat mở đầu phân đoạn: diễn viên đã hiện ở khung đầu tiên là đã vào sân khấu; BoxProbe không thấy khung trước đó.
    const entersAtStart = window.first - leadFrames <= span.first && isVisible(at.get(actor)?.get(span.first), 0.01);
    if (entersAtStart || (movers.get(actor) ?? []).some((f) => f >= window.first - leadFrames && f < window.end - leadFrames)) moving += 1;
    else failures.push(`FOCUS_STILL: tiêu điểm ${actor} của beat ${stage.beatId} không chuyển động trong khung ${window.first - leadFrames}–${window.end - leadFrames - 1}`);
  }
  return result("focus", { beats: board.stages.length, focusMoving: moving }, failures);
}

// 7. Liên tục (lượng): tỷ lệ ranh giới cảnh có vật mang sang (cùng diễn viên hiện rõ ở hai khung kề ranh) hoặc có handoff khai báo.
// actors: diễn viên của bảng phác; phụ đề và vật không khai trong bảng không tính là vật mang sang.
export function checkCarry(rows: readonly BoxRow[], actors: readonly string[], sceneFrames: readonly number[], handoffBoundaries: readonly number[], thresholds: { minCarryRatio: number }, params: Params): MetricResult {
  const at = rowsAt(rows);
  const failures: string[] = [];
  let carried = 0;
  const boundaries = sceneFrames.length - 1;
  let cumulative = 0;
  for (let i = 0; i < boundaries; i++) {
    cumulative += sceneFrames[i] as number;
    const before = cumulative - 1;
    const hasCarry = actors.some((actor) => { const m = at.get(actor); return m !== undefined &&  isVisible(m.get(before), params.visibleOpacity) && isVisible(m.get(cumulative), params.visibleOpacity); });
    const hasHandoff = handoffBoundaries.includes(i);
    if (hasCarry || hasHandoff) carried += 1;
    else failures.push(`CARRY_NONE: ranh giới cảnh ${i + 1}→${i + 2} (khung ${cumulative}) không có vật mang sang và không khai handoff`);
  }
  const ratio = boundaries === 0 ? 1 : carried / boundaries;
  const ok = ratio >= thresholds.minCarryRatio;
  return result("carry", { boundaries, carried, ratio }, ok ? [] : [...failures, `CARRY_RATIO: ${(ratio * 100).toFixed(1)}% ranh giới liên tục, cần ${(thresholds.minCarryRatio * 100).toFixed(1)}%`]);
}

const normalize = (s: string): string => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();

export interface SpokenBeat {
  readonly id: string;
  readonly text: string;
  readonly say: string | null;
}

// 8. Chữ: chữ thiết kế ở lại đủ lâu so với số từ, và không trùng nguyên lời đọc.
export function checkText(rows: readonly BoxRow[], board: BoardSegment, beats: readonly SpokenBeat[], params: Params): MetricResult {
  const at = rowsAt(rows);
  const failures: string[] = [];
  let shortest: number | null = null;
  for (const item of board.designText) {
    const words = item.text.trim().split(/\s+/).length;
    const need = params.textBaseFrames + params.textFramesPerWord * words;
    const shown = [...(at.get(item.actor)?.values() ?? [])].filter((r) => isVisible(r, params.visibleOpacity)).length;
    shortest = shortest === null ? shown - need : Math.min(shortest, shown - need);
    if (shown < need) failures.push(`TEXT_SHORT: chữ ${item.id} hiện ${shown} khung, cần ít nhất ${need} cho ${words} từ`);
    const beat = beats.find((b) => b.id === item.beatId);
    const spoken = [beat?.text, beat?.say].flatMap((s) => (s === undefined || s === null ? [] : [normalize(s)]));
    if (spoken.includes(normalize(item.text))) failures.push(`TEXT_VERBATIM: chữ ${item.id} trùng nguyên lời đọc của beat ${item.beatId}`);
  }
  return result("text", { designTexts: board.designText.length, minSlackFrames: shortest }, failures);
}
