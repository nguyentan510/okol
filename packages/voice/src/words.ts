import type { ScriptBeat } from "@okol/contracts";
import { VoiceError } from "./errors.ts";

// Chuẩn hoá để so khớp: NFC, chữ thường, bỏ dấu câu ở hai đầu.
export function normalizeWord(word: string): string {
  return word
    .normalize("NFC")
    .toLowerCase()
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
}

export function splitWords(text: string): string[] {
  return text
    .split(/\s+/u)
    .map((word) => word.trim())
    .filter((word) => normalizeWord(word) !== "");
}

// Một từ chữ hiện và đoạn từ đọc nó ứng với.
export interface WordMapEntry {
  textIndex: number;
  spokenStart: number;
  spokenCount: number;
}

export interface BeatWords {
  beatId: string;
  textWords: string[];
  spokenWords: string[];
  map: WordMapEntry[];
}

// Từ đọc (wordIndex của timeline) là từ ngăn bởi khoảng trắng trong `say ?? text`.
// Bảng `tokens` nối chữ hiện với từ đọc; mọi lệch đều là lỗi, không im lặng.
export function buildBeatWords(beat: Pick<ScriptBeat, "id" | "text" | "say" | "tokens">): BeatWords {
  const textWords = splitWords(beat.text);
  const spokenWords = splitWords(beat.say ?? beat.text);
  const tokens = beat.tokens.map((token) => ({
    text: splitWords(token.text).map(normalizeWord),
    say: token.say.flatMap(splitWords).map(normalizeWord),
    used: false,
  }));
  const map: WordMapEntry[] = [];
  let j = 0;
  let i = 0;
  const mismatch = (detail: string): never => {
    throw new VoiceError("VOICE_TOKENS_MISMATCH", `beat ${beat.id}: ${detail}`);
  };
  while (i < textWords.length) {
    const token = tokens.find(
      (t) => t.text.length > 0 && t.text.every((w, k) => normalizeWord(textWords[i + k] ?? "") === w),
    );
    if (token !== undefined) {
      token.used = true;
      token.say.forEach((w, k) => {
        if (normalizeWord(spokenWords[j + k] ?? "") !== w) {
          mismatch(`âm tiết "${w}" của token "${token.text.join(" ")}" không khớp lời đọc ở vị trí ${j + k}`);
        }
      });
      for (let k = 0; k < token.text.length; k += 1) {
        map.push({ textIndex: i + k, spokenStart: j, spokenCount: token.say.length });
      }
      i += token.text.length;
      j += token.say.length;
      continue;
    }
    if (normalizeWord(spokenWords[j] ?? "") !== normalizeWord(textWords[i] ?? "")) {
      mismatch(`chữ "${textWords[i]}" không có token và không khớp từ đọc "${spokenWords[j] ?? "(hết)"}" ở vị trí ${j}`);
    }
    map.push({ textIndex: i, spokenStart: j, spokenCount: 1 });
    i += 1;
    j += 1;
  }
  if (j !== spokenWords.length) {
    mismatch(`lời đọc còn ${spokenWords.length - j} từ chưa có chữ hiện tương ứng`);
  }
  const unused = tokens.find((t) => !t.used);
  if (unused !== undefined) {
    throw new VoiceError("VOICE_TOKEN_UNUSED", `beat ${beat.id}: token "${unused.text.join(" ")}" không xuất hiện trong phụ đề`);
  }
  return { beatId: beat.id, textWords, spokenWords, map };
}
