// Kiểm chéo giữa các tạo tác của một dự án video: thứ mà từng hợp đồng riêng lẻ không thấy được.
import type { ProjectBrief } from "./brief.ts";
import type { Lock } from "./lock.ts";
import type { Script } from "./script.ts";
import type { SegmentSpec } from "./segment.ts";
import type { Timeline } from "./timeline.ts";

export interface ProjectArtifacts {
  brief: ProjectBrief;
  script: Script;
  // Theo thứ tự trong phim.
  segments: readonly SegmentSpec[];
  timeline: Timeline;
  lock: Lock;
}

export interface ProjectIssue {
  code: string;
  message: string;
}

export function checkProject(project: ProjectArtifacts): ProjectIssue[] {
  const issues: ProjectIssue[] = [];
  const report = (code: string, message: string): void => {
    issues.push({ code, message });
  };
  const projectId = project.brief.project;
  for (const [name, id] of [
    ["script.json", project.script.project],
    ["timeline.json", project.timeline.project],
    ["project.lock.json", project.lock.project],
  ] as const) {
    if (id !== projectId) report("CONTRACTS_PROJECT_MISMATCH", `${name} thuộc dự án ${id}, không phải ${projectId}`);
  }

  const scriptBeats = project.script.chapters.flatMap((chapter) => chapter.beats);
  const groupOfBeat = new Map(scriptBeats.map((beat) => [beat.id, beat.voiceGroup]));

  // Mỗi beat thuộc đúng một phân đoạn; phân đoạn nối nhau theo đúng thứ tự beat của kịch bản.
  const segmentBeats = project.segments.flatMap((segment) => segment.beats);
  const scriptOrder = scriptBeats.map((beat) => beat.id).join(",");
  if (segmentBeats.join(",") !== scriptOrder) {
    report(
      "CONTRACTS_SEGMENT_COVERAGE",
      `beat của các phân đoạn (${segmentBeats.join(",")}) phải là đúng các beat của kịch bản theo thứ tự (${scriptOrder})`,
    );
  }

  // Ranh giới phân đoạn trùng ranh giới nhóm giọng.
  const segmentOfGroup = new Map<string, string>();
  for (const segment of project.segments) {
    for (const beat of segment.beats) {
      const group = groupOfBeat.get(beat);
      if (group === undefined) continue;
      const owner = segmentOfGroup.get(group);
      if (owner !== undefined && owner !== segment.id) {
        report("CONTRACTS_VOICE_GROUP_SPLIT", `nhóm giọng ${group} bị cắt giữa ${owner} và ${segment.id}`);
      }
      segmentOfGroup.set(group, segment.id);
    }
  }

  // handoff: khung cuối phân đoạn trước và khung đầu phân đoạn sau chung một tư thế.
  project.segments.forEach((segment, i) => {
    const previous = project.segments[i - 1];
    if (previous === undefined) {
      if (segment.handoffIn !== null) report("CONTRACTS_HANDOFF", `${segment.id} là phân đoạn đầu, handoffIn phải là null`);
    } else if (previous.handoffOut === null || segment.handoffIn === null) {
      report("CONTRACTS_HANDOFF", `${previous.id} → ${segment.id} thiếu handoff`);
    } else if (previous.handoffOut.pose !== segment.handoffIn.pose) {
      report(
        "CONTRACTS_HANDOFF",
        `${previous.id} ra ở tư thế ${previous.handoffOut.pose} nhưng ${segment.id} vào ở ${segment.handoffIn.pose}`,
      );
    }
    if (i === project.segments.length - 1 && segment.handoffOut !== null) {
      report("CONTRACTS_HANDOFF", `${segment.id} là phân đoạn cuối, handoffOut phải là null`);
    }
  });

  // timeline có đúng các phân đoạn của đặc tả, cùng thứ tự; mọi take và mốc lời thuộc beat của phân đoạn đó.
  const specIds = project.segments.map((segment) => segment.id).join(",");
  const timelineIds = project.timeline.segments.map((segment) => segment.id).join(",");
  if (specIds !== timelineIds) {
    report("CONTRACTS_TIMELINE_SEGMENTS", `timeline có phân đoạn ${timelineIds}, đặc tả có ${specIds}`);
  }
  for (const segment of project.timeline.segments) {
    const spec = project.segments.find((candidate) => candidate.id === segment.id);
    if (spec === undefined) continue;
    const beats = new Set(spec.beats);
    for (const take of segment.takes) {
      if (!beats.has(take.beatId)) report("CONTRACTS_TIMELINE_BEAT", `take ${take.id} đọc beat ${take.beatId} ngoài ${segment.id}`);
      const group = groupOfBeat.get(take.beatId);
      if (group !== undefined && !take.id.startsWith(`${group}.`)) {
        report("CONTRACTS_TIMELINE_BEAT", `take ${take.id} không thuộc nhóm giọng ${group} của beat ${take.beatId}`);
      }
    }
    for (const beat of spec.beats) {
      if (!segment.takes.some((take) => take.beatId === beat)) {
        report("CONTRACTS_TIMELINE_BEAT", `beat ${beat} không có take trong ${segment.id}`);
      }
    }
  }
  return issues;
}
