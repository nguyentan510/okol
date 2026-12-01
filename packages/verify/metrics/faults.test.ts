// Bộ lỗi phát triển (WP-K1-07, docs/adr/0021): chín bản hỏng của phân đoạn c1.s01, mỗi bản làm hỏng đúng một dòng máy
// (tám dòng, mỗi dòng một lỗi; lỗi 09 của WP-K1-N9 là lỗi thứ hai của dòng đường cong: tuyến tính khi hiện ra).
// Ca thử chỉ đọc file đã lưu trong fixtures/faults-dev/: không dựng lại, không cần Chrome. Ngưỡng đọc từ bản đóng băng
// fixtures/faults-dev/thresholds.json, không đọc okol.thresholds.json sống của repo.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { runRow } from "./cli.ts";
import { METRICS_DIR, REPO_ROOT } from "./lib.ts";

const CLI = path.join(METRICS_DIR, "cli.ts");
const FAULTS = path.join(REPO_ROOT, "fixtures/faults-dev");
const CLEAN = path.join(FAULTS, "clean");
const THRESHOLDS = path.join(FAULTS, "thresholds.json");
const SEGMENT = "c1.s01";
const ROWS = ["cue", "stagger", "rhythm", "curve", "sound", "focus", "carry", "text"] as const;
type Row = (typeof ROWS)[number];

// Đầu vào mỗi dòng cần, theo thứ tự tên file; cùng bảng với fixtures/faults-dev/README.md.
const INPUTS: Record<Row, readonly string[]> = {
  cue: ["boxes.jsonl", "timeline.json", "board.json", "actor-cues.json"],
  stagger: ["boxes.jsonl", "groups.json"],
  rhythm: ["boxes.jsonl"],
  curve: ["boxes.jsonl"],
  sound: ["boxes.jsonl", "events.json"],
  focus: ["boxes.jsonl", "timeline.json", "board.json"],
  carry: ["boxes.jsonl", "timeline.json", "board.json", "spec.json"],
  text: ["boxes.jsonl", "board.json", "script.json"],
};

// Cờ của lệnh; `dir` là thư mục của lỗi, thiếu file nào thì lấy file đó của bản sạch.
function argsFor(row: Row, dir: string | null): string[] {
  const f = (name: string): string => {
    const own = dir === null ? null : path.join(dir, name);
    return own !== null && existsSync(own) ? own : path.join(CLEAN, name);
  };
  const withBoard = ["--boxes", f("boxes.jsonl"), "--timeline", f("timeline.json"), "--segment", SEGMENT, "--board", f("board.json")];
  const common = ["--boxes", f("boxes.jsonl")];
  const tail = ["--thresholds", THRESHOLDS];
  switch (row) {
    case "cue": return [...withBoard, "--actor-cues", f("actor-cues.json"), ...tail];
    case "stagger": return [...common, "--groups", f("groups.json"), ...tail];
    case "rhythm": return [...common, ...tail];
    case "curve": return [...common, ...tail];
    case "sound": return [...common, "--events", f("events.json"), ...tail];
    case "focus": return [...withBoard, ...tail];
    case "carry": return [...withBoard, "--spec", f("spec.json"), ...tail];
    case "text": return [...common, "--board", f("board.json"), "--script", f("script.json"), ...tail];
  }
}

function cli(row: Row, dir: string | null): { code: number; out: string; err: string } {
  const r = spawnSync(process.execPath, [CLI, row, ...argsFor(row, dir)], { encoding: "utf8" });
  return { code: r.status ?? -1, out: r.stdout, err: r.stderr };
}

interface FaultInfo {
  row: Row;
  how: "scene-patch" | "input-edit";
  description: string;
  segment: string;
  expect: string[];
}

const faultDirs = readdirSync(FAULTS, { withFileTypes: true }).filter((e) => e.isDirectory() && /^\d\d-/.test(e.name)).map((e) => e.name).sort();
const info = (slug: string): FaultInfo => JSON.parse(readFileSync(path.join(FAULTS, slug, "fault.json"), "utf8")) as FaultInfo;
const started = Date.now();

test("bộ lỗi có chín thư mục: tám dòng máy theo thứ tự bảng chấm, lỗi 09 thêm cho dòng đường cong", () => {
  assert.equal(faultDirs.length, 9);
  faultDirs.forEach((slug, i) => {
    const fault = info(slug);
    assert.equal(slug.slice(0, 2), String(i + 1).padStart(2, "0"));
    assert.equal(fault.row, i < ROWS.length ? ROWS[i] : "curve", `${slug}: dòng máy`);
    assert.equal(slug.slice(3).split("-")[0], fault.row, `${slug}: tên thư mục mang tên dòng`);
    assert.ok(fault.description.length > 0 && fault.expect.length > 0);
    assert.equal(fault.segment, SEGMENT);
    // Đúng các đầu vào mà lệnh của dòng cần: mỗi file ở thư mục lỗi hoặc ở bản sạch; boxes.jsonl luôn nằm trong thư mục lỗi.
    assert.ok(existsSync(path.join(FAULTS, slug, "boxes.jsonl")), `${slug}: thiếu boxes.jsonl`);
    for (const name of INPUTS[fault.row]) assert.ok(existsSync(path.join(FAULTS, slug, name)), `${slug}: thiếu ${name}`);
    if (fault.how === "scene-patch") assert.ok(existsSync(path.join(FAULTS, slug, "scene.patch")), `${slug}: thiếu scene.patch`);
  });
});

test("bản sạch: cả tám dòng thoát 0", () => {
  for (const row of ROWS) {
    const r = cli(row, null);
    assert.equal(r.code, 0, `${row} trên bản sạch thoát ${r.code}: ${r.err.trim()}`);
  }
});

for (const slug of faultDirs) {
  const fault = info(slug);
  test(`${slug}: dòng ${fault.row} thoát 1 kèm mã lỗi trên stderr`, () => {
    const dir = path.join(FAULTS, slug);
    const r = cli(fault.row, dir);
    assert.equal(r.code, 1, `${fault.row} phải thoát 1, nhận ${r.code}: ${r.err.trim()}`);
    for (const code of fault.expect) assert.match(r.err, new RegExp(`${code}:`), `${slug}: thiếu mã ${code} trên stderr`);
    // Không còn dòng nào hỏng ngoài dòng của lỗi: chạy bảy dòng kia trên cùng bản hỏng (đọc đầu vào của lỗi, còn lại lấy bản sạch).
    for (const other of ROWS.filter((x) => x !== fault.row)) {
      const res = runRow(other, argsFor(other, dir));
      assert.equal(res.ok, true, `${slug}: dòng ${other} báo sai trên bản chỉ hỏng dòng ${fault.row}: ${res.failures.join(" | ")}`);
    }
  });
}

test("ca thử chạy dưới 60 giây", () => {
  assert.ok(Date.now() - started < 60_000, `đã chạy ${Date.now() - started} ms`);
});
