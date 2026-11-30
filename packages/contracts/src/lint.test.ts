// Lint hợp đồng: các mục [lint] của docs/conventions.md, duyệt trên toàn bộ hợp đồng đã xuất.
import assert from "node:assert/strict";
import { test } from "node:test";
import { z } from "zod";
import * as exported from "./index.ts";
import { CONTRACTS, type Contract, defineContract, lintContract, lintContracts } from "./index.ts";

function codes(contract: Contract): string[] {
  return lintContract(contract).map((issue) => issue.code);
}

function fake(schema: z.ZodType, name = "demo.thing"): Contract {
  return defineContract({ name, version: "1.0", writer: "agent", artifact: true, schema });
}

test("mọi hợp đồng đã xuất qua lint", () => {
  assert.deepEqual(lintContracts(CONTRACTS), []);
});

test("CONTRACTS chứa mọi hợp đồng mà package xuất ra", () => {
  const exportedContracts = Object.entries(exported)
    .filter(([name, value]) => name.endsWith("Contract") && typeof value === "object")
    .map(([, value]) => value);
  assert.ok(exportedContracts.length > 0);
  for (const contract of exportedContracts) assert.ok(CONTRACTS.includes(contract as Contract));
});

test("mọi schema hợp đồng được xuất theo tên <PascalCase>Schema", () => {
  for (const contract of CONTRACTS) {
    const pascal = contract.name
      .split(".")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join("");
    const exportName = contract.name === "lock" ? "LockSchema" : `${pascal}Schema`;
    assert.equal((exported as Record<string, unknown>)[exportName], contract.schema, `${contract.name} → ${exportName}`);
  }
});

// segment.spec đã tăng số chính (số khung mỗi cảnh làm file 1.0 không còn hợp lệ).
test("mỗi hợp đồng có tên và phiên bản đã biết", () => {
  for (const contract of CONTRACTS) {
    assert.equal(contract.version, contract.name === "segment.spec" ? "2.0" : "1.0", contract.name);
  }
});

test("bắt khoá không phải camelCase", () => {
  assert.deepEqual(codes(fake(z.strictObject({ beat_id: z.string() }))), ["CONTRACTS_LINT_KEY"]);
  assert.deepEqual(codes(fake(z.strictObject({ BeatId: z.string() }))), ["CONTRACTS_LINT_KEY"]);
  assert.deepEqual(
    codes(fake(z.strictObject({ items: z.array(z.strictObject({ "on-screen": z.string() })) }))),
    ["CONTRACTS_LINT_KEY"],
  );
});

test("bắt tên hợp đồng sai mẫu và phiên bản sai mẫu", () => {
  const schema = z.strictObject({ id: z.string() });
  for (const name of ["SegmentSpec", "segment_spec", "segment-spec", "a.b.c", "Segment.spec", ""]) {
    assert.deepEqual(codes(fake(schema, name)), ["CONTRACTS_LINT_NAME"], name);
  }
  const badVersion = defineContract({ name: "demo.thing", version: "1", writer: "code", artifact: false, schema });
  assert.deepEqual(codes(badVersion), ["CONTRACTS_LINT_VERSION"]);
});

test("bắt giá trị enum không phải kebab-case, cả trong literal", () => {
  assert.deepEqual(codes(fake(z.strictObject({ kind: z.enum(["code", "sceneGraph"]) }))), ["CONTRACTS_LINT_ENUM"]);
  assert.deepEqual(codes(fake(z.strictObject({ kind: z.enum(["push_in"]) }))), ["CONTRACTS_LINT_ENUM"]);
  assert.deepEqual(codes(fake(z.strictObject({ kind: z.literal("Code") }))), ["CONTRACTS_LINT_ENUM"]);
  assert.deepEqual(codes(fake(z.strictObject({ kind: z.enum(["push-in", "enter"]) }))), []);
});

test("bắt khoá động, trường optional và object không strict", () => {
  assert.deepEqual(codes(fake(z.strictObject({ props: z.record(z.string(), z.string()) }))), [
    "CONTRACTS_LINT_DYNAMIC_KEY",
  ]);
  assert.deepEqual(codes(fake(z.strictObject({ say: z.string().optional() }))), ["CONTRACTS_LINT_OPTIONAL"]);
  assert.deepEqual(codes(fake(z.object({ id: z.string() }))), ["CONTRACTS_LINT_OPEN_OBJECT"]);
});

test("bắt thời gian không tính bằng khung trong tạo tác, nhưng không bắt nhầm", () => {
  assert.deepEqual(codes(fake(z.strictObject({ startSeconds: z.number() }))), ["CONTRACTS_LINT_TIME_UNIT"]);
  assert.deepEqual(codes(fake(z.strictObject({ delayMs: z.number() }))), ["CONTRACTS_LINT_TIME_UNIT"]);
  assert.deepEqual(codes(fake(z.strictObject({ duration: z.number() }))), ["CONTRACTS_LINT_TIME_UNIT"]);
  assert.deepEqual(codes(fake(z.strictObject({ durationFrames: z.int(), claims: z.array(z.string()) }))), []);
});

test("bắt trường vân tay trong hợp đồng do tác nhân viết", () => {
  assert.deepEqual(codes(fake(z.strictObject({ fingerprint: z.string() }))), ["CONTRACTS_LINT_FINGERPRINT"]);
  assert.deepEqual(codes(fake(z.strictObject({ promptHash: z.string() }))), ["CONTRACTS_LINT_FINGERPRINT"]);
});

test("bắt tên hợp đồng trùng", () => {
  const schema = z.strictObject({ id: z.string() });
  const issues = lintContracts([fake(schema), fake(schema)]);
  assert.deepEqual(
    issues.map((issue) => issue.code),
    ["CONTRACTS_LINT_DUPLICATE"],
  );
});
