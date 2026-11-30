import assert from "node:assert/strict";
import { readFileSync, rmSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { ClipCache } from "@okol/store";
import { parseBoxes } from "@okol/verify";
import { buildSegmentClip } from "./build.ts";
import { ffprobe } from "./ffmpeg.ts";
import { assertClip } from "./profile.ts";
import { renderSegment, resolveConcurrency, resolveScenes, withTimeout } from "./segment.ts";
import type { RenderSegmentOptions } from "./segment.ts";
import { baseProfile, createRenderProject, DOCKERFILE, KIT_DIR, tempDir } from "./test-support.ts";
import type { RenderProject } from "./test-support.ts";

let project: RenderProject;
let work = "";
const profile = baseProfile();

before(() => {
  project = createRenderProject();
  work = tempDir("segment");
});

after(() => {
  project.cleanup();
  rmSync(work, { recursive: true, force: true });
});

test("resolveConcurrency không vượt số lõi và từ chối giá trị sai", () => {
  const cores = os.availableParallelism();
  assert.ok(resolveConcurrency() <= cores);
  assert.equal(resolveConcurrency(1), 1);
  assert.equal(resolveConcurrency(999), resolveConcurrency());
  assert.throws(() => resolveConcurrency(0), /RENDER_CONCURRENCY/);
  assert.throws(() => resolveConcurrency(1.5), /RENDER_CONCURRENCY/);
});

test("withTimeout biến việc treo thành lỗi RENDER_TIMEOUT", async () => {
  await assert.rejects(withTimeout(new Promise(() => undefined), 50, "việc treo"), /RENDER_TIMEOUT/);
  assert.equal(await withTimeout(Promise.resolve(7), 1000, "việc nhanh"), 7);
});

test("resolveScenes: cảnh không phải mã, thiếu file, nhiều cảnh không chia khung đều bị từ chối", () => {
  const spec = project.inputs.segments.find((s) => s.id === "c2.s01");
  const code = project.inputs.segments.find((s) => s.id === "c1.s02");
  assert.ok(code);
  // fixtures/demo không còn cảnh mẫu; dựng một đặc tả cảnh mẫu từ c1.s02 để giữ ca từ chối.
  const template = {
    ...code,
    scenes: [{ id: "c1.s02.sc1", kind: "template" as const, determinism: "exact" as const, entry: null, template: { id: "so-sanh-ba-cot", props: [{ id: "count", value: 3 }] }, frames: null }],
  };
  const multi = project.inputs.segments.find((s) => s.id === "c1.s01");
  assert.ok(spec && template && multi);
  assert.deepEqual(resolveScenes(project.dir, spec, 30).sceneFrames, [30]);
  assert.throws(() => resolveScenes(project.dir, template, 60), /RENDER_SCENE_KIND/);
  assert.throws(() => resolveScenes(project.dir, multi, 92), /RENDER_SCENE_MISSING/);
  // Tổng frames lệch timeline, hoặc nhiều cảnh mà một cảnh frames null: từ chối.
  const split = { ...spec, scenes: [{ ...spec.scenes[0]!, frames: 10 }, { ...spec.scenes[0]!, id: "c2.s01.sc2", frames: 20 }] };
  assert.deepEqual(resolveScenes(project.dir, split, 30).sceneFrames, [10, 20]);
  assert.throws(() => resolveScenes(project.dir, split, 31), /RENDER_SCENE_SPLIT/);
  assert.throws(() => resolveScenes(project.dir, { ...split, scenes: [{ ...split.scenes[0]!, frames: null }, split.scenes[1]!] }, 30), /RENDER_SCENE_SPLIT/);
  assert.throws(() => resolveScenes(project.dir, { ...spec, scenes: [{ ...spec.scenes[0]!, frames: 29 }] }, 30), /RENDER_SCENE_SPLIT/);
});

test("dựng thật một phân đoạn: ffprobe đúng số khung và hồ sơ, boxes.jsonl từ cảnh bọc withBoxProbe", { timeout: 280_000 }, async () => {
  const timeline = project.inputs.timeline.segments.find((s) => s.id === "c2.s01");
  const spec = project.inputs.segments.find((s) => s.id === "c2.s01");
  assert.ok(timeline && spec);
  const out = path.join(work, "c2.s01.mp4");
  const phases: string[] = [];
  const result = await renderSegment({ projectDir: project.dir, spec, timeline, profile, outputFile: out, workDir: path.join(work, "w1"), timeoutMs: 240_000, bundleDir: path.join(work, "bundles"), onPhase: (name, ms) => { assert.ok(ms >= 0); phases.push(name); } });
  assert.deepEqual(phases, ["bundle", "render", "encode"], "onPhase báo đủ ba pha theo thứ tự");
  assert.equal(result.frameCount, 30);
  assert.equal(await assertClip(out, profile), 30);
  const video = (await ffprobe(out)).streams.find((s) => s.codec_type === "video");
  assert.deepEqual([video?.width, video?.height, video?.r_frame_rate, video?.nb_read_frames], [1920, 1080, "30/1", "30"]);
  const rows = parseBoxes(readFileSync(result.boxesFile, "utf8"));
  assert.equal(rows.length, 60);
  const circle = rows.filter((r) => r.actor === "hinh-tron");
  const caption = rows.filter((r) => r.actor === "phu-de");
  assert.deepEqual([circle.length, caption.length], [30, 30]);
  assert.ok(circle.every((r) => r.box === "art") && caption.every((r) => r.box === "text"));
  // Mốc lời ở khung 8, hình tới sớm 2 khung (lead): ẩn tới khung 5, hiện từ khung 6.
  assert.deepEqual([circle[5]?.opacity, circle[6]?.opacity], [0, 1]);
  assert.ok((circle[29]?.x as number) > (circle[7]?.x as number), "hình chạy sang phải");
  assert.equal(statSync(out).size > 1000, true);
});

test("buildSegmentClip thật: lần đầu dựng, lần hai trúng đệm không dựng lại", { timeout: 280_000 }, async () => {
  const cache = new ClipCache(path.join(work, "cache"));
  let calls = 0;
  const counting = (options: RenderSegmentOptions): ReturnType<typeof renderSegment> => {
    calls += 1;
    return renderSegment(options);
  };
  const common = { project: project.inputs, segmentId: "c2.s01", profile, dockerfile: DOCKERFILE, kitDir: KIT_DIR, cache, renderClip: counting, timeoutMs: 240_000 } as const;
  const first = await buildSegmentClip(common);
  assert.equal(first.cacheHit, false);
  assert.equal(calls, 1);
  assert.equal(await assertClip(first.clipFile, profile), 30);
  const mtime = statSync(first.clipFile).mtimeMs;
  const second = await buildSegmentClip(common);
  assert.equal(second.cacheHit, true);
  assert.equal(calls, 1, "lần hai không được dựng lại");
  assert.equal(second.clipFile, first.clipFile);
  assert.equal(statSync(second.clipFile).mtimeMs, mtime);
  assert.ok(second.boxesFile !== null && parseBoxes(readFileSync(second.boxesFile, "utf8")).length === 60);
});
