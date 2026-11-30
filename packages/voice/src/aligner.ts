import { VoiceError } from "./errors.ts";
import { countSyllables } from "./syllables.ts";

export interface AlignInput {
  beatId: string;
  // Từ đọc của beat (khớp wordIndex của timeline).
  spokenWords: string[];
  // Số mẫu có tiếng trong take (sau cắt lặng, trước đệm). Từ đầu tiên bắt đầu ở mẫu 0.
  speechSamples: number;
  // Âm thanh take đã xử lý; chỉ đọc khi bộ căn chỉnh cần (ví dụ Whisper).
  audio: () => Float32Array;
}

export interface AlignedWord {
  wordIndex: number;
  // Mẫu bắt đầu, tính từ đầu take.
  startSample: number;
  // true khi là ước lượng, không phải mốc đo hay mốc ranh giới take.
  approximate: boolean;
}

// Giao diện để thay bản Whisper sau. Phải trả đúng một phần tử cho mỗi từ đọc, theo thứ tự.
export interface Aligner {
  readonly id: string;
  readonly version: string;
  align(input: AlignInput): Promise<AlignedWord[]>;
}

// Bản mặc định: từ đầu tiên nằm ở ranh giới take (chính xác); các từ sau chia đều theo âm tiết
// trên đoạn có tiếng (xấp xỉ: không biết nhịp đọc thật, sai số tăng theo độ dài câu).
export class SyllableAligner implements Aligner {
  readonly id = "syllable-even";
  readonly version = "1";

  async align(input: AlignInput): Promise<AlignedWord[]> {
    if (input.spokenWords.length === 0) {
      throw new VoiceError("VOICE_ALIGNER_FAILED", `beat ${input.beatId} không có từ đọc`);
    }
    const counts = input.spokenWords.map(countSyllables);
    const total = counts.reduce((a, b) => a + b, 0);
    let before = 0;
    return counts.map((count, wordIndex) => {
      const startSample = Math.floor((input.speechSamples * before) / total);
      before += count;
      return { wordIndex, startSample, approximate: wordIndex > 0 };
    });
  }
}
