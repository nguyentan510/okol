// Spike API: mỗi API định dùng một cảnh thử 2 giây, dựng ở concurrency 1 (hai lần) và 3, so hash PNG từng khung.
// Kết quả (đạt, lệch, hỏng) là dữ liệu hợp lệ; lệnh chỉ thoát khác 0 khi chính lệnh hỏng.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { OUT_DIR, bundleHarness, differingFrames, renderHashes } from "./frames.ts";

const SPIKES = ["spike-gsap", "spike-motion-blur"] as const;

interface SpikeResult {
  readonly id: string;
  readonly renders: "ok" | "failed";
  readonly error: string | null;
  readonly frames: number | null;
  readonly staticScene: boolean | null;
  readonly sameCodeTwiceConcurrency1: number | null;
  readonly concurrency1Vs3: number | null;
  readonly browserLog: readonly string[];
}

async function runSpike(serveUrl: string, id: string): Promise<SpikeResult> {
  try {
    const a = await renderHashes(serveUrl, id, 1, "c1-a");
    const b = await renderHashes(serveUrl, id, 1, "c1-b");
    const c = await renderHashes(serveUrl, id, 3, "c3");
    return {
      id,
      renders: "ok",
      error: null,
      frames: a.hashes.length,
      staticScene: new Set(a.hashes).size === 1,
      sameCodeTwiceConcurrency1: differingFrames(a, b).length,
      concurrency1Vs3: differingFrames(a, c).length,
      browserLog: [...new Set([...a.browserLog, ...b.browserLog, ...c.browserLog])].slice(0, 12),
    };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return { id, renders: "failed", error: message.split("\n").slice(0, 6).join("\n"), frames: null, staticScene: null, sameCodeTwiceConcurrency1: null, concurrency1Vs3: null, browserLog: [] };
  }
}

async function main(): Promise<number> {
  const serveUrl = await bundleHarness();
  const results: SpikeResult[] = [];
  for (const id of SPIKES) {
    const result = await runSpike(serveUrl, id);
    results.push(result);
    console.log(JSON.stringify(result, null, 2));
  }
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(path.join(OUT_DIR, "spike-results.json"), `${JSON.stringify(results, null, 2)}\n`);
  return 0;
}

main().then(
  (code) => {
    process.exit(code);
  },
  (error: unknown) => {
    console.error("KIT_SPIKE_FAILED: lệnh spike hỏng.");
    console.error(error);
    process.exit(2);
  },
);
