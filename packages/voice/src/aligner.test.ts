import assert from "node:assert/strict";
import { test } from "node:test";
import { SAMPLES_PER_FRAME } from "@okol/contracts";
import { SyllableAligner } from "./aligner.ts";
import { processTake } from "./audio.ts";
import { fakeWordStartSamples, FakeToneProvider } from "./fake-provider.ts";
import { splitWords } from "./words.ts";

test("bộ căn chỉnh mặc định: từ đầu chính xác, từ sau đánh dấu xấp xỉ", async () => {
  const text = "Một ly espresso chỉ cần khoảng bảy gam bột";
  const aligned = await new SyllableAligner().align({
    beatId: "c2.b02",
    spokenWords: splitWords(text),
    speechSamples: 100000,
    audio: () => new Float32Array(0),
  });
  assert.equal(aligned.length, 9);
  assert.deepEqual(aligned[0], { wordIndex: 0, startSample: 0, approximate: false });
  assert.ok(aligned.slice(1).every((w) => w.approximate));
  assert.ok(aligned.every((w, i) => i === 0 || w.startSample > (aligned[i - 1]?.startSample ?? 0)));
});

test("trên giọng giả, mốc xấp xỉ lệch tối đa một khung so với mốc thật của provider", async () => {
  const text = "Hạt được rang ở khoảng hai trăm độ";
  const seed = 42;
  const raw = await new FakeToneProvider().synthesize({ text, seed });
  const processed = processTake(raw);
  const aligned = await new SyllableAligner().align({
    beatId: "c1.b02",
    spokenWords: splitWords(text),
    speechSamples: processed.speechSamples,
    audio: () => processed.samples,
  });
  const truth = fakeWordStartSamples(text, seed);
  const first = truth[0] ?? 0;
  aligned.forEach((word, i) => {
    const expected = (truth[i] ?? 0) - first;
    assert.ok(
      Math.abs(Math.floor(word.startSample / SAMPLES_PER_FRAME) - Math.floor(expected / SAMPLES_PER_FRAME)) <= 1,
      `từ ${i} lệch quá một khung`,
    );
  });
});
