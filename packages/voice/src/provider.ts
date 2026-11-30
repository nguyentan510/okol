import { SAMPLE_RATE } from "@okol/contracts";

export interface PcmAudio {
  sampleRate: typeof SAMPLE_RATE;
  // Mono, giá trị trong [-1, 1].
  samples: Float32Array;
}

export interface SynthesizeRequest {
  // Lời đọc (`say`, hoặc `text` khi `say` là null).
  text: string;
  seed: number;
}

// Một provider TTS. `version` đổi khi giọng đổi: nó nằm trong khoá bộ nhớ đệm.
export interface TtsProvider {
  readonly id: string;
  readonly version: string;
  synthesize(request: SynthesizeRequest): Promise<PcmAudio>;
}
