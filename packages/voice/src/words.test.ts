import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveCueWord } from "./cues.ts";
import { VoiceError } from "./errors.ts";
import { countSyllables } from "./syllables.ts";
import { buildBeatWords } from "./words.ts";

const beat = {
  id: "c1.b02",
  text: "Hạt được rang ở khoảng 200 độ.",
  say: "Hạt được rang ở khoảng hai trăm độ.",
  tokens: [{ text: "200", say: ["hai", "trăm"] }],
};

function codeOf(fn: () => unknown): string {
  try {
    fn();
  } catch (error) {
    if (error instanceof VoiceError) return error.code;
    throw error;
  }
  return "NO_ERROR";
}

test("đếm âm tiết: từ Việt là 1, từ mượn theo cụm nguyên âm", () => {
  assert.equal(countSyllables("khoảng"), 1);
  assert.equal(countSyllables("được"), 1);
  assert.equal(countSyllables("espresso"), 3);
  assert.equal(countSyllables("kg"), 1);
});

test("bảng tokens ánh xạ chữ hiện sang từ đọc", () => {
  const words = buildBeatWords(beat);
  assert.equal(words.spokenWords.length, 8);
  assert.deepEqual(words.map[5], { textIndex: 5, spokenStart: 5, spokenCount: 2 });
  // "độ" là chữ hiện thứ 6 nhưng từ đọc thứ 7: số "200" đọc thành hai từ.
  assert.deepEqual(words.map[6], { textIndex: 6, spokenStart: 7, spokenCount: 1 });
});

test("mốc lời theo cụm chữ hiện phân giải qua tokens", () => {
  const words = buildBeatWords(beat);
  assert.equal(resolveCueWord({ beatId: "c1.b02", text: "200" }, words), 5);
  assert.equal(resolveCueWord({ beatId: "c1.b02", text: "độ" }, words), 7);
  assert.equal(resolveCueWord({ beatId: "c1.b02", wordIndex: 6 }, words), 6);
});

test("mốc lời không phân giải được báo lỗi có mã", () => {
  const words = buildBeatWords(beat);
  assert.equal(codeOf(() => resolveCueWord({ beatId: "c1.b02", text: "nghìn" }, words)), "VOICE_CUE_UNRESOLVED");
  assert.equal(codeOf(() => resolveCueWord({ beatId: "c1.b02", wordIndex: 8 }, words)), "VOICE_CUE_OUT_OF_RANGE");
  assert.equal(codeOf(() => resolveCueWord({ beatId: "c1.b02", text: "độ", occurrence: 2 }, words)), "VOICE_CUE_UNRESOLVED");
  const repeated = buildBeatWords({ id: "c1.b01", text: "Hạt rồi lại hạt.", say: null, tokens: [] });
  assert.equal(codeOf(() => resolveCueWord({ beatId: "c1.b01", text: "hạt" }, repeated)), "VOICE_CUE_AMBIGUOUS");
  assert.equal(resolveCueWord({ beatId: "c1.b01", text: "hạt", occurrence: 2 }, repeated), 3);
});

test("bảng tokens lệch lời đọc là lỗi, không im lặng", () => {
  assert.equal(
    codeOf(() => buildBeatWords({ ...beat, tokens: [{ text: "200", say: ["hai", "mươi"] }] })),
    "VOICE_TOKENS_MISMATCH",
  );
  assert.equal(codeOf(() => buildBeatWords({ ...beat, tokens: [] })), "VOICE_TOKENS_MISMATCH");
  assert.equal(
    codeOf(() => buildBeatWords({ ...beat, tokens: [...beat.tokens, { text: "1913", say: ["một"] }] })),
    "VOICE_TOKEN_UNUSED",
  );
});
