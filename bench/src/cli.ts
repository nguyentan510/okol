// Lối vào của bench. Mọi lệnh đo giữ khoá máy (bench/.lock, O_EXCL) cho tới khi xong; các phép đo chạy lần lượt, không song song.
//   node src/cli.ts matrix            khung/giây, RAM đỉnh, chi phí cố định theo concurrency 2, 3, 4 (mỗi mức 2 lần)
//   node src/cli.ts matrix-k1        concurrency 1 đến 4 trên projects/v1 (ba phân đoạn) và hai cảnh vàng, mỗi mức hai lần xen kẽ; ghi results/k1-concurrency.json
//   node src/cli.ts slice [N]         lát cắt dọc trọn fixtures/demo ở concurrency N (mặc định 3): 2 lần nguội, 2 lần đệm trúng
//   node src/cli.ts resume            SIGKILL giữa chừng rồi chạy tiếp: phân đoạn đã xong không dựng lại
//   node src/cli.ts hashes [--write] hash khung ở concurrency 1 so với bench/reference/frame-hashes.json (lệch thì thoát khác 0); --write chỉ để chủ dự án đổi chuẩn
//   node src/cli.ts locked -- cmd...  chạy một lệnh dưới khoá và lấy mẫu RAM của nó
//   node src/cli.ts all               matrix, slice, resume, hashes lần lượt
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadProfile } from "../../packages/render/src/index.ts";
import { ClipCache } from "../../packages/store/src/index.ts";
import { acquireLock, BENCH_DIR } from "./lock.ts";
import { peak, TreeSampler } from "./sampler.ts";
import type { MemSample } from "./sampler.ts";
import { bundleDirFor, runSlice } from "./slice.ts";
import { OUT_DIR, PROFILE_FILE, REPO_ROOT, loadExistingProject, prepareProject } from "./workspace.ts";

const RESULTS = path.join(BENCH_DIR, "results");
const CLI = path.join(BENCH_DIR, "src", "cli.ts");

function save(name: string, data: unknown): void {
  mkdirSync(RESULTS, { recursive: true });
  writeFileSync(path.join(RESULTS, name), `${JSON.stringify(data, null, 2)}\n`);
}

function machine(): Record<string, unknown> {
  const sh = (cmd: string): string => spawnSync("bash", ["-c", cmd], { encoding: "utf8" }).stdout.trim();
  return {
    startedAt: new Date().toISOString(),
    node: process.version,
    nproc: os.availableParallelism(),
    cpus: os.cpus().length,
    memTotalMb: Math.round(os.totalmem() / 1048576),
    loadavg: os.loadavg(),
    uname: sh("uname -a"),
    cpuModel: os.cpus()[0]?.model ?? "?",
  };
}

// Giữ tối đa một mẫu mỗi 5 giây khi ghi vào file kết quả (toàn bộ mẫu 500 ms vẫn dùng để tính đỉnh).
function thin(samples: readonly MemSample[], everyMs = 5000): MemSample[] {
  const out: MemSample[] = [];
  let next = 0;
  for (const s of samples) {
    if (s.tMs >= next) {
      out.push(s);
      next = s.tMs + everyMs;
    }
  }
  return out;
}

