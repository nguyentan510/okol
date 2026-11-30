import { mkdirSync } from "node:fs";
import path from "node:path";
import { RenderError } from "./errors.ts";
import { ffmpeg, ffprobe } from "./ffmpeg.ts";

export const SAMPLE_RATE = 48_000;

// Ghép một track tiếng (WAV 48 kHz) vào clip không tiếng: luồng hình sao chép nguyên (-c:v copy), tiếng mã hoá AAC.
export async function muxAudio(video: string, wav: string, output: string): Promise<void> {
  const probe = await ffprobe(wav, { countFrames: false });
  const audio = probe.streams.find((s) => s.codec_type === "audio");
  if (audio === undefined || Number(audio.sample_rate) !== SAMPLE_RATE) {
    throw new RenderError("RENDER_AUDIO_FORMAT", `${wav} phải là âm thanh ${SAMPLE_RATE} Hz, có ${String(audio?.sample_rate)}`);
  }
  mkdirSync(path.dirname(path.resolve(output)), { recursive: true });
  await ffmpeg(["-i", video, "-i", wav, "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", String(SAMPLE_RATE), "-movflags", "+faststart", output]);
}
