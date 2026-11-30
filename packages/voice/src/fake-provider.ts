import { createHash } from "node:crypto";
import { SAMPLE_RATE } from "@okol/contracts";
import { countSyllables } from "./syllables.ts";
import { splitWords } from "./words.ts";
import type { PcmAudio, SynthesizeRequest, TtsProvider } from "./provider.ts";

// 160 ms mỗi âm tiết ở 48 kHz.
export const FAKE_SYLLABLE_SAMPLES = 7680;

function hash32(input: string): number {
  return createHash("sha256").update(input).digest().readUInt32BE(0);
}

function lead(seed: number): number {
  return 2400 + (seed % 4800);
}

function tail(seed: number): number {
  return 3000 + (seed % 6000);
}

// Vị trí mẫu bắt đầu của từng từ trong âm thanh thô (đã tính lặng đầu); dùng cho ca thử bộ căn chỉnh.
export function fakeWordStartSamples(text: string, seed: number): number[] {
  const starts: number[] = [];
  let at = lead(seed);
  for (const word of splitWords(text)) {
    starts.push(at);
    at += countSyllables(word) * FAKE_SYLLABLE_SAMPLES;
  }
  return starts;
}

// Provider giả tất định: mỗi âm tiết là một đoạn sin có đường bao, tần số lấy từ hash của từ.
// Có lặng đầu và cuối (độ dài theo seed) và biên độ theo seed, để cắt lặng và chuẩn hoá có việc làm.
// Không cần mạng hay model.
export class FakeToneProvider implements TtsProvider {
  readonly id = "fake-tone";
  readonly version = "1";

  async synthesize(request: SynthesizeRequest): Promise<PcmAudio> {
    const words = splitWords(request.text);
    const syllables = words.reduce((sum, word) => sum + countSyllables(word), 0);
    const head = lead(request.seed);
    const samples = new Float32Array(head + syllables * FAKE_SYLLABLE_SAMPLES + tail(request.seed));
    const amplitude = 0.12 + (request.seed % 100) / 1000;
    let at = head;
    for (const word of words) {
      const frequency = 140 + (hash32(`${request.seed}:${word}`) % 220);
      const count = countSyllables(word);
      for (let s = 0; s < count; s += 1) {
        for (let n = 0; n < FAKE_SYLLABLE_SAMPLES; n += 1) {
          const envelope = Math.sin((Math.PI * n) / FAKE_SYLLABLE_SAMPLES) ** 2;
          samples[at + n] = amplitude * envelope * Math.sin((2 * Math.PI * frequency * n) / SAMPLE_RATE);
        }
        at += FAKE_SYLLABLE_SAMPLES;
      }
    }
    return { sampleRate: SAMPLE_RATE, samples };
  }
}
