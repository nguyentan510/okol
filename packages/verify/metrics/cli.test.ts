// Ca thử mã thoát của lệnh: 0 đạt, 1 hỏng, 2 gọi sai hoặc ngưỡng chưa chốt.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { serializeBoxes } from "../src/boxes.ts";
import type { BoxRow } from "../src/boxes.ts";
import { createImage, writePng } from "../src/png.ts";
import { METRICS_DIR, REPO_ROOT, readBoxes } from "./lib.ts";

const CLI = path.join(METRICS_DIR, "cli.ts");
const DEMO = path.join(REPO_ROOT, "fixtures/demo");
const FIX = path.join(METRICS_DIR, "fixtures");
const CANDIDATE = path.join(FIX, "thresholds.candidate.json");
const tmp = mkdtempSync(path.join(os.tmpdir(), "okol-metrics-"));
after(() => rmSync(tmp, { recursive: true, force: true }));

function run(row?: string, ...args: string[]): { code: number; out: string; err: string } {
  const r = spawnSync(process.execPath, [CLI, ...(row === undefined ? [] : [row]), ...args], { encoding: "utf8" });
  return { code: r.status ?? -1, out: r.stdout, err: r.stderr };
}
const boxes = (id: string): string => path.join(FIX, "demo", `${id}.boxes.jsonl`);
const write = (name: string, text: string): string => {
  const file = path.join(tmp, name);
  writeFileSync(file, text);
  return file;
};
const common = (id: string): string[] => ["--boxes", boxes(id), "--timeline", path.join(DEMO, "timeline.json"), "--segment", id, "--board", path.join(DEMO, "board", `${id}.json`), "--thresholds", CANDIDATE];

test("cue: thoát 0 trên c2.s01, thoát 1 khi hình tới muộn", () => {
  assert.equal(run("cue", ...common("c2.s01")).code, 0);
  // Cài lỗi: ly-ca-phe chỉ đổi từ khung 100, tức muộn 18 khung so với mốc 82.
  const rows = readBoxes(boxes("c2.s01")).map((r) => (r.actor === "ly-ca-phe" && r.frame < 100 ? { ...r, x: 0, y: 0, w: 120, h: 120, opacity: 0.5 } : r));
  const bad = run("cue", ...common("c2.s01").map((a) => (a === boxes("c2.s01") ? write("late.boxes.jsonl", serializeBoxes(rows)) : a)));
  assert.equal(bad.code, 1);
  assert.match(bad.err, /CUE_LATE: ly-ca-phe/);
});

test("cue: c1.s01 thoát 0 sau khi bảng phác khớp mã cảnh (ly-ca-phe gắn mốc đầu c1.b02)", () => {
  const ok = run("cue", ...common("c1.s01"));
  assert.equal(ok.code, 0);
  assert.equal(JSON.parse(ok.out).measures.worstLateFrames, 0);
});

test("rhythm: thoát 0 ở ngưỡng đề xuất; thoát 1 khi đứng yên quá lâu; thoát 2 khi ngưỡng còn null", () => {
  const ok = run("rhythm", "--boxes", boxes("c2.s01"), "--thresholds", CANDIDATE);
  assert.equal(ok.code, 0);
  assert.equal(JSON.parse(ok.out).measures.longestIdleFrames, 49);
  const rows: BoxRow[] = Array.from({ length: 120 }, (_, f) => ({ frame: f, actor: "a", box: "art", x: f < 3 ? f * 10 : 30, y: 0, w: 10, h: 10, opacity: 1 }));
  const bad = run("rhythm", "--boxes", write("idle.boxes.jsonl", serializeBoxes(rows)), "--thresholds", CANDIDATE);
  assert.equal(bad.code, 1);
  const nulls = JSON.parse(readFileSync(CANDIDATE, "utf8")) as Record<string, unknown>;
  nulls["motion"] = { ...(nulls["motion"] as Record<string, unknown>), maxIdleSeconds: null, maxSimultaneousMovers: null, minCarryRatio: null };
  const unset = run("rhythm", "--boxes", boxes("c2.s01"), "--thresholds", write("nulls.json", JSON.stringify(nulls)));
  assert.equal(unset.code, 2);
  assert.match(unset.err, /METRICS_THRESHOLD_UNSET/);
});

