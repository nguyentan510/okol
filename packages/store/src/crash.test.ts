// Ngắt tiến trình giữa lúc ghi: giết tiến trình con bằng SIGKILL ở từng điểm và ở nhiều thời điểm,
// rồi khẳng định đường dẫn đích không bao giờ hỏng hay ghi dở.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, test } from "node:test";
import { canonicalJson, removeStaleTempFiles, isTempName, sha256Hex, type WritePoint } from "./index.ts";

const CHILD = path.join(path.dirname(fileURLToPath(import.meta.url)), "crash-child.ts");
const POINTS: WritePoint[] = ["after-open", "mid-write", "after-write", "after-fsync", "after-rename", "after-dir-fsync"];
// Cuối cùng giết trước khi đổi tên thì đích giữ nguyên; từ "after-rename" đích đã là bản mới.
const BEFORE_RENAME = new Set<WritePoint>(["after-open", "mid-write", "after-write", "after-fsync"]);

function selfDescribing(version: number, size: number): string {
  const padding = "y".repeat(size);
  return canonicalJson({ version, padding, length: padding.length });
}

describe("ngắt tiến trình giữa lúc ghi", () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(path.join(os.tmpdir(), "okol-crash-"));
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  for (const hadOld of [false, true]) {
    for (const point of POINTS) {
      test(`giết ở ${point}, ${hadOld ? "đích đã có bản cũ" : "đích chưa có"}`, () => {
        const target = path.join(dir, "artifact.json");
        const oldContent = selfDescribing(1, 50_000);
        const newContent = selfDescribing(2, 300_000);
        if (hadOld) writeFileSync(target, oldContent);
        const payload = path.join(dir, "payload.in");
        writeFileSync(payload, newContent);

        const result = spawnSync(process.execPath, [CHILD, "once", target, point, payload], { encoding: "utf8" });
        assert.equal(result.signal, "SIGKILL", `tiến trình con phải bị giết ở ${point}: ${result.stderr}`);

        if (BEFORE_RENAME.has(point)) {
          if (hadOld) assert.equal(readFileSync(target, "utf8"), oldContent, "đích phải còn nguyên bản cũ");
          else assert.equal(existsSync(target), false, "đích không được xuất hiện khi chưa đổi tên");
        } else {
          assert.equal(readFileSync(target, "utf8"), newContent, "đích phải là bản mới đầy đủ");
        }
        // Mọi thứ khác trong thư mục chỉ có thể là file tạm nhận ra được hoặc file mồi của ca thử.
        for (const name of readdirSync(dir)) {
          assert.ok(name === "artifact.json" || name === "payload.in" || isTempName(name), `file lạ: ${name}`);
        }
        // Dọn file tạm bị bỏ lại; đích không bị đụng.
        removeStaleTempFiles(dir);
        assert.deepEqual(readdirSync(dir).filter(isTempName), []);
        if (existsSync(target)) JSON.parse(readFileSync(target, "utf8"));
      });
    }
  }

  test("không có ngắt: ghi xong, đích đủ nội dung, không còn file tạm", () => {
    const target = path.join(dir, "artifact.json");
    const payload = path.join(dir, "payload.in");
    const content = selfDescribing(3, 100_000);
    writeFileSync(payload, content);
    const result = spawnSync(process.execPath, [CHILD, "once", target, "none", payload], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(readFileSync(target, "utf8"), content);
    assert.deepEqual(readdirSync(dir).filter(isTempName), []);
  });

  // Giết ở nhiều thời điểm tuỳ ý trong lúc tiến trình con ghi đi ghi lại: đích luôn là một phiên bản đầy đủ.
  for (const delayMs of [0, 3, 7, 15, 30, 60]) {
    test(`giết sau ${delayMs} ms trong vòng ghi liên tục`, async () => {
      const target = path.join(dir, "loop.json");
      const child = spawn(process.execPath, [CHILD, "loop", target, "100000"], { stdio: ["ignore", "pipe", "inherit"] });
      await new Promise<void>((resolve, reject) => {
        child.stdout.once("data", () => resolve());
        child.once("exit", () => reject(new Error("tiến trình con thoát trước khi sẵn sàng")));
      });
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      const exited = new Promise<string | null>((resolve) => child.once("exit", (_code, signal) => resolve(signal)));
      child.kill("SIGKILL");
      assert.equal(await exited, "SIGKILL");

      const text = readFileSync(target, "utf8");
      const parsed = JSON.parse(text) as { version: number; padding: string; length: number };
      assert.equal(parsed.padding.length, parsed.length, "padding bị cắt ngắn");
      assert.equal(text, canonicalJson(parsed), "không ở dạng chuẩn hoá đầy đủ");
      assert.ok(Number.isInteger(parsed.version) && parsed.version >= 1);
      assert.equal(sha256Hex(text), sha256Hex(canonicalJson({ version: parsed.version, padding: parsed.padding, length: parsed.length })));
      removeStaleTempFiles(dir);
      assert.deepEqual(readdirSync(dir), ["loop.json"]);
    });
  }
});
