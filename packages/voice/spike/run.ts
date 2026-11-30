// Lệnh spike giọng (docs/adr/0014-*.md). Dùng:
//   node packages/voice/spike/run.ts [--out <thư mục>] [--whisper-model medium] [--compute-type int8] [--voice "Minh Quân"] [--precision fp32|int8]
// Làm theo thứ tự, dưới khoá máy: đọc 10 câu cố định hai lượt cùng seed (kiểm tất định), xử lý take, ghi WAV 48 kHz,
// chép lại bằng Whisper, tính CER từng câu và trung bình, ghi report.json. Model và đầu ra nằm ngoài git (.cache/).
// Không chạy trong `pnpm test` hay CI: cần mạng, model và vài phút CPU.
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { SAMPLE_RATE, SAMPLES_PER_FRAME } from "@okol/contracts";
import { encodeWav, processTake } from "../src/audio.ts";
import { VieneuProvider, VIENEU_SDK_VERSION } from "../providers/vieneu-provider.ts";
import { cer } from "./cer.ts";
import { acquireLock } from "./lock.ts";
import { SPIKE_SEED, SPIKE_SENTENCES } from "./sentences.ts";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const SPIKE_CACHE = path.join(REPO, ".cache/voice-spike");

const { values } = parseArgs({
  options: {
    out: { type: "string", default: path.join(SPIKE_CACHE, "out") },
    "whisper-model": { type: "string", default: "medium" },
    "compute-type": { type: "string", default: "int8" },
    voice: { type: "string", default: "Minh Quân" },
    precision: { type: "string", default: "fp32" },
    python: { type: "string", default: process.env["OKOL_VOICE_PYTHON"] ?? path.join(SPIKE_CACHE, "venv/bin/python") },
  },
});
const out = values.out ?? path.join(SPIKE_CACHE, "out");
const precision = values.precision === "int8" ? "int8" : "fp32";
const python = values.python ?? "python3";
const voice = values.voice ?? "Minh Quân";
const hfHome = path.join(SPIKE_CACHE, "hf");
const whisperModel = values["whisper-model"] ?? "medium";
const computeType = values["compute-type"] ?? "int8";

function sh(cmd: string, args: string[]): string {
  return execFileSync(cmd, args, { encoding: "utf8" }).trim();
}

// Chạy tiến trình con, thăm dò VmHWM để biết RSS đỉnh (KB).
function runMeasured(cmd: string, args: string[]): Promise<{ stdout: string; peakKb: number }> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { env: { ...process.env, HF_HOME: hfHome }, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    let peakKb = 0;
    child.stdout.on("data", (c: Buffer) => (stdout += c.toString()));
    child.stderr.on("data", (c: Buffer) => (stderr = (stderr + c.toString()).slice(-2000)));
    const timer = setInterval(() => {
      try {
        const m = /VmHWM:\s+(\d+) kB/.exec(readFileSync(`/proc/${String(child.pid)}/status`, "utf8"));
        if (m?.[1] !== undefined) peakKb = Math.max(peakKb, Number(m[1]));
      } catch {
        // đã thoát
      }
    }, 100);
    child.once("exit", (code) => {
      clearInterval(timer);
      if (code === 0) resolve({ stdout, peakKb });
      else reject(new Error(`${cmd} thoát với mã ${String(code)}: ${stderr}`));
    });
  });
}

function dirSizeBytes(dir: string): number {
  try {
    return Number(sh("du", ["-sb", dir]).split("\t")[0]);
  } catch {
    return 0;
  }
}

const release = acquireLock("voice-spike");
mkdirSync(path.join(out, "takes"), { recursive: true });
const machine = { lscpu: sh("lscpu", []), free: sh("free", ["-m"]), at: new Date().toISOString() };

const provider = new VieneuProvider({
  hfHome,
  voice,
  precision,
  command: [python, path.join(REPO, "packages/voice/providers/vieneu/worker.py"), voice, precision, VIENEU_SDK_VERSION],
});

