import { readFileSync } from "node:fs";
import path from "node:path";
import { CLAUDE_PROVIDER_ID } from "./claude-cli.ts";
import type { ProviderTransport, TransportCall, TransportResult } from "./transport.ts";

export const API_KEY_ENV = "ANTHROPIC_API_KEY";
const DEFAULT_BASE_URL = "https://api.anthropic.com";
const MAX_TOKENS = 4096;

type Fetch = typeof fetch;

export interface ClaudeApiOptions {
  env?: NodeJS.ProcessEnv;
  fetch?: Fetch;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const IMAGE_TYPES: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp" };

// Đường API: khoá lấy từ biến môi trường ở mỗi lời gọi, chỉ nằm trong header, không vào log, lỗi hay file.
export class ClaudeApiTransport implements ProviderTransport {
  readonly provider = CLAUDE_PROVIDER_ID;
  readonly route = "api" as const;
  readonly untestable = {
    video: "đường API của gói này chỉ gửi được ảnh; chưa có bước gửi video",
    audio: "đường API của gói này chỉ gửi được ảnh; chưa có bước gửi âm thanh",
    web: "chưa nối công cụ web phía máy chủ trong gói này",
  };
  readonly #env: NodeJS.ProcessEnv;
  readonly #fetch: Fetch;

  constructor(options: ClaudeApiOptions = {}) {
    this.#env = options.env ?? process.env;
    this.#fetch = options.fetch ?? fetch;
  }

  static isPresent(env: NodeJS.ProcessEnv): boolean {
    const key = env[API_KEY_ENV];
    return key !== undefined && key !== "";
  }

  async call(call: TransportCall): Promise<TransportResult> {
    const started = Date.now();
    const fail = (code: string, message: string, extra: Partial<TransportResult> = {}): TransportResult => ({
      outcome: "error",
      text: null,
      usage: null,
      limitHits: 0,
      usedRoute: "api",
      errorCode: code,
      errorMessage: message,
      durationMs: Date.now() - started,
      ...extra,
    });
    const key = this.#env[API_KEY_ENV];
    if (key === undefined || key === "") return fail("AGENTS_API_NO_KEY", `thiếu biến môi trường ${API_KEY_ENV}`);
    const content: Record<string, unknown>[] = [];
    for (const attachment of call.attachments) {
      const mediaType = IMAGE_TYPES[path.extname(attachment.path).toLowerCase()];
      if (attachment.kind !== "image" || mediaType === undefined) {
        return fail("AGENTS_ATTACHMENT_UNSUPPORTED", `đường API chưa gửi được tệp loại ${attachment.kind}`);
      }
      content.push({ type: "image", source: { type: "base64", media_type: mediaType, data: readFileSync(attachment.path).toString("base64") } });
    }
    if (call.web) return fail("AGENTS_WEB_UNSUPPORTED", "đường API chưa nối công cụ web");
    content.push({ type: "text", text: call.prompt });
    const body: Record<string, unknown> = { model: call.model, max_tokens: MAX_TOKENS, messages: [{ role: "user", content }] };
    if (call.jsonSchema !== null) body.output_config = { format: { type: "json_schema", schema: call.jsonSchema } };
    const base = (this.#env.ANTHROPIC_BASE_URL ?? "").replace(/\/+$/, "") || DEFAULT_BASE_URL;
    let response: Response;
    try {
      response = await this.#fetch(`${base}/v1/messages`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(call.timeoutMs),
      });
    } catch (error) {
      const timedOut = error instanceof Error && error.name === "TimeoutError";
      return fail(timedOut ? "AGENTS_TIMEOUT" : "AGENTS_API_NETWORK", timedOut ? "hết giờ chờ API" : "không gọi được API");
    }
    if (response.status === 429) {
      return fail("AGENTS_QUOTA", "API trả 429 (hạn ngạch hoặc tốc độ)", { outcome: "quota", limitHits: 1 });
    }
    if (!response.ok) return fail("AGENTS_API_HTTP", `API trả http ${response.status}`);
    const json: unknown = await response.json().catch(() => null);
    if (!isRecord(json)) return fail("AGENTS_API_BAD_BODY", "phản hồi API không phải JSON");
    const blocks = Array.isArray(json.content) ? json.content : [];
    const text = blocks
      .filter((b): b is Record<string, unknown> => isRecord(b) && b.type === "text" && typeof b.text === "string")
      .map((b) => String(b.text))
      .join("");
    const u = isRecord(json.usage) ? json.usage : null;
    const n = (v: unknown): number => (typeof v === "number" ? v : 0);
    const usage = u === null ? null : { inputTokens: n(u.input_tokens) + n(u.cache_creation_input_tokens) + n(u.cache_read_input_tokens), outputTokens: n(u.output_tokens) };
    const ok = { outcome: "completed" as const, text, usage, limitHits: 0, usedRoute: "api" as const, errorCode: null, errorMessage: null, durationMs: Date.now() - started };
    if (json.stop_reason === "max_tokens") return { ...ok, outcome: "truncated", errorCode: "AGENTS_TRUNCATED", errorMessage: "phản hồi bị cắt do hết token đầu ra" };
    if (json.stop_reason === "refusal") return { ...ok, outcome: "refused", errorCode: "AGENTS_REFUSED", errorMessage: "model từ chối trả lời" };
    return ok;
  }
}
