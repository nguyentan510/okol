import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { lintFiles } from "./files.ts";
import { lintSource } from "./lint.ts";
import type { LintCode, LintMode } from "./lint.ts";

const codes = (source: string, mode: LintMode = "scene"): LintCode[] =>
  lintSource(source, mode).map((v) => v.code);

const KIT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

// Vi phạm cài sẵn: mỗi ca phải bị bắt đúng mã lỗi.
const PLANTED: readonly (readonly [string, string, LintCode])[] = [
  ["Date.now", "const t = Date.now();", "LINT_CLOCK"],
  ["new Date()", "const d = new Date();", "LINT_CLOCK"],
  ["performance.now", "const t = performance.now();", "LINT_CLOCK"],
  ["Math.random", "const r = Math.random();", "LINT_RANDOM"],
  ["crypto.randomUUID", "const r = crypto.randomUUID();", "LINT_RANDOM"],
  ["fetch", 'const r = await fetch("/x");', "LINT_NETWORK"],
  ['Math["random"]', 'const r = Math["random"]();', "LINT_RANDOM"],
  ["Math[`random`]", "const r = Math[`random`]();", "LINT_RANDOM"],
  ['Date["now"]', 'const t = Date["now"]();', "LINT_CLOCK"],
  ["globalThis.fetch", 'const r = await globalThis.fetch("/x");', "LINT_NETWORK"],
  ['globalThis["fetch"]', 'const r = await globalThis["fetch"]("/x");', "LINT_NETWORK"],
  ["const f = fetch", "const f = fetch;", "LINT_NETWORK"],
  ["const { fetch } = globalThis", "const { fetch: f } = globalThis; const { fetch } = globalThis;", "LINT_NETWORK"],
  ["XMLHttpRequest", "const x = new XMLHttpRequest();", "LINT_NETWORK"],
  ["WebSocket", 'const s = new WebSocket("ws://x");', "LINT_NETWORK"],
  ["import URL", 'import x from "https://cdn.example.com/x.js";', "LINT_NETWORK"],
  ["import() URL", 'const m = import("https://cdn.example.com/x.js");', "LINT_NETWORK"],
  ["font qua mạng", "const css = `@import url(https://fonts.googleapis.com/css2?family=X);`;", "LINT_NETWORK"],
  ["Date.now trong ${}", "const s = `t=${Date.now()}`;", "LINT_CLOCK"],
];

for (const [name, source, expected] of PLANTED) {
  test(`lint bắt ${name}`, () => {
    for (const mode of ["kit", "scene"] as const) {
      assert.ok(codes(source, mode).includes(expected), `${mode}: thiếu ${expected}`);
    }
  });
}

test("khoá đối tượng tên fetch hoặc khoá chuỗi vô hại không bị bắt", () => {
  assert.deepEqual(codes("const o = { fetch: 1 };"), []);
  assert.deepEqual(codes('const a = Math["floor"](1.5); const b = obj["fetch"];'), []);
});

test("new Date có tham số không bị bắt", () => {
  assert.deepEqual(codes("const d = new Date(1700000000000);"), []);
});

test("chữ trong chuỗi, chú thích và regex không bị bắt nhầm", () => {
  const source = [
    "// Date.now() trong chú thích",
    "/* Math.random() trong chú thích khối */",
    'const a = "Date.now() và fetch(x)";',
    "const b = /Math\\.random|fetch\\(/;",
    "const c = `chuỗi mẫu ${1 + 1} nói về performance.now`;",
    "const d = x / y / z;",
  ].join("\n");
  assert.deepEqual(codes(source), []);
});

test("số dòng của vi phạm đúng", () => {
  const found = lintSource("const a = 1;\n\nconst t = Date.now();\n", "kit");
  assert.equal(found[0]?.line, 3);
});

test("mã cảnh chỉ được import @okol/kit, react, remotion", () => {
  const ok = 'import { Stage } from "@okol/kit";\nimport type { FC } from "react";\nimport { useCurrentFrame } from "remotion";\nexport { Stage } from "@okol/kit";';
  assert.deepEqual(codes(ok), []);
  assert.deepEqual(codes('import gsap from "gsap";'), ["LINT_IMPORT"]);
  assert.deepEqual(codes('import { useGsapTimeline } from "@remotion/gsap";'), ["LINT_IMPORT"]);
  assert.deepEqual(codes('import fs from "node:fs";'), ["LINT_IMPORT"]);
  assert.deepEqual(codes('import x from "./local.ts";'), ["LINT_IMPORT"]);
  assert.deepEqual(codes('export * from "lodash";'), ["LINT_IMPORT"]);
  assert.deepEqual(codes('const x = require("lodash");'), ["LINT_IMPORT"]);
  assert.deepEqual(codes("const m = import(name);"), ["LINT_IMPORT"]);
  assert.deepEqual(codes('import "./side-effect.css";'), ["LINT_IMPORT"]);
});

test("chế độ kit không giới hạn import", () => {
  assert.deepEqual(codes('import gsap from "gsap";', "kit"), []);
});

test("mã thật của kit và cảnh trong kit qua lint", () => {
  const list = (dir: string, filter: (name: string) => boolean): string[] =>
    readdirSync(path.join(KIT_ROOT, dir))
      .filter(filter)
      .map((name) => path.join(KIT_ROOT, dir, name));
  const kitFiles = list("src", (n) => /\.tsx?$/.test(n) && !n.endsWith(".test.ts") && !n.endsWith(".d.ts"));
  const spikeFiles = list("scenes", (n) => n.startsWith("spike-") && n.endsWith(".tsx"));
  const sceneFiles = list("scenes", (n) => !n.startsWith("spike-") && n.endsWith(".tsx"));
  assert.ok(kitFiles.length > 0 && sceneFiles.length > 0 && spikeFiles.length > 0);
  assert.deepEqual(lintFiles([...kitFiles, ...spikeFiles], "kit"), []);
  assert.deepEqual(lintFiles(sceneFiles, "scene"), []);
});

test("lệnh lint thoát 1 với file vi phạm cài sẵn và 0 với file sạch", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "okol-kit-lint-"));
  try {
    const bad = path.join(dir, "bad.tsx");
    const good = path.join(dir, "good.tsx");
    writeFileSync(bad, 'import gsap from "gsap";\nexport const t = Date.now() + Math.random();\n');
    writeFileSync(good, 'import { Stage } from "@okol/kit";\nexport const s = Stage;\n');
    const script = path.join(KIT_ROOT, "scripts", "lint-scenes.ts");
    const run = (file: string) => spawnSync(process.execPath, [script, "--mode", "scene", file], { encoding: "utf8" });
    const badRun = run(bad);
    assert.equal(badRun.status, 1);
    for (const code of ["LINT_IMPORT", "LINT_CLOCK", "LINT_RANDOM"]) assert.ok(badRun.stderr.includes(code), code);
    assert.equal(run(good).status, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
