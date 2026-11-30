import assert from "node:assert/strict";
import { cpSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { after, before, test } from "node:test";
import { ClipCache } from "@okol/store";
import { buildSegmentClip, clipKey, hashDirectory } from "./build.ts";
import { makeClip } from "./experiment.ts";
import type { RenderSegmentOptions } from "./segment.ts";
import { baseProfile, createRenderProject, DOCKERFILE, KIT_DIR, SOURCE_CLIP, tempDir } from "./test-support.ts";
import type { RenderProject } from "./test-support.ts";

let project: RenderProject;
let work = "";
let calls = 0;
const profile = baseProfile();

// Hàm dựng giả: ra một clip thật 6 khung và một boxes.jsonl, và đếm số lần được gọi.
async function stubRender(options: RenderSegmentOptions): Promise<{ clipFile: string; boxesFile: string; frameCount: number }> {
  calls += 1;
  await makeClip(SOURCE_CLIP, 0, 6, options.profile, options.outputFile);
  const boxesFile = `${options.outputFile.replace(/\.mp4$/, "")}.boxes.jsonl`;
  writeFileSync(boxesFile, '{"frame":0,"actor":"a","box":"art","x":0,"y":0,"w":1,"h":1,"opacity":1}\n');
  return { clipFile: options.outputFile, boxesFile, frameCount: 6 };
}

before(() => {
  project = createRenderProject();
  work = tempDir("cache");
});

after(() => {
  project.cleanup();
  rmSync(work, { recursive: true, force: true });
});

function options(cache: ClipCache, over: Partial<Parameters<typeof buildSegmentClip>[0]> = {}): Parameters<typeof buildSegmentClip>[0] {
  return { project: project.inputs, segmentId: "c2.s01", profile, dockerfile: DOCKERFILE, kitDir: KIT_DIR, cache, renderClip: stubRender, ...over };
}

test("lần đầu dựng, lần hai trúng đệm hoàn toàn: không gọi dựng, cùng file, không đổi gì", { timeout: 120_000 }, async () => {
  const cache = new ClipCache(path.join(work, "cache-a"));
  calls = 0;
  const first = await buildSegmentClip(options(cache));
  assert.equal(first.cacheHit, false);
  assert.equal(calls, 1);
  assert.equal(cache.has(first.key), true);
  assert.ok(first.boxesFile !== null && readFileSync(first.boxesFile, "utf8").includes('"actor":"a"'));
  const before = statSync(first.clipFile).mtimeMs;
  const second = await buildSegmentClip(options(cache));
  assert.equal(second.cacheHit, true);
  assert.equal(calls, 1, "lần hai không được gọi dựng");
  assert.equal(second.key, first.key);
  assert.equal(second.clipFile, first.clipFile);
  assert.equal(second.boxesFile, first.boxesFile);
  assert.equal(statSync(second.clipFile).mtimeMs, before);
  assert.deepEqual(cache.keys(), [first.key]);
});

test("đổi phiên bản hồ sơ làm trượt đệm", { timeout: 120_000 }, async () => {
  const cache = new ClipCache(path.join(work, "cache-b"));
  calls = 0;
  await buildSegmentClip(options(cache));
  const bumped = await buildSegmentClip(options(cache, { profile: { ...profile, profileVersion: profile.profileVersion + 1 } }));
  assert.equal(bumped.cacheHit, false);
  assert.equal(calls, 2);
});

test("đổi nội dung kit làm đổi khoá: phân đoạn import kit thành cũ", () => {
  const kit = path.join(work, "kit-copy");
  cpSync(path.join(KIT_DIR, "src"), path.join(kit, "src"), { recursive: true });
  const before = clipKey(project.inputs, "c2.s01", profile, DOCKERFILE, kit);
  assert.equal(clipKey(project.inputs, "c2.s01", profile, DOCKERFILE, kit), before);
  writeFileSync(path.join(kit, "src/constants.ts"), `${readFileSync(path.join(kit, "src/constants.ts"), "utf8")}\n// đổi\n`);
  assert.notEqual(clipKey(project.inputs, "c2.s01", profile, DOCKERFILE, kit), before);
  assert.notEqual(hashDirectory(kit), hashDirectory(path.join(KIT_DIR, "src")));
});

test("khoá dùng digest ảnh nền ghim trong Dockerfile, không dùng hash cả file", () => {
  const dockerfile = readFileSync(DOCKERFILE, "utf8");
  const digest = /^FROM\s+\S+@sha256:([0-9a-f]{64})/m.exec(dockerfile)?.[1];
  assert.ok(digest, "Dockerfile phải ghim ảnh nền theo digest");
  const base = clipKey(project.inputs, "c2.s01", profile, DOCKERFILE, KIT_DIR);
  const dir = path.join(work, "docker");
  mkdirSync(dir, { recursive: true });
  // Thêm một lệnh vào Dockerfile nhưng giữ digest ảnh nền: khoá không đổi.
  const sameBase = path.join(dir, "same-base");
  writeFileSync(sameBase, `${dockerfile}\nRUN echo thêm\n`);
  assert.equal(clipKey(project.inputs, "c2.s01", profile, sameBase, KIT_DIR), base);
  // Đổi digest ảnh nền: khoá đổi.
  const otherBase = path.join(dir, "other-base");
  writeFileSync(otherBase, dockerfile.replace(digest, "0".repeat(64)));
  assert.notEqual(clipKey(project.inputs, "c2.s01", profile, otherBase, KIT_DIR), base);
});

test("Dockerfile không ghim digest thì từ chối thay vì dùng hash cả file", () => {
  const file = path.join(work, "Dockerfile.nodigest");
  writeFileSync(file, "FROM ubuntu:24.04\n");
  assert.throws(() => clipKey(project.inputs, "c2.s01", profile, file, KIT_DIR), /STORE_DOCKER_DIGEST/);
});
