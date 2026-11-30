import { z } from "zod";
import { defineContract } from "./contract.ts";
import { DeterminismSchema, SceneKindSchema } from "./enums.ts";
import {
  AssetPathSchema,
  BeatIdSchema,
  CODE_SCENE_ENTRY,
  GRAPH_SCENE_ENTRY,
  KebabIdSchema,
  SceneIdSchema,
  SegmentIdSchema,
  chapterOf,
} from "./ids.ts";

// props của cảnh mẫu là mảng phần tử có id, không phải object khoá động.
export const TemplatePropSchema = z.strictObject({
  id: z.string().regex(/^[a-z][a-zA-Z0-9]*$/),
  value: z.union([z.string(), z.number(), z.boolean()]).nullable(),
});

export const SceneTemplateSchema = z.strictObject({
  id: KebabIdSchema,
  props: z.array(TemplatePropSchema),
});

export const SegmentSceneSchema = z
  .strictObject({
    id: SceneIdSchema,
    kind: SceneKindSchema,
    determinism: DeterminismSchema,
    // Đường dẫn trong dự án: scenes/<phân đoạn>/sc<N>.tsx hoặc .graph.json; null với cảnh mẫu.
    entry: z.string().nullable(),
    // Chỉ có với cảnh mẫu.
    template: SceneTemplateSchema.nullable(),
  })
  .superRefine((scene, ctx) => {
    const issue = (path: string, message: string): void => {
      ctx.addIssue({ code: "custom", path: [path], message });
    };
    const sceneNumber = scene.id.slice(scene.id.lastIndexOf(".") + 1);
    const segmentId = scene.id.slice(0, scene.id.lastIndexOf("."));
    if (scene.kind === "template") {
      if (scene.template === null) issue("template", "CONTRACTS_SCENE_KIND: cảnh mẫu phải có template");
      if (scene.entry !== null) issue("entry", "CONTRACTS_SCENE_KIND: cảnh mẫu không có entry");
      return;
    }
    if (scene.template !== null) issue("template", "CONTRACTS_SCENE_KIND: chỉ cảnh mẫu có template");
    const expected =
      scene.kind === "code"
        ? `scenes/${segmentId}/${sceneNumber}.tsx`
        : `scenes/${segmentId}/${sceneNumber}.graph.json`;
    const pattern = scene.kind === "code" ? CODE_SCENE_ENTRY : GRAPH_SCENE_ENTRY;
    if (scene.entry === null || !pattern.test(scene.entry) || scene.entry !== expected) {
      issue("entry", `CONTRACTS_SCENE_ENTRY: entry của ${scene.id} phải là ${expected}`);
    }
  });

// Tư thế tĩnh chung với phân đoạn kề; định nghĩa tư thế nằm trong bảng phác.
export const SegmentHandoffSchema = z.strictObject({
  pose: KebabIdSchema,
});

// Đặc tả phân đoạn. Không có trường vân tay: mã tính vân tay và chỉ ghi vào file khoá.
export const SegmentSpecSchema = z
  .strictObject({
    id: SegmentIdSchema,
    beats: z.array(BeatIdSchema).min(1),
    tableau: z.string().min(1).nullable(),
    scenes: z.array(SegmentSceneSchema).min(1),
    // null chỉ ở phân đoạn đầu (handoffIn) và cuối phim (handoffOut).
    handoffIn: SegmentHandoffSchema.nullable(),
    handoffOut: SegmentHandoffSchema.nullable(),
    assets: z.array(AssetPathSchema),
  })
  .superRefine((spec, ctx) => {
    const issue = (path: (string | number)[], message: string): void => {
      ctx.addIssue({ code: "custom", path, message });
    };
    spec.beats.forEach((beat, i) => {
      if (chapterOf(beat) !== chapterOf(spec.id)) {
        issue(["beats", i], `CONTRACTS_CHAPTER_MISMATCH: beat ${beat} không thuộc chương của ${spec.id}`);
      }
    });
    if (new Set(spec.beats).size !== spec.beats.length) {
      issue(["beats"], "CONTRACTS_DUPLICATE_ID: beat bị trùng trong phân đoạn");
    }
    const sceneIds = new Set<string>();
    spec.scenes.forEach((scene, i) => {
      if (!scene.id.startsWith(`${spec.id}.`)) {
        issue(["scenes", i, "id"], `CONTRACTS_SCENE_SEGMENT: cảnh ${scene.id} không thuộc ${spec.id}`);
      }
      if (sceneIds.has(scene.id)) {
        issue(["scenes", i, "id"], `CONTRACTS_DUPLICATE_ID: cảnh ${scene.id} bị trùng`);
      }
      sceneIds.add(scene.id);
    });
    if (new Set(spec.assets).size !== spec.assets.length) {
      issue(["assets"], "CONTRACTS_DUPLICATE_ID: tài sản bị trùng");
    }
  });

export type TemplateProp = z.infer<typeof TemplatePropSchema>;
export type SceneTemplate = z.infer<typeof SceneTemplateSchema>;
export type SegmentScene = z.infer<typeof SegmentSceneSchema>;
export type SegmentHandoff = z.infer<typeof SegmentHandoffSchema>;
export type SegmentSpec = z.infer<typeof SegmentSpecSchema>;

export const SegmentSpecContract = defineContract({
  name: "segment.spec",
  version: "1.0",
  writer: "agent",
  artifact: true,
  schema: SegmentSpecSchema,
});