async function matrix(): Promise<void> {
  const { measureSegment } = await import("./phases.ts");
  const profile = loadProfile(PROFILE_FILE);
  const project = await prepareProject("matrix");
  const ids = project.inputs.timeline.segments.map((s) => s.id);
  // Một lần chạy khởi động bị bỏ khỏi số đo (nạp đệm đĩa, nạp Chrome lần đầu); ghi riêng.
  const warm = await measureSegment(project, ids[ids.length - 1] ?? "", 3, profile, path.join(OUT_DIR, "work-warmup"));
  const runs: unknown[] = [];
  const order = [2, 3, 4, 2, 3, 4];
  for (const [i, concurrency] of order.entries()) {
    const sampler = new TreeSampler();
    sampler.start();
    const t = performance.now();
    const segments = [];
    for (const id of ids) segments.push(await measureSegment(project, id, concurrency, profile, path.join(OUT_DIR, "work-matrix")));
    const wallMs = Math.round(performance.now() - t);
    const samples = sampler.stop();
    const frames = segments.reduce((n, s) => n + s.frames, 0);
    const renderMs = segments.reduce((n, s) => n + s.renderMs, 0);
    const summary = {
      run: i + 1,
      repetition: i < 3 ? 1 : 2,
      concurrency,
      wallMs,
      frames,
      fpsOverall: Math.round((frames / (renderMs / 1000)) * 100) / 100,
      fixedMsPerSegment: Math.round(segments.reduce((n, s) => n + s.bundleMs, 0) / segments.length),
      peak: peak(samples),
      samplesThinned: thin(samples),
      sampleCount: samples.length,
      segments: segments.map(({ frameHashes: _ignored, ...rest }) => rest),
      frameHashes: Object.fromEntries(segments.map((s) => [s.segmentId, s.frameHashes])),
    };
    runs.push(summary);
    console.log(`matrix run ${summary.run}: c=${concurrency} wall=${wallMs} ms fps=${summary.fpsOverall} peakRSS=${summary.peak.rssMb} MB`);
  }
  const { frameHashes: _w, ...warmRest } = warm;
  save("matrix.json", { machine: machine(), lockHeld: true, warmup: warmRest, order, runs });
}

// Nguồn đo của K1: dự án v1 (cả ba phân đoạn) và hai cảnh vàng (mỗi cảnh một phân đoạn), đọc tại chỗ trong repo.
const K1_SOURCES = [
  { name: "projects/v1", dir: path.join(REPO_ROOT, "projects", "v1") },
  { name: "goldens/qua-trinh", dir: path.join(REPO_ROOT, "goldens", "qua-trinh") },
  { name: "goldens/so-sanh", dir: path.join(REPO_ROOT, "goldens", "so-sanh") },
] as const;

async function matrixK1(): Promise<void> {
  const { measureSegment } = await import("./phases.ts");
  const profile = loadProfile(PROFILE_FILE);
  const sources = K1_SOURCES.map((s) => ({ name: s.name, project: loadExistingProject(s.dir) }));
  const sh = (cmd: string): string => spawnSync("bash", ["-c", cmd], { encoding: "utf8" }).stdout;
  // Mỗi nguồn một lần khởi động ở concurrency 2, bị bỏ khỏi số đo (nạp đệm đĩa, gói webpack lần đầu); ghi riêng.
  const warmup: unknown[] = [];
  for (const src of sources) {
    for (const seg of src.project.inputs.timeline.segments) {
      const r = await measureSegment(src.project, seg.id, 2, profile, path.join(OUT_DIR, "work-k1"));
      const { frameHashes: _h, ...rest } = r;
      warmup.push({ source: src.name, ...rest });
    }
  }
  const reference = new Map<string, string[]>();
  const runs: unknown[] = [];
  let mismatches = 0;
  let n = 0;
  // Hai vòng; trong mỗi vòng các mức 1, 2, 3, 4 lần lượt, mỗi mức chạy đủ ba nguồn. Xen kẽ vì độ trôi theo thời gian không dồn vào một mức.
  for (const repetition of [1, 2]) {
    for (const concurrency of [1, 2, 3, 4]) {
      for (const src of sources) {
        const sampler = new TreeSampler();
        sampler.start();
        const t = performance.now();
        const segments = [];
        for (const seg of src.project.inputs.timeline.segments) segments.push(await measureSegment(src.project, seg.id, concurrency, profile, path.join(OUT_DIR, "work-k1")));
        const wallMs = Math.round(performance.now() - t);
        const samples = sampler.stop();
        const frames = segments.reduce((a, s) => a + s.frames, 0);
        const renderMs = segments.reduce((a, s) => a + s.renderMs, 0);
        let differing = 0;
        for (const s of segments) {
          const key = `${src.name}/${s.segmentId}`;
          const ref = reference.get(key);
          if (ref === undefined) reference.set(key, [...s.frameHashes]);
          else differing += s.frameHashes.filter((h, i) => h !== ref[i]).length + Math.abs(s.frameHashes.length - ref.length);
        }
        mismatches += differing;
        n += 1;
        const row = {
          run: n,
          repetition,
          concurrency,
          source: src.name,
          frames,
          totalSeconds: Math.round(wallMs / 10) / 100,
          renderSeconds: Math.round(renderMs / 10) / 100,
          fps: Math.round((frames / (renderMs / 1000)) * 100) / 100,
          peakRssMb: peak(samples).rssMb,
          peak: peak(samples),
          processesMax: Math.max(...samples.map((x) => x.processes)),
          differingFramesVsFirstRun: differing,
          frameDigests: Object.fromEntries(segments.map((s) => [s.segmentId, s.frameDigest])),
          segments: segments.map(({ frameHashes: _x, ...rest }) => rest),
        };
        runs.push(row);
        console.log(`k1 run ${n}: rep=${repetition} c=${concurrency} ${src.name} frames=${frames} total=${row.totalSeconds}s fps=${row.fps} peakRSS=${row.peakRssMb} MB differing=${differing}`);
      }
    }
  }
  save("k1-concurrency.json", {
    machine: { ...machine(), lscpu: sh("lscpu"), free: sh("free -m"), nproc: sh("nproc").trim() },
    lockHeld: true,
    note: "fps = số khung ÷ thời gian dựng khung (renderSegment onPhase render), không gồm gói (trúng đệm sau lần khởi động) và mã hoá; totalSeconds là thời gian tường của cả nguồn.",
    warmup,
    order: "vòng 1 và 2; mỗi vòng concurrency 1, 2, 3, 4; mỗi mức ba nguồn",
    hashMismatchesTotal: mismatches,
    runs,
  });
  if (mismatches > 0) throw new Error(`BENCH_K1_HASH: ${mismatches} khung lệch giữa các mức concurrency`);
}

