import { z } from "zod";
import { defineContract } from "./contract.ts";
import { ContractRefSchema } from "./envelope.ts";
import { ProjectIdSchema, Sha256Schema } from "./ids.ts";

// Đường dẫn tương đối trong thư mục dự án, ví dụ "script.json", "segments/c1.s01.json".
const ProjectPathSchema = z
  .string()
  .regex(/^(?!\/)(?!.*(?:^|\/)\.\.?(?:\/|$))[a-z0-9][a-z0-9./_-]*$/);

export const LockArtifactSchema = z.strictObject({
  path: ProjectPathSchema,
  // null với tạo tác không có hợp đồng (âm thanh, SVG).
  contract: ContractRefSchema.nullable(),
  fingerprint: Sha256Schema,
});

export const LockApprovalSchema = z.strictObject({
  path: ProjectPathSchema,
  fingerprint: Sha256Schema,
});

export const LockGateSchema = z.strictObject({
  // Ba cổng của một video: 1 góc kể, 2 kịch bản, 3 video.
  gate: z.int().min(1).max(3),
  approved: z.array(LockApprovalSchema),
});

// File khoá project.lock.json: chỉ mã ghi.
export const LockSchema = z
  .strictObject({
    project: ProjectIdSchema,
    artifacts: z.array(LockArtifactSchema),
    gates: z.array(LockGateSchema),
  })
  .superRefine((lock, ctx) => {
    const paths = new Set<string>();
    lock.artifacts.forEach((artifact, i) => {
      if (paths.has(artifact.path)) {
        ctx.addIssue({
          code: "custom",
          path: ["artifacts", i, "path"],
          message: `CONTRACTS_DUPLICATE_ID: ${artifact.path} bị trùng`,
        });
      }
      paths.add(artifact.path);
    });
    const gates = new Set<number>();
    lock.gates.forEach((gate, gi) => {
      if (gates.has(gate.gate)) {
        ctx.addIssue({ code: "custom", path: ["gates", gi, "gate"], message: `CONTRACTS_DUPLICATE_ID: cổng ${gate.gate} bị trùng` });
      }
      gates.add(gate.gate);
      gate.approved.forEach((approval, ai) => {
        if (!paths.has(approval.path)) {
          ctx.addIssue({
            code: "custom",
            path: ["gates", gi, "approved", ai, "path"],
            message: `CONTRACTS_UNKNOWN_REF: ${approval.path} không có trong artifacts`,
          });
        }
      });
    });
  });

export type LockArtifact = z.infer<typeof LockArtifactSchema>;
export type LockApproval = z.infer<typeof LockApprovalSchema>;
export type LockGate = z.infer<typeof LockGateSchema>;
export type Lock = z.infer<typeof LockSchema>;

export const LockContract = defineContract({
  name: "lock",
  version: "1.0",
  writer: "code",
  artifact: false,
  schema: LockSchema,
});
