import { mkdtempSync, rmSync, existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Capability, EnvelopeStatus, Route } from "@okol/contracts";
import { canonicalJson, writeFileAtomic } from "@okol/store";
import { appendLedger, ledgerPath } from "./adapter.ts";
import { ClaudeApiTransport } from "./claude-api.ts";
import { CLAUDE_PROVIDER_ID, ClaudeCliTransport, execClaude, type Exec } from "./claude-cli.ts";
import { buildProbes, excerpt } from "./probes.ts";
import { assertNoSecrets, subscriptionEnv } from "./secrets.ts";
import type { ProviderTransport, TransportResult } from "./transport.ts";

export const DEFAULT_PROBE_MODEL = "claude-sonnet-5-5";
const DOCTOR_CONTRACT = { name: "doctor.probe", version: "1.0" } as const;

export type ProbeStatus = "ok" | "fail" | "unknown";

export interface CapabilityResult {
  capability: Capability;
  status: ProbeStatus;
  latencyMs: number | null;
  // Lý do khi không phải `ok`; null khi `ok`.
  reason: string | null;
}

export interface RouteReport {
  route: Route;
  present: boolean;
  evidence: string;
  // Đường mà lời gọi thử văn bản thật sự đi, theo bằng chứng của transport; null khi không biết.
  usedRoute: Route | null;
  routeConfirmed: boolean;
  model: string | null;
  capabilities: CapabilityResult[];
}

export interface ProvidersFile {
  version: 1;
  generatedAt: string;
  machine: { platform: string; arch: string; node: string };
  providers: { id: string; routes: RouteReport[] }[];
}

export interface Detection {
  route: Route;
  present: boolean;
  evidence: string;
}

const AUTH_METHOD = /^[a-z0-9_.-]{1,32}$/i;

