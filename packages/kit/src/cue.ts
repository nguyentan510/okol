import type { TimelineCue } from "@okol/contracts";

export type Cue = Pick<TimelineCue, "beatId" | "wordIndex" | "frame">;

// Khung (từ đầu phân đoạn) của mốc lời; null khi timeline không có mốc đó.
export function resolveCueFrame(
  cues: readonly Cue[],
  beatId: string,
  wordIndex: number,
): number | null {
  const found = cues.find((cue) => cue.beatId === beatId && cue.wordIndex === wordIndex);
  return found === undefined ? null : found.frame;
}

export interface CueState {
  // Khung đã tới mốc (đã trừ lead) hay chưa.
  readonly reached: boolean;
  // Số khung kể từ lúc tới mốc; âm khi chưa tới.
  readonly framesSince: number;
  // Khung tới mốc sau khi trừ lead và kẹp về 0; null khi không có mốc.
  readonly arrivalFrame: number | null;
}

// Hình được tới sớm, không được tới muộn: lead nguyên dương dời khung tới lên trước mốc lời.
export function cueState(
  currentFrame: number,
  cueFrame: number | null,
  lead: number,
): CueState {
  if (!Number.isInteger(lead) || lead < 0) {
    throw new RangeError(`KIT_CUE_LEAD: lead phải là số khung nguyên không âm, nhận ${String(lead)}`);
  }
  if (cueFrame === null) {
    return { reached: false, framesSince: Number.NEGATIVE_INFINITY, arrivalFrame: null };
  }
  const arrivalFrame = Math.max(0, cueFrame - lead);
  return {
    reached: currentFrame >= arrivalFrame,
    framesSince: currentFrame - arrivalFrame,
    arrivalFrame,
  };
}

// Tiến độ 0–1 của một chuyển động dài durationFrames khung bắt đầu từ khung tới mốc.
export function cueProgress(framesSince: number, durationFrames: number): number {
  if (!Number.isInteger(durationFrames) || durationFrames < 1) {
    throw new RangeError(`KIT_CUE_DURATION: durationFrames phải là số nguyên từ 1, nhận ${String(durationFrames)}`);
  }
  return Math.min(1, Math.max(0, framesSince / durationFrames));
}
