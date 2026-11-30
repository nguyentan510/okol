import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import { ClipCache } from "./cache.ts";
import { StoreError } from "./canonical.ts";
import { isTempName } from "./atomic.ts";
import { readDockerDigest } from "./docker.ts";
import { DOCKERFILE } from "./test-project.ts";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(os.tmpdir(), "okol-cache-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

test("bộ nhớ đệm: trượt, đặt vào, trúng, liệt kê, xoá được bất cứ lúc nào", () => {
  const cache = new ClipCache(path.join(dir, ".cache"));
  const key = "ab".repeat(32);
  assert.equal(cache.has(key), false);
  assert.equal(cache.get(key), null);
  const clip = path.join(dir, "clip.mp4");
  writeFileSync(clip, "mp4-bytes");
  const stored = cache.put(key, clip);
  assert.ok(stored.startsWith(path.join(dir, ".cache", "clips", "ab")));
  assert.equal(readFileSync(stored, "utf8"), "mp4-bytes");
  assert.equal(cache.get(key), stored);
  assert.deepEqual(cache.keys(), [key]);
  assert.deepEqual(readFileSync(stored), readFileSync(clip));
  cache.clear();
  assert.equal(existsSync(path.join(dir, ".cache")), false);
  assert.equal(cache.has(key), false);
  cache.clear(); // xoá lần hai vẫn được
});

test("bộ nhớ đệm từ chối khoá không phải SHA-256 (chặn thoát thư mục) và không để file tạm", () => {
  const cache = new ClipCache(path.join(dir, ".cache"));
  assert.throws(() => cache.clipPath("../../etc/passwd"), (e: unknown) => e instanceof StoreError && e.code === "STORE_CACHE_KEY");
  const clip = path.join(dir, "clip.mp4");
  writeFileSync(clip, "x");
  cache.put("cd".repeat(32), clip);
  assert.ok(!isTempName(path.basename(cache.clipPath("cd".repeat(32)))));
});

test("digest Docker: đọc digest ảnh nền và hash công thức từ Dockerfile ở gốc repo", () => {
  const digest = readDockerDigest(DOCKERFILE);
  assert.match(digest.baseImage, /^[0-9a-f]{64}$/);
  assert.match(digest.recipe, /^[0-9a-f]{64}$/);
  const noPin = path.join(dir, "Dockerfile");
  writeFileSync(noPin, "FROM ubuntu:24.04\n");
  assert.throws(() => readDockerDigest(noPin), (e: unknown) => e instanceof StoreError && e.code === "STORE_DOCKER_DIGEST");
});
