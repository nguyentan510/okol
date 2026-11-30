import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import { test } from "node:test";
import { EncodeProfileContract, type EncodeProfile } from "@okol/contracts";
import { readArtifact } from "@okol/store";
import { makeClip, runConcatExperiment } from "./experiment.ts";
import { assertClip } from "./profile.ts";
import { baseProfile, PROFILE_FILE, SOURCE_CLIP, tempDir } from "./test-support.ts";

// Câu hỏi 1 của K0: khung B và edit list của MP4 có làm lệch khi nối không nén lại không.
test("nối -c copy: bản nối bằng các clip ghép lại, lệch 0 khung, có và không có khung B", { timeout: 280_000 }, async () => {
  const dir = tempDir("concat");
  try {
    const rows = await runConcatExperiment(SOURCE_CLIP, baseProfile(), [0, 2], dir);
    assert.equal(rows.length, 4);
    assert.deepEqual(new Set(rows.map((r) => r.bFrames)), new Set([0, 2]));
    for (const row of rows) {
      const where = `bFrames=${row.bFrames}, ${row.layout}`;
      assert.equal(row.actualFrames, row.expectedFrames, `${where}: số khung`);
      assert.deepEqual(row.differingFrames, [], `${where}: khung lệch`);
      assert.equal(row.ptsUniform, true, `${where}: mốc thời gian đều`);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("hồ sơ dựng thật qua hợp đồng encode.profile và tắt khung B", () => {
  const profile = readArtifact<EncodeProfile>(PROFILE_FILE, EncodeProfileContract);
  assert.equal(profile.bFrames, 0);
  assert.equal(profile.audio, false);
  assert.ok(Number.isInteger(profile.gopFrames) && profile.gopFrames >= 1);
});

test("một clip dựng theo hồ sơ thật qua kiểm hồ sơ và có số khung đúng", { timeout: 120_000 }, async () => {
  const dir = tempDir("profile");
  try {
    const clip = `${dir}/clip.mp4`;
    await makeClip(SOURCE_CLIP, 0, 12, baseProfile(), clip);
    assert.equal(await assertClip(clip, baseProfile()), 12);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
