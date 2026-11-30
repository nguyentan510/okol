import type { z } from "zod";

// Ai viết tạo tác theo hợp đồng này. Trường vân tay không được nằm trong hợp đồng do tác nhân viết.
export type ContractWriter = "agent" | "code" | "owner";

export interface Contract<S extends z.ZodType = z.ZodType> {
  readonly name: string;
  readonly version: string;
  readonly writer: ContractWriter;
  // Tạo tác của dự án video: thời gian chỉ được tính bằng khung.
  readonly artifact: boolean;
  readonly schema: S;
}

export function defineContract<S extends z.ZodType>(contract: Contract<S>): Contract<S> {
  return Object.freeze({ ...contract });
}
