import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Route } from "@okol/contracts";
import { subscriptionEnv } from "./secrets.ts";
import type { ProviderTransport, TransportCall, TransportResult } from "./transport.ts";

export const CLAUDE_PROVIDER_ID = "anthropic";

const QUOTA_PATTERN = /usage limit|rate limit|limit reached|quota|too many requests/i;

interface RunOutput {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  timedOut: boolean;
}

export type Exec = (args: readonly string[], options: { stdin: string; cwd: string; env: NodeJS.ProcessEnv; timeoutMs: number }) => Promise<RunOutput>;

export const execClaude: Exec = (args, options) =>
  new Promise((resolve) => {
    const child = spawn("claude", [...args], { cwd: options.cwd, env: options.env, stdio: ["pipe", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, options.timeoutMs);
    child.stdout.on("data", (chunk: Buffer) => (stdout += chunk.toString("utf8")));
    child.stderr.on("data", (chunk: Buffer) => (stderr += chunk.toString("utf8")));
    child.on("error", (error) => {
      clearTimeout(timer);
      resolve({ stdout, stderr: `${stderr}${error.message}`, exitCode: null, timedOut });
    });
    child.on("close", (exitCode) => {
      clearTimeout(timer);
      resolve({ stdout, stderr, exitCode, timedOut });
    });
    child.stdin.on("error", () => {});
    child.stdin.end(options.stdin);
  });

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function num(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

export interface ParsedStream {
  apiKeySource: string | null;
  result: Record<string, unknown> | null;
}

export function parseStream(stdout: string): ParsedStream {
  let apiKeySource: string | null = null;
  let result: Record<string, unknown> | null = null;
  for (const line of stdout.split("\n")) {
    if (line.trim() === "") continue;
    let event: unknown;
    try {
      event = JSON.parse(line);
    } catch {
      continue;
    }
    if (!isRecord(event)) continue;
    if (event.type === "system" && event.subtype === "init" && typeof event.apiKeySource === "string") {
      apiKeySource = event.apiKeySource;
    }
    if (event.type === "result") result = event;
  }
  return { apiKeySource, result };
}

// `apiKeySource` "none" nghĩa là CLI dùng đăng nhập (gói subscription); mọi giá trị khác là khoá API.
export function routeFromApiKeySource(source: string | null): Route | null {
  if (source === null) return null;
  return source === "none" ? "subscription" : "api";
}

export function interpretStream(stdout: string, stderr: string, exitCode: number | null, timedOut: boolean, durationMs: number): TransportResult {
  const base = { durationMs, limitHits: 0, usage: null, text: null, usedRoute: null, errorCode: null, errorMessage: null };
  if (timedOut) {
    return { ...base, outcome: "error", errorCode: "AGENTS_TIMEOUT", errorMessage: "hết giờ chờ CLI Claude" };
  }
  const { apiKeySource, result } = parseStream(stdout);
  const usedRoute = routeFromApiKeySource(apiKeySource);
  if (result === null) {
    const hint = stderr.trim().slice(0, 200);
    return {
      ...base,
      usedRoute,
      outcome: "error",
      errorCode: "AGENTS_CLI_NO_RESULT",
      errorMessage: `CLI Claude thoát mã ${exitCode ?? "null"} mà không có kết quả${hint === "" ? "" : `: ${hint}`}`,
    };
  }
  const usageRaw = isRecord(result.usage) ? result.usage : null;
  const usage =
    usageRaw === null
      ? null
      : {
          inputTokens: num(usageRaw.input_tokens) + num(usageRaw.cache_creation_input_tokens) + num(usageRaw.cache_read_input_tokens),
          outputTokens: num(usageRaw.output_tokens),
        };
  const structured = result.structured_output;
  const resultText = typeof result.result === "string" ? result.result : "";
  const text = structured !== undefined && structured !== null ? JSON.stringify(structured) : resultText;
  const common = { ...base, usedRoute, usage, durationMs };
  if (result.is_error === true) {
    const quota = result.api_error_status === 429 || QUOTA_PATTERN.test(resultText);
    if (quota) {
      return { ...common, outcome: "quota", limitHits: 1, errorCode: "AGENTS_QUOTA", errorMessage: "chạm giới hạn của gói" };
    }
    return {
      ...common,
      outcome: "error",
      errorCode: "AGENTS_CLI_ERROR",
      errorMessage: `CLI Claude báo lỗi (${String(result.subtype ?? "unknown")}, http ${String(result.api_error_status ?? "null")})`,
    };
  }
  if (result.stop_reason === "max_tokens") {
    return { ...common, outcome: "truncated", text, errorCode: "AGENTS_TRUNCATED", errorMessage: "phản hồi bị cắt do hết token đầu ra" };
  }
  if (result.stop_reason === "refusal") {
    return { ...common, outcome: "refused", text, errorCode: "AGENTS_REFUSED", errorMessage: "model từ chối trả lời" };
  }
  return { ...common, outcome: "completed", text };
}

export interface ClaudeCliOptions {
  exec?: Exec;
  env?: NodeJS.ProcessEnv;
}

// Đường subscription: CLI Claude đã đăng nhập trên máy. Không đọc, không in, không ghi token;
// tiến trình con chạy trong thư mục tạm để không nạp CLAUDE.md của repo.
export class ClaudeCliTransport implements ProviderTransport {
  readonly provider = CLAUDE_PROVIDER_ID;
  readonly route = "subscription" as const;
  readonly untestable = {};
  readonly #exec: Exec;
  readonly #env: NodeJS.ProcessEnv;

  constructor(options: ClaudeCliOptions = {}) {
    this.#exec = options.exec ?? execClaude;
    this.#env = options.env ?? process.env;
  }

  async call(call: TransportCall): Promise<TransportResult> {
    const args = ["-p", "--output-format", "stream-json", "--verbose", "--no-session-persistence", "--model", call.model];
    const tools: string[] = [];
    if (call.attachments.length > 0) {
      tools.push("Read");
      for (const dir of new Set(call.attachments.map((a) => path.dirname(path.resolve(a.path))))) {
        args.push("--add-dir", dir);
      }
    }
    if (call.web) tools.push("WebFetch");
    args.push("--tools", tools.join(","));
    if (tools.length > 0) args.push("--allowedTools", tools.join(","), "--permission-mode", "dontAsk");
    if (call.jsonSchema !== null) args.push("--json-schema", JSON.stringify(call.jsonSchema));
    const attachments = call.attachments.map((a) => `- ${a.kind}: ${path.resolve(a.path)}`);
    const stdin = attachments.length === 0 ? call.prompt : `${call.prompt}\n\nFile đính kèm (đọc bằng công cụ Read):\n${attachments.join("\n")}`;
    const cwd = mkdtempSync(path.join(tmpdir(), "okol-claude-"));
    const started = Date.now();
    try {
      const out = await this.#exec(args, { stdin, cwd, env: subscriptionEnv(this.#env), timeoutMs: call.timeoutMs });
      return interpretStream(out.stdout, out.stderr, out.exitCode, out.timedOut, Date.now() - started);
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  }
}
