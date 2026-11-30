import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import { StoreError } from "./canonical.ts";
import { collectImportClosure, scanSpecifiers } from "./imports.ts";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(os.tmpdir(), "okol-imports-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

function put(relative: string, content: string): void {
  mkdirSync(path.dirname(path.join(dir, relative)), { recursive: true });
  writeFileSync(path.join(dir, relative), content);
}

test("scanSpecifiers: import tĩnh, re-export, import(), require(), import trần; bỏ chú thích và chuỗi", () => {
  const source = `
    import React, { useState } from "react";
    import type { A } from './a.ts';
    import * as ns from "./ns.ts"
    import "./side.ts";
    export { b } from "./b.ts";
    export * from "./c.ts";
    const lazy = import("./lazy.ts");
    const old = require("./old.cjs");
    // import x from "./line-comment.ts";
    /* import y from "./block-comment.ts"; */
    const text = 'import z from "./in-string.ts"';
    import {
      multi,
      line,
    } from "./multi.ts";
  `;
  assert.deepEqual(
    scanSpecifiers(source).sort(),
    ["./a.ts", "./b.ts", "./c.ts", "./lazy.ts", "./multi.ts", "./ns.ts", "./old.cjs", "./side.ts", "react"].sort(),
  );
});

test("bao đóng: chỉ các file entry kéo vào (kể cả gián tiếp, vòng, index, đuôi .js → .ts); gói ngoài ghi tên", () => {
  put("scenes/s/sc1.tsx", 'import { a } from "../lib/a.ts";\nimport "../lib";\nimport { k } from "@okol/kit/stage";\nimport r from "remotion";\n');
  put("scenes/lib/a.ts", 'import { b } from "./b.js";\nexport const a = 1;\n');
  put("scenes/lib/b.ts", 'import { a } from "./a.ts";\nexport const b = a;\n');
  put("scenes/lib/index.ts", "export const idx = 1;\n");
  put("scenes/other.tsx", "export const other = 1;\n");
  const closure = collectImportClosure(dir, ["scenes/s/sc1.tsx"]);
  assert.deepEqual(closure.files.map((f) => f.path), ["scenes/lib/a.ts", "scenes/lib/b.ts", "scenes/lib/index.ts", "scenes/s/sc1.tsx"]);
  assert.deepEqual(closure.external, ["@okol/kit", "remotion"]);
  assert.ok(closure.files.every((f) => /^[0-9a-f]{64}$/.test(f.sha256)));
});

test("import không giải được hoặc thoát khỏi dự án bị báo lỗi có mã", () => {
  put("scenes/s/sc1.tsx", 'import "./missing.ts";\n');
  assert.throws(() => collectImportClosure(dir, ["scenes/s/sc1.tsx"]), (e: unknown) => e instanceof StoreError && e.code === "STORE_UNRESOLVED_IMPORT");
  put("scenes/s/sc2.tsx", 'import "../../../outside.ts";\n');
  writeFileSync(path.join(path.dirname(dir), "outside.ts"), "");
  try {
    assert.throws(() => collectImportClosure(dir, ["scenes/s/sc2.tsx"]), (e: unknown) => e instanceof StoreError && e.code === "STORE_IMPORT_OUTSIDE_PROJECT");
  } finally {
    rmSync(path.join(path.dirname(dir), "outside.ts"), { force: true });
  }
  assert.throws(() => collectImportClosure(dir, ["scenes/none.tsx"]), (e: unknown) => e instanceof StoreError && e.code === "STORE_MISSING_INPUT");
});
