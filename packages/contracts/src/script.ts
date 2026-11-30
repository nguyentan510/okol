import { z } from "zod";
import { defineContract } from "./contract.ts";
import { EnergySchema, IntentSchema, VerdictSchema } from "./enums.ts";
import {
  BeatIdSchema,
  ChapterIdSchema,
  ClaimIdSchema,
  KebabIdSchema,
  ProjectIdSchema,
  SourceIdSchema,
  VoiceGroupIdSchema,
  chapterOf,
} from "./ids.ts";

// Bảng ánh xạ giữa chữ hiện và âm tiết đọc; do mã sinh.
export const BeatTokenSchema = z.strictObject({
  text: z.string().min(1),
  say: z.array(z.string().min(1)).min(1),
});

export const BeatVisualSchema = z.strictObject({
  // Bắt buộc có nội dung từ K1; v0 cho phép null.
  idea: z.string().min(1).nullable(),
  motif: KebabIdSchema.nullable(),
  onScreenText: z.array(z.string().min(1)),
});

export const ScriptBeatSchema = z
  .strictObject({
    id: BeatIdSchema,
    text: z.string().min(1),
    // null khi lời đọc trùng phụ đề.
    say: z.string().min(1).nullable(),
    tokens: z.array(BeatTokenSchema),
    intent: IntentSchema,
    energy: EnergySchema,
    visual: BeatVisualSchema,
    claimIds: z.array(ClaimIdSchema),
    voiceGroup: VoiceGroupIdSchema,
  })
  .superRefine((beat, ctx) => {
    if (chapterOf(beat.voiceGroup) !== chapterOf(beat.id)) {
      ctx.addIssue({
        code: "custom",
        path: ["voiceGroup"],
        message: `CONTRACTS_CHAPTER_MISMATCH: nhóm giọng ${beat.voiceGroup} không cùng chương với beat ${beat.id}`,
      });
    }
  });

export const ScriptClaimSchema = z.strictObject({
  id: ClaimIdSchema,
  text: z.string().min(1),
  sourceIds: z.array(SourceIdSchema),
  verdict: VerdictSchema,
});

export const ScriptChapterSchema = z.strictObject({
  id: ChapterIdSchema,
  title: z.string().min(1),
  beats: z.array(ScriptBeatSchema).min(1),
});

export const ScriptSchema = z
  .strictObject({
    project: ProjectIdSchema,
    chapters: z.array(ScriptChapterSchema).min(1),
    claims: z.array(ScriptClaimSchema),
  })
  .superRefine((script, ctx) => {
    const issue = (path: (string | number)[], message: string): void => {
      ctx.addIssue({ code: "custom", path, message });
    };
    const chapterIds = new Set<string>();
    const beatIds = new Set<string>();
    const claimIds = new Set(script.claims.map((claim) => claim.id));
    if (claimIds.size !== script.claims.length) {
      issue(["claims"], "CONTRACTS_DUPLICATE_ID: mã dữ kiện bị trùng");
    }
    // Nhóm giọng là các beat liền nhau: một nhóm đã đóng thì không được mở lại.
    const closedGroups = new Set<string>();
    let currentGroup: string | null = null;
    script.chapters.forEach((chapter, ci) => {
      if (chapterIds.has(chapter.id)) {
        issue(["chapters", ci, "id"], `CONTRACTS_DUPLICATE_ID: chương ${chapter.id} bị trùng`);
      }
      chapterIds.add(chapter.id);
      chapter.beats.forEach((beat, bi) => {
        const at = ["chapters", ci, "beats", bi];
        if (beatIds.has(beat.id)) {
          issue([...at, "id"], `CONTRACTS_DUPLICATE_ID: beat ${beat.id} bị trùng`);
        }
        beatIds.add(beat.id);
        if (chapterOf(beat.id) !== chapter.id) {
          issue([...at, "id"], `CONTRACTS_CHAPTER_MISMATCH: beat ${beat.id} nằm trong chương ${chapter.id}`);
        }
        if (beat.voiceGroup !== currentGroup) {
          if (closedGroups.has(beat.voiceGroup)) {
            issue(
              [...at, "voiceGroup"],
              `CONTRACTS_VOICE_GROUP_SPLIT: nhóm giọng ${beat.voiceGroup} không liền nhau`,
            );
          }
          if (currentGroup !== null) {
            closedGroups.add(currentGroup);
          }
          currentGroup = beat.voiceGroup;
        }
        beat.claimIds.forEach((claimId, k) => {
          if (!claimIds.has(claimId)) {
            issue([...at, "claimIds", k], `CONTRACTS_UNKNOWN_REF: dữ kiện ${claimId} không có trong claims`);
          }
        });
      });
    });
  });

export type BeatToken = z.infer<typeof BeatTokenSchema>;
export type BeatVisual = z.infer<typeof BeatVisualSchema>;
export type ScriptBeat = z.infer<typeof ScriptBeatSchema>;
export type ScriptClaim = z.infer<typeof ScriptClaimSchema>;
export type ScriptChapter = z.infer<typeof ScriptChapterSchema>;
export type Script = z.infer<typeof ScriptSchema>;

export const ScriptBeatContract = defineContract({
  name: "script.beat",
  version: "1.0",
  writer: "agent",
  artifact: true,
  schema: ScriptBeatSchema,
});

export const ScriptContract = defineContract({
  name: "script",
  version: "1.0",
  writer: "agent",
  artifact: true,
  schema: ScriptSchema,
});
