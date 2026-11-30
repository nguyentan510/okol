import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  EncodeProfileContract,
  ProjectBriefContract,
  ScriptContract,
  SegmentSpecContract,
  TimelineContract,
  type EncodeProfile,
  type ProjectBrief,
  type Script,
  type SegmentSpec,
  type Timeline,
} from "@okol/contracts";
import { readArtifact } from "./artifact-io.ts";
import { sha256Hex, StoreError } from "./canonical.ts";

export interface ProjectInputs {
  dir: string;
  brief: ProjectBrief;
  script: Script;
  timeline: Timeline;
  // Theo thứ tự trong timeline, cũng là thứ tự trong phim.
  segments: SegmentSpec[];
}

export function loadProjectInputs(dir: string): ProjectInputs {
  const root = path.resolve(dir);
  const timeline = readArtifact<Timeline>(path.join(root, "timeline.json"), TimelineContract);
  return {
    dir: root,
    brief: readArtifact<ProjectBrief>(path.join(root, "brief.json"), ProjectBriefContract),
    script: readArtifact<Script>(path.join(root, "script.json"), ScriptContract),
    timeline,
    segments: timeline.segments.map((segment) =>
      readArtifact<SegmentSpec>(path.join(root, "segments", `${segment.id}.json`), SegmentSpecContract),
    ),
  };
}

export function loadEncodeProfile(file: string): EncodeProfile {
  return readArtifact<EncodeProfile>(file, EncodeProfileContract);
}

// Hash của file theo byte thô, cùng cách fixtures/demo/project.lock.json đã dùng.
export function hashProjectFile(dir: string, relative: string): string {
  const file = path.join(dir, relative);
  if (!existsSync(file)) throw new StoreError("STORE_MISSING_INPUT", `thiếu file ${relative}`);
  return sha256Hex(readFileSync(file));
}
