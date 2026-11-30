// Tập đóng, theo docs/conventions.md mục 3. Thêm giá trị là thay đổi hợp đồng.
import { z } from "zod";

export const IntentSchema = z.enum(["intro", "process", "compare", "data", "emphasis"]);
export const SceneKindSchema = z.enum(["code", "graph", "template"]);
export const DeterminismSchema = z.enum(["exact", "relaxed"]);
export const RouteSchema = z.enum(["subscription", "api"]);
export const EnvelopeStatusSchema = z.enum([
  "ok",
  "invalid",
  "truncated",
  "refused",
  "quota",
  "error",
]);
export const CapabilitySchema = z.enum(["text", "schema", "image", "video", "audio", "web"]);
export const VerdictSchema = z.enum(["supported", "partly", "unsupported", "unverified"]);
// Mười một vùng của sân khấu. Bản sao của ZONES trong @okol/kit (kit phụ thuộc contracts, không đi ngược được);
// board.test.ts đọc zones.ts của kit để giữ hai danh sách trùng nhau.
export const ZoneSchema = z.enum([
  "top-left",
  "top",
  "top-right",
  "left",
  "center",
  "right",
  "bottom-left",
  "bottom",
  "bottom-right",
  "full",
  "caption",
]);
// Vai của một diễn viên trong một stage: tiêu điểm, bình thường, lùi xuống.
export const StageRoleSchema = z.enum(["focus", "normal", "dim"]);
// Năng lượng là số 1–5, không phải chuỗi.
export const EnergySchema = z.int().min(1).max(5);

export type Intent = z.infer<typeof IntentSchema>;
export type SceneKind = z.infer<typeof SceneKindSchema>;
export type Determinism = z.infer<typeof DeterminismSchema>;
export type Route = z.infer<typeof RouteSchema>;
export type EnvelopeStatus = z.infer<typeof EnvelopeStatusSchema>;
export type Zone = z.infer<typeof ZoneSchema>;
export type StageRole = z.infer<typeof StageRoleSchema>;
export type Capability = z.infer<typeof CapabilitySchema>;
export type Verdict = z.infer<typeof VerdictSchema>;
