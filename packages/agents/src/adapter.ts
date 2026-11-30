import { appendFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import path from "node:path";
import {
  EnvelopeRequestSchema,
  EnvelopeResponseSchema,
  LedgerEntrySchema,
  getContract,
  toJsonSchema,
  type Capability,
  type Contract,
  type EnvelopeError,
  type EnvelopeRequest,
  type EnvelopeResponse,
  type EnvelopeStatus,
  type LedgerEntry,
  type Route,
} from "@okol/contracts";
import { canonicalJson, hashJson, sha256Hex, writeFileAtomic } from "@okol/store";
import { AgentsError } from "./errors.ts";
import { assertNoSecrets } from "./secrets.ts";
import type { Attachment, ProviderTransport, TransportResult } from "./transport.ts";

export const DEFAULT_TIMEOUT_MS = 180_000;

export interface AskOptions {
  // Nội dung prompt trong repo; phải khớp `promptHash` của phong bì. Bỏ trống thì chỉ gửi `input`.
  promptText?: string;
  attachments?: readonly Attachment[];
  web?: boolean;
  timeoutMs?: number;
}

// Giao diện duy nhất mà phần còn lại của okol thấy: không có tên provider hay đường nào ở đây.
export interface Agent {
  ask(request: EnvelopeRequest, options?: AskOptions): Promise<EnvelopeResponse>;
}

export interface BuildRequestInput {
  ticket: string;
  project: string;
  runId: string;
  parentTicket: string | null;
  contract: { name: string; version: string };
  role: string;
  route: Route;
  provider: string;
  model: string;
  capabilities: Capability[];
  promptPath: string;
  promptText: string;
  // Đầu vào dạng giá trị JSON; được chuẩn hoá thành chuỗi.
  input: unknown;
  now?: Date;
}

export function inputFingerprint(input: string): string {
  let value: unknown;
  try {
    value = JSON.parse(input);
  } catch {
    throw new AgentsError("AGENTS_INPUT_NOT_JSON", "input của phong bì phải là chuỗi JSON");
  }
  return hashJson(value);
}

// Hash của hợp đồng, phiên bản hợp đồng và vân tay đầu vào.
export function computeIdempotencyKey(contract: { name: string; version: string }, input: string): string {
  return hashJson({ contract: contract.name, version: contract.version, input: inputFingerprint(input) });
}

export function buildRequest(input: BuildRequestInput): EnvelopeRequest {
  const normalized = canonicalJson(input.input).trimEnd();
  return EnvelopeRequestSchema.parse({
    ticket: input.ticket,
    project: input.project,
    runId: input.runId,
    parentTicket: input.parentTicket,
    contract: input.contract,
    role: input.role,
    route: input.route,
    provider: input.provider,
    model: input.model,
    capabilities: input.capabilities,
    idempotencyKey: computeIdempotencyKey(input.contract, normalized),
    promptPath: input.promptPath,
    promptHash: sha256Hex(input.promptText),
    input: normalized,
    createdAt: (input.now ?? new Date()).toISOString(),
  });
}

export function jsonPointer(segments: readonly PropertyKey[]): string {
  return segments.map((s) => `/${String(s).replaceAll("~", "~0").replaceAll("/", "~1")}`).join("");
}

function extractJson(text: string): unknown {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const fenced = /^```(?:json)?\s*\n([\s\S]*?)\n```$/.exec(trimmed);
    if (fenced?.[1] === undefined) throw new Error("not json");
    return JSON.parse(fenced[1]);
  }
}

// CLI Claude từ chối `$schema` draft 2020-12 ("no schema with key or ref"); bỏ nó trước khi gửi.
export function providerSchema(contract: Contract): Record<string, unknown> {
  const { $schema: _omit, ...rest } = toJsonSchema(contract);
  return rest;
}

export function safeTicket(ticket: string): string {
  return ticket.replaceAll(":", "_");
}

export interface AgentOptions {
  transport: ProviderTransport;
  // Thư mục chứa `ledger.jsonl` và `raw/` (nguyên văn yêu cầu và phản hồi).
  dir: string;
  now?: () => Date;
}

export function ledgerPath(dir: string): string {
  return path.join(dir, "ledger.jsonl");
}

