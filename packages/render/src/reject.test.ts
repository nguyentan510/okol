import assert from "node:assert/strict";
import { existsSync, rmSync } from "node:fs";
import path from "node:path";
import { after, before, test } from "node:test";
import type { EncodeProfile } from "@okol/contracts";
import { muxAudio } from "./audio.ts";
import { concatClips } from "./concat.ts";
import { makeClip } from "./experiment.ts";
import { ffmpeg } from "./ffmpeg.ts";
import { checkClip } from "./profile.ts";
import { baseProfile, DEMO_DIR, SOURCE_CLIP, tempDir } from "./test-support.ts";

let dir = "";
const profile = baseProfile();
const clip = (name: string): string => path.join(dir, `${name}.mp4`);

before(async () => {
  dir = tempDir("reject");
  await makeClip(SOURCE_CLIP, 0, 6, profile, clip("ok-a"));
  await makeClip(SOURCE_CLIP, 0.5, 6, profile, clip("ok-b"));
  await makeClip(SOURCE_CLIP, 0, 6, { ...profile, bFrames: 2 }, clip("with-b"));
  await makeClip(SOURCE_CLIP, 0, 6, { ...profile, crf: 28 }, clip("crf28"));
  await makeClip(SOURCE_CLIP, 0, 6, { ...profile, gopFrames: 15 }, clip("gop15"));
  await ffmpeg(["-ss", "0", "-i", SOURCE_CLIP, "-frames:v", "6", "-an", "-c:v", "libx264", "-profile:v", "high", "-pix_fmt", "yuv420p", "-r", "25", clip("fps25")]);
  await ffmpeg(["-ss", "0", "-i", SOURCE_CLIP, "-frames:v", "6", "-an", "-c:v", "libx264", "-profile:v", "high", "-pix_fmt", "yuv420p", "-r", "30", clip("untagged")]);
  await muxAudio(clip("ok-a"), path.join(DEMO_DIR, "audio/c1.g01.t01.wav"), clip("with-audio"));
}, { timeout: 120_000 });

after(() => {
  if (dir !== "") rmSync(dir, { recursive: true, force: true });
});

test("clip đúng hồ sơ qua kiểm", async () => {
  const result = await checkClip(clip("ok-a"), profile);
  assert.deepEqual(result, { ok: true, mismatches: [], frameCount: 6 });
});

const BAD: readonly (readonly [string, string, RegExp])[] = [
  ["with-b", "có khung B khi hồ sơ tắt", /khung B/],
  ["crf28", "khác crf (chỉ thẻ hồ sơ phân biệt được)", /thẻ hồ sơ/],
  ["gop15", "khác độ dài GOP (chỉ thẻ hồ sơ phân biệt được)", /thẻ hồ sơ/],
  ["fps25", "tốc độ khung 25", /r_frame_rate/],
  ["untagged", "không có thẻ hồ sơ", /thẻ hồ sơ/],
  ["with-audio", "có track tiếng", /số luồng tiếng/],
];

for (const [name, why, pattern] of BAD) {
  test(`clip lệch hồ sơ bị từ chối: ${why}`, async () => {
    const result = await checkClip(clip(name), profile);
    assert.equal(result.ok, false);
    assert.match(result.mismatches.join("\n"), pattern);
    const output = clip(`out-${name}`);
    await assert.rejects(concatClips([clip("ok-a"), clip(name), clip("ok-b")], output, profile), /RENDER_PROFILE_MISMATCH/);
    assert.equal(existsSync(output), false, "không được để lại bản nối");
  });
}

test("hồ sơ khác phiên bản cũng bị từ chối", async () => {
  const bumped: EncodeProfile = { ...profile, profileVersion: profile.profileVersion + 1 };
  assert.equal((await checkClip(clip("ok-a"), bumped)).ok, false);
});

test("nối không có clip nào bị từ chối", async () => {
  await assert.rejects(concatClips([], clip("none"), profile), /RENDER_CONCAT_EMPTY/);
});

test("nối hai clip đúng hồ sơ ra đúng tổng số khung", async () => {
  assert.equal(await concatClips([clip("ok-a"), clip("ok-b")], clip("joined"), profile), 12);
});
