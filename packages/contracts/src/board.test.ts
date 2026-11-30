// board.segment, số khung mỗi cảnh của segment.spec 2.0 và hàm chuyển từ 1.0.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { z } from "zod";
import {
  BoardSegmentContract,
  BoardSegmentSchema,
  LockSchema,
  ProjectBriefSchema,
  ScriptSchema,
  SegmentSpecSchema,
  TimelineSchema,
  ZoneSchema,
  boardCueRefs,
  checkProject,
  migrateSegmentSpec1To2,
  toJsonSchema,
  type ProjectArtifacts,
} from "./index.ts";
import { REPO_ROOT, demo } from "./test-samples.ts";

type Json = Record<string, any>;

const SEGMENTS = ["c1.s01", "c1.s02", "c2.s01"] as const;

function accepts(schema: z.ZodType, value: unknown): void {
  const result = schema.safeParse(value);
  assert.ok(result.success, result.success ? "" : JSON.stringify(result.error.issues, null, 2));
}

function rejects(schema: z.ZodType, value: unknown, expected: string): void {
  const result = schema.safeParse(value);
  assert.equal(result.success, false, "ca hỏng lại được nhận");
  const text = JSON.stringify(result.error?.issues);
  assert.ok(text.includes(expected), `lỗi không nhắc tới "${expected}": ${text}`);
}

function board(id: (typeof SEGMENTS)[number] = "c1.s01"): Json {
  return demo(`board/${id}.json`) as Json;
}

function project(): ProjectArtifacts {
  const timeline = TimelineSchema.parse(demo("timeline.json"));
  return {
    brief: ProjectBriefSchema.parse(demo("brief.json")),
    script: ScriptSchema.parse(demo("script.json")),
    segments: SEGMENTS.map((id) => SegmentSpecSchema.parse(demo(`segments/${id}.json`))),
    boards: SEGMENTS.map((id) => BoardSegmentSchema.parse(board(id))),
    timeline,
    lock: LockSchema.parse(demo("project.lock.json")),
  };
}

function codes(p: ProjectArtifacts): string[] {
  return checkProject(p).map((issue) => issue.code);
}

test("board.segment: ba bảng phác của fixtures đạt, tên và phiên bản đúng", () => {
  for (const id of SEGMENTS) accepts(BoardSegmentSchema, board(id));
  assert.equal(BoardSegmentContract.name, "board.segment");
  assert.equal(BoardSegmentContract.version, "1.0");
});

test("board.segment: JSON Schema phẳng và có tập đóng vùng, vai", () => {
  const text = JSON.stringify(toJsonSchema(BoardSegmentContract));
  assert.ok(text.includes('"enum":["focus","normal","dim"]'));
  assert.ok(text.includes('"center"'));
});

