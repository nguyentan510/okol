import { SAMPLE_RATE, SAMPLES_PER_FRAME } from "@okol/contracts";
import { VoiceError } from "./errors.ts";
import type { PcmAudio } from "./provider.ts";

// Đổi một hằng ở đây thì phải tăng PROCESSING_VERSION: nó nằm trong khoá bộ nhớ đệm.
export const PROCESSING_VERSION = "1";
// Ngưỡng lặng: biên độ tuyệt đối dưới 0,002 (khoảng −54 dBFS).
export const SILENCE_THRESHOLD = 0.002;
// Mức RMS đích của giọng, −20 dBFS. Đích LUFS thật nằm ở file ngưỡng (đang null) và ở bước phối của gói render.
export const TARGET_RMS_DBFS = -20;
export const PEAK_CEILING = 0.9;

export interface ProcessedTake {
  // Mono, 48 kHz, độ dài là bội nguyên của SAMPLES_PER_FRAME.
  samples: Float32Array;
  // Số mẫu có tiếng, sau khi cắt lặng và trước khi đệm.
  speechSamples: number;
  frames: number;
}

export function trimSilence(samples: Float32Array): Float32Array {
  let first = -1;
  let last = -1;
  for (let i = 0; i < samples.length; i += 1) {
    if (Math.abs(samples[i] ?? 0) > SILENCE_THRESHOLD) {
      if (first === -1) first = i;
      last = i;
    }
  }
  if (first === -1) throw new VoiceError("VOICE_TAKE_SILENT", "take không có mẫu nào vượt ngưỡng lặng");
  return samples.slice(first, last + 1);
}

export function rmsDbfs(samples: Float32Array): number {
  let sum = 0;
  for (const x of samples) sum += x * x;
  return 10 * Math.log10(sum / Math.max(1, samples.length));
}

export function normalizeLevel(samples: Float32Array): Float32Array {
  let peak = 0;
  for (const x of samples) peak = Math.max(peak, Math.abs(x));
  const wanted = 10 ** ((TARGET_RMS_DBFS - rmsDbfs(samples)) / 20);
  const gain = Math.min(wanted, PEAK_CEILING / peak);
  return samples.map((x) => x * gain);
}

export function padToFrames(samples: Float32Array): Float32Array {
  const frames = Math.max(1, Math.ceil(samples.length / SAMPLES_PER_FRAME));
  const out = new Float32Array(frames * SAMPLES_PER_FRAME);
  out.set(samples);
  return out;
}

// Thứ tự: cắt lặng, chuẩn hoá mức, đệm lặng cuối tới bội của khung.
export function processTake(audio: PcmAudio): ProcessedTake {
  if (audio.sampleRate !== SAMPLE_RATE) {
    throw new VoiceError("VOICE_BAD_AUDIO", `tần số lấy mẫu ${String(audio.sampleRate)}, phải là ${SAMPLE_RATE}`);
  }
  if (audio.samples.some((x) => !Number.isFinite(x))) {
    throw new VoiceError("VOICE_BAD_AUDIO", "âm thanh có mẫu không hữu hạn");
  }
  const trimmed = trimSilence(audio.samples);
  const padded = padToFrames(normalizeLevel(trimmed));
  return { samples: padded, speechSamples: trimmed.length, frames: padded.length / SAMPLES_PER_FRAME };
}

// WAV PCM 16 bit mono 48 kHz, cùng định dạng với fixtures/demo/audio.
export function encodeWav(samples: Float32Array): Uint8Array {
  const dataBytes = samples.length * 2;
  const out = Buffer.alloc(44 + dataBytes);
  out.write("RIFF", 0, "ascii");
  out.writeUInt32LE(36 + dataBytes, 4);
  out.write("WAVE", 8, "ascii");
  out.write("fmt ", 12, "ascii");
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(1, 22);
  out.writeUInt32LE(SAMPLE_RATE, 24);
  out.writeUInt32LE(SAMPLE_RATE * 2, 28);
  out.writeUInt16LE(2, 32);
  out.writeUInt16LE(16, 34);
  out.write("data", 36, "ascii");
  out.writeUInt32LE(dataBytes, 40);
  samples.forEach((x, i) => {
    out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x)) * 32767), 44 + i * 2);
  });
  return out;
}

export function decodeWav(bytes: Uint8Array): Float32Array {
  const buf = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (buf.length < 44 || buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 36, 40) !== "data") {
    throw new VoiceError("VOICE_BAD_AUDIO", "không phải WAV PCM 16 bit do package này ghi");
  }
  const count = buf.readUInt32LE(40) / 2;
  const out = new Float32Array(count);
  for (let i = 0; i < count; i += 1) out[i] = buf.readInt16LE(44 + i * 2) / 32767;
  return out;
}