export async function detectRoutes(env: NodeJS.ProcessEnv, exec: Exec = execClaude): Promise<Detection[]> {
  const cwd = mkdtempSync(path.join(tmpdir(), "okol-detect-"));
  let subscription: Detection;
  try {
    const out = await exec(["auth", "status"], { stdin: "", cwd, env: subscriptionEnv(env), timeoutMs: 30_000 });
    let status: Record<string, unknown> | null = null;
    try {
      status = JSON.parse(out.stdout) as Record<string, unknown>;
    } catch {
      status = null;
    }
    if (out.exitCode === null && status === null) {
      subscription = { route: "subscription", present: false, evidence: "không chạy được CLI claude (chưa cài hoặc không có trong PATH)" };
    } else if (status?.loggedIn === true) {
      const method = typeof status.authMethod === "string" && AUTH_METHOD.test(status.authMethod) ? status.authMethod : "unknown";
      const apiKeyLogin = /api[_-]?key/i.test(method);
      subscription = {
        route: "subscription",
        present: !apiKeyLogin,
        evidence: apiKeyLogin ? `CLI đăng nhập bằng khoá API (authMethod=${method}), không phải subscription` : `claude auth status: loggedIn=true, authMethod=${method}`,
      };
    } else {
      subscription = { route: "subscription", present: false, evidence: "claude auth status: chưa đăng nhập" };
    }
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
  const api: Detection = ClaudeApiTransport.isPresent(env)
    ? { route: "api", present: true, evidence: "biến môi trường ANTHROPIC_API_KEY có giá trị (không đọc ra)" }
    : { route: "api", present: false, evidence: "biến môi trường ANTHROPIC_API_KEY không có" };
  return [subscription, api];
}

export interface DoctorOptions {
  env?: NodeJS.ProcessEnv;
  exec?: Exec;
  model?: string;
  // Thư mục chứa sổ của doctor (ledger.jsonl và raw/).
  ledgerDir: string;
  now?: () => Date;
  timeoutMs?: number;
  // Cho ca thử: thay cách dò và cách dựng transport.
  detect?: (env: NodeJS.ProcessEnv) => Promise<Detection[]>;
  makeTransport?: (route: Route) => ProviderTransport;
}

function runIdOf(date: Date): string {
  return `run-${date.toISOString().slice(0, 10)}-${Math.random().toString(36).slice(2, 6).padEnd(4, "0")}`;
}

function countTicket(dir: string, ticketPrefix: string): number {
  const file = ledgerPath(dir);
  if (!existsSync(file)) return 0;
  return readFileSync(file, "utf8").split("\n").filter((line) => line.includes(`"ticket":"${ticketPrefix}:`)).length;
}

function classify(result: TransportResult, checkReason: string | null): { status: ProbeStatus; reason: string | null; ledger: EnvelopeStatus } {
  if (result.outcome === "completed") {
    return checkReason === null ? { status: "ok", reason: null, ledger: "ok" } : { status: "fail", reason: checkReason, ledger: "invalid" };
  }
  // Lỗi hạ tầng, hạn ngạch, từ chối, cắt: chưa chứng minh được gì về năng lực.
  const why = `${result.errorCode ?? "AGENTS_UNKNOWN"}: ${excerpt(result.errorMessage ?? "")}`;
  return { status: "unknown", reason: `lời gọi thử không hoàn tất (${why})`, ledger: result.outcome };
}

export async function runDoctor(options: DoctorOptions): Promise<ProvidersFile> {
  const env = options.env ?? process.env;
  const now = options.now ?? (() => new Date());
  const model = options.model ?? DEFAULT_PROBE_MODEL;
  const timeoutMs = options.timeoutMs ?? 120_000;
  const detections = await (options.detect ?? ((e) => detectRoutes(e, options.exec)))(env);
  const makeTransport =
    options.makeTransport ?? ((route: Route): ProviderTransport => (route === "subscription" ? new ClaudeCliTransport({ env, ...(options.exec ? { exec: options.exec } : {}) }) : new ClaudeApiTransport({ env })));
  const runId = runIdOf(now());
  const workDir = mkdtempSync(path.join(tmpdir(), "okol-probes-"));
  const routes: RouteReport[] = [];
  try {
    const { probes, skipped } = buildProbes(workDir);
    for (const detection of detections) {
      if (!detection.present) {
        routes.push({ route: detection.route, present: false, evidence: detection.evidence, usedRoute: null, routeConfirmed: false, model: null, capabilities: [] });
        continue;
      }
      const transport = makeTransport(detection.route);
      const capabilities: CapabilityResult[] = [];
      let usedRoute: Route | null = null;
      let routeConfirmed = false;
      for (const capability of ["text", "schema", "image", "video", "audio", "web"] as const) {
        const untestable = transport.untestable[capability] ?? skipped.find((s) => s.capability === capability)?.reason;
        if (untestable !== undefined) {
          capabilities.push({ capability, status: "unknown", latencyMs: null, reason: untestable });
          continue;
        }
        const probe = probes.find((p) => p.capability === capability);
        if (probe === undefined) {
          capabilities.push({ capability, status: "unknown", latencyMs: null, reason: "không có phép thử" });
          continue;
        }
        const startedAt = now();
        const result = await transport.call({ model, prompt: probe.prompt, jsonSchema: probe.jsonSchema, attachments: probe.attachments, web: probe.web, timeoutMs });
        const finishedAt = now();
        const verdict = classify(result, result.outcome === "completed" ? probe.check(result.text ?? "") : null);
        capabilities.push({ capability, status: verdict.status, latencyMs: Math.round(result.durationMs), reason: verdict.reason });
        if (capability === "text") {
          usedRoute = result.usedRoute;
          routeConfirmed = result.usedRoute === detection.route;
        }
        const ticketStem = `v0:${DOCTOR_CONTRACT.name}:${capability}`;
        appendLedger(options.ledgerDir, {
          ticket: `${ticketStem}:${countTicket(options.ledgerDir, ticketStem) + 1}`,
          project: "v0",
          runId,
          contract: DOCTOR_CONTRACT,
          route: result.usedRoute ?? detection.route,
          provider: transport.provider,
          model,
          status: verdict.ledger,
          attempts: 1,
          inputTokens: result.usage?.inputTokens ?? null,
          outputTokens: result.usage?.outputTokens ?? null,
          startedAt: startedAt.toISOString(),
          finishedAt: finishedAt.toISOString(),
        });
      }
      routes.push({ route: detection.route, present: true, evidence: detection.evidence, usedRoute, routeConfirmed, model, capabilities });
    }
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
  return {
    version: 1,
    generatedAt: now().toISOString(),
    machine: { platform: process.platform, arch: process.arch, node: process.version },
    providers: [{ id: CLAUDE_PROVIDER_ID, routes }],
  };
}

// Ghi `providers.json` theo máy. Từ chối ghi nếu nội dung chứa khoá hoặc token.
export function writeProvidersFile(file: string, providers: ProvidersFile, env: NodeJS.ProcessEnv = process.env): void {
  const text = canonicalJson(providers);
  assertNoSecrets(text, env);
  writeFileAtomic(file, text);
}
