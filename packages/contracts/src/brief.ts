import { z } from "zod";
import { defineContract } from "./contract.ts";
import { FrameCountSchema } from "./frames.ts";
import { ProjectIdSchema } from "./ids.ts";

// brief.json: ý định, người xem, thời lượng nhắm tới, tên hiển thị (docs/conventions.md mục 5.1).
export const ProjectBriefSchema = z.strictObject({
  project: ProjectIdSchema,
  title: z.string().min(1),
  intent: z.string().min(1),
  audience: z.string().min(1),
  targetDurationFrames: FrameCountSchema,
});

export type ProjectBrief = z.infer<typeof ProjectBriefSchema>;

export const ProjectBriefContract = defineContract({
  name: "project.brief",
  version: "1.0",
  writer: "agent",
  artifact: true,
  schema: ProjectBriefSchema,
});