async function slice(concurrency: number): Promise<void> {
  const out: unknown[] = [];
  for (const mode of ["cold", "cold", "warm", "warm"] as const) {
    const cacheDir = path.join(OUT_DIR, `cache-slice-${concurrency}`);
    if (mode === "cold") {
      rmSync(cacheDir, { recursive: true, force: true });
      rmSync(bundleDirFor(cacheDir), { recursive: true, force: true });
    }
    const sampler = new TreeSampler();
    sampler.start();
    const result = await runSlice({ concurrency, cacheDir, projectName: "slice", outName: `final-${concurrency}-${out.length + 1}` });
    const samples = sampler.stop();
    out.push({ mode, ...result, peak: peak(samples), samplesThinned: thin(samples) });
    console.log(`slice ${mode}: total=${result.totalMs} ms rendered=${result.renderedSegments} hits=${result.cacheHits} frames=${result.finalFrames}/${result.timelineFrames}`);
  }
  save(`slice-c${concurrency}.json`, { machine: machine(), concurrency, runs: out });
}

interface LogEvent {
  type: string;
  pid: number;
  segment?: string;
  cacheHit?: boolean;
}

function readLog(file: string): LogEvent[] {
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as LogEvent);
}

function tmpFiles(root: string): string[] {
  const found: string[] = [];
  const walk = (d: string): void => {
    if (!existsSync(d)) return;
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (!/^[0-9a-f]{64}\.(mp4|boxes\.jsonl)$/.test(e.name)) found.push(p);
    }
  };
  walk(root);
  return found;
}

async function sleep(ms: number): Promise<void> {
  await new Promise((r) => setTimeout(r, ms));
}