test("focus: thoát 0 trên c2.s01; thoát 1 khi tiêu điểm đứng yên", () => {
  assert.equal(run("focus", ...common("c2.s01")).code, 0);
  // Cài lỗi: can-dien-tu (tiêu điểm của c2.b02) đứng yên suốt phân đoạn.
  const still: BoxRow[] = Array.from({ length: 130 }, (_, f) => ({ frame: f, actor: "can-dien-tu", box: "art", x: 0, y: 0, w: 10, h: 10, opacity: 1 }));
  const rows = [...readBoxes(boxes("c2.s01")).filter((r) => r.actor !== "can-dien-tu"), ...still];
  const bad = run("focus", ...common("c2.s01").map((a) => (a === boxes("c2.s01") ? write("still.boxes.jsonl", serializeBoxes(rows)) : a)));
  assert.equal(bad.code, 1);
  assert.match(bad.err, /FOCUS_STILL: tiêu điểm can-dien-tu/);
});

test("curve: thoát 0 trên c2.s01; thoát 1 khi chuyển động đều; thoát 2 khi khoá còn null", () => {
  assert.equal(run("curve", "--boxes", boxes("c2.s01")).code, 0);
  const linear: BoxRow[] = Array.from({ length: 12 }, (_, f) => ({ frame: f, actor: "a", box: "art", x: f * 10, y: 0, w: 10, h: 10, opacity: 1 }));
  const file = write("linear.boxes.jsonl", serializeBoxes(linear));
  const bad = run("curve", "--boxes", file);
  assert.equal(bad.code, 1);
  assert.match(bad.err, /CURVE_CONSTANT: a/);
  const nulls = JSON.parse(readFileSync(CANDIDATE, "utf8")) as { motion: Record<string, unknown> };
  nulls.motion["curveMinRunFrames"] = null;
  const unset = run("curve", "--boxes", file, "--thresholds", write("curve-nulls.json", JSON.stringify(nulls)));
  assert.equal(unset.code, 2);
  assert.match(unset.err, /METRICS_THRESHOLD_UNSET.*curveMinRunFrames/);
});

test("carry: c1.s01 thoát 1 (không vật mang sang), thoát 0 khi khai handoff ở ranh giới 0", () => {
  const args = [...common("c1.s01"), "--spec", path.join(DEMO, "segments/c1.s01.json")];
  assert.equal(run("carry", ...args).code, 1);
  assert.equal(run("carry", ...args, "--handoffs", "0").code, 0);
});

test("text: c2.s01 thoát 1 vì chữ hiện quá ngắn", () => {
  const r = run("text", ...common("c2.s01"), "--script", path.join(DEMO, "script.json"));
  assert.equal(r.code, 1);
  assert.match(r.err, /TEXT_SHORT/);
});

test("stagger và sound: thoát 0 và thoát 1", () => {
  const frames = (x: (f: number) => number) => (actor: string): BoxRow[] => Array.from({ length: 12 }, (_, f) => ({ frame: f, actor, box: "art" as const, x: x(f), y: 0, w: 10, h: 10, opacity: 1 }));
  const together = ["a", "b"].flatMap((p) => frames((f) => Math.min(Math.max(f - 2, 0), 6) * 10)(p));
  const groups = write("groups.json", JSON.stringify([{ object: "ly", parts: ["a", "b"] }]));
  assert.equal(run("stagger", "--boxes", write("together.jsonl", serializeBoxes(together)), "--groups", groups).code, 1);
  const apart = [...frames((f) => Math.min(Math.max(f - 2, 0), 6) * 10)("a"), ...frames((f) => Math.min(Math.max(f - 4, 0), 6) * 10)("b")];
  assert.equal(run("stagger", "--boxes", write("apart.jsonl", serializeBoxes(apart)), "--groups", groups).code, 0);
  const aBoxes = write("sound.jsonl", serializeBoxes(frames((f) => Math.min(Math.max(f - 2, 0), 6) * 10)("a")));
  assert.equal(run("sound", "--boxes", aBoxes, "--events", write("ev-ok.json", JSON.stringify([{ frame: 3, label: "vut" }])), "--thresholds", CANDIDATE).code, 0);
  assert.equal(run("sound", "--boxes", aBoxes, "--events", write("ev-bad.json", JSON.stringify([{ frame: 11, label: "bup" }])), "--thresholds", CANDIDATE).code, 1);
});