export function createAgent(options: AgentOptions): Agent {
  const { transport, dir } = options;
  const now = options.now ?? (() => new Date());
  return {
    async ask(rawRequest, askOptions = {}) {
      const request = EnvelopeRequestSchema.parse(rawRequest);
      const contract = getContract(request.contract.name);
      if (contract.version !== request.contract.version) {
        throw new AgentsError("AGENTS_CONTRACT_VERSION", `hợp đồng ${contract.name} là ${contract.version}, phong bì ghi ${request.contract.version}`);
      }
      if (request.idempotencyKey !== computeIdempotencyKey(request.contract, request.input)) {
        throw new AgentsError("AGENTS_IDEMPOTENCY_MISMATCH", `idempotencyKey của ${request.ticket} không khớp hợp đồng và đầu vào`);
      }
      if (askOptions.promptText !== undefined && sha256Hex(askOptions.promptText) !== request.promptHash) {
        throw new AgentsError("AGENTS_PROMPT_MISMATCH", `prompt không khớp promptHash của ${request.ticket}`);
      }
      const startedAt = now();
      const attempt = nextAttempt(dir, request.ticket);
      const stem = path.join(dir, "raw", `${safeTicket(request.ticket)}.${attempt}`);
      writeFileAtomic(`${stem}.request.json`, canonicalJson(request));

      let result: TransportResult;
      if (request.provider !== transport.provider || request.route !== transport.route) {
        // Không tự chuyển đường: lệch thì dừng, không gọi.
        result = failed("AGENTS_ROUTE_MISMATCH", `phong bì đòi ${request.provider}/${request.route}, transport là ${transport.provider}/${transport.route}`);
      } else {
        const wantsSchema = request.capabilities.includes("schema");
        result = await transport.call({
          model: request.model,
          prompt: askOptions.promptText === undefined ? request.input : `${askOptions.promptText}\n\n${request.input}`,
          jsonSchema: wantsSchema ? providerSchema(contract) : null,
          attachments: askOptions.attachments ?? [],
          web: askOptions.web ?? false,
          timeoutMs: askOptions.timeoutMs ?? DEFAULT_TIMEOUT_MS,
        });
        if (result.usedRoute !== null && result.usedRoute !== request.route) {
          result = { ...result, outcome: "error", text: null, errorCode: "AGENTS_ROUTE_MISMATCH", errorMessage: `lời gọi đi đường ${result.usedRoute}, phong bì đòi ${request.route}` };
        }
      }
      const finishedAt = now();
      writeFileAtomic(`${stem}.response.txt`, result.text ?? "");
      writeFileAtomic(
        `${stem}.meta.json`,
        canonicalJson({ attempt, durationMs: result.durationMs, limitHits: result.limitHits, usedRoute: result.usedRoute, outcome: result.outcome, errorCode: result.errorCode }),
      );

      const verdict = judge(result, contract);
      const route = result.usedRoute ?? request.route;
      const response = EnvelopeResponseSchema.parse({
        ticket: request.ticket,
        status: verdict.status,
        contract: request.contract,
        route,
        provider: transport.provider,
        model: request.model,
        output: verdict.output,
        outputFingerprint: verdict.output === null ? null : sha256Hex(verdict.output),
        errors: verdict.errors,
        usage: result.usage,
        finishedAt: finishedAt.toISOString(),
      });
      appendLedger(dir, {
        ticket: request.ticket,
        project: request.project,
        runId: request.runId,
        contract: request.contract,
        route,
        provider: transport.provider,
        model: request.model,
        status: response.status,
        attempts: attempt,
        inputTokens: result.usage?.inputTokens ?? null,
        outputTokens: result.usage?.outputTokens ?? null,
        startedAt: startedAt.toISOString(),
        finishedAt: finishedAt.toISOString(),
      });
      return response;
    },
  };
}

function failed(code: string, message: string): TransportResult {
  return { outcome: "error", text: null, usage: null, limitHits: 0, usedRoute: null, errorCode: code, errorMessage: message, durationMs: 0 };
}

interface Verdict {
  status: EnvelopeStatus;
  output: string | null;
  errors: EnvelopeError[];
}

// Bốn bước: (1) kiểm trạng thái, (2) kiểm bằng Zod, (3) tham chiếu chéo (chưa làm ở gói này), (4) ghi dạng chuẩn hoá.
function judge(result: TransportResult, contract: Contract): Verdict {
  if (result.outcome !== "completed") {
    const status: EnvelopeStatus = result.outcome;
    return { status, output: null, errors: [{ code: result.errorCode ?? "AGENTS_UNKNOWN", message: result.errorMessage ?? "lời gọi không thành công", path: null }] };
  }
  let value: unknown;
  try {
    value = extractJson(result.text ?? "");
  } catch {
    return { status: "invalid", output: null, errors: [{ code: "AGENTS_OUTPUT_NOT_JSON", message: "phản hồi không phải JSON", path: "" }] };
  }
  const parsed = contract.schema.safeParse(value);
  if (!parsed.success) {
    const errors = parsed.error.issues.map((issue) => ({ code: "AGENTS_SCHEMA_VIOLATION", message: issue.message, path: jsonPointer(issue.path) }));
    return { status: "invalid", output: null, errors };
  }
  return { status: "ok", output: canonicalJson(parsed.data), errors: [] };
}

function nextAttempt(dir: string, ticket: string): number {
  const rawDir = path.join(dir, "raw");
  if (!existsSync(rawDir)) return 1;
  const prefix = `${safeTicket(ticket)}.`;
  return readdirSync(rawDir).filter((name) => name.startsWith(prefix) && name.endsWith(".request.json")).length + 1;
}

export function appendLedger(dir: string, entry: LedgerEntry): void {
  const checked = LedgerEntrySchema.parse(entry);
  const line = JSON.stringify(checked);
  assertNoSecrets(line);
  mkdirSync(dir, { recursive: true });
  appendFileSync(ledgerPath(dir), `${line}\n`, "utf8");
}