async function resume(): Promise<void> {
  const results: unknown[] = [];
  // Lần 1 ngắt khi phân đoạn 2 đang dựng (sau khi phân đoạn 1 vào đệm); lần 2 ngắt khi phân đoạn 3 đang dựng.
  for (const killDuring of [2, 3]) {
    const cacheDir = path.join(OUT_DIR, `cache-resume-${killDuring}`);
    const logFile = path.join(OUT_DIR, `resume-${killDuring}.jsonl`);
    rmSync(cacheDir, { recursive: true, force: true });
    rmSync(logFile, { force: true });
    mkdirSync(OUT_DIR, { recursive: true });
    const args = [CLI, "child-slice", "--concurrency", "3", "--cache", cacheDir, "--log", logFile, "--name", `resume-${killDuring}`];
    const child = spawn(process.execPath, args, { detached: true, stdio: "ignore", env: { ...process.env, BENCH_LOCK_HELD: "1" } });
    const childPid = child.pid ?? 0;
    // Chờ render-begin của phân đoạn thứ killDuring, rồi thêm 3 giây để chắc chắn đang dựng khung.
    const begin = (): number => readLog(logFile).filter((e) => e.type === "render-begin").length;
    const deadline = Date.now() + 240_000;
    while (begin() < killDuring && Date.now() < deadline) await sleep(200);
    await sleep(3000);
    const doneBeforeKill = readLog(logFile).filter((e) => e.type === "segment-done").length;
    const treeBefore = spawnSync("bash", ["-c", `pgrep -g ${childPid} | wc -l`], { encoding: "utf8" }).stdout.trim();
    process.kill(-childPid, "SIGKILL");
    await sleep(1500);
    const orphans = spawnSync("bash", ["-c", "ps -eo comm | grep -ci 'chrome' || true"], { encoding: "utf8" }).stdout.trim();
    // Dọn nếu Chrome sót lại, để lần chạy sau không bị nhiễu.
    spawnSync("bash", ["-c", "pkill -9 -i chrome || true"]);
    const cache = new ClipCache(cacheDir);
    const keysAfterKill = cache.keys().length;
    const leftovers = tmpFiles(cacheDir);

    const logLenBefore = readLog(logFile).length;
    const second = spawnSync(process.execPath, args, { encoding: "utf8", env: { ...process.env, BENCH_LOCK_HELD: "1" }, timeout: 600_000 });
    const events = readLog(logFile).slice(logLenBefore);
    const rerenders = events.filter((e) => e.type === "render-begin").map((e) => e.segment);
    const hits = events.filter((e) => e.type === "segment-done" && e.cacheHit === true).map((e) => e.segment);
    const finalDone = events.find((e) => e.type === "slice-done");
    const summary = {
      killDuringSegmentIndex: killDuring,
      segmentsDoneBeforeKill: doneBeforeKill,
      cacheClipsAfterKill: keysAfterKill,
      processesInGroupBeforeKill: Number(treeBefore),
      chromeProcessesStillAliveAfterKill: Number(orphans),
      nonCacheFilesLeftInCache: leftovers.map((f) => path.relative(cacheDir, f)),
      secondRunExit: second.status,
      secondRunRenderedSegments: rerenders,
      secondRunCacheHitSegments: hits,
      secondRunSlice: finalDone,
      secondRunStderrTail: second.stderr.split("\n").slice(-5).join("\n"),
    };
    results.push(summary);
    console.log(`resume kill@${killDuring}: done=${doneBeforeKill} cache=${keysAfterKill} rerendered=[${rerenders.join(",")}] hits=[${hits.join(",")}] exit=${second.status}`);
  }
  save("resume.json", { machine: machine(), runs: results });
}

async function hashes(write: boolean): Promise<void> {
  const { measureSegment } = await import("./phases.ts");
  const matrixFile = path.join(RESULTS, "matrix.json");
  if (!existsSync(matrixFile)) throw new Error("BENCH_NO_MATRIX: chạy `matrix` trước");
  const m = JSON.parse(readFileSync(matrixFile, "utf8")) as { runs: { concurrency: number; frameHashes: Record<string, string[]> }[] };
  const profile = loadProfile(PROFILE_FILE);
  const project = await prepareProject("hashes");
  const referenceFile = path.join(BENCH_DIR, "reference", "frame-hashes.json");
  const expected = existsSync(referenceFile) ? (JSON.parse(readFileSync(referenceFile, "utf8")) as { segments: Record<string, { frameHashes: string[] }> }).segments : {};
  let mismatches = 0;
  const reference: Record<string, unknown> = {};
  const compare: Record<string, unknown> = {};
  for (const segment of project.inputs.timeline.segments) {
    const one = await measureSegment(project, segment.id, 1, profile, path.join(OUT_DIR, "work-hashes"));
    const perRun = m.runs.map((r) => ({ concurrency: r.concurrency, differing: (r.frameHashes[segment.id] ?? []).filter((h, i) => h !== one.frameHashes[i]).length }));
    const want = expected[segment.id]?.frameHashes;
    const vsReference = want === undefined ? null : one.frameHashes.filter((h, i) => h !== want[i]).length + Math.abs(one.frameHashes.length - want.length);
    if (!write && vsReference !== 0) mismatches += 1;
    compare[segment.id] = { frames: one.frames, digestConcurrency1: one.frameDigest, differingVsMatrixRuns: perRun, differingVsReference: vsReference };
    reference[segment.id] = { frames: one.frames, digest: one.frameDigest, frameHashes: one.frameHashes };
    console.log(`hashes ${segment.id}: vsReference=${String(vsReference)} vsMatrix=${JSON.stringify(perRun)}`);
  }
  save("hashes.json", { machine: machine(), compare });
  if (!write) {
    if (mismatches > 0) throw new Error(`BENCH_HASH_MISMATCH: ${mismatches} phân đoạn lệch bench/reference/frame-hashes.json (hoặc thiếu chuẩn)`);
    return;
  }
  mkdirSync(path.join(BENCH_DIR, "reference"), { recursive: true });
  writeFileSync(
    referenceFile,
    `${JSON.stringify({ note: "SHA-256 PNG từng khung của lát cắt bench ở concurrency 1; so với máy khác bằng `node src/cli.ts hashes`", machine: machine(), segments: reference }, null, 2)}\n`,
  );
}

