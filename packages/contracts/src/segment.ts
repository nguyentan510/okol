import { z } from "zod";
import { defineContract } from "./contract.ts";
import { DeterminismSchema, SceneKindSchema, type SceneKind } from "./enums.ts";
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

const sceneV1Shape = {
  id: SceneIdSchema,
  kind: SceneKindSchema,
  determinism: DeterminismSchema,
  // Đường dẫn trong dự án: scenes/<phân đoạn>/sc<N>.tsx hoặc .graph.json; null với cảnh mẫu.
  entry: z.string().nullable(),
  // Chỉ có với cảnh mẫu.
  template: SceneTemplateSchema.nullable(),
};

function refineScene(
  scene: { id: string; kind: SceneKind; entry: string | null; template: SceneTemplate | null },
  ctx: z.RefinementCtx,
): void {
  {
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
  }
}

// Cảnh của đặc tả 1.0 (không có số khung); chỉ còn dùng cho hàm chuyển.
export const SegmentSceneV1Schema = z.strictObject(sceneV1Shape).superRefine(refineScene);

export const SegmentSceneSchema = z
  .strictObject({
    ...sceneV1Shape,
    // Số khung của cảnh, tính từ đầu cảnh; null chỉ khi phân đoạn có đúng một cảnh (cảnh dài bằng cả phân đoạn).
    frames: z.int().min(1).nullable(),
  })
  .superRefine(refineScene);

// Tư thế tĩnh chung với phân đoạn kề; định nghĩa tư thế nằm trong bảng phác.
export const SegmentHandoffSchema = z.strictObject({
  pose: KebabIdSchema,
});

const specShape = {
  id: SegmentIdSchema,
  beats: z.array(BeatIdSchema).min(1),
  tableau: z.string().min(1).nullable(),
  // null chỉ ở phân đoạn đầu (handoffIn) và cuối phim (handoffOut).
  handoffIn: SegmentHandoffSchema.nullable(),
  handoffOut: SegmentHandoffSchema.nullable(),
  assets: z.array(AssetPathSchema),
};

function refineSpec(
  spec: { id: string; beats: string[]; scenes: { id: string; frames?: number | null }[]; assets: string[] },
  ctx: z.RefinementCtx,
): void {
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
    if (scene.frames === null && spec.scenes.length > 1) {
      issue(["scenes", i, "frames"], `CONTRACTS_SCENE_FRAMES: phân đoạn ${spec.id} có ${spec.scenes.length} cảnh, cảnh ${scene.id} phải ghi số khung`);
    }
  });
  if (new Set(spec.assets).size !== spec.assets.length) {
    issue(["assets"], "CONTRACTS_DUPLICATE_ID: tài sản bị trùng");
  }
}

// Đặc tả phân đoạn 2.0: mỗi cảnh ghi số khung. Không có trường vân tay: mã tính vân tay và chỉ ghi vào file khoá.
// Tổng số khung các cảnh phải bằng thời lượng phân đoạn trong timeline; checkProject kiểm điều đó.
export const SegmentSpecSchema = z
  .strictObject({ ...specShape, scenes: z.array(SegmentSceneSchema).min(1) })
  .superRefine(refineSpec);

// Đặc tả phân đoạn 1.0, chỉ còn dùng để đọc file cũ rồi chuyển.
export const SegmentSpecV1Schema = z
  .strictObject({ ...specShape, scenes: z.array(SegmentSceneV1Schema).min(1) })
  .superRefine(refineSpec);

export type SegmentSpecV1 = z.infer<typeof SegmentSpecV1Schema>;

// Chuyển đặc tả 1.0 sang 2.0. Phân đoạn một cảnh: frames null. Phân đoạn nhiều cảnh: 1.0 không có thông tin này,
// người gọi phải đưa `sceneFrames` (cùng thứ tự cảnh); thiếu thì lỗi, không đoán.
export function migrateSegmentSpec1To2(old: unknown, sceneFrames?: readonly number[]): SegmentSpec {
  const v1 = SegmentSpecV1Schema.parse(old);
  if (v1.scenes.length === 1) {
    const only = sceneFrames?.[0];
    return SegmentSpecSchema.parse({ ...v1, scenes: v1.scenes.map((scene) => ({ ...scene, frames: only ?? null })) });
  }
  if (sceneFrames === undefined || sceneFrames.length !== v1.scenes.length) {
    throw new Error(
      `CONTRACTS_MIGRATE_FRAMES: ${v1.id} có ${v1.scenes.length} cảnh, cần ${v1.scenes.length} số khung để chuyển 1.0 sang 2.0`,
    );
  }
  return SegmentSpecSchema.parse({ ...v1, scenes: v1.scenes.map((scene, i) => ({ ...scene, frames: sceneFrames[i] })) });
}

export type TemplateProp = z.infer<typeof TemplatePropSchema>;
export type SceneTemplate = z.infer<typeof SceneTemplateSchema>;
export type SegmentScene = z.infer<typeof SegmentSceneSchema>;
export type SegmentHandoff = z.infer<typeof SegmentHandoffSchema>;
export type SegmentSpec = z.infer<typeof SegmentSpecSchema>;

export const SegmentSpecContract = defineContract({
  name: "segment.spec",
  version: "2.0",
  writer: "agent",
  artifact: true,
  schema: SegmentSpecSchema,
});
