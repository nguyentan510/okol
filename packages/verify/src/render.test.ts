// Ca thử tích hợp: dựng thật bằng Remotion/Chrome cảnh thử có lỗi cài sẵn (harness/Scene.tsx).
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { parseBoxes, serializeBoxes } from "./boxes.ts";
import type { BoxRow } from "./boxes.ts";
import { compareHashes, compareRelaxed } from "./compare.ts";
import { checkCueTimings, cueTimings, diffBoxes, motionMetrics } from "./metrics.ts";
import { readPng, writePng } from "./png.ts";
import { bundleEntry, maxConcurrency, renderProbed, writeBoxesJsonl } from "./render.ts";
import { buildFrameStrip, buildLastFrameSheet, selectStripFrames } from "./strip.ts";

const VERIFY_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ID = "probe-scene";
const GRID = { columns: 16, rows: 9 };
// Concurrency thứ hai của phép so: 3 khi máy đủ lõi, ít hơn khi máy ít lõi (runner CI có 2 lõi, và Remotion từ chối concurrency lớn hơn số lõi).
const PARALLEL = Math.min(3, maxConcurrency());
// Mỗi bước dựng thật có hạn chót: quá hạn là lỗi đỏ có thông báo, không phải treo.
const RENDER_TIMEOUT_MS = 240_000;
// Ngưỡng của riêng ca thử; okol.thresholds.json chưa chốt determinism.* và cue.* được lấy lại nguyên văn.
const RELAXED = { minCellSsim: 0.98, maxPixelDiff: 16 };
const CUE_THRESHOLDS = { maxFramesFromCue: 2, shareOfCuesWithin: 0.95, lateAllowed: false };
const CUES = [
  { beatId: "c1.b01", wordIndex: 0, frame: 3 },
  { beatId: "c1.b01", wordIndex: 2, frame: 6 },
];
const ACTOR_CUES = [
  { actor: "tieu-de", beatId: "c1.b01", wordIndex: 0 },
  { actor: "hinh-tron", beatId: "c1.b01", wordIndex: 2 },
];

let root = "";
let serveUrl = "";
const dir = (name: string): string => path.join(root, name);
const results = new Map<string, { boxes: readonly BoxRow[] }>();

async function render(name: string, fault: string, concurrency: number): Promise<void> {
  const out = await renderProbed({ serveUrl, compositionId: ID, inputProps: { fault }, outputDir: dir(name), concurrency });
  results.set(name, { boxes: out.boxes });
  writeBoxesJsonl(path.join(dir(name), "boxes.jsonl"), out.boxes);
}

before(async () => {
  root = mkdtempSync(path.join(os.tmpdir(), "okol-verify-render-"));
  serveUrl = await bundleEntry(path.join(VERIFY_DIR, "harness", "index.ts"), VERIFY_DIR);
  await render("clean-c1", "none", 1);
  await render("clean-parallel", "none", PARALLEL);
  await render("patch", "patch", PARALLEL);
  await render("text-missing", "text-missing", PARALLEL);
  await render("late-actor", "late-actor", PARALLEL);
}, { timeout: RENDER_TIMEOUT_MS });

after(() => {
  if (root !== "") rmSync(root, { recursive: true, force: true });
});

const boxes = (name: string): readonly BoxRow[] => (results.get(name) as { boxes: readonly BoxRow[] }).boxes;

test("boxes.jsonl: mọi khung có đủ ba diễn viên, đúng tám khoá, đọc lại được", () => {
  const rows = boxes("clean-c1");
  assert.equal(rows.length, 30 * 3);
  const text = readFileSync(path.join(dir("clean-c1"), "boxes.jsonl"), "utf8");
  assert.deepEqual(parseBoxes(text), parseBoxes(serializeBoxes(rows)));
  const frame10 = rows.filter((r) => r.frame === 10);
  assert.deepEqual(frame10.map((r) => `${r.actor}:${r.box}`).sort(), ["duong-ke:decor", "hinh-tron:art", "tieu-de:text"]);
  const title = rows.filter((r) => r.actor === "tieu-de");
  assert.deepEqual([title[0]?.opacity, title[2]?.opacity, title[3]?.opacity], [0, 0, 1]);
  const circle = rows.filter((r) => r.actor === "hinh-tron");
  assert.equal(circle[10]?.w, 80);
  assert.ok((circle[24]?.x as number) > (circle[10]?.x as number), "hình chạy sang phải");
  assert.equal(circle[29]?.x, circle[24]?.x, "hình đứng yên sau khung 24");
});