interface TakeRow {
  index: number;
  text: string;
  wav: string;
  samples: number;
  frames: number;
  multipleOfFrame: boolean;
  speechSeconds: number;
  synthSeconds: number;
  rtf: number;
  deterministic: boolean;
}

const takes: TakeRow[] = [];
const wavs: string[] = [];
let ttsPeakKb = 0;
let ttsLoadSeconds = 0;
try {
  for (const [i, text] of SPIKE_SENTENCES.entries()) {
    const seed = SPIKE_SEED + i;
    let t = performance.now();
    const first = await provider.synthesize({ text, seed });
    const synthSeconds = (performance.now() - t) / 1000;
    t = performance.now();
    const second = await provider.synthesize({ text, seed });
    const secondSeconds = (performance.now() - t) / 1000;
    const deterministic = first.samples.length === second.samples.length && first.samples.every((x, k) => x === second.samples[k]);
    const processed = processTake(first);
    const wav = path.join(out, "takes", `take-${String(i + 1).padStart(2, "0")}.wav`);
    writeFileSync(wav, encodeWav(processed.samples));
    wavs.push(wav);
    const speechSeconds = processed.speechSamples / SAMPLE_RATE;
    takes.push({
      index: i + 1,
      text,
      wav,
      samples: processed.samples.length,
      frames: processed.frames,
      multipleOfFrame: processed.samples.length % SAMPLES_PER_FRAME === 0,
      speechSeconds,
      synthSeconds,
      rtf: synthSeconds / speechSeconds,
      deterministic,
    });
    console.log(`take ${String(i + 1)}: ${speechSeconds.toFixed(2)} s tiếng, đọc ${synthSeconds.toFixed(2)} s (lần hai ${secondSeconds.toFixed(2)} s), tất định=${String(deterministic)}`);
  }
} finally {
  ttsPeakKb = provider.peakRssKb();
  ttsLoadSeconds = provider.loadSeconds;
  await provider.close();
}

console.log("Whisper…");
const whisper = await runMeasured(python, [path.join(REPO, "packages/voice/spike/transcribe.py"), whisperModel, computeType, ...wavs]);
const transcript = JSON.parse(whisper.stdout) as { loadSeconds: number; items: { text: string; seconds: number; audioSeconds: number }[] };
const rows = takes.map((take, i) => {
  const item = transcript.items[i];
  const score = cer(take.text, item?.text ?? "");
  return { ...take, heard: item?.text ?? "", whisperSeconds: item?.seconds ?? 0, ...score };
});
const meanCer = rows.reduce((s, r) => s + r.cer, 0) / rows.length;
const pooledCer = rows.reduce((s, r) => s + r.edits, 0) / rows.reduce((s, r) => s + r.referenceChars, 0);
const totalSpeech = rows.reduce((s, r) => s + r.speechSeconds, 0);
const totalSynth = rows.reduce((s, r) => s + r.synthSeconds, 0);
const report = {
  machine,
  seedBase: SPIKE_SEED,
  tts: { model: "pnnbao-ump/VieNeu-TTS-v3-Turbo", sdk: VIENEU_SDK_VERSION, voice, precision, loadSeconds: ttsLoadSeconds, peakRssKb: ttsPeakKb },
  whisper: { model: whisperModel, computeType, loadSeconds: transcript.loadSeconds, peakRssKb: whisper.peakKb, totalSeconds: rows.reduce((s, r) => s + r.whisperSeconds, 0) },
  modelCacheBytes: dirSizeBytes(hfHome),
  summary: {
    meanCer,
    pooledCer,
    maxCer: Math.max(...rows.map((r) => r.cer)),
    totalSpeechSeconds: totalSpeech,
    synthSecondsPerAudioSecond: totalSynth / totalSpeech,
    allFrameAligned: rows.every((r) => r.multipleOfFrame),
    allDeterministic: rows.every((r) => r.deterministic),
  },
  takes: rows,
};
writeFileSync(path.join(out, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
release();
console.log(JSON.stringify(report.summary, null, 2));
console.log(`report: ${path.join(out, "report.json")}`);
