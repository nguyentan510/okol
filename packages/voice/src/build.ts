import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  FPS,
  SAMPLES_PER_FRAME,
  SAMPLE_RATE,
  ScriptSchema,
  SegmentSpecSchema,
  TimelineSchema,
  type Script,
  type ScriptBeat,
  type SegmentSpec,
  type Timeline,
  type TimelineCue,
  type TimelineSegment,
  type TimelineTake,
} from "@okol/contracts";
import type { Aligner } from "./aligner.ts";
import { SyllableAligner } from "./aligner.ts";
import { decodeWav, encodeWav, processTake } from "./audio.ts";
import { TakeCache, takeCacheKey } from "./cache.ts";
import { resolveCueWord, type CueRef } from "./cues.ts";
import { VoiceError } from "./errors.ts";
import type { TtsProvider } from "./provider.ts";
import { buildBeatWords } from "./words.ts";

export interface BuildVoiceOptions {
  script: unknown;
  segments: unknown[];
  provider: TtsProvider;
  cache: TakeCache;
  // Seed gốc của dự án; seed của take suy từ seed gốc và mã beat.
  seed?: number;
  aligner?: Aligner;
  // Mốc lời cần xuất ngoài từ đầu tiên của mỗi beat (luôn có).
  cues?: CueRef[];
  // Có `outDir` thì ghi `audio/<take>.wav` và `timeline.json` vào đó.
  outDir?: string;
}

export interface BuiltTake {
  id: string;
  beatId: string;
  cacheKey: string;
  cacheHit: boolean;
  sha256: string;
  wav: Uint8Array;
}

export interface BuildVoiceResult {
  timeline: Timeline;
  takes: BuiltTake[];
  // Mốc lời trong timeline có vị trí là ước lượng của bộ căn chỉnh.
  approximateCues: { beatId: string; wordIndex: number }[];
  cacheHits: number;
  cacheMisses: number;
}

export function beatSeed(baseSeed: number, beatId: string): number {
  return createHash("sha256").update(`${baseSeed}:${beatId}`).digest().readUInt32BE(0);
}

// Take đánh số theo thứ tự beat trong nhóm giọng: `<nhóm giọng>.t<NN>`.
export function assignTakeIds(script: Script): Map<string, string> {
  const ids = new Map<string, string>();
  const counters = new Map<string, number>();
  for (const chapter of script.chapters) {
    for (const beat of chapter.beats) {
      const n = (counters.get(beat.voiceGroup) ?? 0) + 1;
      counters.set(beat.voiceGroup, n);
      ids.set(beat.id, `${beat.voiceGroup}.t${String(n).padStart(2, "0")}`);
    }
  }
  return ids;
}

