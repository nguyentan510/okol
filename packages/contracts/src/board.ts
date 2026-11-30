import { z } from "zod";
import { defineContract } from "./contract.ts";
import { StageRoleSchema, ZoneSchema } from "./enums.ts";
import { BeatIdSchema, KebabIdSchema, SegmentIdSchema, chapterOf } from "./ids.ts";

// Diễn viên của bảng phác: vật có tên, dùng lại qua các stage trong phân đoạn.
export const BoardActorSchema = z.strictObject({
  id: KebabIdSchema,
  // Vật này là gì, một câu.
  label: z.string().min(1),
});

// Tư thế tĩnh có tên của một diễn viên. Tư thế handoff giữa hai phân đoạn dùng cùng mã.
export const BoardPoseSchema = z.strictObject({
  id: KebabIdSchema,
  actor: KebabIdSchema,
  description: z.string().min(1),
});

export const BoardPlacementSchema = z.strictObject({
  actor: KebabIdSchema,
  zone: ZoneSchema,
  role: StageRoleSchema,
});

// Một stage ứng với một beat: ai là tiêu điểm, ai lùi, ai ở vùng nào.
export const BoardStageSchema = z.strictObject({
  beatId: BeatIdSchema,
  placements: z.array(BoardPlacementSchema).min(1),
});

// Chữ thiết kế: chữ là một phần của hình, khác phụ đề và khác lời đọc.
export const BoardDesignTextSchema = z.strictObject({
  id: KebabIdSchema,
  // Diễn viên mang chữ này.
  actor: KebabIdSchema,
  beatId: BeatIdSchema,
  text: z.string().min(1),
});

// Gắn diễn viên với mốc lời. Cùng cách viết với CueRef của @okol/voice: cụm chữ hiện trong phụ đề của beat.
export const BoardCueBindingSchema = z.strictObject({
  id: KebabIdSchema,
  actor: KebabIdSchema,
  beatId: BeatIdSchema,
  // Cụm chữ hiện; null nghĩa là từ đầu tiên của beat (mốc lời này luôn có trong timeline).
  text: z.string().min(1).nullable(),
  // Lần xuất hiện thứ mấy (từ 1) của cụm; bắt buộc khi cụm xuất hiện nhiều hơn một lần.
  occurrence: z.int().min(1).nullable(),
  // Tư thế diễn viên đạt tới tại mốc lời này; phải là tư thế của chính diễn viên.
  pose: KebabIdSchema.nullable(),
});

export const BoardHandoffSchema = z.strictObject({
  pose: KebabIdSchema,
});

