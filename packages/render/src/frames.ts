// "framemd5" của gói này: giải mã clip ra khung yuv420p thô rồi băm MD5 từng khung, đúng điều muxer framemd5 của FFmpeg làm.
// Remotion đi kèm FFmpeg không có muxer framemd5, nên băm làm trong Node, qua đường ống image2pipe.
import { createHash } from "node:crypto";
import { RenderInternals } from "@remotion/renderer";
import { RenderError } from "./errors.ts";
import { ffprobe, framePtsTimes } from "./ffmpeg.ts";

export interface FrameHashes {
  readonly md5: readonly string[];
  // Mốc thời gian hiển thị (giây) theo thứ tự hiển thị.
  readonly ptsTimes: readonly number[];
}

export async function frameHashes(file: string, timeoutMs = 180_000): Promise<FrameHashes> {
  const probe = await ffprobe(file, { countFrames: false });
  const video = probe.streams.find((s) => s.codec_type === "video");
  if (video?.width === undefined || video.height === undefined) {
    throw new RenderError("RENDER_FFMPEG_FAILED", `${file} không có luồng hình`);
  }
  const frameSize = (video.width * video.height * 3) / 2;
  const md5: string[] = [];
  const child = RenderInternals.callFf({
    bin: "ffmpeg",
    args: ["-hide_banner", "-loglevel", "error", "-i", file, "-an", "-vsync", "passthrough", "-pix_fmt", "yuv420p", "-c:v", "rawvideo", "-f", "image2pipe", "-"],
    indent: false,
    logLevel: "error",
    binariesDirectory: null,
    cancelSignal: undefined,
    options: { buffer: false, timeout: timeoutMs },
  });
  let pending: Buffer = Buffer.alloc(0);
  const drained = new Promise<void>((resolve) => {
    child.stdout?.on("data", (chunk: Buffer) => {
      pending = pending.length === 0 ? chunk : Buffer.concat([pending, chunk]);
      while (pending.length >= frameSize) {
        md5.push(createHash("md5").update(pending.subarray(0, frameSize)).digest("hex"));
        pending = pending.subarray(frameSize);
      }
    });
    child.stdout?.once("end", resolve);
  });
  try {
    await Promise.all([child, drained]);
  } catch (error: unknown) {
    if ((error as { timedOut?: boolean }).timedOut === true) {
      throw new RenderError("RENDER_FFMPEG_TIMEOUT", `giải mã ${file} quá ${timeoutMs} ms`);
    }
    throw new RenderError("RENDER_FFMPEG_FAILED", `giải mã ${file} lỗi: ${(error as Error).message.split("\n").slice(-4).join(" ")}`);
  }
  if (pending.length !== 0) {
    throw new RenderError("RENDER_FFMPEG_FAILED", `giải mã ${file} dư ${pending.length} byte không đủ một khung`);
  }
  return { md5, ptsTimes: await framePtsTimes(file) };
}

export interface ConcatComparison {
  readonly expectedFrames: number;
  readonly actualFrames: number;
  // Chỉ số các khung có MD5 khác giữa bản nối và các clip ghép lại (tính cả khi số khung lệch).
  readonly differingFrames: readonly number[];
  // Mốc thời gian hiển thị đều đúng 1/fps ở mọi khung.
  readonly ptsUniform: boolean;
  // Lệch lớn nhất giữa mốc thời gian thật và chỉ số/fps, tính bằng khung.
  readonly maxPtsDriftFrames: number;
}

export function compareConcat(clips: readonly FrameHashes[], concatenated: FrameHashes, fps: number): ConcatComparison {
  const expected = clips.flatMap((clip) => clip.md5);
  const length = Math.max(expected.length, concatenated.md5.length);
  const differingFrames: number[] = [];
  for (let i = 0; i < length; i++) {
    if (expected[i] !== concatenated.md5[i]) differingFrames.push(i);
  }
  let maxDrift = 0;
  concatenated.ptsTimes.forEach((pts, i) => {
    maxDrift = Math.max(maxDrift, Math.abs(pts * fps - i));
  });
  return {
    expectedFrames: expected.length,
    actualFrames: concatenated.md5.length,
    differingFrames,
    ptsUniform: concatenated.ptsTimes.length === concatenated.md5.length && maxDrift < 0.01,
    maxPtsDriftFrames: maxDrift,
  };
}
