import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getContract, type EnvelopeRequest } from "@okol/contracts";
import { buildRequest } from "./adapter.ts";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

export function tempDir(): string {
  return mkdtempSync(path.join(tmpdir(), "okol-agents-test-"));
}

// Một beat hợp lệ lấy từ fixtures/demo: hợp đồng mẫu cho lời gọi thử.
export function sampleBeat(): Record<string, unknown> {
  const script = JSON.parse(readFileSync(path.join(REPO_ROOT, "fixtures/demo/script.json"), "utf8")) as { chapters: { beats: Record<string, unknown>[] }[] };
  const beat = script.chapters[0]?.beats[0];
  if (beat === undefined) throw new Error("fixtures/demo không có beat");
  return beat;
}

export function sampleRequest(overrides: Partial<Parameters<typeof buildRequest>[0]> = {}): EnvelopeRequest {
  const contract = getContract("script.beat");
  return buildRequest({
    ticket: "v0:script.beat:c1.b01:1",
    project: "v0",
    runId: "run-2026-11-30-a7f2",
    parentTicket: null,
    contract: { name: contract.name, version: contract.version },
    role: "writer",
    route: "subscription",
    provider: "anthropic",
    model: "claude-sonnet-5-5",
    capabilities: ["text", "schema"],
    promptPath: "packages/agents/prompts/writer.script.beat.md",
    promptText: "Viết một beat.",
    input: { beatId: "c1.b01" },
    now: new Date("2026-11-30T09:00:00Z"),
    ...overrides,
  });
}
