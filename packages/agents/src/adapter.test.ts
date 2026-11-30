import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { EnvelopeResponseSchema, LedgerEntrySchema } from "@okol/contracts";
import { createAgent, ledgerPath, buildRequest, computeIdempotencyKey } from "./adapter.ts";
import { FakeTransport } from "./fake-transport.ts";
import { sampleBeat, sampleRequest, tempDir } from "./test-support.ts";

function ledgerLines(dir: string): unknown[] {
  return readFileSync(ledgerPath(dir), "utf8").trim().split("\n").map((l) => LedgerEntrySchema.parse(JSON.parse(l)));
}

test("a call by the sample contract returns ok, one ledger line records the route, raw files sit beside the ledger", async () => {
  const dir = tempDir();
  const transport = new FakeTransport([{ text: JSON.stringify(sampleBeat()), usage: { inputTokens: 120, outputTokens: 30 } }]);
  const response = await createAgent({ transport, dir }).ask(sampleRequest());
  assert.equal(EnvelopeResponseSchema.parse(response).status, "ok");
  assert.equal(response.route, "subscription");
  assert.match(response.outputFingerprint ?? "", /^[0-9a-f]{64}$/);
  assert.deepEqual(response.usage, { inputTokens: 120, outputTokens: 30 });
  const [entry] = ledgerLines(dir) as { route: string; status: string; inputTokens: number; attempts: number }[];
  assert.equal(ledgerLines(dir).length, 1);
  assert.equal(entry?.route, "subscription");
  assert.equal(entry?.status, "ok");
  assert.equal(entry?.inputTokens, 120);
  const raw = readdirSync(path.join(dir, "raw")).sort();
  assert.deepEqual(raw, ["v0_script.beat_c1.b01_1.1.meta.json", "v0_script.beat_c1.b01_1.1.request.json", "v0_script.beat_c1.b01_1.1.response.txt"]);
  assert.equal(readFileSync(path.join(dir, "raw", raw[2] as string), "utf8"), JSON.stringify(sampleBeat()));
});

test("the schema capability sends the contract's JSON Schema to the transport", async () => {
  const transport = new FakeTransport([{ text: JSON.stringify(sampleBeat()) }]);
  await createAgent({ transport, dir: tempDir() }).ask(sampleRequest());
  assert.equal(transport.calls[0]?.jsonSchema?.title, "script.beat");
  assert.equal(transport.calls[0]?.jsonSchema?.$schema, undefined);
  const noSchema = new FakeTransport([{ text: JSON.stringify(sampleBeat()) }]);
  await createAgent({ transport: noSchema, dir: tempDir() }).ask(sampleRequest({ capabilities: ["text"] }));
  assert.equal(noSchema.calls[0]?.jsonSchema, null);
});

test("output that breaks the contract is invalid, with a JSON Pointer", async () => {
  const dir = tempDir();
  const bad = { ...sampleBeat(), energy: 9 };
  const response = await createAgent({ transport: new FakeTransport([{ text: JSON.stringify(bad) }]), dir }).ask(sampleRequest());
  assert.equal(response.status, "invalid");
  assert.equal(response.output, null);
  assert.equal(response.errors[0]?.code, "AGENTS_SCHEMA_VIOLATION");
  assert.equal(response.errors[0]?.path, "/energy");
  assert.equal((ledgerLines(dir)[0] as { status: string }).status, "invalid");
});

test("output that is not JSON is invalid; a fenced JSON block is accepted", async () => {
  const notJson = await createAgent({ transport: new FakeTransport([{ text: "xin chào" }]), dir: tempDir() }).ask(sampleRequest());
  assert.equal(notJson.status, "invalid");
  assert.equal(notJson.errors[0]?.code, "AGENTS_OUTPUT_NOT_JSON");
  const fenced = await createAgent({ transport: new FakeTransport([{ text: `\`\`\`json\n${JSON.stringify(sampleBeat())}\n\`\`\`` }]), dir: tempDir() }).ask(sampleRequest());
  assert.equal(fenced.status, "ok");
});

test("normalized output does not depend on key order of the reply", async () => {
  const reversed = Object.fromEntries(Object.entries(sampleBeat()).reverse());
  const a = await createAgent({ transport: new FakeTransport([{ text: JSON.stringify(sampleBeat()) }]), dir: tempDir() }).ask(sampleRequest());
  const b = await createAgent({ transport: new FakeTransport([{ text: JSON.stringify(reversed) }]), dir: tempDir() }).ask(sampleRequest());
  assert.equal(a.outputFingerprint, b.outputFingerprint);
});