// Hash PNG của cảnh `plain` của kit ở concurrency 1 và 3, ghi bench/reference/kit-plain-hashes.json để so với máy khác.
async function kitHashes(): Promise<void> {
  const kit = (await import("../../packages/kit/scripts/frames.ts")) as typeof import("../../packages/kit/scripts/frames.ts");
  const serveUrl = await kit.bundleHarness();
  const one = await kit.renderHashes(serveUrl, "plain", 1, "ref1");
  const three = await kit.renderHashes(serveUrl, "plain", 3, "ref3");
  const differing = kit.differingFrames(one, three);
  const digest = createHash("sha256").update(one.hashes.join("\n")).digest("hex");
  console.log(`kit plain: ${one.hashes.length} khung, lệch 1 vs 3 = ${differing.length}, digest ${digest}`);
  mkdirSync(path.join(BENCH_DIR, "reference"), { recursive: true });
  writeFileSync(
    path.join(BENCH_DIR, "reference", "kit-plain-hashes.json"),
    `${JSON.stringify({ composition: "plain", frames: one.hashes.length, differing1vs3: differing.length, digest, hashes: one.hashes, browserLog: one.browserLog, machine: machine() }, null, 2)}\n`,
  );
}

async function locked(command: string[]): Promise<number> {
  const sampler = new TreeSampler();
  sampler.start();
  const t = performance.now();
  const code: number = await new Promise((resolve) => {
    const child = spawn(command[0] ?? "true", command.slice(1), { stdio: "inherit" });
    child.on("exit", (c) => resolve(c ?? 1));
  });
  const samples = sampler.stop();
  console.log(JSON.stringify({ command: command.join(" "), exit: code, wallMs: Math.round(performance.now() - t), peak: peak(samples) }));
  return code;
}

async function main(): Promise<number> {
  const [cmd = "", ...rest] = process.argv.slice(2);
  if (cmd === "child-slice") {
    const get = (k: string): string => rest[rest.indexOf(k) + 1] ?? "";
    await runSlice({ concurrency: Number(get("--concurrency")), cacheDir: get("--cache"), eventLog: get("--log"), projectName: get("--name"), outName: `${get("--name")}-final` });
    return 0;
  }
  const lock = acquireLock(cmd);
  try {
    if (cmd === "matrix") await matrix();
    else if (cmd === "matrix-k1") await matrixK1();
    else if (cmd === "slice") await slice(Number(rest[0] ?? "3"));
    else if (cmd === "resume") await resume();
    else if (cmd === "hashes") await hashes(rest.includes("--write"));
    else if (cmd === "kit-hashes") await kitHashes();
    else if (cmd === "locked") return await locked(rest.filter((a) => a !== "--"));
    else if (cmd === "all") {
      await matrix();
      await slice(3);
      await resume();
      await hashes(false);
    } else {
      console.error("dùng: node src/cli.ts matrix | slice [N] | resume | hashes | locked -- cmd | all");
      return 2;
    }
    return 0;
  } finally {
    lock.release();
  }
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(error);
    process.exit(1);
  },
);
