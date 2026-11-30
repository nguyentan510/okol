import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { LedgerEntrySchema, type Route } from "@okol/contracts";
import { detectRoutes, runDoctor, writeProvidersFile, type Detection } from "./doctor.ts";
import type { Exec } from "./claude-cli.ts";
import { FakeTransport } from "./fake-transport.ts";
import { tempDir } from "./test-support.ts";
import type { TransportCall } from "./transport.ts";

const both: Detection[] = [
  { route: "subscription", present: true, evidence: "thử" },
  { route: "api", present: true, evidence: "thử" },
];

// Trả lời đúng cho mọi phép thử.
function correct(call: TransportCall): { text: string } {
  const kind = call.attachments[0]?.kind;
  if (call.jsonSchema !== null) return { text: '{"name":"Ada","age":36}' };
  if (kind === "image" || kind === "video") return { text: "left=blue, right=yellow" };
  if (kind === "audio") return { text: "1337" };
  if (call.web) return { text: "Example Domain" };
  return { text: "pong" };
}

function ledger(dir: string): { route: string; ticket: string; status: string }[] {
  return readFileSync(path.join(dir, "ledger.jsonl"), "utf8").trim().split("\n").map((l) => LedgerEntrySchema.parse(JSON.parse(l)));
}

test("doctor probes every capability on every present route, one ledger line each, and confirms the route", async () => {
  const ledgerDir = tempDir();
  const transports = new Map<Route, FakeTransport>([
    ["subscription", new FakeTransport(Array(6).fill(correct), { route: "subscription" })],
    ["api", new FakeTransport(Array(6).fill(correct), { route: "api", untestable: { video: "chưa có", audio: "chưa có", web: "chưa có" } })],
  ]);
  const file = await runDoctor({ ledgerDir, detect: () => Promise.resolve(both), makeTransport: (r) => transports.get(r) as FakeTransport, env: {} });
  const [sub, api] = file.providers[0]?.routes ?? [];
  assert.equal(sub?.routeConfirmed, true);
  assert.equal(sub?.usedRoute, "subscription");
  const statuses = Object.fromEntries((sub?.capabilities ?? []).map((c) => [c.capability, c.status]));
  assert.equal(statuses.text, "ok");
  assert.equal(statuses.schema, "ok");
  assert.equal(statuses.image, "ok");
  assert.equal(statuses.audio, "ok");
  assert.equal(statuses.web, "ok");
  assert.ok(["ok", "unknown"].includes(statuses.video as string), "video ok, hoặc unknown khi máy không có ffmpeg");
  // Năng lực transport không thử được phải là unknown kèm lý do, không bao giờ ok.
  const apiStatuses = Object.fromEntries((api?.capabilities ?? []).map((c) => [c.capability, c]));
  for (const cap of ["video", "audio", "web"]) {
    assert.equal(apiStatuses[cap]?.status, "unknown");
    assert.ok((apiStatuses[cap]?.reason ?? "").length > 0);
  }
  const lines = ledger(ledgerDir);
  const probed = [...(sub?.capabilities ?? []), ...(api?.capabilities ?? [])].filter((c) => c.status !== "unknown" || c.latencyMs !== null).length;
  assert.equal(lines.length, probed);
  assert.deepEqual([...new Set(lines.map((l) => l.route))].sort(), ["api", "subscription"]);
  assert.equal(new Set(lines.map((l) => l.ticket)).size, lines.length, "phiếu không trùng");
});