test("determinism: hash giống nhau thoát 0, một điểm ảnh khác thoát 1; relaxed theo ngưỡng đề xuất", () => {
  const make = (name: string, tweak: number): string => {
    const dir = path.join(tmp, name);
    mkdirSync(dir, { recursive: true });
    for (let f = 0; f < 3; f++) {
      const img = createImage(64, 36, [200, 200, 200, 255]);
      if (tweak > 0 && f === 1) img.data[0] = 200 - tweak;
      writePng(path.join(dir, `element-${f}.png`), img);
    }
    return dir;
  };
  const a = make("det-a", 0);
  assert.equal(run("determinism", "--a", a, "--b", make("det-same", 0), "--mode", "exact").code, 0);
  const slight = make("det-slight", 8);
  assert.equal(run("determinism", "--a", a, "--b", slight, "--mode", "exact").code, 1);
  assert.equal(run("determinism", "--a", a, "--b", slight, "--mode", "relaxed", "--thresholds", CANDIDATE).code, 0);
  assert.equal(run("determinism", "--a", a, "--b", make("det-big", 120), "--mode", "relaxed", "--thresholds", CANDIDATE).code, 1);
  const nulls = JSON.parse(readFileSync(CANDIDATE, "utf8")) as Record<string, unknown>;
  nulls["determinism"] = { relaxedMinGridSsim: null, relaxedMaxPixelDiff: null };
  assert.equal(run("determinism", "--a", a, "--b", slight, "--mode", "relaxed", "--thresholds", write("det-nulls.json", JSON.stringify(nulls))).code, 2);
});

test("anchors và pair: khuôn đủ bốn dòng người, mỗi dòng có neo; strict chờ người đánh dấu và tải", () => {
  assert.equal(run("anchors").code, 0);
  // HG-K1-4: năm neo cùng mốc 0:30–1:10 (khung 900–2100), không hash; strict thoát 0.
  const pairs = JSON.parse(readFileSync(path.join(METRICS_DIR, "human/pairs.json"), "utf8")) as { anchors: { startFrame: number | null; endFrame: number | null; contentHash?: unknown }[] };
  assert.equal(pairs.anchors.length, 5);
  for (const a of pairs.anchors) assert.deepEqual([a.startFrame, a.endFrame, a.contentHash], [900, 2100, undefined]);
  assert.equal(run("anchors", "--strict", "true").code, 0);
  const unmarked = { ...pairs, anchors: pairs.anchors.map((a, i) => (i === 0 ? { ...a, endFrame: null } : a)) };
  const strict = run("anchors", "--strict", "true", "--file", write("pairs-unmarked.json", JSON.stringify(unmarked)));
  assert.equal(strict.code, 1);
  assert.match(strict.err, /ANCHORS_UNMARKED/);
  const tpl = JSON.parse(readFileSync(path.join(METRICS_DIR, "human/pair-result.template.json"), "utf8")) as { results: { outcome: string | null }[] };
  assert.equal(run("pair", "--file", path.join(METRICS_DIR, "human/pair-result.template.json")).code, 2);
  const fill = (outcomes: string[]): string => write(`pair-${outcomes.join("")}.json`, JSON.stringify({ ...tpl, results: tpl.results.map((r, i) => ({ ...r, outcome: outcomes[i] })) }));
  assert.equal(run("pair", "--file", fill(["win", "tie", "tie", "win"])).code, 0);
  assert.equal(run("pair", "--file", fill(["win", "tie", "loss", "win"])).code, 1);
});

test("không có file video có bản quyền trong repo; chỉ clip tổng hợp testsrc.mp4 của fixtures", () => {
  const files = spawnSync("git", ["ls-files"], { cwd: REPO_ROOT, encoding: "utf8" }).stdout.split("\n").filter((f) => /\.(mp4|mkv|webm|mov|avi|m4v)$/i.test(f));
  assert.deepEqual(files, ["fixtures/demo/media/testsrc.mp4"]);
});

test("gọi sai: dòng không có và thiếu cờ đều thoát 2", () => {
  assert.equal(run("khong-co").code, 2);
  assert.equal(run("cue").code, 2);
  assert.equal(run().code, 2);
});