test("bộ sạch: concurrency 1 và min(3, số lõi) cho cùng hash PNG và cùng boxes.jsonl, không báo sai", () => {
  assert.deepEqual(compareHashes(dir("clean-c1"), dir("clean-parallel")), { frameCount: 30, differingFrames: [] });
  assert.equal(serializeBoxes(boxes("clean-c1")), serializeBoxes(boxes("clean-parallel")));
  assert.deepEqual(compareRelaxed(dir("clean-c1"), dir("clean-parallel"), GRID, RELAXED).failingFrames, []);
  assert.deepEqual(diffBoxes(boxes("clean-c1"), boxes("clean-parallel")), []);
  assert.equal(checkCueTimings(cueTimings(boxes("clean-c1"), CUES, ACTOR_CUES), CUE_THRESHOLDS).ok, true);
});

test("lỗi: một ô nhỏ bị đổi ở khung 15 bị hash và SSIM theo ô bắt đúng khung đó, hộp không thấy", () => {
  assert.deepEqual(compareHashes(dir("clean-c1"), dir("patch")).differingFrames, [15]);
  assert.deepEqual(compareRelaxed(dir("clean-c1"), dir("patch"), GRID, RELAXED).failingFrames, [15]);
  assert.deepEqual(diffBoxes(boxes("clean-c1"), boxes("patch")), []);
});

test("lỗi: chữ biến mất từ khung 12 bị hộp, hash và SSIM theo ô bắt", () => {
  const missing = diffBoxes(boxes("clean-c1"), boxes("text-missing"));
  assert.deepEqual([...new Set(missing.map((d) => `${d.actor}:${d.kind}`))], ["tieu-de:missing"]);
  assert.equal(missing[0]?.frame, 12);
  assert.equal(missing.length, 18);
  assert.deepEqual(compareHashes(dir("clean-c1"), dir("text-missing")).differingFrames, Array.from({ length: 18 }, (_, i) => 12 + i));
  assert.equal(compareRelaxed(dir("clean-c1"), dir("text-missing"), GRID, RELAXED).failingFrames[0], 12);
});

test("lỗi: diễn viên tới muộn 5 khung bị số đo khớp lời bắt", () => {
  const clean = cueTimings(boxes("clean-c1"), CUES, ACTOR_CUES);
  const late = cueTimings(boxes("late-actor"), CUES, ACTOR_CUES);
  assert.deepEqual(clean.map((t) => t.lateBy), [0, -1]);
  assert.deepEqual(late.map((t) => t.lateBy), [0, 5]);
  const verdict = checkCueTimings(late, CUE_THRESHOLDS);
  assert.equal(verdict.ok, false);
  assert.deepEqual(verdict.late, ["hinh-tron"]);
});

test("số đo nhịp trên boxes.jsonl thật của bộ sạch", () => {
  const m = motionMetrics(boxes("clean-c1"));
  assert.equal(m.frames, 30);
  // Khung 0–2: không ai đổi (khung 3: tieu-de hiện). Sau khung 24 hình đứng yên tới khung 29: 5 khung.
  assert.equal(m.longestIdleFrames, 5);
  // Chữ đổi ở khung 3, hình đổi từ khung 5: không khung nào có hai vật đổi cùng lúc (ca hai vật nằm ở metrics.test.ts).
  assert.equal(m.maxSimultaneousMovers, 1);
});

test("dải khung và ảnh ghép khung cuối từ khung dựng thật", () => {
  const frames = selectStripFrames(CUES.map((c) => c.frame), 30);
  assert.deepEqual(frames, [3, 4, 6]);
  const files = (name: string): string[] => results.has(name) ? Array.from({ length: 30 }, (_, i) => path.join(dir(name), `element-${String(i).padStart(2, "0")}.png`)) : [];
  const strip = buildFrameStrip(frames.map((f) => ({ label: f, image: readPng(files("clean-c1")[f] as string) })), { columns: 3, cellWidth: 320 });
  const sheet = buildLastFrameSheet([{ label: 29, image: readPng(files("clean-c1")[29] as string) }], { columns: 1, cellWidth: 320 });
  assert.equal(strip.width, 3 * 328 + 8);
  assert.equal(sheet.height, 180 + 16);
  const out = path.join(VERIFY_DIR, "..", "..", "out", "verify");
  mkdirSync(out, { recursive: true });
  writePng(path.join(out, "frame-strip.png"), strip);
  writePng(path.join(out, "last-frame-sheet.png"), sheet);
});

test("frameRange chỉ dựng và đo các khung được chọn, hộp trùng với bản dựng cả cảnh", { timeout: RENDER_TIMEOUT_MS }, async () => {
  const ranged = await renderProbed({ serveUrl, compositionId: ID, inputProps: { fault: "none" }, outputDir: dir("range"), concurrency: 1, frameRange: [10, 14] });
  assert.equal(ranged.frameFiles.length, 5);
  assert.deepEqual([...new Set(ranged.boxes.map((r) => r.frame))], [10, 11, 12, 13, 14]);
  assert.deepEqual(ranged.boxes, boxes("clean-c1").filter((r) => r.frame >= 10 && r.frame <= 14));
});
