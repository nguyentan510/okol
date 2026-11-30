import { z } from "zod";
import { defineContract } from "./contract.ts";
import { FPS, FrameCountSchema, FrameSchema, SAMPLE_RATE, SAMPLES_PER_FRAME } from "./frames.ts";
import {
  BeatIdSchema,
  ProjectIdSchema,
  SegmentIdSchema,
  TAKE_AUDIO_PATH,
  TakeIdSchema,
  chapterOf,
} from "./ids.ts";

// Một take: một câu, một file âm thanh đã đệm lặng tới bội nguyên của khung.
export const TimelineTakeSchema = z.strictObject({
  id: TakeIdSchema,
  beatId: BeatIdSchema,
  file: z.string().regex(TAKE_AUDIO_PATH),
  // Tính từ đầu phân đoạn.
  startFrame: FrameSchema,
  durationFrames: FrameCountSchema,
  samples: z.int().min(SAMPLES_PER_FRAME),
});

// Mốc lời: từ thứ wordIndex của beat được đọc ở khung frame, tính từ đầu phân đoạn.
export const TimelineCueSchema = z.strictObject({
  beatId: BeatIdSchema,
  wordIndex: z.int().min(0),
  frame: FrameSchema,
});

export const TimelineSegmentSchema = z.strictObject({
  id: SegmentIdSchema,
  // Tính từ đầu phim.
  startFrame: FrameSchema,
  durationFrames: FrameCountSchema,
  takes: z.array(TimelineTakeSchema).min(1),
  cues: z.array(TimelineCueSchema),
});

export const TimelineSchema = z
  .strictObject({
    project: ProjectIdSchema,
    fps: z.literal(FPS),
    sampleRate: z.literal(SAMPLE_RATE),
    durationFrames: FrameCountSchema,
    segments: z.array(TimelineSegmentSchema).min(1),
  })
  .superRefine((timeline, ctx) => {
    const issue = (path: (string | number)[], message: string): void => {
      ctx.addIssue({ code: "custom", path, message });
    };
    let expectedStart = 0;
    const segmentIds = new Set<string>();
    const takeIds = new Set<string>();
    timeline.segments.forEach((segment, si) => {
      const at = ["segments", si];
      if (segmentIds.has(segment.id)) issue([...at, "id"], `CONTRACTS_DUPLICATE_ID: phân đoạn ${segment.id} bị trùng`);
      segmentIds.add(segment.id);
      if (segment.startFrame !== expectedStart) {
        issue(
          [...at, "startFrame"],
          `CONTRACTS_TIMELINE_GAP: ${segment.id} phải bắt đầu ở khung ${expectedStart}, không phải ${segment.startFrame}`,
        );
      }
      expectedStart = segment.startFrame + segment.durationFrames;
      let takeEnd = 0;
      segment.takes.forEach((take, ti) => {
        const tat = [...at, "takes", ti];
        if (takeIds.has(take.id)) issue([...tat, "id"], `CONTRACTS_DUPLICATE_ID: take ${take.id} bị trùng`);
        takeIds.add(take.id);
        if (take.file !== `audio/${take.id}.wav`) {
          issue([...tat, "file"], `CONTRACTS_TAKE_FILE: file của ${take.id} phải là audio/${take.id}.wav`);
        }
        if (chapterOf(take.beatId) !== chapterOf(segment.id)) {
          issue([...tat, "beatId"], `CONTRACTS_CHAPTER_MISMATCH: beat ${take.beatId} không thuộc chương của ${segment.id}`);
        }
        if (take.samples !== take.durationFrames * SAMPLES_PER_FRAME) {
          issue(
            [...tat, "samples"],
            `CONTRACTS_TAKE_SAMPLES: ${take.id} có ${take.samples} mẫu, phải bằng ${take.durationFrames} khung × ${SAMPLES_PER_FRAME}`,
          );
        }
        if (take.startFrame < takeEnd) {
          issue([...tat, "startFrame"], `CONTRACTS_TAKE_OVERLAP: ${take.id} chồng lên take trước`);
        }
        takeEnd = take.startFrame + take.durationFrames;
      });
      if (takeEnd > segment.durationFrames) {
        issue([...at, "takes"], `CONTRACTS_TAKE_OVERFLOW: take vượt quá thời lượng ${segment.id}`);
      }
      segment.cues.forEach((cue, ci) => {
        if (cue.frame >= segment.durationFrames) {
          issue([...at, "cues", ci, "frame"], `CONTRACTS_CUE_OVERFLOW: mốc lời nằm ngoài ${segment.id}`);
        }
        if (!segment.takes.some((take) => take.beatId === cue.beatId)) {
          issue([...at, "cues", ci, "beatId"], `CONTRACTS_UNKNOWN_REF: beat ${cue.beatId} không có take trong ${segment.id}`);
        }
      });
    });
    if (timeline.durationFrames !== expectedStart) {
      issue(["durationFrames"], `CONTRACTS_TIMELINE_DURATION: tổng thời lượng phải là ${expectedStart} khung`);
    }
  });

export type TimelineTake = z.infer<typeof TimelineTakeSchema>;
export type TimelineCue = z.infer<typeof TimelineCueSchema>;
export type TimelineSegment = z.infer<typeof TimelineSegmentSchema>;
export type Timeline = z.infer<typeof TimelineSchema>;

export const TimelineContract = defineContract({
  name: "timeline",
  version: "1.0",
  writer: "code",
  artifact: true,
  schema: TimelineSchema,
});
