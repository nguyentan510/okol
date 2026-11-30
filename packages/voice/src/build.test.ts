import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { SAMPLES_PER_FRAME, TimelineSchema, type Script } from "@okol/contracts";
import { buildVoice, assignTakeIds, type BuildVoiceResult } from "./build.ts";
import { TakeCache } from "./cache.ts";
import { VoiceError } from "./errors.ts";
import { FakeToneProvider } from "./fake-provider.ts";
import type { PcmAudio, SynthesizeRequest, TtsProvider } from "./provider.ts";
import { demoSegments, readDemo, tempDir } from "./test-support.ts";

// Provider đếm lời gọi để chứng minh take nào được đọc lại.
class CountingProvider implements TtsProvider {
  readonly id = "fake-tone";
  readonly version = "1";
  readonly calls: string[] = [];
  private readonly inner = new FakeToneProvider();

  async synthesize(request: SynthesizeRequest): Promise<PcmAudio> {
    this.calls.push(request.text);
    return this.inner.synthesize(request);
  }
}

const CUES = [
  { beatId: "c1.b02", text: "200" },
  { beatId: "c2.b02", text: "7" },
];

async function build(script: unknown, cacheDir: string, provider: TtsProvider, outDir?: string): Promise<BuildVoiceResult> {
  return buildVoice({
    script,
    segments: demoSegments(),
    provider,
    cache: new TakeCache(cacheDir),
    seed: 1,
    cues: CUES,
    ...(outDir === undefined ? {} : { outDir }),
  });
}

test("mã take trên fixtures/demo trùng mã take đã đặt trong timeline mẫu", () => {
  const ids = assignTakeIds(readDemo("script.json") as Script);
  const fixture = readDemo("timeline.json") as { segments: { takes: { id: string; beatId: string }[] }[] };
  for (const segment of fixture.segments) {
    for (const take of segment.takes) assert.equal(ids.get(take.beatId), take.id);
  }
});

test("điều kiện xong 1 và 2: mọi mốc là số khung nguyên; tổng mẫu bằng tổng khung nhân 1.600", async () => {
  const outDir = tempDir();
  const result = await build(readDemo("script.json"), tempDir(), new FakeToneProvider(), outDir);
  const timeline = TimelineSchema.parse(JSON.parse(readFileSync(path.join(outDir, "timeline.json"), "utf8")));

  const numbers: number[] = [timeline.durationFrames];
  for (const segment of timeline.segments) {
    numbers.push(segment.startFrame, segment.durationFrames);
    for (const take of segment.takes) numbers.push(take.startFrame, take.durationFrames, take.samples);
    for (const cue of segment.cues) numbers.push(cue.frame, cue.wordIndex);
  }
  assert.ok(numbers.length > 30);
  assert.ok(numbers.every(Number.isInteger), "mọi thời gian là số nguyên");

  const takes = timeline.segments.flatMap((s) => s.takes);
  assert.equal(takes.length, 6);
  const totalSamples = takes.reduce((sum, t) => sum + t.samples, 0);
  const totalFrames = takes.reduce((sum, t) => sum + t.durationFrames, 0);
  assert.equal(totalSamples, totalFrames * SAMPLES_PER_FRAME);
  assert.equal(totalFrames, timeline.durationFrames);
  // Tổng mẫu trong file WAV thật cũng khớp.
  let fileSamples = 0;
  for (const take of takes) {
    const bytes = readFileSync(path.join(outDir, take.file));
    assert.equal((bytes.length - 44) / 2, take.samples);
    fileSamples += (bytes.length - 44) / 2;
  }
  assert.equal(fileSamples, timeline.durationFrames * SAMPLES_PER_FRAME);
  // Từ đầu beat là mốc chính xác ở ranh giới take; mốc trong câu là xấp xỉ.
  const c1s01 = timeline.segments[0];
  const second = c1s01?.takes[1];
  assert.ok(second !== undefined);
  assert.ok(c1s01?.cues.some((c) => c.beatId === "c1.b02" && c.wordIndex === 0 && c.frame === second.startFrame));
  assert.ok(result.approximateCues.some((c) => c.beatId === "c1.b02" && c.wordIndex === 5));
  assert.ok(!result.approximateCues.some((c) => c.wordIndex === 0));
});

