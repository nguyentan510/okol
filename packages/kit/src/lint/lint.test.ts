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
  ["Math?.random", "const r = Math?.random();", "LINT_RANDOM"],
  ['Math?.["random"]', 'const r = Math?.["random"]();', "LINT_RANDOM"],
  ["globalThis?.fetch", 'const r = await globalThis?.fetch("/x");', "LINT_NETWORK"],
  ["const f = fetch; f(...)", 'const f = fetch;\nconst r = await f("/x");', "LINT_NETWORK"],
  ["const g = globalThis; g.fetch", 'const g = globalThis;\nconst r = await g.fetch("/x");', "LINT_NETWORK"],
  ['const g = globalThis; g["fetch"]', 'const g = globalThis;\nconst r = await g["fetch"]("/x");', "LINT_NETWORK"],
  ["const w = window as any; w.fetch", "const w = window as any;\nconst r = await w.fetch('/x');", "LINT_NETWORK"],
  ["bí danh chuỗi g2 = g", "const g = globalThis;\nconst g2 = g;\nconst r = await g2.fetch('/x');", "LINT_NETWORK"],
  ["const D = Date; D.now()", "const D = Date;\nconst t = D.now();", "LINT_CLOCK"],
  ['const D = Date; D["now"]()', 'const D = Date;\nconst t = D["now"]();', "LINT_CLOCK"],
  ["const D = Date; new D()", "const D = Date;\nconst d = new D();", "LINT_CLOCK"],
  ["const { now } = Date", "const { now } = Date;\nconst t = now();", "LINT_CLOCK"],
  ["const { now: n } = performance", "const { now: n } = performance;", "LINT_CLOCK"],
  ["const M = Math; M.random()", "const M = Math;\nconst r = M.random();", "LINT_RANDOM"],
  ["const { random } = Math", "const { random } = Math;\nconst r = random();", "LINT_RANDOM"],
  ["const { random: r } = Math", "const { random: r } = Math;", "LINT_RANDOM"],
  ["const g = globalThis; g.Date.now()", "const g = globalThis;\nconst t = g.Date.now();", "LINT_CLOCK"],
  ['globalThis["Date"].now()', 'const t = globalThis["Date"].now();', "LINT_CLOCK"],
  ['globalThis["Math"]["random"]()', 'const r = globalThis["Math"]["random"]();', "LINT_RANDOM"],
  ['const D = globalThis["Date"]; D.now()', 'const D = globalThis["Date"];\nconst t = D.now();', "LINT_CLOCK"],
  ["const { Date: D } = globalThis; D.now()", "const { Date: D } = globalThis;\nconst t = D.now();", "LINT_CLOCK"],
  ["const { fetch: f } = globalThis", "const { fetch: f } = globalThis;\nawait f('/x');", "LINT_NETWORK"],
  ["const { fetch: f } = g (g = globalThis)", "const g = globalThis;\nconst { fetch: f } = g;", "LINT_NETWORK"],
  ["const P = performance; P.now()", "const P = performance;\nconst t = P.now();", "LINT_CLOCK"],
  ["const c = crypto; c.randomUUID()", "const c = crypto;\nconst id = c.randomUUID();", "LINT_RANDOM"],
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

test("bí danh vô hại và khoá khác không bị bắt", () => {
  const source = [
    "const M = Math;",
    "const a = M.floor(1.5) + M.max(1, 2);",
    "const g = globalThis;",
    "const h = g.innerWidth;",
    'const i = g["devicePixelRatio"];',
    "const { floor, max } = Math;",
    "const { PI: pi } = Math;",
    "const D = Date;",
    "const e = new D(1700000000000);",
    "const o = { fetch: 1, now: 2, random: 3 };",
    "const { now, random } = o;",
    "const p = o.now + o.random;",
  ].join("\n");
  assert.deepEqual(codes(source), []);
});

test("số dòng của vi phạm qua bí danh đúng", () => {
  const found = lintSource("const g = globalThis;\n\nconst r = g.fetch('/x');\n", "kit");
  assert.deepEqual(found.map((v) => [v.code, v.line]), [["LINT_NETWORK", 3]]);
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
