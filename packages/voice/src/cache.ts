import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { PROCESSING_VERSION } from "./audio.ts";
import { VoiceError } from "./errors.ts";
import type { TtsProvider } from "./provider.ts";

export interface TakeCacheKeyInput {
  say: string;
  seed: number;
  provider: Pick<TtsProvider, "id" | "version">;
}

// Khoá = hash(lời đọc, seed, phiên bản provider, phiên bản xử lý). Không chứa mã beat:
// đổi mã hay thứ tự beat không làm mất đệm, đổi lời thì mất đúng take đó.
export function takeCacheKey(input: TakeCacheKeyInput): string {
  return createHash("sha256")
    .update(
      JSON.stringify({
        say: input.say,
        seed: input.seed,
        provider: [input.provider.id, input.provider.version],
        processing: PROCESSING_VERSION,
      }),
    )
    .digest("hex");
}

export interface CachedTake {
  wav: Uint8Array;
  speechSamples: number;
}

// Bộ nhớ đệm take tối thiểu trên đĩa; sau này chuyển sang @okol/store (WP-K0-05).
export class TakeCache {
  readonly dir: string;

  constructor(dir: string) {
    this.dir = dir;
    mkdirSync(dir, { recursive: true });
  }

  get(key: string): CachedTake | null {
    const wavFile = path.join(this.dir, `${key}.wav`);
    const metaFile = path.join(this.dir, `${key}.json`);
    if (!existsSync(wavFile) || !existsSync(metaFile)) return null;
    const meta = JSON.parse(readFileSync(metaFile, "utf8")) as { speechSamples?: unknown };
    if (typeof meta.speechSamples !== "number") {
      throw new VoiceError("VOICE_CACHE_CORRUPT", `${metaFile} thiếu speechSamples`);
    }
    return { wav: readFileSync(wavFile), speechSamples: meta.speechSamples };
  }

  // Ghi file phụ trước, file wav sau cùng (rename nguyên tử): thấy wav là thấy đủ cặp.
  set(key: string, take: CachedTake): void {
    const metaFile = path.join(this.dir, `${key}.json`);
    const wavFile = path.join(this.dir, `${key}.wav`);
    writeFileSync(`${metaFile}.tmp`, JSON.stringify({ speechSamples: take.speechSamples }));
    renameSync(`${metaFile}.tmp`, metaFile);
    writeFileSync(`${wavFile}.tmp`, take.wav);
    renameSync(`${wavFile}.tmp`, wavFile);
  }
}
