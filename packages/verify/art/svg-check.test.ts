import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { checkCoverage, checkProject, checkSvg, requiredActors } from "./svg-check.ts";

const NS = 'xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"';
const good = `<svg ${NS}><g id="vat"><rect id="than-vat" width="5" height="5"/></g></svg>`;
const codes = (src: string) => checkSvg("x.svg", src).issues.map((i) => i.code);

test("SVG hợp lệ thì không lỗi và trả về các id", () => {
  const r = checkSvg("x.svg", good);
  assert.deepEqual(r.issues, []);
  assert.deepEqual(r.ids, ["vat", "than-vat"]);
});

test("mỗi điều cấm có một ca hỏng", () => {
  assert.deepEqual(codes(`<svg ${NS}><g></svg>`), ["VERIFY_ART_INVALID_XML"]);
  assert.deepEqual(codes(`<svg ${NS}/><svg ${NS}/>`), ["VERIFY_ART_INVALID_XML"]);
  assert.ok(codes(`<div ${NS}/>`).includes("VERIFY_ART_NOT_SVG"));
  assert.ok(codes(`<svg viewBox="0 0 1 1"/>`).includes("VERIFY_ART_NO_NAMESPACE"));
  assert.ok(codes(`<svg xmlns="http://www.w3.org/2000/svg"/>`).includes("VERIFY_ART_NO_VIEWBOX"));
  assert.ok(codes(`<svg ${NS}><text id="a">xin chào</text></svg>`).includes("VERIFY_ART_TEXT_ELEMENT"));
  assert.ok(codes(`<svg ${NS}><foreignObject/></svg>`).includes("VERIFY_ART_TEXT_ELEMENT"));
  assert.ok(codes(`<svg ${NS}><image href="#a"/></svg>`).includes("VERIFY_ART_FORBIDDEN_ELEMENT"));
  assert.ok(codes(`<svg ${NS}><script/></svg>`).includes("VERIFY_ART_FORBIDDEN_ELEMENT"));
  assert.ok(codes(`<svg ${NS}><use href="http://a.com/x.svg#y"/></svg>`).includes("VERIFY_ART_EXTERNAL_REF"));
  assert.ok(codes(`<svg ${NS}><use xlink:href="a.svg#y"/></svg>`).includes("VERIFY_ART_EXTERNAL_REF"));
  assert.ok(codes(`<svg ${NS}><rect fill="url(https://a.com/p)"/></svg>`).includes("VERIFY_ART_EXTERNAL_REF"));
  assert.ok(codes(`<svg ${NS}><style>@import url(a.css);</style></svg>`).includes("VERIFY_ART_FONT"));
  assert.ok(codes(`<svg ${NS}><rect font-family="Arial"/></svg>`).includes("VERIFY_ART_FONT"));
  assert.ok(codes(`<svg ${NS}><g id="Bad_Id"/></svg>`).includes("VERIFY_ART_BAD_ID"));
  assert.ok(codes(`<svg ${NS}><g id="a"/><g id="a"/></svg>`).includes("VERIFY_ART_DUPLICATE_ID"));
});

test("url(#id) và href=#id trong file được phép", () => {
  const src = `<svg ${NS}><defs><linearGradient id="gr"/></defs><rect fill="url(#gr)"/><use href="#gr"/></svg>`;
  assert.deepEqual(codes(src), []);
});

test("diễn viên chữ thiết kế không cần minh hoạ", () => {
  const boards = [{ actors: [{ id: "a" }, { id: "nhan-a" }], designText: [{ actor: "nhan-a" }] }, { actors: [{ id: "a" }, { id: "b" }] }];
  assert.deepEqual(requiredActors(boards), ["a", "b"]);
});

test("thiếu file, thiếu id diễn viên, thiếu bộ phận, thiếu manifest, manifest thừa đều báo lỗi", () => {
  const files = new Map([["a.svg", checkSvg("a.svg", good.replace('id="vat"', 'id="a"'))]]);
  const manifest = { actors: [{ id: "a", parts: ["than-vat", "khong-co"] }, { id: "thua", parts: [] }] };
  const got = checkCoverage(["a", "b", "c"], manifest, files, "art").map((i) => i.code);
  assert.deepEqual(got, ["VERIFY_ART_MISSING_PART", "VERIFY_ART_MISSING_ACTOR", "VERIFY_ART_MISSING_ACTOR", "VERIFY_ART_UNKNOWN_ACTOR"]);
  const noId = new Map([["a.svg", checkSvg("a.svg", good)]]);
  assert.deepEqual(
    checkCoverage(["a"], { actors: [{ id: "a", parts: [] }] }, noId, "art").map((i) => i.code),
    ["VERIFY_ART_MISSING_PART"],
  );
  assert.deepEqual(checkCoverage(["a"], { actors: [] }, files, "art").map((i) => i.code), ["VERIFY_ART_NO_MANIFEST"]);
});

function fakeRepo(svg: string | null): { root: string; manifest: string } {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "okol-art-"));
  fs.mkdirSync(path.join(root, "projects/p/board"), { recursive: true });
  fs.mkdirSync(path.join(root, "projects/p/art"), { recursive: true });
  fs.writeFileSync(path.join(root, "projects/p/board/s.json"), JSON.stringify({ actors: [{ id: "a" }, { id: "nhan" }], designText: [{ actor: "nhan" }] }));
  if (svg !== null) fs.writeFileSync(path.join(root, "projects/p/art/a.svg"), svg);
  const manifest = path.join(root, "parts.json");
  fs.writeFileSync(manifest, JSON.stringify({ actors: [{ id: "a", parts: ["than-vat"] }] }));
  return { root, manifest };
}

test("checkProject: đủ thì sạch, thiếu file thì có lỗi", () => {
  const ok = fakeRepo(good.replace('id="vat"', 'id="a"'));
  assert.deepEqual(checkProject(ok.root, "p", ok.manifest).issues, []);
  const missing = fakeRepo(null);
  assert.deepEqual(checkProject(missing.root, "p", missing.manifest).issues.map((i) => i.code), ["VERIFY_ART_MISSING_ACTOR"]);
});

test("lệnh CLI trên projects/v1/art thoát 0; đầu vào thiếu thoát 2", () => {
  const cli = path.join(path.dirname(fileURLToPath(import.meta.url)), "cli.ts");
  assert.equal(spawnSync(process.execPath, [cli, "--project", "v1"], { encoding: "utf8" }).status, 0);
  assert.equal(spawnSync(process.execPath, [cli, "--project", "khong-co"], { encoding: "utf8" }).status, 2);
});
