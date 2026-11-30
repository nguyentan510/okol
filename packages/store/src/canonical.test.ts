import assert from "node:assert/strict";
import { test } from "node:test";
import { canonicalJson, hashJson, StoreError } from "./canonical.ts";

test("khoá sắp theo điểm mã, lồng nhau cũng vậy, kết thúc đúng một dòng mới", () => {
  const text = canonicalJson({ b: 1, a: { d: [3, { z: 1, y: 2 }], c: null } });
  assert.equal(text, '{\n  "a": {\n    "c": null,\n    "d": [\n      3,\n      {\n        "y": 2,\n        "z": 1\n      }\n    ]\n  },\n  "b": 1\n}\n');
  assert.ok(text.endsWith("}\n") && !text.endsWith("\n\n"));
});

test("thứ tự khoá đầu vào không đổi kết quả; thứ tự mảng thì có", () => {
  assert.equal(canonicalJson({ a: 1, b: 2 }), canonicalJson({ b: 2, a: 1 }));
  assert.notEqual(canonicalJson([1, 2]), canonicalJson([2, 1]));
});

test("chuỗi và khoá về NFC: 'é' dựng sẵn và 'e' + dấu rời cho cùng hash", () => {
  const composed = "é";
  const decomposed = "é";
  assert.notEqual(composed, decomposed);
  assert.equal(canonicalJson({ [composed]: decomposed }), canonicalJson({ [decomposed]: composed }));
  assert.equal(hashJson("Việt Nam"), hashJson("Việt Nam"));
});

test("hai khoá trùng nhau sau NFC bị từ chối", () => {
  assert.throws(() => canonicalJson({ "é": 1, "é": 2 }), (e: unknown) => e instanceof StoreError && e.code === "STORE_NOT_JSON");
});

test("giá trị không có trong JSON bị từ chối; undefined trong object bị bỏ; -0 thành 0", () => {
  for (const bad of [NaN, Infinity, () => 1, 10n, new Date(0), "\ud800"]) {
    assert.throws(() => canonicalJson({ bad }), (e: unknown) => e instanceof StoreError && e.code === "STORE_NOT_JSON");
  }
  assert.equal(canonicalJson({ a: undefined, b: -0 }), '{\n  "b": 0\n}\n');
});

test("dạng chuẩn hoá lũy đẳng", () => {
  const once = canonicalJson({ z: "é", a: [1, { y: 1, x: 2 }] });
  assert.equal(canonicalJson(JSON.parse(once)), once);
});
