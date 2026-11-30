import assert from "node:assert/strict";
import { test } from "node:test";
import { cer, editDistance, normalizeForCer } from "./cer.ts";
import { SPIKE_SENTENCES } from "./sentences.ts";

test("chuẩn hoá bỏ dấu câu và hoa thường nhưng giữ dấu thanh", () => {
  assert.equal(normalizeForCer("  Hạt cát, được RANG! "), "hạt cát được rang");
  assert.notEqual(normalizeForCer("cát"), normalizeForCer("cắt"));
});

test("khoảng cách sửa", () => {
  assert.equal(editDistance(Array.from("abc"), Array.from("abc")), 0);
  assert.equal(editDistance(Array.from("abc"), Array.from("axc")), 1);
  assert.equal(editDistance(Array.from("abc"), Array.from("")), 3);
});

test("CER: khớp hoàn toàn là 0, sai một ký tự trên mười là 0,1", () => {
  assert.equal(cer("Hạt cát.", "hạt cát").cer, 0);
  assert.equal(cer("abcdefghij", "abcdefghix").cer, 0.1);
});

test("mười câu cố định, không có chữ số", () => {
  assert.equal(SPIKE_SENTENCES.length, 10);
  for (const s of SPIKE_SENTENCES) assert.ok(!/\d/.test(s), s);
});
