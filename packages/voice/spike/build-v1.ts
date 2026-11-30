// Lệnh dựng giọng projects/v1 bằng VieNeu-TTS (WP-K1-03). Dùng:
//   node packages/voice/spike/build-v1.ts [--whisper] [--cache <thư mục>] [--python <python>]
// Đọc projects/v1/script.json và bảng phác, đọc từng beat một take, ghi projects/v1/audio/<take>.wav và projects/v1/timeline.json.
// Mốc lời lấy từ cueBindings của bảng phác; mỗi mốc phải phân giải được thành số khung nguyên.
// `--whisper`: chép lại từng take bằng Whisper, tính CER, ghi projects/v1/audio/voice-report.json.
// Chạy dưới khoá máy bench/.lock. Model và đệm take nằm ngoài git (.cache/). Không chạy trong CI.
import { spawn } from "node:child_process";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { BoardSegmentSchema, SAMPLE_RATE, SAMPLES_PER_FRAME, boardCueRefs, type BoardSegment } from "@okol/contracts";
import { TakeCache } from "../src/cache.ts";
import { buildVoice } from "../src/build.ts";
import { VieneuProvider, VIENEU_SDK_VERSION } from "../providers/vieneu-provider.ts";
import { cer } from "./cer.ts";
import { acquireLock } from "./lock.ts";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const PROJECT = path.join(REPO, "projects/v1");
const HF_HOME = path.join(REPO, ".cache/voice-spike/hf");
const BASE_SEED = 20261130;

const { values } = parseArgs({
  options: {
    whisper: { type: "boolean", default: false },
    cache: { type: "string", default: path.join(REPO, ".cache/voice/takes") },
    python: { type: "string", default: process.env["OKOL_VOICE_PYTHON"] ?? path.join(REPO, ".cache/voice-spike/venv/bin/python") },
  },
});
const python = values.python ?? "python3";

function readJson(file: string): unknown {
  return JSON.parse(readFileSync(file, "utf8"));
}

const script = readJson(path.join(PROJECT, "script.json")) as { chapters: { beats: { id: string; text: string; say: string | null }[] }[] };
const boards: BoardSegment[] = readdirSync(path.join(PROJECT, "board"))
  .filter((f) => f.endsWith(".json"))
  .sort()
  .map((f) => BoardSegmentSchema.parse(readJson(path.join(PROJECT, "board", f))));

// Đặc tả phân đoạn tối thiểu cho giọng: chỉ `id` và `beats` được dùng. Đặc tả thật do gói dựng đoạn chuẩn viết.
const segments = boards.map((board) => ({
  id: board.segment,
  beats: board.stages.map((stage) => stage.beatId),
  tableau: board.tableau,
  handoffIn: null,
  handoffOut: null,
  assets: [],
  scenes: [{ id: `${board.segment}.sc1`, kind: "code", determinism: "exact", entry: `scenes/${board.segment}/sc1.tsx`, template: null, frames: null }],
}));
const cues = boards.flatMap((board) => boardCueRefs(board));

const release = acquireLock("voice-build-v1");
const provider = new VieneuProvider({
  hfHome: HF_HOME,
  command: [python, path.join(REPO, "packages/voice/providers/vieneu/worker.py"), "Minh Quân", "fp32", VIENEU_SDK_VERSION],
});
try {
  const started = performance.now();
  const result = await buildVoice({
    script,
    segments,
    provider,
    cache: new TakeCache(values.cache ?? path.join(REPO, ".cache/voice/takes")),
    seed: BASE_SEED,
    cues,
    outDir: PROJECT,
  });
  const seconds = (performance.now() - started) / 1000;
  const frames = result.timeline.durationFrames;
  const samples = result.timeline.segments.flatMap((s) => s.takes).reduce((n, t) => n + t.samples, 0);
  console.log(`take: ${String(result.takes.length)}; khung: ${String(frames)} (${(frames / 30).toFixed(2)} giây); mẫu: ${String(samples)} (= khung × ${String(SAMPLES_PER_FRAME)}: ${String(samples === frames * SAMPLES_PER_FRAME)})`);
  console.log(`đệm: trúng ${String(result.cacheHits)}, hụt ${String(result.cacheMisses)}; ${seconds.toFixed(1)} giây`);
  console.log(`mốc lời: ${String(result.timeline.segments.reduce((n, s) => n + s.cues.length, 0))} (xấp xỉ: ${String(result.approximateCues.length)})`);

  if (values.whisper) {
    const beatText = new Map(script.chapters.flatMap((c) => c.beats).map((b) => [b.id, b.say ?? b.text] as const));
    const wavs = result.takes.map((t) => path.join(PROJECT, "audio", `${t.id}.wav`));
    const items = await transcribe(wavs);
    const rows = result.takes.map((take, i) => {
      const reference = beatText.get(take.beatId) ?? "";
      const heard = items[i]?.text ?? "";
      const score = cer(reference, heard);
      const samplesOfTake = (take.wav.length - 44) / 2;
      return { take: take.id, beatId: take.beatId, durationSeconds: samplesOfTake / SAMPLE_RATE, say: reference, heard, cer: score.cer, edits: score.edits, referenceChars: score.referenceChars };
    });
    const meanCer = rows.reduce((s, r) => s + r.cer, 0) / rows.length;
    const report = {
      tts: { model: "pnnbao-ump/VieNeu-TTS-v3-Turbo", sdk: VIENEU_SDK_VERSION, voice: "Minh Quân", precision: "fp32" },
      whisper: { model: "medium", computeType: "int8" },
      meanCer,
      maxCer: Math.max(...rows.map((r) => r.cer)),
      totalSeconds: frames / 30,
      takes: rows,
    };
    writeFileSync(path.join(PROJECT, "audio/voice-report.json"), `${JSON.stringify(report, null, 2)}\n`);
    for (const r of rows) console.log(`${r.take}: ${r.durationSeconds.toFixed(2)} s, CER ${(r.cer * 100).toFixed(1)}%`);
    console.log(`CER trung bình ${(meanCer * 100).toFixed(2)}%, cao nhất ${(report.maxCer * 100).toFixed(1)}%`);
  }
} finally {
  await provider.close();
  release();
}

function transcribe(wavs: string[]): Promise<{ text: string }[]> {
  return new Promise((resolve, reject) => {
    const child = spawn(python, [path.join(REPO, "packages/voice/spike/transcribe.py"), "medium", "int8", ...wavs], {
      env: { ...process.env, HF_HOME },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (c: Buffer) => (stdout += c.toString()));
    child.stderr.on("data", (c: Buffer) => (stderr = (stderr + c.toString()).slice(-2000)));
    child.once("exit", (code) => {
      if (code === 0) resolve((JSON.parse(stdout) as { items: { text: string }[] }).items);
      else reject(new Error(`Whisper thoát với mã ${String(code)}: ${stderr}`));
    });
  });
}
