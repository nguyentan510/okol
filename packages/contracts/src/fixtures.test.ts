// Toàn bộ fixtures/demo phải qua kiểm hợp đồng, kiểm chéo và kiểm file nhị phân.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import {
  BoardSegmentSchema,
  EncodeProfileSchema,
  LockSchema,
  ProjectBriefSchema,
  SAMPLE_RATE,
  SAMPLES_PER_FRAME,
  ScriptSchema,
  SegmentSpecSchema,
  TimelineSchema,
  checkProject,
  getContract,
  type ProjectArtifacts,
} from "./index.ts";
import { DEMO_DIR, demo } from "./test-samples.ts";

const MAX_BINARY_BYTES = 500 * 1024;

function loadProject(): ProjectArtifacts {
  const timeline = TimelineSchema.parse(demo("timeline.json"));
  return {
    brief: ProjectBriefSchema.parse(demo("brief.json")),
    script: ScriptSchema.parse(demo("script.json")),
    segments: timeline.segments.map((segment) => SegmentSpecSchema.parse(demo(`segments/${segment.id}.json`))),
    boards: timeline.segments.map((segment) => BoardSegmentSchema.parse(demo(`board/${segment.id}.json`))),
    timeline,
    lock: LockSchema.parse(demo("project.lock.json")),
  };
}

function listFiles(dir: string, prefix = ""): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? listFiles(path.join(dir, entry.name), `${prefix}${entry.name}/`)
      : [`${prefix}${entry.name}`],
  );
}

interface WavInfo {
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
  samples: number;
}

