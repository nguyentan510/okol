import { z } from "zod";
import { defineContract } from "./contract.ts";
import { CapabilitySchema, EnvelopeStatusSchema, RouteSchema } from "./enums.ts";
import {
  ContractNameSchema,
  ContractVersionSchema,
  DateTimeSchema,
  ErrorCodeSchema,
  KebabIdSchema,
  ProjectIdSchema,
  RunIdSchema,
  Sha256Schema,
  TicketIdSchema,
} from "./ids.ts";

export const ContractRefSchema = z.strictObject({
  name: ContractNameSchema,
  version: ContractVersionSchema,
});

export const EnvelopeErrorSchema = z.strictObject({
  code: ErrorCodeSchema,
  message: z.string().min(1),
  // Đường dẫn JSON Pointer tới chỗ hỏng trong phản hồi; null với lỗi hạ tầng.
  path: z.string().nullable(),
});

export const EnvelopeRequestSchema = z.strictObject({
  ticket: TicketIdSchema,
  project: ProjectIdSchema,
  runId: RunIdSchema,
  parentTicket: TicketIdSchema.nullable(),
  contract: ContractRefSchema,
  // Vai trong sản phẩm, theo GLOSSARY: researcher, chief-editor, director...
  role: KebabIdSchema,
  route: RouteSchema,
  provider: KebabIdSchema,
  model: z.string().min(1),
  capabilities: z.array(CapabilitySchema).min(1),
  // Hash của hợp đồng, phiên bản hợp đồng và vân tay đầu vào; cũng là khoá bộ nhớ đệm của lời gọi.
  idempotencyKey: Sha256Schema,
  promptPath: z.string().regex(/^packages\/agents\/prompts\/[a-z0-9-]+\.[a-z]+(?:\.[a-z]+)?\.md$/),
  promptHash: Sha256Schema,
  // Đầu vào đã chuẩn hoá, dạng chuỗi JSON; nguyên văn lưu cạnh sổ.
  input: z.string(),
  createdAt: DateTimeSchema,
});

export const EnvelopeUsageSchema = z.strictObject({
  inputTokens: z.int().min(0),
  outputTokens: z.int().min(0),
});

export const EnvelopeResponseSchema = z
  .strictObject({
    ticket: TicketIdSchema,
    status: EnvelopeStatusSchema,
    contract: ContractRefSchema,
    route: RouteSchema,
    provider: KebabIdSchema,
    model: z.string().min(1),
    // Phản hồi đã chuẩn hoá, dạng chuỗi JSON; null khi không có phản hồi dùng được.
    output: z.string().nullable(),
    outputFingerprint: Sha256Schema.nullable(),
    errors: z.array(EnvelopeErrorSchema),
    usage: EnvelopeUsageSchema.nullable(),
    finishedAt: DateTimeSchema,
  })
  .superRefine((response, ctx) => {
    const issue = (path: string, message: string): void => {
      ctx.addIssue({ code: "custom", path: [path], message });
    };
    if (response.status === "ok") {
      if (response.output === null) issue("output", "CONTRACTS_ENVELOPE_STATUS: status ok phải có output");
      if (response.outputFingerprint === null) {
        issue("outputFingerprint", "CONTRACTS_ENVELOPE_STATUS: status ok phải có outputFingerprint");
      }
      if (response.errors.length > 0) issue("errors", "CONTRACTS_ENVELOPE_STATUS: status ok không có lỗi");
    } else if (response.errors.length === 0) {
      issue("errors", `CONTRACTS_ENVELOPE_STATUS: status ${response.status} phải có ít nhất một lỗi`);
    }
    if ((response.output === null) !== (response.outputFingerprint === null)) {
      issue("outputFingerprint", "CONTRACTS_ENVELOPE_STATUS: output và outputFingerprint cùng có hoặc cùng null");
    }
  });

export type ContractRef = z.infer<typeof ContractRefSchema>;
export type EnvelopeError = z.infer<typeof EnvelopeErrorSchema>;
export type EnvelopeRequest = z.infer<typeof EnvelopeRequestSchema>;
export type EnvelopeUsage = z.infer<typeof EnvelopeUsageSchema>;
export type EnvelopeResponse = z.infer<typeof EnvelopeResponseSchema>;

export const EnvelopeRequestContract = defineContract({
  name: "envelope.request",
  version: "1.0",
  writer: "code",
  artifact: false,
  schema: EnvelopeRequestSchema,
});

export const EnvelopeResponseContract = defineContract({
  name: "envelope.response",
  version: "1.0",
  writer: "code",
  artifact: false,
  schema: EnvelopeResponseSchema,
});
