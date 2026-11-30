// Spike API: mỗi API định dùng một cảnh thử 2 giây, dựng ở concurrency 1 (hai lần) và N (N = min(3, số lõi được dùng)), so hash PNG từng khung.
// Mã thoát: 0 khi mọi cảnh dựng được và hash trùng; 1 khi một cảnh dựng hỏng hoặc hash lệch (vẫn in và ghi đủ kết quả);
// 2 khi dùng sai tham số hoặc chính lệnh hỏng.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { spikeProblems } from "./spike-verdict.ts";
import { CompareConcurrencyError, OUT_DIR, bundleHarness, compareConcurrency, differingFrames, renderHashes } from "./frames.ts";

const SPIKES = ["spike-gsap", "spike-motion-blur"] as const;

// Chọn một cảnh bằng `--scene <id>` hoặc `--scene=<id>` (CI chia matrix theo cảnh). Không truyền thì chạy cả hai cảnh.
class SpikeSceneError extends Error {}

function selectScenes(argv: readonly string[]): readonly string[] {
  const args = argv.filter((arg) => arg !== "--");
  let scene: string | null = null;
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i] ?? "";
    if (arg === "--scene") {
      scene = args[i + 1] ?? "";
      i += 1;
    } else if (arg.startsWith("--scene=")) {
      scene = arg.slice("--scene=".length);
    } else {
      throw new SpikeSceneError(`KIT_SPIKE_BAD_ARGS: tham số không hiểu "${arg}"; dùng --scene <id>.`);
    }
  }
  if (scene === null) return SPIKES;
  if (!(SPIKES as readonly string[]).includes(scene)) {
    throw new SpikeSceneError(`KIT_SPIKE_UNKNOWN_SCENE: cảnh "${scene}" không có; các cảnh có: ${SPIKES.join(", ")}.`);
  }
  return [scene];
}

interface SpikeResult {
  readonly id: string;
  readonly renders: "ok" | "failed";
  readonly error: string | null;
  readonly frames: number | null;
  readonly staticScene: boolean | null;
  readonly sameCodeTwiceConcurrency1: number | null;
  readonly concurrencyCompared: number | null;
  readonly concurrency1VsN: number | null;
  readonly browserLog: readonly string[];
}

async function runSpike(serveUrl: string, id: string, n: number): Promise<SpikeResult> {
  try {
    const a = await renderHashes(serveUrl, id, 1, "c1-a");
    const b = await renderHashes(serveUrl, id, 1, "c1-b");
    const c = await renderHashes(serveUrl, id, n, "cn");
    return {
      id,
      renders: "ok",
      error: null,
      frames: a.hashes.length,
      staticScene: new Set(a.hashes).size === 1,
      sameCodeTwiceConcurrency1: differingFrames(a, b).length,
      concurrencyCompared: n,
      concurrency1VsN: differingFrames(a, c).length,
      browserLog: [...new Set([...a.browserLog, ...b.browserLog, ...c.browserLog])].slice(0, 12),
    };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return { id, renders: "failed", error: message.split("\n").slice(0, 6).join("\n"), frames: null, staticScene: null, sameCodeTwiceConcurrency1: null, concurrencyCompared: n, concurrency1VsN: null, browserLog: [] };
  }
}

async function main(): Promise<number> {
  const scenes = selectScenes(process.argv.slice(2));
  const n = compareConcurrency();
  console.log(`Concurrency so sánh: 1 và ${String(n)}`);
  const serveUrl = await bundleHarness();
  const results: SpikeResult[] = [];
  for (const id of scenes) {
    const result = await runSpike(serveUrl, id, n);
    results.push(result);
    console.log(JSON.stringify(result, null, 2));
  }
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(path.join(OUT_DIR, "spike-results.json"), `${JSON.stringify(results, null, 2)}\n`);
  const problems = spikeProblems(results);
  for (const problem of problems) console.error(`KIT_SPIKE_MISMATCH: ${problem}`);
  return problems.length === 0 ? 0 : 1;
}

main().then(
  (code) => {
    process.exit(code);
  },
  (error: unknown) => {
    if (error instanceof CompareConcurrencyError || error instanceof SpikeSceneError) {
      console.error(error.message);
    } else {
      console.error("KIT_SPIKE_FAILED: lệnh spike hỏng.");
      console.error(error);
    }
    process.exit(2);
  },
);