test("chạy lại không đổi gì: mọi take trúng đệm, provider không bị gọi", async () => {
  const cacheDir = tempDir();
  const script = readDemo("script.json");
  const first = await build(script, cacheDir, new CountingProvider());
  assert.equal(first.cacheMisses, 6);
  const provider = new CountingProvider();
  const second = await build(script, cacheDir, provider);
  assert.equal(second.cacheHits, 6);
  assert.equal(second.cacheMisses, 0);
  assert.deepEqual(provider.calls, []);
  assert.deepEqual(second.timeline, first.timeline);
});

test("điều kiện xong 3: sửa một beat chỉ đổi đúng một take", async () => {
  const cacheDir = tempDir();
  const script = readDemo("script.json") as Script;
  const before = await build(script, cacheDir, new CountingProvider());

  const edited = structuredClone(script);
  const beat = edited.chapters[0]?.beats[0];
  assert.ok(beat !== undefined && beat.id === "c1.b01");
  beat.text = "Mỗi sáng, một ly cà phê bắt đầu từ một hạt nhỏ xíu.";

  const provider = new CountingProvider();
  const after = await build(edited, cacheDir, provider);

  assert.equal(provider.calls.length, 1, "chỉ đọc lại một câu");
  assert.deepEqual(provider.calls, [beat.text]);
  assert.equal(after.cacheMisses, 1);
  assert.equal(after.cacheHits, 5);

  const changed = after.takes.filter((t, i) => t.sha256 !== before.takes[i]?.sha256).map((t) => t.id);
  assert.deepEqual(changed, ["c1.g01.t01"]);
  assert.deepEqual(
    after.takes.filter((t) => !t.cacheHit).map((t) => t.id),
    ["c1.g01.t01"],
  );

  // Sửa một beat chỉ đổi thời lượng phân đoạn chứa nó; take của phân đoạn khác giữ nguyên thời lượng.
  const durations = (r: BuildVoiceResult): number[] => r.timeline.segments.map((s) => s.durationFrames);
  const b = durations(before);
  const a = durations(after);
  assert.notEqual(a[0], b[0]);
  assert.deepEqual(a.slice(1), b.slice(1));
  const takeFrames = (r: BuildVoiceResult): number[] => r.timeline.segments.flatMap((s) => s.takes.map((t) => t.durationFrames));
  assert.deepEqual(takeFrames(after).slice(1), takeFrames(before).slice(1));
});

test("mốc lời không phân giải được làm build thất bại với mã lỗi", async () => {
  await assert.rejects(
    buildVoice({
      script: readDemo("script.json"),
      segments: demoSegments(),
      provider: new FakeToneProvider(),
      cache: new TakeCache(tempDir()),
      cues: [{ beatId: "c1.b02", text: "nghìn" }],
    }),
    (error) => error instanceof VoiceError && error.code === "VOICE_CUE_UNRESOLVED",
  );
});

test("mốc lời trỏ tới beat không tồn tại hoặc không thuộc phân đoạn nào báo VOICE_CUE_UNKNOWN_BEAT", async () => {
  const script = readDemo("script.json");
  const run = (cues: { beatId: string; wordIndex: number }[], segments: unknown[]): Promise<BuildVoiceResult> =>
    buildVoice({ script, segments, provider: new FakeToneProvider(), cache: new TakeCache(tempDir()), cues });
  const isUnknownBeat = (error: unknown): boolean => error instanceof VoiceError && error.code === "VOICE_CUE_UNKNOWN_BEAT";
  // Beat không có trong kịch bản.
  await assert.rejects(run([{ beatId: "c1.b99", wordIndex: 0 }], demoSegments()), isUnknownBeat);
  // Beat có trong kịch bản (c2.b03) nhưng phân đoạn nào cũng không chứa nó.
  const segments = demoSegments().map((s) => {
    const spec = s as { beats: string[] };
    return { ...spec, beats: spec.beats.filter((b) => b !== "c2.b03") };
  });
  await assert.rejects(run([{ beatId: "c2.b03", wordIndex: 0 }], segments), isUnknownBeat);
});
