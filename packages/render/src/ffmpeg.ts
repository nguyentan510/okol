// FFmpeg và FFprobe đi kèm Remotion (phiên bản ghim cùng lockfile), không phụ thuộc ffmpeg của máy.
// Bản này không có muxer framemd5 và bộ lọc testsrc, nên phép so khung làm bằng cách giải mã ra khung thô (xem frames.ts).
import { RenderInternals } from "@remotion/renderer";
import { RenderError } from "./errors.ts";

const DEFAULT_TIMEOUT_MS = 120_000;

export interface RunOptions {
  readonly timeoutMs?: number;
}

function errorText(error: unknown): string {
  const e = error as { stderr?: string; shortMessage?: string; message?: string };
  return (e.stderr ?? e.shortMessage ?? e.message ?? String(error)).split("\n").slice(-8).join("\n");
}

async function call(bin: "ffmpeg" | "ffprobe", args: readonly string[], options: RunOptions): Promise<string> {
  const timeout = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  try {
    const result = await RenderInternals.callFf({
      bin,
      args: [...args],
      indent: false,
      logLevel: "error",
      binariesDirectory: null,
      cancelSignal: undefined,
      options: { timeout },
    });
    return result.stdout;
  } catch (error: unknown) {
    if ((error as { timedOut?: boolean }).timedOut === true) {
      throw new RenderError("RENDER_FFMPEG_TIMEOUT", `${bin} quá ${timeout} ms: ${args.slice(0, 6).join(" ")}…`);
    }
    throw new RenderError("RENDER_FFMPEG_FAILED", `${bin} lỗi: ${errorText(error)}`);
  }
}

export async function ffmpeg(args: readonly string[], options: RunOptions = {}): Promise<void> {
  await call("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], options);
}

export interface ProbeStream {
  readonly codec_type?: string;
  readonly codec_name?: string;
  readonly profile?: string;
  readonly pix_fmt?: string;
  readonly width?: number;
  readonly height?: number;
  readonly r_frame_rate?: string;
  readonly avg_frame_rate?: string;
  readonly color_space?: string;
  readonly color_range?: string;
  readonly has_b_frames?: number;
  readonly nb_read_frames?: string;
  readonly sample_rate?: string;
  readonly duration?: string;
}

export interface Probe {
  readonly streams: readonly ProbeStream[];
  readonly format: { readonly format_name?: string; readonly duration?: string; readonly tags?: Readonly<Record<string, string>> };
}

export async function ffprobe(file: string, options: RunOptions & { readonly countFrames?: boolean } = {}): Promise<Probe> {
  const out = await call(
    "ffprobe",
    ["-v", "error", ...(options.countFrames === false ? [] : ["-count_frames"]), "-print_format", "json", "-show_streams", "-show_format", file],
    options,
  );
  return JSON.parse(out) as Probe;
}

// Mốc thời gian hiển thị của từng khung hình, theo thứ tự hiển thị.
export async function framePtsTimes(file: string, options: RunOptions = {}): Promise<number[]> {
  const out = await call("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "frame=pts_time", "-of", "csv=p=0", file], options);
  return out
    .split("\n")
    .map((line) => line.trim().replace(/,$/, ""))
    .filter((line) => line !== "")
    .map(Number)
    .sort((a, b) => a - b);
}
