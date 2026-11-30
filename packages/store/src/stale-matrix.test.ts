// Ma trận cũ: đổi từng loại đầu vào trên bản sao của fixtures/demo, khẳng định đúng tập
// phân đoạn (và tạo tác) bị đánh dấu cũ. Chạy riêng: pnpm --filter @okol/store test:stale-matrix
import assert from "node:assert/strict";
import { appendFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, test } from "node:test";
import { SAMPLES_PER_FRAME } from "@okol/contracts";
import { computeStale, readLock, type LockContext } from "./lock.ts";
import { createTestProject, lockBaseline, SEGMENT_IDS, withProfileVersion, type TestProject } from "./test-project.ts";

const ALL_CLIPS = SEGMENT_IDS.map((id) => `clips/${id}.mp4`);

// Sửa lời một beat: đổi chữ trong script, kéo dài take (nếu extraFrames > 0), dời mọi thứ phía sau
// trong timeline, thay file âm thanh của take. Đây là hệ quả thật của việc đọc lại một câu.
function editBeat(project: TestProject, beatId: string, text: string, extraFrames: number): string[] {
  const touched = ["script.json"];
  project.editJson("script.json", (script) => {
    const beat = script.chapters.flatMap((chapter: any) => chapter.beats).find((b: any) => b.id === beatId);
    beat.text = text;
  });
  if (extraFrames === 0) return touched;
  touched.push("timeline.json");
  project.editJson("timeline.json", (timeline) => {
    let shift = false;
    for (const segment of timeline.segments) {
      if (shift) segment.startFrame += extraFrames;
      const take = segment.takes.find((t: any) => t.beatId === beatId);
      if (take === undefined) continue;
      shift = true;
      segment.durationFrames += extraFrames;
      const after = take.startFrame + take.durationFrames;
      take.durationFrames += extraFrames;
      take.samples += extraFrames * SAMPLES_PER_FRAME;
      for (const other of segment.takes) if (other.startFrame >= after) other.startFrame += extraFrames;
      for (const cue of segment.cues) if (cue.frame >= after) cue.frame += extraFrames;
      for (const cue of segment.cues) if (cue.beatId === beatId && cue.wordIndex > 0) cue.frame += Math.floor(extraFrames / 2);
      touched.push(take.file);
      appendFileSync(path.join(project.dir, take.file), Buffer.from([0, 0]));
    }
    timeline.durationFrames += extraFrames;
  });
  return touched;
}

interface Row {
  name: string;
  // Trả về tạo tác dữ liệu (không phải clip) bị đổi; ctx thay thế nếu đổi hồ sơ dựng hoặc Docker.
  change: (project: TestProject) => { artifacts?: string[]; context?: LockContext };
  segments: readonly string[];
}

const ROWS: Row[] = [
  {
    name: "lời một beat ở giữa phân đoạn (c2.b02), take dài thêm: chỉ c2.s01",
    change: (p) => ({ artifacts: editBeat(p, "c2.b02", "Một ly espresso cần khoảng 7 gam bột cà phê.", 15) }),
    segments: ["c2.s01"],
  },
  {
    name: "lời một beat của phân đoạn có phân đoạn sau (c1.b02), take dài thêm: chỉ c1.s01",
    change: (p) => ({ artifacts: editBeat(p, "c1.b02", "Hạt được rang kỹ ở khoảng 200 độ.", 15) }),
    segments: ["c1.s01"],
  },
  {
    name: "lời một beat chỉ đổi chữ, không đổi thời lượng (c1.b01): chỉ c1.s01",
    change: (p) => ({ artifacts: editBeat(p, "c1.b01", "Mỗi sáng, một ly cà phê bắt đầu từ một hạt nhỏ.", 0) }),
    segments: ["c1.s01"],
  },
  {
    name: "tài sản dùng chung (art/ly-ca-phe.svg): cả ba phân đoạn",
    change: (p) => {
      appendFileSync(path.join(p.dir, "art/ly-ca-phe.svg"), "<!-- đổi -->\n");
      return { artifacts: ["art/ly-ca-phe.svg"] };
    },
    segments: SEGMENT_IDS,
  },
  {
    name: "tài sản riêng (art/hat.svg): chỉ c2.s01",
    change: (p) => {
      appendFileSync(path.join(p.dir, "art/hat.svg"), "<!-- đổi -->\n");
      return { artifacts: ["art/hat.svg"] };
    },
    segments: ["c2.s01"],
  },
  {
    name: "file mã cảnh dùng chung (shared/theme.tsx, hai phân đoạn import): c1.s01 và c2.s01, không phải c1.s02 (cảnh mẫu)",
    change: (p) => {
      p.write("scenes/shared/theme.tsx", 'export const THEME = { ink: "#333" };\n');
      return {};
    },
    segments: ["c1.s01", "c2.s01"],
  },
  {
    name: "file mã được kéo vào gián tiếp (shared/deep.ts qua ease.tsx): chỉ c1.s01",
    change: (p) => {
      p.write("scenes/shared/deep.ts", "export const deep = (t: number) => t * t * t;\n");
      return {};
    },
    segments: ["c1.s01"],
  },
  {
    name: "file mã chỉ một phân đoạn dùng (c2.s01/local.ts): chỉ c2.s01",
    change: (p) => {
      p.write("scenes/c2.s01/local.ts", "export const LOCAL = 2;\n");
      return {};
    },
    segments: ["c2.s01"],
  },
  {
    name: "file mã không phân đoạn nào import (scenes/unused.tsx): không phân đoạn nào",
    change: (p) => {
      p.write("scenes/unused.tsx", "export const UNUSED = 1;\n");
      return {};
    },
    segments: [],
  },
  {
    name: "props của cảnh mẫu trong đặc tả (c1.s02): chỉ c1.s02",
    change: (p) => {
      p.editJson("segments/c1.s02.json", (spec) => {
        spec.scenes[0].template.props[0].value = 4;
      });
      return { artifacts: ["segments/c1.s02.json"] };
    },
    segments: ["c1.s02"],
  },
  {
    name: "frames của một cảnh trong đặc tả (c1.s01, dời ranh giới cảnh, tổng không đổi): chỉ c1.s01",
    change: (p) => {
      p.editJson("segments/c1.s01.json", (spec) => {
        spec.scenes[0].frames -= 1;
        spec.scenes[1].frames += 1;
      });
      return { artifacts: ["segments/c1.s01.json"] };
    },
    segments: ["c1.s01"],
  },
  {
    name: "tư thế handoff giữa c1.s02 và c2.s01, đổi nhất quán ở cả hai đặc tả: c1.s02 và c2.s01",
    change: (p) => {
      p.editJson("segments/c1.s02.json", (spec) => {
        spec.handoffOut.pose = "ly-nghieng";
      });
      p.editJson("segments/c2.s01.json", (spec) => {
        spec.handoffIn.pose = "ly-nghieng";
      });
      return { artifacts: ["segments/c1.s02.json", "segments/c2.s01.json"] };
    },
    segments: ["c1.s02", "c2.s01"],
  },
  {
    name: "tư thế handoff chỉ đổi ở một phía (c2.s01.handoffIn): phía kề c1.s02 vẫn cũ theo",
    change: (p) => {
      p.editJson("segments/c2.s01.json", (spec) => {
        spec.handoffIn.pose = "ly-lech";
      });
      return { artifacts: ["segments/c2.s01.json"] };
    },
    segments: ["c1.s02", "c2.s01"],
  },
  {
    name: "phiên bản EncodeProfile: mọi clip",
    change: (p) => ({ context: { ...p.context, encodeProfile: withProfileVersion(p.context.encodeProfile, p.context.encodeProfile.profileVersion + 1) } }),
    segments: SEGMENT_IDS,
  },
  {
    name: "digest ảnh Docker: mọi clip",
    change: (p) => ({ context: { ...p.context, dockerDigest: "f".repeat(64) } }),
    segments: SEGMENT_IDS,
  },
  {
    name: "token bible đã phân giải của c2.s01: chỉ c2.s01",
    change: (p) => ({
      context: {
        ...p.context,
        bibleTokens: (id) => (id === "c2.s01" ? [{ id: "ink", value: "#111" }] : []),
      },
    }),
    segments: ["c2.s01"],
  },
  {
    name: "digest của gói ngoài @okol/kit (chỉ c1.s01 import kit): chỉ c1.s01",
    change: (p) => ({ context: { ...p.context, packageDigests: { "@okol/kit": "a".repeat(64) } } }),
    segments: ["c1.s01"],
  },
];