test("board.segment: tập vùng trùng ZONES của @okol/kit", () => {
  const source = readFileSync(path.join(REPO_ROOT, "packages/kit/src/zones.ts"), "utf8");
  const list = /ZONES = \[([^\]]*)\]/.exec(source)?.[1] ?? "";
  const kitZones = [...list.matchAll(/"([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual([...ZoneSchema.options], kitZones);
});

test("board.segment: stage không có tiêu điểm, hoặc có hai tiêu điểm, đều hỏng", () => {
  const none = board();
  none.stages[0].placements[0].role = "normal";
  rejects(BoardSegmentSchema, none, "CONTRACTS_BOARD_FOCUS");

  const two = board("c1.s02");
  two.stages[0].placements[0].role = "focus";
  rejects(BoardSegmentSchema, two, "CONTRACTS_BOARD_FOCUS");
});

test("board.segment: vùng, vai, diễn viên, tư thế sai đều hỏng", () => {
  const zone = board();
  zone.stages[0].placements[0].zone = "middle";
  rejects(BoardSegmentSchema, zone, "zone");

  const role = board();
  role.stages[0].placements[0].role = "hero";
  rejects(BoardSegmentSchema, role, "role");

  const actor = board();
  actor.stages[0].placements[0].actor = "khong-co";
  rejects(BoardSegmentSchema, actor, "CONTRACTS_UNKNOWN_REF");

  const twice = board();
  twice.stages[1].placements.push({ actor: "nhiet-ke", zone: "left", role: "normal" });
  rejects(BoardSegmentSchema, twice, "CONTRACTS_DUPLICATE_ID");

  const handoff = board();
  handoff.handoffOut = { pose: "khong-co" };
  rejects(BoardSegmentSchema, handoff, "CONTRACTS_UNKNOWN_REF");

  const foreignPose = board();
  foreignPose.cueBindings[1].pose = "ly-giua-khung";
  rejects(BoardSegmentSchema, foreignPose, "CONTRACTS_UNKNOWN_REF");

  const beat = board();
  beat.stages[0].beatId = "c2.b01";
  rejects(BoardSegmentSchema, beat, "CONTRACTS_CHAPTER_MISMATCH");

  const occurrence = board();
  occurrence.cueBindings[0].occurrence = 2;
  rejects(BoardSegmentSchema, occurrence, "CONTRACTS_BOARD_CUE");
});

test("board.segment: trường tuỳ chọn thiếu, khoá lạ, vân tay đều hỏng", () => {
  const missing = board();
  delete missing.cueBindings[0].pose;
  rejects(BoardSegmentSchema, missing, "pose");
  rejects(BoardSegmentSchema, { ...board(), fingerprint: "a".repeat(64) }, "fingerprint");
  rejects(BoardSegmentSchema, { ...board(), stages: [] }, "stages");
});

test("kiểm chéo: fixtures sạch với bảng phác, số khung và mốc gắn", () => {
  assert.deepEqual(checkProject(project()), []);
});

test("kiểm chéo: chữ thiết kế trùng nguyên lời đọc hoặc phụ đề của beat hỏng", () => {
  const spoken = project();
  spoken.boards[0]!.designText[0]!.text = "Hạt được rang ở khoảng hai trăm độ";
  assert.ok(codes(spoken).includes("CONTRACTS_BOARD_TEXT_ECHO"));

  const subtitle = project();
  subtitle.boards[0]!.designText[0]!.text = "hạt được rang ở khoảng 200 độ.";
  assert.ok(codes(subtitle).includes("CONTRACTS_BOARD_TEXT_ECHO"));

  const fine = project();
  fine.boards[0]!.designText[0]!.text = "Rang ở 200°C";
  assert.deepEqual(codes(fine), []);
});

test("kiểm chéo: bảng phác lệch đặc tả hỏng", () => {
  const coverage = project();
  coverage.boards[0]!.stages.pop();
  assert.ok(codes(coverage).includes("CONTRACTS_BOARD_COVERAGE"));

  const tableau = project();
  tableau.boards[1]!.tableau = "Khác";
  assert.ok(codes(tableau).includes("CONTRACTS_BOARD_TABLEAU"));

  const handoff = project();
  handoff.boards[1]!.handoffOut = { pose: "ly-giua-khung" };
  assert.ok(codes(handoff).includes("CONTRACTS_HANDOFF"));

  const missingBoard = project();
  missingBoard.boards = missingBoard.boards.slice(1);
  assert.ok(codes(missingBoard).includes("CONTRACTS_BOARD_SEGMENTS"));
});

test("kiểm chéo: mốc gắn không phân giải được, hoặc mơ hồ, hỏng", () => {
  const unresolved = project();
  unresolved.boards[0]!.cueBindings[1]!.text = "ba trăm";
  assert.ok(codes(unresolved).includes("CONTRACTS_BOARD_CUE_UNRESOLVED"));

  const ambiguous = project();
  ambiguous.boards[1]!.cueBindings[1]!.occurrence = null;
  assert.ok(codes(ambiguous).includes("CONTRACTS_BOARD_CUE_AMBIGUOUS"));

  const tooMany = project();
  tooMany.boards[1]!.cueBindings[1]!.occurrence = 4;
  assert.ok(codes(tooMany).includes("CONTRACTS_BOARD_CUE_UNRESOLVED"));
});

test("boardCueRefs: mốc có chữ thành CueRef, mốc đầu beat không cần", () => {
  const refs = boardCueRefs(BoardSegmentSchema.parse(board("c1.s02")));
  assert.deepEqual(refs, [
    { beatId: "c1.b03", text: "sẫm" },
    { beatId: "c1.b03", text: "càng", occurrence: 3 },
  ]);
  assert.deepEqual(boardCueRefs(BoardSegmentSchema.parse(board("c1.s01"))), [{ beatId: "c1.b02", text: "200" }]);
});

test("mốc gắn của fixtures có trong timeline ở đúng từ đọc", () => {
  const timeline = TimelineSchema.parse(demo("timeline.json"));
  const wordOf = (segment: string, beatId: string, wordIndex: number) =>
    timeline.segments.find((s) => s.id === segment)?.cues.some((cue) => cue.beatId === beatId && cue.wordIndex === wordIndex);
  assert.ok(wordOf("c1.s01", "c1.b02", 5), "200 → từ đọc 5 (hai)");
  assert.ok(wordOf("c1.s02", "c1.b03", 5), "sẫm → từ đọc 5");
  assert.ok(wordOf("c1.s02", "c1.b03", 7), "càng lần 3 → từ đọc 7");
  assert.ok(wordOf("c2.s01", "c2.b02", 6), "7 → từ đọc 6 (bảy)");
});

test("segment.spec 2.0: phân đoạn nhiều cảnh phải ghi số khung mỗi cảnh", () => {
  accepts(SegmentSpecSchema, demo("segments/c1.s01.json"));
  const missing = demo("segments/c1.s01.json") as Json;
  missing.scenes[1].frames = null;
  rejects(SegmentSpecSchema, missing, "CONTRACTS_SCENE_FRAMES");

  const zero = demo("segments/c1.s01.json") as Json;
  zero.scenes[0].frames = 0;
  rejects(SegmentSpecSchema, zero, "frames");

  const fractional = demo("segments/c1.s01.json") as Json;
  fractional.scenes[0].frames = 12.5;
  rejects(SegmentSpecSchema, fractional, "frames");

  const absent = demo("segments/c1.s02.json") as Json;
  delete absent.scenes[0].frames;
  rejects(SegmentSpecSchema, absent, "frames");
});

test("kiểm chéo: tổng số khung các cảnh phải bằng thời lượng phân đoạn", () => {
  const wrong = project();
  wrong.segments[0]!.scenes[0]!.frames = 54;
  assert.ok(codes(wrong).includes("CONTRACTS_SCENE_FRAMES"));

  const single = project();
  single.segments[1]!.scenes[0]!.frames = 40;
  assert.ok(codes(single).includes("CONTRACTS_SCENE_FRAMES"));
});

test("hàm chuyển segment.spec 1.0 → 2.0", () => {
  const v1 = (id: string): Json => {
    const spec = demo(`segments/${id}.json`) as Json;
    for (const scene of spec.scenes) delete scene.frames;
    return spec;
  };
  // File 1.0 không còn hợp lệ với 2.0.
  rejects(SegmentSpecSchema, v1("c1.s01"), "frames");

  const single = migrateSegmentSpec1To2(v1("c2.s01"));
  assert.equal(single.scenes[0]?.frames, null);
  accepts(SegmentSpecSchema, single);

  const multi = migrateSegmentSpec1To2(v1("c1.s01"), [53, 39]);
  assert.deepEqual(multi.scenes.map((scene) => scene.frames), [53, 39]);
  assert.deepEqual(multi, SegmentSpecSchema.parse(demo("segments/c1.s01.json")));

  assert.throws(() => migrateSegmentSpec1To2(v1("c1.s01")), /CONTRACTS_MIGRATE_FRAMES/);
  assert.throws(() => migrateSegmentSpec1To2(v1("c1.s01"), [92]), /CONTRACTS_MIGRATE_FRAMES/);
  assert.throws(() => migrateSegmentSpec1To2(demo("segments/c1.s01.json")), /frames|unrecognized/i);
});
