import assert from "node:assert/strict";
import { test } from "node:test";
import { TimelineSchema } from "@okol/contracts";
import { cueProgress, cueState, resolveCueFrame } from "./cue.ts";

const CUES = [
  { beatId: "c1.b01", wordIndex: 0, frame: 0 },
  { beatId: "c1.b01", wordIndex: 3, frame: 41 },
  { beatId: "c1.b02", wordIndex: 0, frame: 90 },
];

test("resolveCueFrame trả khung nguyên của đúng mốc lời", () => {
  assert.equal(resolveCueFrame(CUES, "c1.b01", 3), 41);
  assert.equal(resolveCueFrame(CUES, "c1.b02", 0), 90);
});

test("resolveCueFrame trả null khi không có mốc", () => {
  assert.equal(resolveCueFrame(CUES, "c1.b01", 2), null);
  assert.equal(resolveCueFrame(CUES, "c9.b99", 0), null);
});

test("cueState: chưa tới, đúng khung, đã qua", () => {
  assert.deepEqual(cueState(40, 41, 0), { reached: false, framesSince: -1, arrivalFrame: 41 });
  assert.deepEqual(cueState(41, 41, 0), { reached: true, framesSince: 0, arrivalFrame: 41 });
  assert.deepEqual(cueState(50, 41, 0), { reached: true, framesSince: 9, arrivalFrame: 41 });
});

test("cueState: lead cho hình tới sớm, không bao giờ muộn", () => {
  const early = cueState(39, 41, 3);
  assert.equal(early.arrivalFrame, 38);
  assert.equal(early.reached, true);
  assert.ok(cueState(41, 41, 3).framesSince >= 0);
});

test("cueState: lead kẹp ở khung 0", () => {
  assert.equal(cueState(0, 2, 10).arrivalFrame, 0);
});

test("cueState: không có mốc thì không bao giờ tới", () => {
  const state = cueState(1000, null, 0);
  assert.equal(state.reached, false);
  assert.equal(state.arrivalFrame, null);
});

test("cueState từ chối lead không nguyên hoặc âm", () => {
  assert.throws(() => cueState(0, 5, 1.5), /KIT_CUE_LEAD/);
  assert.throws(() => cueState(0, 5, -1), /KIT_CUE_LEAD/);
});

test("cueProgress kẹp trong 0–1", () => {
  assert.equal(cueProgress(-5, 10), 0);
  assert.equal(cueProgress(5, 10), 0.5);
  assert.equal(cueProgress(99, 10), 1);
  assert.throws(() => cueProgress(0, 0), /KIT_CUE_DURATION/);
});

test("kiểu Cue khớp mốc lời của hợp đồng timeline", () => {
  const timeline = TimelineSchema.parse({
    project: "v1",
    fps: 30,
    sampleRate: 48000,
    durationFrames: 120,
    segments: [
      {
        id: "c1.s01",
        startFrame: 0,
        durationFrames: 120,
        takes: [{ id: "c1.g01.t01", beatId: "c1.b01", file: "audio/c1.g01.t01.wav", startFrame: 0, durationFrames: 120, samples: 192000 }],
        cues: [{ beatId: "c1.b01", wordIndex: 2, frame: 37 }],
      },
    ],
  });
  const segment = timeline.segments[0];
  assert.ok(segment);
  assert.equal(resolveCueFrame(segment.cues, "c1.b01", 2), 37);
});
