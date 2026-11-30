import { z } from "zod";
import { defineContract } from "./contract.ts";
import { EnvelopeStatusSchema, RouteSchema } from "./enums.ts";
import { ContractRefSchema } from "./envelope.ts";
import { DateTimeSchema, KebabIdSchema, ProjectIdSchema, RunIdSchema, TicketIdSchema } from "./ids.ts";

// Một dòng của sổ (JSONL chỉ ghi thêm): một lời gọi model.
export const LedgerEntrySchema = z
  .strictObject({
    ticket: TicketIdSchema,
    project: ProjectIdSchema,
    runId: RunIdSchema,
    contract: ContractRefSchema,
    route: RouteSchema,
    provider: KebabIdSchema,
    model: z.string().min(1),
    status: EnvelopeStatusSchema,
    // Số vòng: số lần gọi lại trong cùng phiếu, tính cả lần đầu.
    attempts: z.int().min(1),
    inputTokens: z.int().min(0).nullable(),
    outputTokens: z.int().min(0).nullable(),
    startedAt: DateTimeSchema,
    finishedAt: DateTimeSchema,
  })
  .superRefine((entry, ctx) => {
    if (Date.parse(entry.finishedAt) < Date.parse(entry.startedAt)) {
      ctx.addIssue({
        code: "custom",
        path: ["finishedAt"],
        message: "CONTRACTS_LEDGER_TIME: finishedAt trước startedAt",
      });
    }
  });

export type LedgerEntry = z.infer<typeof LedgerEntrySchema>;

export const LedgerEntryContract = defineContract({
  name: "ledger.entry",
  version: "1.0",
  writer: "code",
  artifact: false,
  schema: LedgerEntrySchema,
});
