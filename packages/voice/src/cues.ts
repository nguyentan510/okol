import { VoiceError } from "./errors.ts";
import { normalizeWord, splitWords, type BeatWords } from "./words.ts";

// Tham chiếu một mốc lời: chỉ số từ đọc trực tiếp, hoặc cụm chữ hiện (phân giải qua `tokens`).
export type CueRef =
  | { beatId: string; wordIndex: number }
  | { beatId: string; text: string; occurrence?: number };

// Trả chỉ số từ đọc. Không phân giải được thì báo lỗi có mã.
export function resolveCueWord(ref: CueRef, words: BeatWords): number {
  if ("wordIndex" in ref) {
    if (!Number.isInteger(ref.wordIndex) || ref.wordIndex < 0 || ref.wordIndex >= words.spokenWords.length) {
      throw new VoiceError(
        "VOICE_CUE_OUT_OF_RANGE",
        `mốc lời ${ref.beatId} từ ${ref.wordIndex}: beat chỉ có ${words.spokenWords.length} từ đọc`,
      );
    }
    return ref.wordIndex;
  }
  const phrase = splitWords(ref.text).map(normalizeWord);
  if (phrase.length === 0) {
    throw new VoiceError("VOICE_CUE_UNRESOLVED", `mốc lời ${ref.beatId} có cụm rỗng`);
  }
  const hits: number[] = [];
  const normalized = words.textWords.map(normalizeWord);
  for (let i = 0; i + phrase.length <= normalized.length; i += 1) {
    if (phrase.every((w, k) => normalized[i + k] === w)) hits.push(i);
  }
  if (hits.length === 0) {
    throw new VoiceError("VOICE_CUE_UNRESOLVED", `mốc lời ${ref.beatId}: cụm "${ref.text}" không có trong phụ đề`);
  }
  const occurrence = ref.occurrence ?? 1;
  if (ref.occurrence === undefined && hits.length > 1) {
    throw new VoiceError(
      "VOICE_CUE_AMBIGUOUS",
      `mốc lời ${ref.beatId}: cụm "${ref.text}" xuất hiện ${hits.length} lần, cần chỉ rõ occurrence`,
    );
  }
  const textIndex = hits[occurrence - 1];
  if (textIndex === undefined) {
    throw new VoiceError(
      "VOICE_CUE_UNRESOLVED",
      `mốc lời ${ref.beatId}: cụm "${ref.text}" chỉ xuất hiện ${hits.length} lần, không có lần thứ ${occurrence}`,
    );
  }
  const entry = words.map[textIndex];
  if (entry === undefined) {
    throw new VoiceError("VOICE_CUE_UNRESOLVED", `mốc lời ${ref.beatId}: cụm "${ref.text}" không có trong bảng tokens`);
  }
  return entry.spokenStart;
}
