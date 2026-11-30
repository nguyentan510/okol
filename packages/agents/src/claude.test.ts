import assert from "node:assert/strict";
import test from "node:test";
import { ClaudeApiTransport } from "./claude-api.ts";
import { ClaudeCliTransport, interpretStream, routeFromApiKeySource, type Exec } from "./claude-cli.ts";
import { assertNoSecrets } from "./secrets.ts";

const init = (source: string): string => JSON.stringify({ type: "system", subtype: "init", apiKeySource: source });
const result = (extra: Record<string, unknown>): string =>
  JSON.stringify({ type: "result", subtype: "success", is_error: false, result: "pong", stop_reason: "end_turn", usage: { input_tokens: 2, cache_creation_input_tokens: 3, cache_read_input_tokens: 5, output_tokens: 4 }, ...extra });

test("interpretStream: ok, usage sums cache tokens, route comes from apiKeySource", () => {
  const r = interpretStream(`${init("none")}\n${result({})}\n`, "", 0, false, 10);
  assert.equal(r.outcome, "completed");
  assert.equal(r.text, "pong");
  assert.deepEqual(r.usage, { inputTokens: 10, outputTokens: 4 });
  assert.equal(r.usedRoute, "subscription");
  assert.equal(routeFromApiKeySource("ANTHROPIC_API_KEY"), "api");
  assert.equal(routeFromApiKeySource(null), null);
});

test("interpretStream: structured output wins over result text", () => {
  const r = interpretStream(`${result({ structured_output: { a: 1 } })}\n`, "", 0, false, 1);
  assert.equal(r.text, '{"a":1}');
});

test("interpretStream: quota, truncated, refused, error, timeout, no result", () => {
  const quota = interpretStream(`${result({ is_error: true, result: "5-hour usage limit reached", subtype: "error" })}\n`, "", 1, false, 1);
  assert.deepEqual([quota.outcome, quota.limitHits], ["quota", 1]);
  assert.equal(interpretStream(`${result({ is_error: true, api_error_status: 429 })}\n`, "", 1, false, 1).outcome, "quota");
  assert.equal(interpretStream(`${result({ stop_reason: "max_tokens" })}\n`, "", 0, false, 1).outcome, "truncated");
  assert.equal(interpretStream(`${result({ stop_reason: "refusal" })}\n`, "", 0, false, 1).outcome, "refused");
  assert.equal(interpretStream(`${result({ is_error: true, api_error_status: 500, result: "boom" })}\n`, "", 1, false, 1).outcome, "error");
  assert.equal(interpretStream("", "", null, true, 1).errorCode, "AGENTS_TIMEOUT");
  assert.equal(interpretStream("rác\n", "lỗi", 1, false, 1).errorCode, "AGENTS_CLI_NO_RESULT");
});

test("the subscription transport strips API keys from the child env and never puts them in args", async () => {
  let seen: { args: readonly string[]; env: NodeJS.ProcessEnv; stdin: string } | null = null;
  const exec: Exec = (args, options) => {
    seen = { args, env: options.env, stdin: options.stdin };
    return Promise.resolve({ stdout: `${init("none")}\n${result({})}\n`, stderr: "", exitCode: 0, timedOut: false });
  };
  const env = { ANTHROPIC_API_KEY: "sk-ant-test-1234567890", ANTHROPIC_AUTH_TOKEN: "tok-abcdefgh", PATH: "/usr/bin" };
  const transport = new ClaudeCliTransport({ exec, env });
  const out = await transport.call({ model: "claude-sonnet-5-5", prompt: "ping", jsonSchema: { type: "object" }, attachments: [{ kind: "image", path: "/tmp/x/a.png" }], web: true, timeoutMs: 1000 });
  assert.equal(out.usedRoute, "subscription");
  assert.ok(seen);
  const s = seen as { args: readonly string[]; env: NodeJS.ProcessEnv; stdin: string };
  assert.equal(s.env.ANTHROPIC_API_KEY, undefined);
  assert.equal(s.env.ANTHROPIC_AUTH_TOKEN, undefined);
  assert.equal(s.env.PATH, "/usr/bin");
  assert.ok(!s.args.join(" ").includes("sk-ant"));
  assert.deepEqual(s.args.slice(s.args.indexOf("--tools"), s.args.indexOf("--tools") + 2), ["--tools", "Read,WebFetch"]);
  assert.ok(s.args.includes("--add-dir") && s.args.includes("--json-schema"));
  assert.ok(s.stdin.includes("/tmp/x/a.png"));
});

test("the API transport sends the key only as a header, and maps 429 to quota", async () => {
  const key = "sk-ant-api03-SECRETSECRETSECRET";
  let headers: Record<string, string> = {};
  let body = "";
  const fake = ((_url: string, init: RequestInit) => {
    headers = init.headers as Record<string, string>;
    body = String(init.body);
    return Promise.resolve(new Response(JSON.stringify({ content: [{ type: "text", text: "pong" }], stop_reason: "end_turn", usage: { input_tokens: 3, output_tokens: 1 } }), { status: 200 }));
  }) as unknown as typeof fetch;
  const t = new ClaudeApiTransport({ env: { ANTHROPIC_API_KEY: key }, fetch: fake });
  const ok = await t.call({ model: "m", prompt: "ping", jsonSchema: null, attachments: [], web: false, timeoutMs: 1000 });
  assert.equal(ok.outcome, "completed");
  assert.equal(ok.usedRoute, "api");
  assert.equal(headers["x-api-key"], key);
  assert.ok(!body.includes(key));
  assert.ok(!JSON.stringify(ok).includes(key));
  const limited = new ClaudeApiTransport({ env: { ANTHROPIC_API_KEY: key }, fetch: (() => Promise.resolve(new Response("{}", { status: 429 }))) as unknown as typeof fetch });
  const q = await limited.call({ model: "m", prompt: "x", jsonSchema: null, attachments: [], web: false, timeoutMs: 1000 });
  assert.deepEqual([q.outcome, q.limitHits], ["quota", 1]);
  assert.ok(!JSON.stringify(q).includes(key));
  const none = await new ClaudeApiTransport({ env: {} }).call({ model: "m", prompt: "x", jsonSchema: null, attachments: [], web: false, timeoutMs: 1 });
  assert.equal(none.errorCode, "AGENTS_API_NO_KEY");
});

test("assertNoSecrets rejects env key values and token-shaped strings", () => {
  assert.throws(() => assertNoSecrets("x sk-ant-api03-abcdefghij y", {}), /AGENTS_SECRET_LEAK/);
  assert.throws(() => assertNoSecrets("giá trị abcdefgh12345", { ANTHROPIC_API_KEY: "abcdefgh12345" }), /AGENTS_SECRET_LEAK/);
  assert.throws(() => assertNoSecrets("eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abcdefghij", {}), /AGENTS_SECRET_LEAK/);
  assertNoSecrets('{"route":"subscription","model":"claude-sonnet-5-5"}', {});
});
