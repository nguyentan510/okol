// Dựng cảnh vàng và chạy mọi dòng máy của docs/rubric.md trên boxes.jsonl của nó.
//   node goldens/<tên>/build.ts [--out THƯ_MỤC] [--concurrency N] [--skip-second-render]
// Việc làm theo thứ tự: kiểm hợp đồng và mốc gắn, lint mã cảnh, dựng hai lần, so hash khung, chạy tám dòng máy trên boxes.jsonl của từng lần dựng, phép thử slide bản máy.
// Thoát 0 khi mọi bước đạt, 1 khi có bước hỏng, 2 khi gọi sai. Đầu ra dựng (khung, mp4, boxes.jsonl) nằm ngoài repo, mặc định ở thư mục tạm.
// Hai file build.ts của hai cảnh vàng giống hệt nhau; mọi thứ riêng của cảnh nằm trong các file JSON cạnh nó.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BoardSegmentSchema, ProjectBriefSchema, ScriptSchema, SegmentSpecSchema, TimelineSchema, checkProject, normalizeWord, splitWords } from "../../packages/contracts/src/index.ts";
import { lintFiles } from "../../packages/kit/src/lint/index.ts";
import { loadProfile, renderSegment } from "../../packages/render/src/index.ts";
import { parseBoxes } from "../../packages/verify/src/boxes.ts";
import type { BoxRow } from "../../packages/verify/src/boxes.ts";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(DIR, "../..");
const CLI = path.join(ROOT, "packages/verify/metrics/cli.ts");
const VISIBLE = 0.5;

const flags = new Map<string, string>();
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 1) {
  const key = args[i] as string;
  if (key === "--skip-second-render") flags.set("skip-second-render", "true");
  else if (key === "--out" || key === "--concurrency") flags.set(key.slice(2), args[(i += 1)] ?? "");
  else {
    console.error(`GOLDEN_USAGE: cờ lạ "${key}"`);
    process.exit(2);
  }
}

const failures: string[] = [];
const fail = (message: string): void => {
  failures.push(message);
  console.error(`HỎNG: ${message}`);
};
const read = <T = unknown>(file: string): T => JSON.parse(readFileSync(path.join(DIR, file), "utf8")) as T;

// ---- 1. Hợp đồng và mốc gắn ----
const brief = ProjectBriefSchema.parse(read("brief.json"));
const script = ScriptSchema.parse(read("script.json"));
const timeline = TimelineSchema.parse(read("timeline.json"));
const segment = timeline.segments[0];
if (segment === undefined || timeline.segments.length !== 1) throw new Error("GOLDEN_SHAPE: cảnh vàng có đúng một phân đoạn");
const spec = SegmentSpecSchema.parse(read(`segments/${segment.id}.json`));
const board = BoardSegmentSchema.parse(read(`board/${segment.id}.json`));
const issues = checkProject({ brief, script, segments: [spec], boards: [board], timeline, lock: { project: brief.project, artifacts: [], gates: [] } });
for (const issue of issues) fail(`${issue.code}: ${issue.message}`);

