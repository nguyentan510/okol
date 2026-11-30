// JSON Schema gửi cho model phải phẳng: không khoá động, additionalProperties false ở mọi object.
import assert from "node:assert/strict";
import { test } from "node:test";
import { z } from "zod";
import { CONTRACTS, defineContract, findFlatnessIssues, toJsonSchema } from "./index.ts";

test("mọi hợp đồng sinh được JSON Schema phẳng", () => {
  for (const contract of CONTRACTS) {
    const schema = toJsonSchema(contract);
    assert.equal(schema.type, "object", contract.name);
    assert.equal(schema.title, contract.name);
    assert.deepEqual(findFlatnessIssues(schema), [], contract.name);
  }
});

test("JSON Schema giữ mẫu định danh, tập đóng và kiểu nguyên", () => {
  const segment = toJsonSchema(CONTRACTS.find((contract) => contract.name === "segment.spec")!);
  const text = JSON.stringify(segment);
  assert.ok(text.includes("\\.sc[1-9][0-9]*$"), "thiếu mẫu mã cảnh");
  assert.ok(text.includes('"enum":["code","graph","template"]'), "thiếu tập đóng kind");
  assert.ok(text.includes('"enum":["exact","relaxed"]'), "thiếu tập đóng determinism");
  assert.ok(!text.includes("fingerprint"), "đặc tả phân đoạn có vân tay");
  const timeline = JSON.stringify(toJsonSchema(CONTRACTS.find((contract) => contract.name === "timeline")!));
  assert.ok(timeline.includes('"type":"integer"'), "khung không là số nguyên");
});

test("bộ kiểm phẳng bắt được khoá động, object mở và khoá không bắt buộc", () => {
  const contract = (schema: z.ZodType) =>
    defineContract({ name: "demo.thing", version: "1.0", writer: "code", artifact: false, schema });
  const dynamic = findFlatnessIssues(toJsonSchema(contract(z.strictObject({ props: z.record(z.string(), z.string()) }))));
  assert.ok(dynamic.length > 0, "khoá động không bị bắt");
  const open = findFlatnessIssues(toJsonSchema(contract(z.looseObject({ id: z.string() }))));
  assert.ok(open.some((issue) => issue.message.includes("additionalProperties")), "object mở không bị bắt");
  const optional = findFlatnessIssues(toJsonSchema(contract(z.strictObject({ id: z.string().optional() }))));
  assert.ok(optional.some((issue) => issue.message.includes("required")), "khoá không bắt buộc không bị bắt");
});
