// Mỗi hợp đồng: ít nhất một ca đạt và một ca hỏng.
import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import type { z } from "zod";
import {
  EncodeProfileSchema,
  EnvelopeRequestSchema,
  EnvelopeResponseSchema,
  LedgerEntrySchema,
  LockSchema,
  ProjectBriefSchema,
  ScriptBeatSchema,
  ScriptSchema,
  SegmentSpecSchema,
  ThresholdsSchema,
  TimelineSchema,
  parseThresholdsFile,
} from "./index.ts";
import {
  REPO_ROOT,
  demo,
  readJson,
  sampleEnvelopeRequest,
  sampleEnvelopeResponse,
  sampleLedgerEntry,
  sampleScriptBeat,
} from "./test-samples.ts";

type Json = Record<string, any>;

function accepts(schema: z.ZodType, value: unknown): void {
  const result = schema.safeParse(value);
  assert.ok(result.success, result.success ? "" : JSON.stringify(result.error.issues, null, 2));
}

// Ca hỏng phải hỏng đúng chỗ: thông điệp hoặc đường dẫn lỗi chứa `expected`.
function rejects(schema: z.ZodType, value: unknown, expected: string): void {
  const result = schema.safeParse(value);
  assert.equal(result.success, false, "ca hỏng lại được nhận");
  const text = JSON.stringify(result.error?.issues);
  assert.ok(text.includes(expected), `lỗi không nhắc tới "${expected}": ${text}`);
}

test("script.beat: beat của fixtures đạt", () => {
  accepts(ScriptBeatSchema, sampleScriptBeat());
});

test("script.beat: mã beat sai mẫu, intent ngoài tập đóng, energy ngoài 1–5 đều hỏng", () => {
  rejects(ScriptBeatSchema, { ...sampleScriptBeat(), id: "c1.b2" }, "id");
  rejects(ScriptBeatSchema, { ...sampleScriptBeat(), id: "c1.k02" }, "id");
  rejects(ScriptBeatSchema, { ...sampleScriptBeat(), intent: "Compare" }, "intent");
  rejects(ScriptBeatSchema, { ...sampleScriptBeat(), energy: 6 }, "energy");
  rejects(ScriptBeatSchema, { ...sampleScriptBeat(), claimIds: ["k012"] }, "claimIds");
});

test("script.beat: thiếu trường tuỳ chọn (thay vì null) hỏng; khoá lạ hỏng", () => {
  const { say: _say, ...withoutSay } = sampleScriptBeat();
  rejects(ScriptBeatSchema, withoutSay, "say");
  rejects(ScriptBeatSchema, { ...sampleScriptBeat(), fingerprint: "a".repeat(64) }, "fingerprint");
});

test("script.beat: nhóm giọng khác chương với beat hỏng", () => {
  rejects(ScriptBeatSchema, { ...sampleScriptBeat(), voiceGroup: "c2.g01" }, "CONTRACTS_CHAPTER_MISMATCH");
});

test("script: kịch bản của fixtures đạt", () => {
  accepts(ScriptSchema, demo("script.json"));
});

test("script: dữ kiện không tồn tại, beat trùng, nhóm giọng không liền nhau đều hỏng", () => {
  const unknownClaim = demo("script.json") as Json;
  unknownClaim.chapters[0].beats[0].claimIds = ["f099"];
  rejects(ScriptSchema, unknownClaim, "CONTRACTS_UNKNOWN_REF");

  const duplicate = demo("script.json") as Json;
  duplicate.chapters[0].beats[1].id = "c1.b01";
  rejects(ScriptSchema, duplicate, "CONTRACTS_DUPLICATE_ID");

  const split = demo("script.json") as Json;
  split.chapters[0].beats[2].voiceGroup = "c1.g01";
  split.chapters[0].beats[1].voiceGroup = "c1.g02";
  rejects(ScriptSchema, split, "CONTRACTS_VOICE_GROUP_SPLIT");

  const wrongChapter = demo("script.json") as Json;
  wrongChapter.chapters[1].beats[0].id = "c1.b09";
  rejects(ScriptSchema, wrongChapter, "CONTRACTS_CHAPTER_MISMATCH");
});

test("project.brief: brief của fixtures đạt", () => {
  accepts(ProjectBriefSchema, demo("brief.json"));
});

test("project.brief: thời lượng tính bằng giây hoặc mã dự án sai mẫu hỏng", () => {
  rejects(ProjectBriefSchema, { ...demo("brief.json"), targetDurationFrames: 9.5 }, "targetDurationFrames");
  rejects(ProjectBriefSchema, { ...demo("brief.json"), project: "demo" }, "project");
});

// Cảnh mẫu vẫn là hợp đồng hợp lệ (dựng được từ K3); fixtures không còn dùng nó vì K0 từ chối.
function templateSpec(): Json {
  const spec = demo("segments/c1.s02.json") as Json;
  spec.scenes[0] = {
    id: "c1.s02.sc1",
    kind: "template",
    determinism: "exact",
    entry: null,
    template: { id: "so-sanh-ba-cot", props: [{ id: "count", value: 3 }] },
    frames: null,
  };
  return spec;
}

