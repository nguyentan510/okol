import { z } from "zod";
import { defineContract } from "./contract.ts";
import { FPS } from "./frames.ts";
import { KebabIdSchema } from "./ids.ts";

// Hồ sơ dựng: bộ tham số nén chung cho mọi clip. Đổi hồ sơ làm cũ mọi clip,
// nên chỉ đổi qua gói tuần tự và mỗi lần đổi tăng profileVersion.
export const EncodeProfileSchema = z.strictObject({
  id: KebabIdSchema,
  profileVersion: z.int().min(1),
  container: z.enum(["mp4"]),
  codec: z.enum(["h264"]),
  codecProfile: z.enum(["high", "main", "baseline"]),
  pixelFormat: z.enum(["yuv420p"]),
  colorSpace: z.enum(["bt709"]),
  colorRange: z.enum(["tv"]),
  width: z.literal(1920),
  height: z.literal(1080),
  fps: z.literal(FPS),
  crf: z.int().min(0).max(51),
  preset: z.enum(["ultrafast", "superfast", "veryfast", "faster", "fast", "medium", "slow", "slower", "veryslow"]),
  // Số khung B; 0 là tắt. Giá trị thật chờ câu hỏi 1 của K0.
  bFrames: z.int().min(0).max(16),
  gopFrames: z.int().min(1),
  // Clip không có track tiếng; tiếng ghép một lần cho cả phim.
  audio: z.literal(false),
});

export type EncodeProfile = z.infer<typeof EncodeProfileSchema>;

export const EncodeProfileContract = defineContract({
  name: "encode.profile",
  version: "1.0",
  writer: "code",
  artifact: false,
  schema: EncodeProfileSchema,
});
