import assert from "node:assert/strict";
import { test } from "node:test";
import { spikeExitCode, spikeProblems } from "../../scripts/spike-verdict.ts";
import type { SpikeOutcome } from "../../scripts/spike-verdict.ts";

const ok: SpikeOutcome = { id: "spike-gsap", renders: "ok", sameCodeTwiceConcurrency1: 0, concurrency1VsN: 0 };

test("spike thoát 0 khi mọi cảnh dựng được và hash trùng", () => {
  assert.equal(spikeExitCode([ok, { ...ok, id: "spike-motion-blur" }]), 0);
});

test("spike thoát 1 khi hai lần dựng cùng concurrency lệch", () => {
  assert.equal(spikeExitCode([{ ...ok, sameCodeTwiceConcurrency1: 2 }]), 1);
});

test("spike thoát 1 khi concurrency 1 lệch so với N", () => {
  const problems = spikeProblems([ok, { ...ok, id: "spike-motion-blur", concurrency1VsN: 5 }]);
  assert.equal(spikeExitCode([ok, { ...ok, id: "spike-motion-blur", concurrency1VsN: 5 }]), 1);
  assert.deepEqual(problems, ["spike-motion-blur: concurrency 1 so với N lệch 5 khung"]);
});

test("spike thoát 1 khi dựng hỏng hoặc thiếu kết quả so", () => {
  assert.equal(spikeExitCode([{ ...ok, renders: "failed", sameCodeTwiceConcurrency1: null, concurrency1VsN: null }]), 1);
  assert.equal(spikeExitCode([{ ...ok, concurrency1VsN: null }]), 1);
});