export async function buildVoice(options: BuildVoiceOptions): Promise<BuildVoiceResult> {
  const script = ScriptSchema.parse(options.script);
  const segmentSpecs = options.segments.map((s) => SegmentSpecSchema.parse(s));
  const aligner = options.aligner ?? new SyllableAligner();
  const baseSeed = options.seed ?? 0;
  const takeIds = assignTakeIds(script);
  const beats = new Map<string, ScriptBeat>();
  for (const chapter of script.chapters) for (const beat of chapter.beats) beats.set(beat.id, beat);

  // Mốc lời trỏ vào beat không có trong phân đoạn nào là lỗi, không được bỏ qua.
  const segmentOfBeat = new Map<string, string>();
  for (const spec of segmentSpecs) for (const beatId of spec.beats) segmentOfBeat.set(beatId, spec.id);
  for (const ref of options.cues ?? []) {
    if (!segmentOfBeat.has(ref.beatId)) {
      const where = beats.has(ref.beatId) ? "có trong kịch bản nhưng không thuộc phân đoạn nào" : "không có trong kịch bản";
      throw new VoiceError("VOICE_CUE_UNKNOWN_BEAT", `mốc lời trỏ tới beat ${ref.beatId}: beat ${where}`);
    }
  }

  const takes: BuiltTake[] = [];
  const timelineSegments: TimelineSegment[] = [];
  const approximateCues: { beatId: string; wordIndex: number }[] = [];
  let cacheHits = 0;
  let cacheMisses = 0;
  let segmentStart = 0;

  for (const spec of segmentSpecs) {
    const timelineTakes: TimelineTake[] = [];
    const cues: TimelineCue[] = [];
    let takeStart = 0;
    for (const beatId of spec.beats) {
      const beat = beats.get(beatId);
      const takeId = takeIds.get(beatId);
      if (beat === undefined || takeId === undefined) {
        throw new VoiceError("VOICE_UNKNOWN_BEAT", `phân đoạn ${spec.id} nhắc beat ${beatId} không có trong kịch bản`);
      }
      const words = buildBeatWords(beat);
      const say = beat.say ?? beat.text;
      const seed = beatSeed(baseSeed, beatId);
      const cacheKey = takeCacheKey({ say, seed, provider: options.provider });

      let cached = options.cache.get(cacheKey);
      const cacheHit = cached !== null;
      if (cached === null) {
        const processed = processTake(await options.provider.synthesize({ text: say, seed }));
        cached = { wav: encodeWav(processed.samples), speechSamples: processed.speechSamples };
        options.cache.set(cacheKey, cached);
        cacheMisses += 1;
      } else {
        cacheHits += 1;
      }
      const wav = cached.wav;
      const samples = (wav.length - 44) / 2;
      const durationFrames = samples / SAMPLES_PER_FRAME;
      takes.push({
        id: takeId,
        beatId,
        cacheKey,
        cacheHit,
        sha256: createHash("sha256").update(wav).digest("hex"),
        wav,
      });
      timelineTakes.push({
        id: takeId,
        beatId,
        file: `audio/${takeId}.wav`,
        startFrame: takeStart,
        durationFrames,
        samples,
      });

      const wanted = new Set<number>([0]);
      for (const ref of options.cues ?? []) {
        if (ref.beatId === beatId) wanted.add(resolveCueWord(ref, words));
      }
      const speechSamples = cached.speechSamples;
      const aligned = await aligner.align({
        beatId,
        spokenWords: words.spokenWords,
        speechSamples,
        audio: () => decodeWav(wav),
      });
      if (aligned.length !== words.spokenWords.length) {
        throw new VoiceError(
          "VOICE_ALIGNER_FAILED",
          `bộ căn chỉnh ${aligner.id} trả ${aligned.length} từ cho beat ${beatId}, cần ${words.spokenWords.length}`,
        );
      }
      for (const wordIndex of [...wanted].sort((a, b) => a - b)) {
        const word = aligned[wordIndex];
        if (word === undefined || word.wordIndex !== wordIndex || word.startSample < 0 || word.startSample >= samples) {
          throw new VoiceError("VOICE_ALIGNER_FAILED", `bộ căn chỉnh ${aligner.id} trả mốc sai cho ${beatId} từ ${wordIndex}`);
        }
        cues.push({ beatId, wordIndex, frame: takeStart + Math.floor(word.startSample / SAMPLES_PER_FRAME) });
        if (word.approximate) approximateCues.push({ beatId, wordIndex });
      }
      takeStart += durationFrames;
    }
    timelineSegments.push({
      id: spec.id,
      startFrame: segmentStart,
      durationFrames: takeStart,
      takes: timelineTakes,
      cues,
    });
    segmentStart += takeStart;
  }

  const timeline = TimelineSchema.parse({
    project: script.project,
    fps: FPS,
    sampleRate: SAMPLE_RATE,
    durationFrames: segmentStart,
    segments: timelineSegments,
  } satisfies Timeline);

  if (options.outDir !== undefined) {
    mkdirSync(path.join(options.outDir, "audio"), { recursive: true });
    for (const take of takes) writeFileSync(path.join(options.outDir, "audio", `${take.id}.wav`), take.wav);
    writeFileSync(path.join(options.outDir, "timeline.json"), `${JSON.stringify(timeline, null, 2)}\n`);
  }
  return { timeline, takes, approximateCues, cacheHits, cacheMisses };
}

export type { SegmentSpec };
