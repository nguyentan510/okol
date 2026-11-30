import { z } from "zod";
import { defineContract } from "./contract.ts";
import { FPS, SAMPLE_RATE } from "./frames.ts";

// Khớp cấu trúc okol.thresholds.json. Chủ dự án giữ file; null là chưa chốt.
const nullableInt = z.int().min(0).nullable();
const nullableNumber = z.number().nullable();
const nullableRatio = z.number().min(0).max(1).nullable();

export const ThresholdsSchema = z.strictObject({
  // Hằng vật lý của khung hình; quy tắc khung dựa vào chúng nên không được null.
  video: z.strictObject({
    width: z.literal(1920),
    height: z.literal(1080),
    fps: z.literal(FPS),
    audioSampleRate: z.literal(SAMPLE_RATE),
  }),
  build: z.strictObject({
    maxReturnsPerPackage: nullableInt,
    ownerScoringRoundsCap: nullableInt,
  }),
  cue: z.strictObject({
    maxFramesFromCue: nullableInt,
    shareOfCuesWithin: nullableRatio,
    lateAllowed: z.boolean().nullable(),
  }),
  concat: z.strictObject({
    maxFrameDrift: nullableInt,
  }),
  edit: z.strictObject({
    segmentsRerenderedPerBeatEdit: nullableInt,
    voiceGroupsRereadPerBeatEdit: nullableInt,
  }),
  audio: z.strictObject({
    targetLufs: nullableNumber,
    truePeakDbtp: nullableNumber,
    voiceOverMusicDb: nullableNumber,
  }),
  motion: z.strictObject({
    maxIdleSeconds: z.number().min(0).nullable(),
    maxSimultaneousMovers: nullableInt,
    minCarryRatio: nullableRatio,
    // Dòng So le: độ lệch tối thiểu (khung) giữa bộ phận bắt đầu sớm nhất và muộn nhất.
    staggerMinSpreadFrames: nullableInt,
    // Dòng Đường cong: đoạn chuyển động liên tục tối thiểu (khung) mới xét, và độ biến thiên tốc độ tối thiểu của đoạn đó.
    curveMinRunFrames: nullableInt,
    curveMinSpeedVariation: z.number().min(0).nullable(),
    // Dòng Chữ: số khung chữ thiết kế phải hiện tối thiểu = textBaseFrames + textFramesPerWord × số từ.
    textBaseFrames: nullableInt,
    textFramesPerWord: nullableInt,
  }),
  determinism: z.strictObject({
    relaxedMinGridSsim: nullableRatio,
    relaxedMaxPixelDiff: z.number().min(0).nullable(),
  }),
  downgrade: z.strictObject({
    milestoneMaxShare: nullableRatio,
    breakerMaxShare: nullableRatio,
  }),
  product: z.strictObject({
    maxReturnsPerSegment: nullableInt,
  }),
});

export type Thresholds = z.infer<typeof ThresholdsSchema>;

// Khoá ghi chú của người ở cấp gốc file ngưỡng ("_note"). Không thuộc hợp đồng
// vì không phải camelCase; bỏ đi trước khi kiểm.
export const THRESHOLDS_NOTE_KEY = "_note";

export function parseThresholdsFile(raw: unknown): Thresholds {
  if (raw !== null && typeof raw === "object" && !Array.isArray(raw) && THRESHOLDS_NOTE_KEY in raw) {
    const { [THRESHOLDS_NOTE_KEY]: note, ...rest } = raw as Record<string, unknown>;
    if (typeof note !== "string") {
      throw new Error(`CONTRACTS_THRESHOLDS_NOTE: "${THRESHOLDS_NOTE_KEY}" phải là chuỗi`);
    }
    return ThresholdsSchema.parse(rest);
  }
  return ThresholdsSchema.parse(raw);
}

export const ThresholdsContract = defineContract({
  name: "thresholds",
  version: "1.0",
  writer: "owner",
  artifact: false,
  schema: ThresholdsSchema,
});
