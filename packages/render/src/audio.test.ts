import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { muxAudio } from "./audio.ts";
import { makeClip } from "./experiment.ts";
import { ffmpeg, ffprobe } from "./ffmpeg.ts";
import { frameHashes } from "./frames.ts";
import { baseProfile, DEMO_DIR, SOURCE_CLIP, tempDir } from "./test-support.ts";

// take c1.g01.t01 của fixtures (đầu ra của buildVoice): 53 khung, 84.800 mẫu 48 kHz.
const WAV = path.join(DEMO_DIR, "audio/c1.g01.t01.wav");

test("ghép tiếng: luồng hình sao chép nguyên (cùng MD5 từng khung), tiếng 48 kHz, thời lượng khớp trong 2 khung", { timeout: 120_000 }, async () => {
  const dir = tempDir("audio");
  try {
    const silent = path.join(dir, "silent.mp4");
    const muxed = path.join(dir, "muxed.mp4");
    await makeClip(SOURCE_CLIP, 0, 53, baseProfile(), silent);
    await muxAudio(silent, WAV, muxed);
    const before = await frameHashes(silent);
    const after = await frameHashes(muxed);
    assert.equal(after.md5.length, 53);
    assert.deepEqual(after.md5, before.md5);
    const probe = await ffprobe(muxed);
    const audio = probe.streams.find((s) => s.codec_type === "audio");
    assert.equal(audio?.codec_name, "aac");
    assert.equal(Number(audio?.sample_rate), 48_000);
    const video = probe.streams.find((s) => s.codec_type === "video");
    const skew = Math.abs(Number(audio?.duration) - Number(video?.duration)) * 30;
    assert.ok(skew <= 2, `tiếng lệch hình ${skew.toFixed(2)} khung`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("ghép tiếng từ chối WAV không phải 48 kHz", { timeout: 60_000 }, async () => {
  const dir = tempDir("audio-bad");
  try {
    const silent = path.join(dir, "silent.mp4");
    const wav = path.join(dir, "44k.wav");
    await makeClip(SOURCE_CLIP, 0, 6, baseProfile(), silent);
    await ffmpeg(["-f", "lavfi", "-i", "sine=frequency=440:sample_rate=44100", "-t", "0.2", "-c:a", "pcm_s16le", wav]);
    await assert.rejects(muxAudio(silent, wav, path.join(dir, "out.mp4")), /RENDER_AUDIO_FORMAT/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
