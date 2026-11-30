import type { Capability, Route } from "@okol/contracts";

export interface Attachment {
  kind: "image" | "video" | "audio";
  path: string;
}

export interface TransportCall {
  model: string;
  prompt: string;
  // JSON Schema của đầu ra; null khi không ép schema.
  jsonSchema: Record<string, unknown> | null;
  attachments: readonly Attachment[];
  web: boolean;
  timeoutMs: number;
}

export type TransportOutcome = "completed" | "truncated" | "refused" | "quota" | "error";

export interface TransportResult {
  outcome: TransportOutcome;
  text: string | null;
  // Token đã xử lý (đầu vào gồm cả token đệm); null khi đường không báo.
  usage: { inputTokens: number; outputTokens: number } | null;
  // Số lần chạm giới hạn của gói trong lời gọi này.
  limitHits: number;
  // Đường mà lời gọi thật sự đã đi, theo bằng chứng của chính transport; null nếu không biết.
  usedRoute: Route | null;
  errorCode: string | null;
  errorMessage: string | null;
  durationMs: number;
}

// Cách tới một provider. Chỉ `adapter.ts` và `doctor.ts` biết tới giao diện này;
// phần còn lại của okol chỉ gọi `ask`.
export interface ProviderTransport {
  readonly provider: string;
  readonly route: Route;
  // Năng lực transport này không thể thử, kèm lý do. Doctor ghi `unknown`, không ghi `ok`.
  readonly untestable: Partial<Record<Capability, string>>;
  call(call: TransportCall): Promise<TransportResult>;
}
