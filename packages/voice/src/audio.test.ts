import assert from "node:assert/strict";
import { test } from "node:test";
import { SAMPLES_PER_FRAME } from "@okol/contracts";
import { decodeWav, encodeWav, processTake, rmsDbfs, TARGET_RMS_DBFS, trimSilence } from "./audio.ts";
import { FakeToneProvider } from "./fake-provider.ts";
import { VoiceError } from "./errors.ts";

const provider = new FakeToneProvider();

test("provider giả tất định: cùng lời và seed cho cùng mẫu, khác seed cho khác mẫu", async () => {
  const a = await provider.synthesize({ text: "Hạt được rang", seed: 7 });
  const b = await provider.synthesize({ text: "Hạt được rang", seed: 7 });
  const c = await provider.synthesize({ text: "Hạt được rang", seed: 8 });
  assert.deepEqual(a.samples, b.samples);
  assert.notDeepEqual(a.samples, c.samples);
  assert.equal(a.sampleRate, 48000);
});

test("cắt lặng, chuẩn hoá mức, đệm tới bội của 1.600 mẫu", async () => {
  for (const seed of [1, 2, 3, 99, 12345]) {
    const raw = await provider.synthesize({ text: "Một ly espresso chỉ cần khoảng bảy gam bột", seed });
    const processed = processTake(raw);
    assert.equal(processed.samples.length % SAMPLES_PER_FRAME, 0);
    assert.equal(processed.samples.length, processed.frames * SAMPLES_PER_FRAME);
    assert.ok(processed.samples.length - processed.speechSamples < SAMPLES_PER_FRAME, "đệm tối đa một khung");
    assert.ok(processed.speechSamples < raw.samples.length, "lặng đầu và cuối đã bị cắt");
    assert.ok(Math.abs(processed.samples[0] ?? 0) <= 0.01, "đầu take bắt đầu từ chỗ có tiếng");
    const speech = processed.samples.subarray(0, processed.speechSamples);
    assert.ok(Math.abs(rmsDbfs(speech) - TARGET_RMS_DBFS) < 0.5, `mức RMS lệch đích ở seed ${seed}`);
  }
});

test("take toàn lặng báo lỗi có mã", () => {
  assert.throws(
    () => trimSilence(new Float32Array(1000)),
    (error) => error instanceof VoiceError && error.code === "VOICE_TAKE_SILENT",
  );
});

test("tần số lấy mẫu sai báo lỗi có mã", () => {
  assert.throws(
    () => processTake({ sampleRate: 44100 as never, samples: new Float32Array(10).fill(0.5) }),
    (error) => error instanceof VoiceError && error.code === "VOICE_BAD_AUDIO",
  );
});

test("WAV ghi rồi đọc lại đúng số mẫu", async () => {
  const processed = processTake(await provider.synthesize({ text: "Mỗi sáng", seed: 5 }));
  const wav = encodeWav(processed.samples);
  assert.equal(wav.length, 44 + processed.samples.length * 2);
  assert.equal(decodeWav(wav).length, processed.samples.length);
});