test("segment.spec: cả ba đặc tả phân đoạn của fixtures đạt", () => {
  for (const id of ["c1.s01", "c1.s02", "c2.s01"]) accepts(SegmentSpecSchema, demo(`segments/${id}.json`));
});

test("segment.spec: trường vân tay bị từ chối", () => {
  rejects(SegmentSpecSchema, { ...demo("segments/c1.s01.json"), fingerprint: "a".repeat(64) }, "fingerprint");
});

test("segment.spec: kind, determinism, entry và mã cảnh sai đều hỏng", () => {
  const badKind = demo("segments/c1.s01.json") as Json;
  badKind.scenes[0].kind = "L3";
  rejects(SegmentSpecSchema, badKind, "kind");

  const badDeterminism = demo("segments/c1.s01.json") as Json;
  badDeterminism.scenes[0].determinism = "loose";
  rejects(SegmentSpecSchema, badDeterminism, "determinism");

  const badEntry = demo("segments/c1.s01.json") as Json;
  badEntry.scenes[0].entry = "scenes/c1.s01/sc2.tsx";
  rejects(SegmentSpecSchema, badEntry, "CONTRACTS_SCENE_ENTRY");

  const foreignScene = demo("segments/c1.s01.json") as Json;
  foreignScene.scenes[0].id = "c1.s02.sc1";
  foreignScene.scenes[0].entry = "scenes/c1.s02/sc1.tsx";
  rejects(SegmentSpecSchema, foreignScene, "CONTRACTS_SCENE_SEGMENT");

  const kSuffix = demo("segments/c1.s01.json") as Json;
  kSuffix.scenes[0].id = "c1.s01.k1";
  rejects(SegmentSpecSchema, kSuffix, "id");

  const templateWithoutProps = templateSpec();
  templateWithoutProps.scenes[0].template = null;
  rejects(SegmentSpecSchema, templateWithoutProps, "CONTRACTS_SCENE_KIND");

  const dynamicProps = templateSpec();
  dynamicProps.scenes[0].template.props = { count: 3 };
  rejects(SegmentSpecSchema, dynamicProps, "props");

  accepts(SegmentSpecSchema, templateSpec());
});

test("timeline: timeline của fixtures đạt", () => {
  accepts(TimelineSchema, demo("timeline.json"));
});

test("timeline: thời gian không nguyên, số mẫu lệch bội 1.600, khoảng hở giữa phân đoạn đều hỏng", () => {
  const fractional = demo("timeline.json") as Json;
  fractional.segments[0].cues[0].frame = 1.5;
  rejects(TimelineSchema, fractional, "frame");

  const seconds = demo("timeline.json") as Json;
  seconds.segments[0].startSeconds = 0;
  rejects(TimelineSchema, seconds, "startSeconds");

  const samples = demo("timeline.json") as Json;
  samples.segments[0].takes[0].samples = 72001;
  rejects(TimelineSchema, samples, "CONTRACTS_TAKE_SAMPLES");

  const gap = demo("timeline.json") as Json;
  gap.segments[1].startFrame = 91;
  rejects(TimelineSchema, gap, "CONTRACTS_TIMELINE_GAP");

  const fps = demo("timeline.json") as Json;
  fps.fps = 25;
  rejects(TimelineSchema, fps, "fps");

  const overflow = demo("timeline.json") as Json;
  overflow.segments[1].cues[0].frame = 60;
  rejects(TimelineSchema, overflow, "CONTRACTS_CUE_OVERFLOW");
});

test("encode.profile: hồ sơ mẫu của fixtures đạt", () => {
  accepts(EncodeProfileSchema, demo("encode-profile.json"));
});

test("encode.profile: thiếu phiên bản, có track tiếng, tốc độ khung khác 30 đều hỏng", () => {
  const { profileVersion: _version, ...withoutVersion } = demo("encode-profile.json");
  rejects(EncodeProfileSchema, withoutVersion, "profileVersion");
  rejects(EncodeProfileSchema, { ...demo("encode-profile.json"), audio: true }, "audio");
  rejects(EncodeProfileSchema, { ...demo("encode-profile.json"), fps: 29.97 }, "fps");
});

test("envelope.request: mẫu đạt", () => {
  accepts(EnvelopeRequestSchema, sampleEnvelopeRequest());
});

test("envelope.request: phiếu sai mẫu, đường ngoài tập đóng, năng lực lạ đều hỏng", () => {
  rejects(EnvelopeRequestSchema, { ...sampleEnvelopeRequest(), ticket: "abc-123" }, "ticket");
  rejects(EnvelopeRequestSchema, { ...sampleEnvelopeRequest(), route: "cli" }, "route");
  rejects(EnvelopeRequestSchema, { ...sampleEnvelopeRequest(), capabilities: ["vision"] }, "capabilities");
  rejects(EnvelopeRequestSchema, { ...sampleEnvelopeRequest(), runId: "run-1" }, "runId");
});

