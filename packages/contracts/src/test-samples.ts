// Mẫu hợp lệ cho ca thử. Mỗi lần gọi trả bản sao mới để ca hỏng sửa thoải mái.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
export const DEMO_DIR = path.join(REPO_ROOT, "fixtures/demo");

export function readJson(file: string): unknown {
  return JSON.parse(readFileSync(file, "utf8"));
}

export function demo(relative: string): Record<string, unknown> {
  return readJson(path.join(DEMO_DIR, relative)) as Record<string, unknown>;
}

const HASH_A = "a".repeat(64);
const HASH_B = "b".repeat(64);

export function sampleEnvelopeRequest(): Record<string, unknown> {
  return {
    ticket: "v0:script.beat:c1.b02:1",
    project: "v0",
    runId: "run-2026-11-30-a7f2",
    parentTicket: null,
    contract: { name: "script.beat", version: "1.0" },
    role: "writer",
    route: "subscription",
    provider: "anthropic",
    model: "model-x",
    capabilities: ["text", "schema"],
    idempotencyKey: HASH_A,
    promptPath: "packages/agents/prompts/writer.script.beat.md",
    promptHash: HASH_B,
    input: "{\"beatId\":\"c1.b02\"}",
    createdAt: "2026-11-30T09:00:00+07:00",
  };
}

export function sampleEnvelopeResponse(): Record<string, unknown> {
  return {
    ticket: "v0:script.beat:c1.b02:1",
    status: "ok",
    contract: { name: "script.beat", version: "1.0" },
    route: "subscription",
    provider: "anthropic",
    model: "model-x",
    output: "{}",
    outputFingerprint: HASH_A,
    errors: [],
    usage: { inputTokens: 1200, outputTokens: 300 },
    finishedAt: "2026-11-30T09:00:12+07:00",
  };
}

export function sampleLedgerEntry(): Record<string, unknown> {
  return {
    ticket: "v0:script.beat:c1.b02:1",
    project: "v0",
    runId: "run-2026-11-30-a7f2",
    contract: { name: "script.beat", version: "1.0" },
    route: "api",
    provider: "anthropic",
    model: "model-x",
    status: "ok",
    attempts: 1,
    inputTokens: 1200,
    outputTokens: 300,
    startedAt: "2026-11-30T09:00:00+07:00",
    finishedAt: "2026-11-30T09:00:12+07:00",
  };
}

export function sampleScriptBeat(): Record<string, unknown> {
  const script = demo("script.json") as { chapters: { beats: Record<string, unknown>[] }[] };
  const beat = script.chapters[0]?.beats[1];
  if (beat === undefined) throw new Error("fixtures/demo/script.json thiếu beat c1.b02");
  return beat;
}