test("a wrong answer is fail, an infrastructure error or quota is unknown, never ok", async () => {
  const ledgerDir = tempDir();
  const transport = new FakeTransport(
    [
      correct,
      { text: "không phải json" },
      { text: "Tôi không đọc được ảnh" },
      { outcome: "quota", text: null, errorCode: "AGENTS_QUOTA", errorMessage: "hết", limitHits: 1 },
      { text: "không nghe được" },
      { outcome: "error", text: null, errorCode: "AGENTS_TIMEOUT", errorMessage: "hết giờ" },
    ],
  );
  const file = await runDoctor({ ledgerDir, detect: () => Promise.resolve([both[0] as Detection]), makeTransport: () => transport, env: {} });
  const caps = Object.fromEntries((file.providers[0]?.routes[0]?.capabilities ?? []).map((c) => [c.capability, c]));
  assert.equal(caps.text?.status, "ok");
  assert.equal(caps.schema?.status, "fail");
  assert.equal(caps.image?.status, "fail");
  assert.match(caps.image?.reason ?? "", /không đọc được ảnh/);
  assert.equal(caps.web?.status, "unknown");
  assert.notEqual(caps.audio?.status, "ok");
  assert.ok(ledger(ledgerDir).some((l) => l.status === "quota"));
});

test("an absent route is recorded as absent and is not probed", async () => {
  const transport = new FakeTransport([]);
  const file = await runDoctor({
    ledgerDir: tempDir(),
    detect: () => Promise.resolve([{ route: "subscription", present: false, evidence: "chưa đăng nhập" }]),
    makeTransport: () => transport,
    env: {},
  });
  assert.equal(file.providers[0]?.routes[0]?.present, false);
  assert.deepEqual(file.providers[0]?.routes[0]?.capabilities, []);
  assert.equal(transport.calls.length, 0);
});

test("route is not confirmed when the transport reports another route or none", async () => {
  const file = await runDoctor({
    ledgerDir: tempDir(),
    detect: () => Promise.resolve([both[0] as Detection]),
    makeTransport: () => new FakeTransport(Array(6).fill((c: TransportCall) => ({ ...correct(c), usedRoute: null })), {}),
    env: {},
  });
  assert.equal(file.providers[0]?.routes[0]?.routeConfirmed, false);
  assert.equal(file.providers[0]?.routes[0]?.usedRoute, null);
});

test("providers.json never contains a key or token; writing one is refused", async () => {
  const key = "sk-ant-api03-TOPSECRETVALUE1234";
  const env = { ANTHROPIC_API_KEY: key };
  const file = await runDoctor({ ledgerDir: tempDir(), detect: () => Promise.resolve([both[1] as Detection]), makeTransport: () => new FakeTransport(Array(6).fill(correct), { route: "api" }), env });
  const out = path.join(tempDir(), "providers.json");
  writeProvidersFile(out, file, env);
  const text = readFileSync(out, "utf8");
  assert.ok(!text.includes(key));
  assert.ok(!/sk-ant|eyJ|token/i.test(text.replace(/authMethod/g, "")));
  const tainted = { ...file, providers: [{ id: key, routes: [] }] };
  assert.throws(() => writeProvidersFile(path.join(tempDir(), "p.json"), tainted, env), /AGENTS_SECRET_LEAK/);
});

test("detectRoutes: logged in by oauth is a subscription, an API-key login is not, no CLI is absent; API needs the env var", async () => {
  const okExec: Exec = () => Promise.resolve({ stdout: JSON.stringify({ loggedIn: true, authMethod: "oauth_token" }), stderr: "", exitCode: 0, timedOut: false });
  const [sub, api] = await detectRoutes({}, okExec);
  assert.equal(sub?.present, true);
  assert.equal(api?.present, false);
  const keyExec: Exec = () => Promise.resolve({ stdout: JSON.stringify({ loggedIn: true, authMethod: "api_key" }), stderr: "", exitCode: 0, timedOut: false });
  assert.equal((await detectRoutes({}, keyExec))[0]?.present, false);
  const missing: Exec = () => Promise.resolve({ stdout: "", stderr: "spawn claude ENOENT", exitCode: null, timedOut: false });
  assert.equal((await detectRoutes({ ANTHROPIC_API_KEY: "x" }, missing)).map((d) => d.present).join(), "false,true");
  const out: Exec = () => Promise.resolve({ stdout: JSON.stringify({ loggedIn: false }), stderr: "", exitCode: 1, timedOut: false });
  assert.equal((await detectRoutes({}, out))[0]?.present, false);
});