describe("ma trận cũ", () => {
  let project: TestProject;
  beforeEach(() => {
    project = createTestProject();
    lockBaseline(project);
  });
  afterEach(() => project.cleanup());

  test("trạng thái gốc: không gì cũ, không gì chưa khoá", () => {
    const report = computeStale(project.dir, readLock(project.dir), project.context);
    assert.deepEqual(report, { artifacts: [], segments: [], unlocked: [] });
  });

  for (const row of ROWS) {
    test(row.name, () => {
      const lock = readLock(project.dir);
      const changed = row.change(project);
      const report = computeStale(project.dir, lock, changed.context ?? project.context);
      assert.deepEqual(report.segments, [...row.segments].sort(), "tập phân đoạn cũ");
      const expectedArtifacts = [
        ...(changed.artifacts ?? []),
        ...row.segments.map((id) => `clips/${id}.mp4`),
      ].sort();
      assert.deepEqual(
        report.artifacts.map((artifact) => artifact.path),
        expectedArtifacts,
        "tập tạo tác cũ",
      );
      assert.deepEqual(report.unlocked, []);
    });
  }

  test("sửa lời beat không dời mốc lời của phân đoạn sau (điều kiện của quy tắc khung)", () => {
    const before = JSON.parse(project.read("timeline.json"));
    editBeat(project, "c1.b02", "Hạt được rang kỹ ở khoảng 200 độ.", 15);
    const after = JSON.parse(project.read("timeline.json"));
    // startFrame của phân đoạn sau dời (tính từ đầu phim) nhưng mốc lời tính từ đầu phân đoạn thì không.
    assert.equal(after.segments[1].startFrame, before.segments[1].startFrame + 15);
    assert.deepEqual(after.segments[1].cues, before.segments[1].cues);
    assert.deepEqual(after.segments[2].cues, before.segments[2].cues);
    const report = computeStale(project.dir, readLock(project.dir), project.context);
    assert.deepEqual(report.segments, ["c1.s01"]);
  });

  test("xoá một tài sản: phân đoạn dùng nó cũ vì thiếu đầu vào, các phân đoạn khác không", () => {
    project.write("art/hat.svg", "");
    // file rỗng vẫn là file: đổi nội dung
    let report = computeStale(project.dir, readLock(project.dir), project.context);
    assert.deepEqual(report.segments, ["c2.s01"]);
    // xoá hẳn
    project.cleanup();
    project = createTestProject();
    lockBaseline(project);
    const lock = readLock(project.dir);
    project.editJson("segments/c2.s01.json", (spec) => {
      spec.assets = ["art/ly-ca-phe.svg"];
    });
    report = computeStale(project.dir, lock, project.context);
    assert.deepEqual(report.segments, ["c2.s01"]);
    assert.ok(report.artifacts.some((a) => a.path === "art/hat.svg" && a.reason === "removed"));
  });
});