// Bảng phác của một phân đoạn. Không có trường vân tay.
export const BoardSegmentSchema = z
  .strictObject({
    segment: SegmentIdSchema,
    tableau: z.string().min(1),
    actors: z.array(BoardActorSchema).min(1),
    poses: z.array(BoardPoseSchema),
    stages: z.array(BoardStageSchema).min(1),
    designText: z.array(BoardDesignTextSchema),
    // null chỉ ở phân đoạn đầu (handoffIn) và cuối phim (handoffOut), như segment.spec.
    handoffIn: BoardHandoffSchema.nullable(),
    handoffOut: BoardHandoffSchema.nullable(),
    cueBindings: z.array(BoardCueBindingSchema),
  })
  .superRefine((board, ctx) => {
    const issue = (path: (string | number)[], message: string): void => {
      ctx.addIssue({ code: "custom", path, message });
    };
    const actors = new Set<string>();
    board.actors.forEach((actor, i) => {
      if (actors.has(actor.id)) issue(["actors", i, "id"], `CONTRACTS_DUPLICATE_ID: diễn viên ${actor.id} bị trùng`);
      actors.add(actor.id);
    });
    const poseActor = new Map<string, string>();
    board.poses.forEach((pose, i) => {
      if (poseActor.has(pose.id)) issue(["poses", i, "id"], `CONTRACTS_DUPLICATE_ID: tư thế ${pose.id} bị trùng`);
      poseActor.set(pose.id, pose.actor);
      if (!actors.has(pose.actor)) {
        issue(["poses", i, "actor"], `CONTRACTS_UNKNOWN_REF: diễn viên ${pose.actor} của tư thế ${pose.id} không có trong actors`);
      }
    });
    const beats = new Set<string>();
    board.stages.forEach((stage, si) => {
      const at = ["stages", si];
      if (beats.has(stage.beatId)) issue([...at, "beatId"], `CONTRACTS_DUPLICATE_ID: stage của beat ${stage.beatId} bị trùng`);
      beats.add(stage.beatId);
      if (chapterOf(stage.beatId) !== chapterOf(board.segment)) {
        issue([...at, "beatId"], `CONTRACTS_CHAPTER_MISMATCH: beat ${stage.beatId} không thuộc chương của ${board.segment}`);
      }
      const placed = new Set<string>();
      stage.placements.forEach((placement, pi) => {
        if (!actors.has(placement.actor)) {
          issue([...at, "placements", pi, "actor"], `CONTRACTS_UNKNOWN_REF: diễn viên ${placement.actor} không có trong actors`);
        }
        if (placed.has(placement.actor)) {
          issue([...at, "placements", pi, "actor"], `CONTRACTS_DUPLICATE_ID: diễn viên ${placement.actor} đặt hai lần trong stage ${stage.beatId}`);
        }
        placed.add(placement.actor);
      });
      const focus = stage.placements.filter((placement) => placement.role === "focus").length;
      if (focus !== 1) {
        issue([...at, "placements"], `CONTRACTS_BOARD_FOCUS: stage ${stage.beatId} có ${focus} tiêu điểm, phải có đúng một`);
      }
    });
    const textIds = new Set<string>();
    board.designText.forEach((text, i) => {
      const at = ["designText", i];
      if (textIds.has(text.id)) issue([...at, "id"], `CONTRACTS_DUPLICATE_ID: chữ thiết kế ${text.id} bị trùng`);
      textIds.add(text.id);
      if (!actors.has(text.actor)) issue([...at, "actor"], `CONTRACTS_UNKNOWN_REF: diễn viên ${text.actor} không có trong actors`);
      if (!beats.has(text.beatId)) issue([...at, "beatId"], `CONTRACTS_UNKNOWN_REF: beat ${text.beatId} không có stage`);
    });
    const bindingIds = new Set<string>();
    board.cueBindings.forEach((binding, i) => {
      const at = ["cueBindings", i];
      if (bindingIds.has(binding.id)) issue([...at, "id"], `CONTRACTS_DUPLICATE_ID: mốc gắn ${binding.id} bị trùng`);
      bindingIds.add(binding.id);
      if (!actors.has(binding.actor)) issue([...at, "actor"], `CONTRACTS_UNKNOWN_REF: diễn viên ${binding.actor} không có trong actors`);
      if (!beats.has(binding.beatId)) issue([...at, "beatId"], `CONTRACTS_UNKNOWN_REF: beat ${binding.beatId} không có stage`);
      if (binding.text === null && binding.occurrence !== null) {
        issue([...at, "occurrence"], "CONTRACTS_BOARD_CUE: occurrence chỉ có nghĩa khi có text");
      }
      if (binding.pose !== null && poseActor.get(binding.pose) !== binding.actor) {
        issue([...at, "pose"], `CONTRACTS_UNKNOWN_REF: ${binding.pose} không phải tư thế của diễn viên ${binding.actor}`);
      }
    });
    for (const key of ["handoffIn", "handoffOut"] as const) {
      const handoff = board[key];
      if (handoff !== null && !poseActor.has(handoff.pose)) {
        issue([key, "pose"], `CONTRACTS_UNKNOWN_REF: tư thế ${handoff.pose} của ${key} không có trong poses`);
      }
    }
  });

export type BoardActor = z.infer<typeof BoardActorSchema>;
export type BoardPose = z.infer<typeof BoardPoseSchema>;
export type BoardPlacement = z.infer<typeof BoardPlacementSchema>;
export type BoardStage = z.infer<typeof BoardStageSchema>;
export type BoardDesignText = z.infer<typeof BoardDesignTextSchema>;
export type BoardCueBinding = z.infer<typeof BoardCueBindingSchema>;
export type BoardHandoff = z.infer<typeof BoardHandoffSchema>;
export type BoardSegment = z.infer<typeof BoardSegmentSchema>;

export const BoardSegmentContract = defineContract({
  name: "board.segment",
  version: "1.0",
  writer: "agent",
  artifact: true,
  schema: BoardSegmentSchema,
});

// Mốc lời mà buildVoice cần xuất, suy từ các mốc gắn (cùng dạng CueRef của @okol/voice).
export type BoardCueRef = { beatId: string; text: string; occurrence?: number };

export function boardCueRefs(board: BoardSegment): BoardCueRef[] {
  return board.cueBindings.flatMap((binding) =>
    binding.text === null
      ? []
      : [{ beatId: binding.beatId, text: binding.text, ...(binding.occurrence === null ? {} : { occurrence: binding.occurrence }) }],
  );
}