test("transport outcomes map to the other statuses and each leaves a ledger line", async () => {
  const cases = [
    { outcome: "quota", status: "quota", limitHits: 1 },
    { outcome: "truncated", status: "truncated", limitHits: 0 },
    { outcome: "refused", status: "refused", limitHits: 0 },
    { outcome: "error", status: "error", limitHits: 0 },
  ] as const;
  for (const c of cases) {
    const dir = tempDir();
    const transport = new FakeTransport([{ outcome: c.outcome, text: null, errorCode: "AGENTS_X_TEST", errorMessage: "thử", limitHits: c.limitHits }]);
    const response = await createAgent({ transport, dir }).ask(sampleRequest());
    assert.equal(response.status, c.status);
    assert.equal(response.errors[0]?.code, "AGENTS_X_TEST");
    assert.equal(transport.calls.length, 1, "không gọi lại, không chuyển đường");
    assert.equal(ledgerLines(dir).length, 1);
    const meta = JSON.parse(readFileSync(path.join(dir, "raw", "v0_script.beat_c1.b01_1.1.meta.json"), "utf8")) as { limitHits: number };
    assert.equal(meta.limitHits, c.limitHits);
  }
});

test("a request for another route is refused without calling the transport and without switching routes", async () => {
  const dir = tempDir();
  const transport = new FakeTransport([{ text: JSON.stringify(sampleBeat()) }]);
  const response = await createAgent({ transport, dir }).ask(sampleRequest({ route: "api" }));
  assert.equal(response.status, "error");
  assert.equal(response.errors[0]?.code, "AGENTS_ROUTE_MISMATCH");
  assert.equal(transport.calls.length, 0);
});

test("a call that actually went through another route than requested is an error", async () => {
  const dir = tempDir();
  const transport = new FakeTransport([{ text: JSON.stringify(sampleBeat()), usedRoute: "api" }]);
  const response = await createAgent({ transport, dir }).ask(sampleRequest());
  assert.equal(response.status, "error");
  assert.equal(response.route, "api");
  assert.equal((ledgerLines(dir)[0] as { route: string }).route, "api");
});

test("a wrong idempotencyKey or promptHash is a caller bug and throws before any call", async () => {
  const transport = new FakeTransport([]);
  const agent = createAgent({ transport, dir: tempDir() });
  await assert.rejects(agent.ask({ ...sampleRequest(), idempotencyKey: "0".repeat(64) }), /AGENTS_IDEMPOTENCY_MISMATCH/);
  await assert.rejects(agent.ask(sampleRequest(), { promptText: "khác" }), /AGENTS_PROMPT_MISMATCH/);
  assert.equal(transport.calls.length, 0);
});

test("idempotencyKey changes with contract version and input, not with key order", () => {
  const c = { name: "script.beat", version: "1.0" };
  const a = computeIdempotencyKey(c, '{"a":1,"b":2}');
  assert.equal(a, computeIdempotencyKey(c, '{"b":2,"a":1}'));
  assert.notEqual(a, computeIdempotencyKey(c, '{"a":1,"b":3}'));
  assert.notEqual(a, computeIdempotencyKey({ name: "script.beat", version: "1.1" }, '{"a":1,"b":2}'));
  assert.throws(() => computeIdempotencyKey(c, "không phải json"), /AGENTS_INPUT_NOT_JSON/);
});

test("promptText is sent before the input and the attempt counter counts calls per ticket", async () => {
  const dir = tempDir();
  const transport = new FakeTransport([{ text: JSON.stringify(sampleBeat()) }, { text: JSON.stringify(sampleBeat()) }]);
  const agent = createAgent({ transport, dir });
  const request = sampleRequest();
  await agent.ask(request, { promptText: "Viết một beat." });
  await agent.ask(request, { promptText: "Viết một beat." });
  assert.ok(transport.calls[0]?.prompt.startsWith("Viết một beat.\n\n"));
  assert.deepEqual(
    (ledgerLines(dir) as { attempts: number }[]).map((e) => e.attempts),
    [1, 2],
  );
  assert.ok(existsSync(path.join(dir, "raw", "v0_script.beat_c1.b01_1.2.request.json")));
});

test("buildRequest produces a request that passes the contract and hashes the prompt", () => {
  const request = sampleRequest();
  assert.equal(request.promptHash.length, 64);
  assert.deepEqual(JSON.parse(request.input), { beatId: "c1.b01" });
  assert.throws(() => buildRequest({ ...{ ...sampleRequest(), promptText: "x", input: {} }, ticket: "sai" }));
});
