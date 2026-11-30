// Kiểm chéo giữa các tạo tác của một dự án video: thứ mà từng hợp đồng riêng lẻ không thấy được.
import type { BoardSegment } from "./board.ts";
import type { ProjectBrief } from "./brief.ts";
import type { Lock } from "./lock.ts";
import type { Script } from "./script.ts";
import type { SegmentSpec } from "./segment.ts";
import type { Timeline } from "./timeline.ts";
import { normalizeLine, normalizeWord, splitWords } from "./text.ts";

export interface ProjectArtifacts {
  brief: ProjectBrief;
  script: Script;
  // Theo thứ tự trong phim.
  segments: readonly SegmentSpec[];
  // Bảng phác theo thứ tự trong phim; mỗi phân đoạn đúng một bảng.
  boards: readonly BoardSegment[];
  timeline: Timeline;
  lock: Lock;
}

// Dự án đang dựng dở: timeline (chưa dựng giọng) hoặc file khoá (chưa khoá) có thể chưa có (null).
// Các kiểm cần phần thiếu được bỏ qua, không báo hỏng.
export type PartialProjectArtifacts = Omit<ProjectArtifacts, "timeline" | "lock"> & { timeline: Timeline | null; lock: Lock | null };

export interface ProjectIssue {
  code: string;
  message: string;
}

export function checkProject(project: PartialProjectArtifacts): ProjectIssue[] {
  const issues: ProjectIssue[] = [];
  const report = (code: string, message: string): void => {
    issues.push({ code, message });
  };
  const projectId = project.brief.project;
  for (const [name, id] of [
    ["script.json", project.script.project],
    ["timeline.json", project.timeline?.project],
    ["project.lock.json", project.lock?.project],
  ] as const) {
    if (id !== undefined && id !== projectId) report("CONTRACTS_PROJECT_MISMATCH", `${name} thuộc dự án ${id}, không phải ${projectId}`);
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

  const timeline = project.timeline;
  if (timeline !== null) {
    // timeline có đúng các phân đoạn của đặc tả, cùng thứ tự; mọi take và mốc lời thuộc beat của phân đoạn đó.
    const specIds = project.segments.map((segment) => segment.id).join(",");
    const timelineIds = timeline.segments.map((segment) => segment.id).join(",");
    if (specIds !== timelineIds) {
      report("CONTRACTS_TIMELINE_SEGMENTS", `timeline có phân đoạn ${timelineIds}, đặc tả có ${specIds}`);
    }
    for (const segment of timeline.segments) {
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
    checkSceneFrames(project, timeline, report);
  }
  checkBoards(project, report);
  return issues;
}

type Report = (code: string, message: string) => void;

// Số khung các cảnh cộng đúng thời lượng phân đoạn trong timeline.
function checkSceneFrames(project: PartialProjectArtifacts, timeline: Timeline, report: Report): void {
  for (const spec of project.segments) {
    const segment = timeline.segments.find((candidate) => candidate.id === spec.id);
    if (segment === undefined) continue;
    const explicit = spec.scenes.flatMap((scene) => (scene.frames === null ? [] : [scene.frames]));
    if (explicit.length === 0) continue;
    const total = explicit.reduce((sum, n) => sum + n, 0);
    if (total !== segment.durationFrames) {
      report("CONTRACTS_SCENE_FRAMES", `${spec.id}: các cảnh cộng ${total} khung, timeline ghi ${segment.durationFrames}`);
    }
  }
}

// Kiểm bảng phác với đặc tả phân đoạn và kịch bản: thứ mà bảng phác một mình không thấy được.
function checkBoards(project: PartialProjectArtifacts, report: Report): void {
  const beats = new Map(project.script.chapters.flatMap((chapter) => chapter.beats).map((beat) => [beat.id, beat]));
  const boardIds = project.boards.map((board) => board.segment).join(",");
  const specIds = project.segments.map((spec) => spec.id).join(",");
  if (boardIds !== specIds) {
    report("CONTRACTS_BOARD_SEGMENTS", `bảng phác có phân đoạn ${boardIds}, đặc tả có ${specIds}`);
  }
  for (const board of project.boards) {
    const spec = project.segments.find((candidate) => candidate.id === board.segment);
    if (spec === undefined) continue;
    const stageBeats = board.stages.map((stage) => stage.beatId).join(",");
    if (stageBeats !== spec.beats.join(",")) {
      report("CONTRACTS_BOARD_COVERAGE", `bảng phác ${board.segment} có stage cho beat (${stageBeats}), đặc tả có (${spec.beats.join(",")})`);
    }
    if (board.tableau !== spec.tableau) {
      report("CONTRACTS_BOARD_TABLEAU", `hệ hình của bảng phác ${board.segment} khác của đặc tả`);
    }
    for (const key of ["handoffIn", "handoffOut"] as const) {
      if (board[key]?.pose !== spec[key]?.pose) {
        report("CONTRACTS_HANDOFF", `${board.segment}: ${key} của bảng phác (${board[key]?.pose ?? "null"}) khác đặc tả (${spec[key]?.pose ?? "null"})`);
      }
    }
    for (const text of board.designText) {
      const beat = beats.get(text.beatId);
      if (beat === undefined) continue;
      const line = normalizeLine(text.text);
      for (const [what, spoken] of [["lời đọc", beat.say ?? beat.text], ["phụ đề", beat.text]] as const) {
        if (line === normalizeLine(spoken)) {
          report("CONTRACTS_BOARD_TEXT_ECHO", `chữ thiết kế ${text.id} của ${board.segment} trùng nguyên câu ${what} của beat ${beat.id}`);
        }
      }
    }
    for (const binding of board.cueBindings) {
      const beat = beats.get(binding.beatId);
      if (beat === undefined || binding.text === null) continue;
      const phrase = splitWords(binding.text).map(normalizeWord);
      const words = splitWords(beat.text).map(normalizeWord);
      let hits = 0;
      for (let i = 0; i + phrase.length <= words.length; i += 1) {
        if (phrase.every((word, k) => words[i + k] === word)) hits += 1;
      }
      if (hits === 0) {
        report("CONTRACTS_BOARD_CUE_UNRESOLVED", `mốc gắn ${binding.id} của ${board.segment}: cụm "${binding.text}" không có trong phụ đề của ${beat.id}`);
      } else if (binding.occurrence === null && hits > 1) {
        report("CONTRACTS_BOARD_CUE_AMBIGUOUS", `mốc gắn ${binding.id} của ${board.segment}: cụm "${binding.text}" xuất hiện ${hits} lần, cần occurrence`);
      } else if (binding.occurrence !== null && binding.occurrence > hits) {
        report("CONTRACTS_BOARD_CUE_UNRESOLVED", `mốc gắn ${binding.id} của ${board.segment}: cụm "${binding.text}" chỉ xuất hiện ${hits} lần, không có lần thứ ${binding.occurrence}`);
      }
    }
  }
}