const beats = new Map(script.chapters.flatMap((c) => c.beats).map((b) => [b.id, b]));
const actorCues = read<{ actor: string; beatId: string; wordIndex: number }[]>("actor-cues.json");
for (const binding of board.cueBindings) {
  if (binding.text === null) continue;
  // Mốc gắn theo cụm chữ: chỉ số từ của cụm trong phụ đề phải có trong timeline và trong actor-cues.json.
  const words = splitWords(beats.get(binding.beatId)?.text ?? "").map(normalizeWord);
  const phrase = splitWords(binding.text).map(normalizeWord);
  const hits: number[] = [];
  for (let i = 0; i + phrase.length <= words.length; i += 1) if (phrase.every((w, k) => words[i + k] === w)) hits.push(i);
  const index = hits[(binding.occurrence ?? 1) - 1];
  if (index === undefined) fail(`mốc gắn ${binding.id}: cụm "${binding.text}" không có trong ${binding.beatId}`);
  else {
    if (!segment.cues.some((c) => c.beatId === binding.beatId && c.wordIndex === index)) fail(`mốc gắn ${binding.id}: timeline thiếu mốc từ ${index} của ${binding.beatId}`);
    if (!actorCues.some((c) => c.actor === binding.actor && c.beatId === binding.beatId && c.wordIndex === index)) fail(`mốc gắn ${binding.id}: actor-cues.json thiếu (${binding.actor}, ${binding.beatId}, ${index})`);
  }
}
for (const stage of board.stages) {
  const focus = stage.placements.filter((p) => p.role === "focus").length;
  if (focus !== 1) fail(`beat ${stage.beatId} có ${focus} tiêu điểm`);
}

// ---- 2. Lint mã cảnh ----
const sceneFiles = spec.scenes.map((s) => path.join(DIR, s.entry ?? ""));
for (const v of lintFiles(sceneFiles, "scene")) fail(`${path.relative(ROOT, v.file)}:${v.line}: ${v.code}: ${v.message}`);

// ---- 3. Dựng hai lần ----
const out = path.resolve(flags.get("out") ?? mkdtempSync(path.join(os.tmpdir(), `okol-golden-${path.basename(DIR)}-`)));
mkdirSync(out, { recursive: true });
const profile = loadProfile(path.join(ROOT, "packages/render/encode-profile.json"));
const concurrency = Number(flags.get("concurrency") ?? "4");

async function renderOnce(name: string, workers: number): Promise<{ boxes: string; frames: string; clip: string; frameCount: number }> {
  const frames = path.join(out, `frames-${name}`);
  rmSync(frames, { recursive: true, force: true });
  const clip = path.join(out, `${name}.mp4`);
  const t0 = performance.now();
  const result = await renderSegment({
    projectDir: DIR,
    spec,
    timeline: segment as NonNullable<typeof segment>,
    profile,
    outputFile: clip,
    workDir: path.join(out, `work-${name}`),
    concurrency: workers,
    bundleDir: path.join(out, "bundles"),
    // Giữ khung PNG trước nén để so hash; renderSegment xoá thư mục làm việc khi xong.
    onFrames: (dir) => cpSync(dir, frames, { recursive: true }),
  });
  console.log(`dựng ${name}: ${result.frameCount} khung, concurrency ${workers}, ${Math.round(performance.now() - t0)} ms`);
  return { boxes: result.boxesFile, frames, clip: result.clipFile, frameCount: result.frameCount };
}

function run(label: string, cliArgs: readonly string[]): number {
  const command = ["node", path.relative(ROOT, CLI), ...cliArgs].join(" ");
  const done = spawnSync("node", [CLI, ...cliArgs], { cwd: ROOT, encoding: "utf8" });
  console.log(`$ ${command}\n  mã thoát ${String(done.status)}  ${(done.stdout ?? "").trim().replace(/\s+/g, " ")}`);
  if (done.status !== 0) {
    fail(`${label} thoát ${String(done.status)}: ${(done.stderr ?? "").trim().replace(/\s+/g, " ")}`);
  }
  return done.status ?? -1;
}

const first = await renderOnce("a", concurrency);
const rows = parseBoxes(readFileSync(first.boxes, "utf8"));
if (first.frameCount !== segment.durationFrames) fail(`số khung ${first.frameCount} khác timeline ${segment.durationFrames}`);

