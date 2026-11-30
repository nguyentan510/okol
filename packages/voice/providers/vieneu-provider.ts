import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { SAMPLE_RATE } from "@okol/contracts";
import { VoiceError } from "../src/errors.ts";
import type { PcmAudio, SynthesizeRequest, TtsProvider } from "../src/provider.ts";

// Bản SDK đã thử ở docs/adr/0014-*.md. Worker từ chối chạy khi bản cài đặt khác: đổi bản là đổi giọng.
export const VIENEU_SDK_VERSION = "3.8.5";

export interface VieneuProviderOptions {
  // Lệnh chạy worker: mặc định `python3 worker.py <voice> <precision> <sdk>`. Ca thử thay bằng worker giả.
  command?: readonly string[];
  // Thư mục Hugging Face cho model; phải nằm ngoài repo (.cache/).
  hfHome?: string;
  voice?: string;
  precision?: "fp32" | "int8";
}

interface Reply {
  ready?: boolean;
  id?: number;
  samples?: number;
  seconds?: number;
  error?: string;
  sdk?: string;
  sampleRate?: number;
  loadSeconds?: number;
}

// Lỗi riêng của provider: mã tiền tố VOICE_ theo docs/conventions.md mục 5.2. Kiểu `VoiceErrorCode` nằm trong
// packages/voice/src (ngoài owns của gói này), nên mã được khai ở đây; chuyển vào `VoiceErrorCode` khi gói sau cho phép.
export class VieneuProviderError extends Error {
  readonly code = "VOICE_PROVIDER_FAILED";

  constructor(message: string) {
    super(`VOICE_PROVIDER_FAILED: ${message}`);
    this.name = "VieneuProviderError";
  }
}

const WORKER_PATH = new URL("./vieneu/worker.py", import.meta.url).pathname;

function slug(voice: string): string {
  return voice
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// Provider VieNeu-TTS v3 Turbo (Apache-2.0, 48 kHz, CPU qua ONNX Runtime). Chạy một worker Python lâu dài,
// nói chuyện bằng JSON từng dòng; âm thanh trả qua file float32 tạm. Các lời gọi xếp hàng tuần tự.
export class VieneuProvider implements TtsProvider {
  readonly id = "vieneu-tts-v3-turbo";
  readonly version: string;
  loadSeconds = 0;

  private readonly options: VieneuProviderOptions;
  private child: ChildProcessWithoutNullStreams | undefined;
  private waiter: ((reply: Reply) => void) | undefined;
  private stderr = "";
  private tail: Promise<unknown> = Promise.resolve();
  private counter = 0;
  private tmp: string | undefined;
  private peakKb = 0;

  constructor(options: VieneuProviderOptions = {}) {
    this.options = options;
    const voice = options.voice ?? "Minh Quân";
    this.version = `${VIENEU_SDK_VERSION}.${slug(voice)}.${options.precision ?? "fp32"}`;
  }

  synthesize(request: SynthesizeRequest): Promise<PcmAudio> {
    const run = this.tail.then(() => this.run(request));
    this.tail = run.catch(() => undefined);
    return run;
  }

  // RSS đỉnh của worker (VmHWM, KB) kể từ lúc chạy; 0 khi chưa có worker.
  peakRssKb(): number {
    this.sample();
    return this.peakKb;
  }

  async close(): Promise<void> {
    this.sample();
    const child = this.child;
    this.child = undefined;
    if (child !== undefined) {
      const done = new Promise<void>((resolve) => child.once("exit", () => resolve()));
      child.stdin.end();
      await done;
    }
    if (this.tmp !== undefined) await rm(this.tmp, { recursive: true, force: true });
    this.tmp = undefined;
  }

  private sample(): void {
    const pid = this.child?.pid;
    if (pid === undefined) return;
    try {
      const status = readFileSync(`/proc/${String(pid)}/status`, "utf8");
      const match = /VmHWM:\s+(\d+) kB/.exec(status);
      if (match?.[1] !== undefined) this.peakKb = Math.max(this.peakKb, Number(match[1]));
    } catch {
      // Tiến trình đã thoát hoặc không có /proc: giữ số đã đo.
    }
  }

  private next(): Promise<Reply> {
    return new Promise((resolve) => {
      this.waiter = resolve;
    });
  }

  private async start(): Promise<ChildProcessWithoutNullStreams> {
    if (this.child !== undefined) return this.child;
    const voice = this.options.voice ?? "Minh Quân";
    const argv = this.options.command ?? ["python3", WORKER_PATH, voice, this.options.precision ?? "fp32", VIENEU_SDK_VERSION];
    const [bin, ...args] = argv;
    if (bin === undefined) throw new VieneuProviderError("lệnh worker rỗng");
    const env: NodeJS.ProcessEnv = { ...process.env, PYTHONHASHSEED: "0" };
    if (this.options.hfHome !== undefined) env["HF_HOME"] = this.options.hfHome;
    const child = spawn(bin, args, { env, stdio: ["pipe", "pipe", "pipe"] });
    child.stderr.on("data", (chunk: Buffer) => {
      this.stderr = (this.stderr + chunk.toString()).slice(-2000);
    });
    createInterface({ input: child.stdout }).on("line", (line) => {
      try {
        const reply = JSON.parse(line) as Reply;
        const waiter = this.waiter;
        this.waiter = undefined;
        waiter?.(reply);
      } catch {
        // Dòng không phải JSON (log của thư viện): bỏ qua.
      }
    });
    child.once("exit", (code) => {
      this.child = undefined;
      const waiter = this.waiter;
      this.waiter = undefined;
      waiter?.({ error: `worker thoát với mã ${String(code)}: ${this.stderr}` });
    });
    this.child = child;
    const ready = await this.next();
    if (ready.ready !== true) {
      this.child = undefined;
      child.kill();
      throw new VieneuProviderError(`worker không khởi động được: ${ready.error ?? "không rõ"}`);
    }
    if (ready.sampleRate !== SAMPLE_RATE) {
      child.kill();
      this.child = undefined;
      throw new VoiceError("VOICE_BAD_AUDIO", `model trả ${String(ready.sampleRate)} Hz, phải là ${SAMPLE_RATE}`);
    }
    this.loadSeconds = ready.loadSeconds ?? 0;
    return child;
  }

  private async run(request: SynthesizeRequest): Promise<PcmAudio> {
    const child = await this.start();
    this.tmp ??= await mkdtemp(join(tmpdir(), "okol-vieneu-"));
    const out = join(this.tmp, `take-${String((this.counter += 1))}.f32`);
    const pending = this.next();
    child.stdin.write(`${JSON.stringify({ id: this.counter, text: request.text, seed: request.seed, out })}\n`);
    const reply = await pending;
    this.sample();
    if (reply.error !== undefined) throw new VieneuProviderError(`VieNeu-TTS lỗi: ${reply.error}`);
    const bytes = await readFile(out);
    await rm(out, { force: true });
    const samples = new Float32Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 4)).slice();
    return { sampleRate: SAMPLE_RATE, samples };
  }
}

// Dọn thư mục tạm bị bỏ sót (worker chết giữa chừng); dùng cho spike.
export async function cleanupLeftovers(): Promise<void> {
  for (const name of await readdir(tmpdir())) {
    if (name.startsWith("okol-vieneu-")) await rm(join(tmpdir(), name), { recursive: true, force: true });
  }
}
