// Lát cắt dọc: giọng → dựng phân đoạn (qua bộ nhớ đệm) → nối không nén lại → ghép tiếng. Dùng đúng API của các package.
import { appendFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { SAMPLE_RATE, SAMPLES_PER_FRAME } from "../../packages/contracts/src/index.ts";
import { buildSegmentClip, concatClips, loadProfile, muxAudio, renderSegment } from "../../packages/render/src/index.ts";
import type { RenderSegmentOptions } from "../../packages/render/src/index.ts";
import { ffprobe } from "../../packages/render/src/ffmpeg.ts";
import { ClipCache } from "../../packages/store/src/index.ts";
import { decodeWav, encodeWav } from "../../packages/voice/src/index.ts";
import { DOCKERFILE, KIT_DIR, OUT_DIR, PROFILE_FILE, prepareProject } from "./workspace.ts";
import type { SliceProject } from "./workspace.ts";

export interface SegmentRun {
  readonly id: string;
  readonly cacheHit: boolean;
  readonly ms: number;
  readonly key: string;
}

export interface SliceResult {
  readonly concurrency: number;
  readonly voiceMs: number;
  readonly voice: SliceProject["voice"];
  readonly segments: readonly SegmentRun[];
  readonly renderedSegments: number;
  readonly cacheHits: number;
  readonly concatMs: number;
  readonly muxMs: number;
  readonly totalMs: number;
  readonly finalFrames: number;
  readonly timelineFrames: number;
  readonly finalFile: string;
  readonly audioSamples: number;
  readonly audioSeconds: number;
  readonly videoSeconds: number;
}

export interface SliceOptions {
  readonly concurrency: number;
  readonly cacheDir: string;
  readonly projectName?: string;
  // File JSONL ghi từng sự kiện (bắt đầu/xong dựng) để phép thử ngắt tiến trình đếm được số lần dựng thật.
  readonly eventLog?: string;
  readonly outName?: string;
}

function event(file: string | undefined, data: Record<string, unknown>): void {
  if (file === undefined) return;
  appendFileSync(file, `${JSON.stringify({ at: new Date().toISOString(), pid: process.pid, ...data })}\n`);
}

// Ghép các take theo thứ tự thành một track; take liền nhau trong timeline nên chỉ cần nối mẫu (kiểm bằng startFrame).
function buildTrack(project: SliceProject, file: string): number {
  const chunks: Float32Array[] = [];
  let at = 0;
  for (const segment of project.inputs.timeline.segments) {
    for (const take of segment.takes) {
      const start = segment.startFrame + take.startFrame;
      if (start !== at) throw new Error(`BENCH_TAKE_GAP: take ${take.id} bắt đầu khung ${start}, track đang ở khung ${at}`);
      const samples = decodeWav(readFileSync(path.join(project.dir, take.file)));
      if (samples.length !== take.samples) throw new Error(`BENCH_TAKE_SAMPLES: ${take.id} có ${samples.length} mẫu, timeline ghi ${take.samples}`);
      chunks.push(samples);
      at += take.durationFrames;
    }
  }
  const total = chunks.reduce((n, c) => n + c.length, 0);
  const track = new Float32Array(total);
  let offset = 0;
  for (const c of chunks) {
    track.set(c, offset);
    offset += c.length;
  }
  writeFileSync(file, encodeWav(track));
  return total;
}

// Gói webpack chung nằm cạnh đệm clip: xoá đệm lạnh thì xoá cả gói (cli.ts).
export function bundleDirFor(cacheDir: string): string {
  return `${cacheDir}.bundles`;
}

export async function runSlice(options: SliceOptions): Promise<SliceResult> {
  const t0 = performance.now();
  const profile = loadProfile(PROFILE_FILE);
  const log = options.eventLog;
  const tVoice = performance.now();
  const project = await prepareProject(options.projectName ?? "slice");
  const voiceMs = Math.round(performance.now() - tVoice);
  event(log, { type: "voice-done", ...project.voice, ms: voiceMs });

  const cache = new ClipCache(options.cacheDir);
  const runs: SegmentRun[] = [];
  for (const segment of project.inputs.timeline.segments) {
    const t = performance.now();
    event(log, { type: "segment-start", segment: segment.id });
    const built = await buildSegmentClip({
      project: project.inputs,
      segmentId: segment.id,
      profile,
      dockerfile: DOCKERFILE,
      kitDir: KIT_DIR,
      cache,
      sceneFrames: project.sceneFrames[segment.id] ?? [segment.durationFrames],
      concurrency: options.concurrency,
      bundleDir: bundleDirFor(options.cacheDir),
      renderClip: async (o: RenderSegmentOptions) => {
        event(log, { type: "render-begin", segment: segment.id, concurrency: options.concurrency });
        const r = await renderSegment(o);
        event(log, { type: "render-end", segment: segment.id });
        return r;
      },
    });
    const elapsed = Math.round(performance.now() - t);
    runs.push({ id: segment.id, cacheHit: built.cacheHit, ms: elapsed, key: built.key });
    event(log, { type: "segment-done", segment: segment.id, cacheHit: built.cacheHit, ms: elapsed, key: built.key });
  }

  const outDir = path.join(OUT_DIR, options.outName ?? "final");
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  const clips = runs.map((r) => cache.clipPath(r.key));

  const tConcat = performance.now();
  const joined = path.join(outDir, "joined.mp4");
  const concatFrames = await concatClips(clips, joined, profile);
  const concatMs = Math.round(performance.now() - tConcat);

  const tMux = performance.now();
  const wav = path.join(outDir, "track.wav");
  const audioSamples = buildTrack(project, wav);
  const finalFile = path.join(outDir, "final.mp4");
  await muxAudio(joined, wav, finalFile);
  const muxMs = Math.round(performance.now() - tMux);

  // Bản cuối có tiếng nên assertClip (hồ sơ không tiếng) không áp được: đếm khung luồng hình bằng ffprobe.
  const probe = await ffprobe(finalFile);
  const video = probe.streams.find((s) => s.codec_type === "video");
  const audio = probe.streams.find((s) => s.codec_type === "audio");
  const finalFrames = Number(video?.nb_read_frames ?? "NaN");
  const audioSeconds = Number(audio?.duration ?? "NaN");
  const videoSeconds = Number(video?.duration ?? "NaN");
  if (Math.abs(audioSeconds - videoSeconds) > 2 / 30) throw new Error(`BENCH_AV_DRIFT: tiếng ${audioSeconds} s, hình ${videoSeconds} s`);
  const timelineFrames = project.inputs.timeline.durationFrames;
  if (finalFrames !== timelineFrames || concatFrames !== timelineFrames) {
    throw new Error(`BENCH_FINAL_COUNT: bản cuối ${finalFrames} khung, bản nối ${concatFrames}, timeline ${timelineFrames}`);
  }
  if (audioSamples !== timelineFrames * SAMPLES_PER_FRAME || SAMPLE_RATE !== 48000) {
    throw new Error(`BENCH_AUDIO_COUNT: track ${audioSamples} mẫu, cần ${timelineFrames * SAMPLES_PER_FRAME}`);
  }
  const result: SliceResult = {
    concurrency: options.concurrency,
    voiceMs,
    voice: project.voice,
    segments: runs,
    renderedSegments: runs.filter((r) => !r.cacheHit).length,
    cacheHits: runs.filter((r) => r.cacheHit).length,
    concatMs,
    muxMs,
    totalMs: Math.round(performance.now() - t0),
    finalFrames,
    timelineFrames,
    finalFile,
    audioSamples,
    audioSeconds,
    videoSeconds,
  };
  event(log, { type: "slice-done", ...result });
  return result;
}