const runs = [{ name: "a", boxes: first.boxes }];
if (flags.get("skip-second-render") !== "true") {
  // Lần hai dùng concurrency khác để phép so cũng phủ tính độc lập với số tiến trình.
  const second = await renderOnce("b", concurrency === 1 ? 2 : 1);
  run("determinism exact", ["determinism", "--a", first.frames, "--b", second.frames, "--mode", "exact"]);
  runs.push({ name: "b", boxes: second.boxes });
  // boxes.jsonl không nằm trong điều kiện xong của gói (đó là hash khung), nên khác biệt chỉ được báo, không làm hỏng bước.
  const a = parseBoxes(readFileSync(first.boxes, "utf8"));
  const b = parseBoxes(readFileSync(second.boxes, "utf8"));
  const key = (r: BoxRow): string => JSON.stringify(r);
  const inB = new Set(b.map(key));
  const differing = [...new Set(a.filter((r) => !inB.has(key(r))).map((r) => r.frame))].sort((x, y) => x - y);
  console.log(differing.length === 0 ? "boxes.jsonl của hai lần dựng trùng từng byte" : `CẢNH BÁO boxes.jsonl: hai lần dựng (concurrency ${concurrency} và ${concurrency === 1 ? 2 : 1}) khác nhau ở khung ${differing.join(", ")}; hash khung vẫn trùng`);
}

// ---- 4. Tám dòng máy (chạy trên boxes.jsonl của từng lần dựng) ----
const timelineFile = path.join(DIR, "timeline.json");
const boardFile = path.join(DIR, `board/${segment.id}.json`);
const withSegment = ["--timeline", timelineFile, "--segment", segment.id, "--board", boardFile];
for (const { name, boxes } of runs) {
  console.log(`-- tám dòng máy trên boxes.jsonl của lần dựng ${name}`);
  const common = ["--boxes", boxes];
  run(`cue (${name})`, ["cue", ...common, ...withSegment, "--actor-cues", path.join(DIR, "actor-cues.json")]);
  run(`stagger (${name})`, ["stagger", ...common, "--groups", path.join(DIR, "groups.json")]);
  run(`rhythm (${name})`, ["rhythm", ...common]);
  run(`curve (${name})`, ["curve", ...common]);
  run(`sound (${name})`, ["sound", ...common, "--events", path.join(DIR, "events.json")]);
  run(`focus (${name})`, ["focus", ...common, ...withSegment]);
  run(`carry (${name})`, ["carry", ...common, ...withSegment, "--spec", path.join(DIR, `segments/${segment.id}.json`)]);
  run(`text (${name})`, ["text", ...common, "--board", boardFile, "--script", path.join(DIR, "script.json")]);
}

// ---- 5. Phép thử slide bản máy: khung cuối không chứa mọi hộp từng xuất hiện ----
const everVisible = new Set<string>();
const lastFrame = Math.max(...rows.map((r: BoxRow) => r.frame));
const visibleAtEnd = new Set<string>();
for (const row of rows) {
  if (row.opacity < VISIBLE || row.w <= 0 || row.h <= 0) continue;
  everVisible.add(row.actor);
  if (row.frame === lastFrame) visibleAtEnd.add(row.actor);
}
const lost = [...everVisible].filter((a) => !visibleAtEnd.has(a)).sort();
console.log(`phép thử slide (máy): ${everVisible.size} hộp từng hiện, ${visibleAtEnd.size} hộp ở khung cuối (${lastFrame}), mất ở khung cuối: ${lost.join(", ") || "không"}`);
if (lost.length === 0) fail("SLIDE_TEST: khung cuối chứa mọi hộp từng xuất hiện, cảnh đọc được như một slide");

if (!existsSync(first.clip) || readdirSync(first.frames).length !== segment.durationFrames) fail("thiếu clip hoặc khung PNG");
writeFileSync(path.join(out, "golden-result.json"), `${JSON.stringify({ segment: segment.id, boxes: first.boxes, lostAtLastFrame: lost, failures }, null, 2)}\n`);
console.log(`đầu ra: ${out}`);
if (failures.length > 0) {
  console.error(`GOLDEN_FAILED: ${failures.length} lỗi`);
  process.exit(1);
}
console.log("GOLDEN_OK");