function readWav(file: string): WavInfo {
  const buffer = readFileSync(file);
  assert.equal(buffer.toString("ascii", 0, 4), "RIFF", file);
  assert.equal(buffer.toString("ascii", 8, 12), "WAVE", file);
  let offset = 12;
  let format: Omit<WavInfo, "samples"> | null = null;
  while (offset + 8 <= buffer.length) {
    const id = buffer.toString("ascii", offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const body = offset + 8;
    if (id === "fmt ") {
      format = {
        channels: buffer.readUInt16LE(body + 2),
        sampleRate: buffer.readUInt32LE(body + 4),
        bitsPerSample: buffer.readUInt16LE(body + 14),
      };
    } else if (id === "data") {
      assert.ok(format !== null, `${file}: chunk data đứng trước fmt`);
      return { ...format, samples: size / (format.channels * (format.bitsPerSample / 8)) };
    }
    offset = body + size + (size % 2);
  }
  throw new Error(`${file}: không có chunk data`);
}

interface Mp4VideoInfo {
  timescale: number;
  duration: number;
  samples: number;
  width: number;
  height: number;
}

// Đọc đúng các box cần để đếm khung, không cần ffprobe: mdhd, stsz, tkhd.
function readMp4Video(file: string): Mp4VideoInfo {
  const buffer = readFileSync(file);
  const containers = new Set(["moov", "trak", "mdia", "minf", "stbl"]);
  const found: Partial<Mp4VideoInfo> = {};
  const walk = (start: number, end: number): void => {
    let offset = start;
    while (offset + 8 <= end) {
      const size = buffer.readUInt32BE(offset);
      const type = buffer.toString("ascii", offset + 4, offset + 8);
      if (size < 8) throw new Error(`${file}: box ${type} có kích thước ${size}`);
      const body = offset + 8;
      if (containers.has(type)) walk(body, offset + size);
      if (type === "mdhd") {
        const version = buffer.readUInt8(body);
        found.timescale = buffer.readUInt32BE(body + (version === 1 ? 20 : 12));
        found.duration =
          version === 1 ? Number(buffer.readBigUInt64BE(body + 24)) : buffer.readUInt32BE(body + 16);
      } else if (type === "stsz") {
        found.samples = buffer.readUInt32BE(body + 8);
      } else if (type === "tkhd") {
        found.width = buffer.readUInt32BE(offset + size - 8) >>> 16;
        found.height = buffer.readUInt32BE(offset + size - 4) >>> 16;
      }
      offset += size;
    }
  };
  walk(0, buffer.length);
  for (const key of ["timescale", "duration", "samples", "width", "height"] as const) {
    assert.ok(found[key] !== undefined, `${file}: thiếu ${key}`);
  }
  return found as Mp4VideoInfo;
}

test("fixtures/demo: mọi file JSON qua hợp đồng của nó", () => {
  const lock = LockSchema.parse(demo("project.lock.json"));
  for (const artifact of lock.artifacts) {
    if (artifact.contract === null) continue;
    const contract = getContract(artifact.contract.name);
    assert.equal(artifact.contract.version, contract.version, artifact.path);
    const result = contract.schema.safeParse(demo(artifact.path));
    assert.ok(result.success, `${artifact.path}: ${JSON.stringify(result.error?.issues)}`);
  }
  EncodeProfileSchema.parse(demo("encode-profile.json"));
});

test("fixtures/demo: kiểm chéo giữa các tạo tác sạch", () => {
  assert.deepEqual(checkProject(loadProject()), []);
});

test("fixtures/demo: mọi phân đoạn có file mã cảnh export const Scene, không còn cảnh mẫu", () => {
  for (const segment of loadProject().segments) {
    for (const scene of segment.scenes) {
      assert.equal(scene.kind, "code", scene.id);
      assert.ok(scene.entry !== null, scene.id);
      const source = readFileSync(path.join(DEMO_DIR, scene.entry), "utf8");
      assert.match(source, /export const Scene\b/, `${scene.entry} thiếu export const Scene`);
      const imports = [...source.matchAll(/from\s+"([^"]+)"/g)].map((match) => match[1]);
      for (const name of imports) assert.ok(["@okol/kit", "react", "remotion"].includes(name!), `${scene.entry} import ${name}`);
    }
  }
});

test("fixtures/demo: timeline.json và WAV đúng là đầu ra của buildVoice (generate.sh)", () => {
  // Số khung của lát cắt: 53+39, 43, 29+53+48 (đầu ra của FakeToneProvider qua buildVoice).
  const { timeline } = loadProject();
  assert.deepEqual(timeline.segments.map((segment) => segment.durationFrames), [92, 43, 130]);
  assert.equal(timeline.durationFrames, 265);
});

test("fixtures/demo: hai chương, mỗi chương vài beat; 3 phân đoạn có handoff khớp", () => {
  const project = loadProject();
  assert.equal(project.script.chapters.length, 2);
  for (const chapter of project.script.chapters) assert.ok(chapter.beats.length >= 2, chapter.id);
  assert.equal(project.segments.length, 3);
  const handoffs = project.segments.filter((segment) => segment.handoffOut !== null);
  assert.equal(handoffs.length, 2);
});

test("fixtures/demo: mọi file trong thư mục đều được biết tới, file nhị phân dưới 500 KB", () => {
  const project = loadProject();
  const known = new Set([
    "generate.sh",
    "encode-profile.json",
    "project.lock.json",
    "media/testsrc.mp4",
    ...project.lock.artifacts.map((artifact) => artifact.path),
  ]);
  const files = listFiles(DEMO_DIR);
  assert.deepEqual(files.filter((file) => !known.has(file)), []);
  for (const file of known) assert.ok(existsSync(path.join(DEMO_DIR, file)), `thiếu ${file}`);
  for (const file of files.filter((name) => /\.(?:wav|mp4)$/.test(name))) {
    const size = statSync(path.join(DEMO_DIR, file)).size;
    assert.ok(size < MAX_BINARY_BYTES, `${file}: ${size} byte`);
  }
});

test("fixtures/demo: mọi take là WAV 48 kHz, số mẫu đúng bội 1.600 và khớp timeline", () => {
  const { timeline } = loadProject();
  for (const take of timeline.segments.flatMap((segment) => segment.takes)) {
    const wav = readWav(path.join(DEMO_DIR, take.file));
    assert.equal(wav.sampleRate, SAMPLE_RATE, take.file);
    assert.equal(wav.channels, 1, take.file);
    assert.equal(wav.bitsPerSample, 16, take.file);
    assert.equal(wav.samples % SAMPLES_PER_FRAME, 0, take.file);
    assert.equal(wav.samples, take.samples, take.file);
    assert.equal(wav.samples, take.durationFrames * SAMPLES_PER_FRAME, take.file);
  }
});

test("fixtures/demo: clip testsrc có 90 khung 1920×1080 ở 30 khung/giây", () => {
  const clip = readMp4Video(path.join(DEMO_DIR, "media/testsrc.mp4"));
  assert.equal(clip.samples, 90);
  assert.equal(clip.width, 1920);
  assert.equal(clip.height, 1080);
  assert.equal((clip.duration * 30) / clip.timescale, 90);
});

test("fixtures/demo: vân tay giữ chỗ trong file khoá khớp nội dung file", () => {
  const { lock } = loadProject();
  for (const artifact of lock.artifacts) {
    const hash = createHash("sha256").update(readFileSync(path.join(DEMO_DIR, artifact.path))).digest("hex");
    assert.equal(artifact.fingerprint, hash, `${artifact.path}: chạy lại fixtures/demo/generate.sh`);
  }
  const approved = lock.gates.flatMap((gate) => gate.approved);
  for (const approval of approved) {
    const artifact = lock.artifacts.find((candidate) => candidate.path === approval.path);
    assert.equal(approval.fingerprint, artifact?.fingerprint, approval.path);
  }
});

test("fixtures/demo: tài sản mà phân đoạn dùng có trong art/", () => {
  for (const segment of loadProject().segments) {
    for (const asset of segment.assets) assert.ok(existsSync(path.join(DEMO_DIR, asset)), asset);
  }
});

test("kiểm chéo bắt handoff lệch, nhóm giọng bị cắt, beat thiếu phân đoạn, dự án lệch", () => {
  const handoff = loadProject();
  const second = handoff.segments[1];
  assert.ok(second?.handoffIn);
  second.handoffIn.pose = "ly-nghieng";
  assert.ok(checkProject(handoff).some((issue) => issue.code === "CONTRACTS_HANDOFF"));

  const firstIn = loadProject();
  firstIn.segments[0]!.handoffIn = { pose: "ly-giua-khung" };
  assert.ok(checkProject(firstIn).some((issue) => issue.code === "CONTRACTS_HANDOFF"));

  const split = loadProject();
  const c1Beats = split.script.chapters[0]!.beats;
  c1Beats[2]!.voiceGroup = "c1.g01";
  assert.ok(checkProject(split).some((issue) => issue.code === "CONTRACTS_VOICE_GROUP_SPLIT"));

  const coverage = loadProject();
  coverage.segments[2]!.beats.pop();
  const codes = checkProject(coverage).map((issue) => issue.code);
  assert.ok(codes.includes("CONTRACTS_SEGMENT_COVERAGE"));
  assert.ok(codes.includes("CONTRACTS_TIMELINE_BEAT"));

  const project = loadProject();
  project.timeline.project = "v9";
  assert.ok(checkProject(project).some((issue) => issue.code === "CONTRACTS_PROJECT_MISMATCH"));
});
