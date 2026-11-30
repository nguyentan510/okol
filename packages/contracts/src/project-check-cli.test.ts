// Ca thử lệnh kiểm cả dự án: đạt trên fixtures/demo và projects/v1, hỏng khi cài lỗi, thoát 2 khi gọi sai.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, "../../..");
const CLI = path.join(HERE, "project-check-cli.ts");
const tmp = mkdtempSync(path.join(os.tmpdir(), "okol-project-check-"));
after(() => rmSync(tmp, { recursive: true, force: true }));

function run(...args: string[]): { code: number; out: string; err: string } {
  const r = spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8" });
  return { code: r.status ?? -1, out: r.stdout, err: r.stderr };
}
const copyOf = (src: string, name: string): string => {
  const dir = path.join(tmp, name);
  cpSync(path.join(REPO_ROOT, src), dir, { recursive: true });
  return dir;
};
const edit = (file: string, fn: (text: string) => string): void => writeFileSync(file, fn(readFileSync(file, "utf8")));

test("fixtures/demo thoát 0, không thiếu gì", () => {
  const r = run("--project", path.join(REPO_ROOT, "fixtures/demo"));
  assert.equal(r.code, 0);
  assert.doesNotMatch(r.out, /chưa có/);
});

test("projects/v1 thật thoát 0 (không kiểm danh sách mục chưa có: dự án còn đổi)", () => {
  assert.equal(run("--project", path.join(REPO_ROOT, "projects/v1")).code, 0);
});

test("dự án dựng dở: thiếu timeline, file khoá, segments thì báo chưa có và thoát 0", () => {
  const dir = path.join(tmp, "partial");
  mkdirSync(dir, { recursive: true });
  const v1 = path.join(REPO_ROOT, "projects/v1");
  for (const f of ["brief.json", "script.json"]) cpSync(path.join(v1, f), path.join(dir, f));
  cpSync(path.join(v1, "board"), path.join(dir, "board"), { recursive: true });
  const r = run("--project", dir);
  assert.equal(r.code, 0);
  assert.deepEqual(r.out.split("\n").filter((l) => l.startsWith("chưa có:")), ["chưa có: timeline.json", "chưa có: project.lock.json", "chưa có: segments/"]);
});

test("chạy được qua dấu -- đứng đầu như pnpm chuyển", () => {
  assert.equal(run("--", "--project", path.join(REPO_ROOT, "fixtures/demo")).code, 0);
});

test("hỏng: chữ thiết kế trùng nguyên phụ đề (bảng phác với kịch bản) thoát 1", () => {
  for (const src of ["fixtures/demo", "projects/v1"]) {
    const dir = copyOf(src, `echo-${path.basename(src)}`);
    const boardFile = path.join(dir, "board", src === "fixtures/demo" ? "c1.s01.json" : "c1.s01.json");
    const beat = (JSON.parse(readFileSync(path.join(dir, "script.json"), "utf8")) as { chapters: { beats: { id: string; text: string }[] }[] }).chapters[0]?.beats[1];
    assert.ok(beat !== undefined);
    edit(boardFile, (t) => {
      const board = JSON.parse(t) as { designText: { beatId: string; text: string }[] };
      board.designText = [{ ...(board.designText[0] ?? { id: "chep-loi", actor: "", beatId: beat.id, text: "" }), beatId: beat.id, text: beat.text }];
      return JSON.stringify(board);
    });
    const r = run("--project", dir);
    assert.equal(r.code, 1, `${src}: ${r.err}`);
    assert.match(r.err, /CONTRACTS_BOARD_TEXT_ECHO/);
  }
});

test("hỏng: các cảnh cộng khác thời lượng phân đoạn trong timeline (fixtures/demo) thoát 1", () => {
  const dir = copyOf("fixtures/demo", "scene-frames");
  edit(path.join(dir, "segments", "c1.s01.json"), (t) => t.replace('"frames": 53', '"frames": 50'));
  const r = run("--project", dir);
  assert.equal(r.code, 1);
  assert.match(r.err, /CONTRACTS_SCENE_FRAMES: c1\.s01/);
});

test("hỏng: file không đúng schema thoát 1", () => {
  const dir = copyOf("projects/v1", "bad-schema");
  edit(path.join(dir, "brief.json"), () => JSON.stringify({ project: 1 }));
  const r = run("--project", dir);
  assert.equal(r.code, 1);
  assert.match(r.err, /brief\.json/);
});

test("gọi sai: thiếu cờ, thư mục không có, thiếu script thoát 2", () => {
  assert.equal(run().code, 2);
  assert.equal(run("--project", path.join(tmp, "khong-co")).code, 2);
  const dir = copyOf("projects/v1", "no-script");
  rmSync(path.join(dir, "script.json"));
  assert.equal(run("--project", dir).code, 2);
});
