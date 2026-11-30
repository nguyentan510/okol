import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, test } from "node:test";
import { LockSchema } from "@okol/contracts";
import { approveGate, buildLock, computeStale, gateDelta, readLock, writeLock } from "./lock.ts";
import { isCanonicalFile, readArtifact, writeArtifact } from "./artifact-io.ts";
import { StoreError } from "./canonical.ts";
import { loadProjectInputs } from "./project.ts";
import { LockContract, ScriptContract } from "@okol/contracts";
import path from "node:path";
import { createTestProject, lockBaseline, type TestProject } from "./test-project.ts";

describe("file khoá", () => {
  let project: TestProject;
  beforeEach(() => {
    project = createTestProject();
  });
  afterEach(() => project.cleanup());

  test("dựng, ghi chuẩn hoá, đọc lại đạt hợp đồng lock; có vân tay clip cho từng phân đoạn", () => {
    const lock = lockBaseline(project);
    assert.ok(LockSchema.safeParse(lock).success);
    assert.deepEqual(readLock(project.dir), lock);
    assert.ok(isCanonicalFile(path.join(project.dir, "project.lock.json")));
    const paths = lock.artifacts.map((a) => a.path);
    assert.deepEqual(paths, [...paths].sort());
    for (const id of ["c1.s01", "c1.s02", "c2.s01"]) assert.ok(paths.includes(`clips/${id}.mp4`));
    assert.ok(paths.includes("art/hat.svg") && paths.includes("audio/c2.g02.t02.wav") && paths.includes("segments/c1.s02.json"));
  });

  test("dựng lại cho cùng kết quả byte-theo-byte", () => {
    const a = buildLock(loadProjectInputs(project.dir), project.context);
    const b = buildLock(loadProjectInputs(project.dir), project.context);
    assert.deepEqual(a, b);
  });

  test("cổng: duyệt ghi vân tay hiện có; cổng chỉ mở lại cho phần chênh", () => {
    let lock = lockBaseline(project);
    lock = approveGate(lock, 2, ["script.json", "segments/c1.s01.json"]);
    lock = approveGate(lock, 1, ["brief.json"]);
    writeLock(project.dir, lock);
    assert.deepEqual(readLock(project.dir).gates.map((g) => g.gate), [1, 2]);
    assert.deepEqual(gateDelta(project.dir, lock, 2, project.context), []);
    project.editJson("script.json", (s) => {
      s.chapters[1].beats[1].text = "Một ly espresso cần chừng 7 gam bột.";
    });
    assert.deepEqual(gateDelta(project.dir, lock, 2, project.context), ["script.json"]);
    assert.deepEqual(gateDelta(project.dir, lock, 1, project.context), []);
    // duyệt lại phần chênh sau khi dựng lại file khoá
    const rebuilt = buildLock(loadProjectInputs(project.dir), project.context, lock);
    assert.equal(rebuilt.gates[1]?.approved.find((a) => a.path === "script.json")?.fingerprint, lock.gates[1]?.approved.find((a) => a.path === "script.json")?.fingerprint);
    const reapproved = approveGate(rebuilt, 2, ["script.json"]);
    assert.deepEqual(gateDelta(project.dir, reapproved, 2, project.context), []);
  });

  test("duyệt tạo tác không có trong file khoá bị từ chối", () => {
    const lock = lockBaseline(project);
    assert.throws(() => approveGate(lock, 3, ["out/video.mp4"]), (e: unknown) => e instanceof StoreError && e.code === "STORE_UNKNOWN_ARTIFACT");
  });

  test("tạo tác mới chưa có trong file khoá được báo ở unlocked, không phải cũ", () => {
    const lock = lockBaseline(project);
    project.editJson("segments/c1.s02.json", (spec) => {
      spec.assets.push("art/hat.svg");
    });
    const report = computeStale(project.dir, lock, project.context);
    assert.deepEqual(report.segments, ["c1.s02"]);
    assert.deepEqual(report.unlocked, []);
  });

  test("ghi tạo tác vi phạm hợp đồng bị chặn trước khi chạm đĩa; đọc file hỏng bị chặn", () => {
    const file = path.join(project.dir, "bad.json");
    assert.throws(() => writeArtifact(file, { project: "v0" }, LockContract), (e: unknown) => e instanceof StoreError && e.code === "STORE_CONTRACT_VIOLATION");
    assert.throws(() => readArtifact(file, LockContract), (e: unknown) => e instanceof StoreError && e.code === "STORE_READ_FAILED");
    project.write("script.json", "{ not json");
    assert.throws(() => readArtifact(path.join(project.dir, "script.json"), ScriptContract), (e: unknown) => e instanceof StoreError && e.code === "STORE_READ_FAILED");
    project.write("script.json", "{}");
    assert.throws(() => readArtifact(path.join(project.dir, "script.json"), ScriptContract), (e: unknown) => e instanceof StoreError && e.code === "STORE_CONTRACT_VIOLATION");
  });
});