test("envelope.response: mẫu đạt với cả sáu status", () => {
  accepts(EnvelopeResponseSchema, sampleEnvelopeResponse());
  for (const status of ["invalid", "truncated", "refused", "quota", "error"]) {
    accepts(EnvelopeResponseSchema, {
      ...sampleEnvelopeResponse(),
      status,
      output: null,
      outputFingerprint: null,
      errors: [{ code: "AGENTS_PROVIDER_ERROR", message: "lỗi", path: null }],
    });
  }
});

test("envelope.response: status lạ, ok kèm lỗi, hỏng mà không có lỗi đều hỏng", () => {
  rejects(EnvelopeResponseSchema, { ...sampleEnvelopeResponse(), status: "timeout" }, "status");
  rejects(
    EnvelopeResponseSchema,
    { ...sampleEnvelopeResponse(), errors: [{ code: "AGENTS_X_Y", message: "x", path: null }] },
    "CONTRACTS_ENVELOPE_STATUS",
  );
  rejects(
    EnvelopeResponseSchema,
    { ...sampleEnvelopeResponse(), status: "refused", output: null, outputFingerprint: null },
    "CONTRACTS_ENVELOPE_STATUS",
  );
  rejects(
    EnvelopeResponseSchema,
    { ...sampleEnvelopeResponse(), status: "error", errors: [{ code: "bad", message: "x", path: null }] },
    "code",
  );
});

test("ledger.entry: mẫu đạt", () => {
  accepts(LedgerEntrySchema, sampleLedgerEntry());
});

test("ledger.entry: số vòng 0, giờ không có múi giờ, kết thúc trước bắt đầu đều hỏng", () => {
  rejects(LedgerEntrySchema, { ...sampleLedgerEntry(), attempts: 0 }, "attempts");
  rejects(LedgerEntrySchema, { ...sampleLedgerEntry(), startedAt: "2026-11-30 09:00" }, "startedAt");
  rejects(
    LedgerEntrySchema,
    { ...sampleLedgerEntry(), finishedAt: "2026-11-30T08:00:00+07:00" },
    "CONTRACTS_LEDGER_TIME",
  );
});

test("thresholds: okol.thresholds.json ở gốc repo đạt (bỏ khoá ghi chú _note)", () => {
  const file = readJson(path.join(REPO_ROOT, "okol.thresholds.json"));
  const thresholds = parseThresholdsFile(file);
  assert.equal(thresholds.video.fps, 30);
});

test("thresholds: năm khoá điều chỉnh số đo có trong file, đúng giá trị ADR 0016", () => {
  const { motion } = parseThresholdsFile(readJson(path.join(REPO_ROOT, "okol.thresholds.json")));
  assert.deepEqual(
    [motion.staggerMinSpreadFrames, motion.curveMinRunFrames, motion.curveMinSpeedVariation, motion.textBaseFrames, motion.textFramesPerWord],
    [1, 4, 0.1, 15, 8],
  );
  assert.deepEqual(
    [motion.maxIdleSeconds, motion.maxSimultaneousMovers, motion.minCarryRatio],
    [2, 5, 0.75],
  );
});

test("thresholds: giá trị null được phép ở ngưỡng chưa chốt", () => {
  const file = readJson(path.join(REPO_ROOT, "okol.thresholds.json")) as Json;
  delete file._note;
  file.cue.maxFramesFromCue = null;
  file.concat.maxFrameDrift = null;
  accepts(ThresholdsSchema, file);
});

test("thresholds: thiếu nhóm, khoá lạ, fps khác 30, _note không phải chuỗi đều hỏng", () => {
  const base = (): Json => {
    const file = readJson(path.join(REPO_ROOT, "okol.thresholds.json")) as Json;
    delete file._note;
    return file;
  };
  const missing = base();
  delete missing.audio;
  rejects(ThresholdsSchema, missing, "audio");
  rejects(ThresholdsSchema, { ...base(), extra: {} }, "extra");
  const fps = base();
  fps.video.fps = 60;
  rejects(ThresholdsSchema, fps, "fps");
  assert.throws(() => parseThresholdsFile({ ...base(), _note: 1 }), /CONTRACTS_THRESHOLDS_NOTE/);
});

test("lock: file khoá của fixtures đạt", () => {
  accepts(LockSchema, demo("project.lock.json"));
});

test("lock: vân tay sai dạng, cổng ngoài 1–3, cổng duyệt đường dẫn không có trong artifacts đều hỏng", () => {
  const badHash = demo("project.lock.json") as Json;
  badHash.artifacts[0].fingerprint = "sha1:abc";
  rejects(LockSchema, badHash, "fingerprint");

  const badGate = demo("project.lock.json") as Json;
  badGate.gates[0].gate = 4;
  rejects(LockSchema, badGate, "gate");

  const unknown = demo("project.lock.json") as Json;
  unknown.gates[0].approved[0].path = "bible.json";
  rejects(LockSchema, unknown, "CONTRACTS_UNKNOWN_REF");

  const escape = demo("project.lock.json") as Json;
  escape.artifacts[0].path = "../okol.thresholds.json";
  rejects(LockSchema, escape, "path");
});
