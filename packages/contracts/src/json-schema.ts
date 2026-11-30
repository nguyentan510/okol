// Sinh JSON Schema từ hợp đồng, để gửi cho model.
import { z } from "zod";
import type { Contract } from "./contract.ts";

export type JsonSchema = Record<string, unknown>;

export function toJsonSchema(contract: Contract): JsonSchema {
  const schema = z.toJSONSchema(contract.schema, {
    target: "draft-2020-12",
    io: "input",
    unrepresentable: "throw",
    reused: "inline",
    cycles: "throw",
  }) as JsonSchema;
  return {
    ...schema,
    title: contract.name,
    $comment: `okol contract ${contract.name} ${contract.version}`,
  };
}

export interface FlatnessIssue {
  path: string;
  message: string;
}

// Kiểm "phẳng": mọi object có additionalProperties false, mọi khoá nằm trong required,
// không khoá động, không $ref.
export function findFlatnessIssues(schema: unknown, path = "#"): FlatnessIssue[] {
  const issues: FlatnessIssue[] = [];
  if (Array.isArray(schema)) {
    schema.forEach((item, i) => issues.push(...findFlatnessIssues(item, `${path}/${i}`)));
    return issues;
  }
  if (schema === null || typeof schema !== "object") {
    return issues;
  }
  const node = schema as Record<string, unknown>;
  for (const forbidden of ["patternProperties", "propertyNames", "$ref", "$defs", "definitions"]) {
    if (forbidden in node) issues.push({ path, message: `có "${forbidden}"` });
  }
  const isObject = node.type === "object" || (Array.isArray(node.type) && node.type.includes("object"));
  if (isObject || "properties" in node) {
    if (node.additionalProperties !== false) {
      issues.push({ path, message: "object thiếu additionalProperties: false" });
    }
    const properties = (node.properties ?? {}) as Record<string, unknown>;
    const required = new Set(Array.isArray(node.required) ? (node.required as string[]) : []);
    for (const key of Object.keys(properties)) {
      if (!required.has(key)) issues.push({ path: `${path}/properties/${key}`, message: "khoá không nằm trong required" });
    }
  }
  for (const [key, value] of Object.entries(node)) {
    if (typeof value === "object" && value !== null) {
      issues.push(...findFlatnessIssues(value, `${path}/${key}`));
    }
  }
  return issues;
}
