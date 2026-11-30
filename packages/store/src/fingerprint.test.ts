import assert from "node:assert/strict";
import { appendFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, test } from "node:test";
import { clipCacheKey, fingerprintAllSegments, fingerprintSegment } from "./fingerprint.ts";
import { loadProjectInputs } from "./project.ts";
import { createTestProject, SEGMENT_IDS, type TestProject } from "./test-project.ts";

describe("vân tay phân đoạn", () => {
  let project: TestProject;
  beforeEach(() => {
    project = createTestProject();
  });
  afterEach(() => project.cleanup());

  test("tất định: tính hai lần, và trên bản sao ở thư mục khác, cho cùng kết quả", () => {
    const a = fingerprintAllSegments(loadProjectInputs(project.dir));
    const b = fingerprintAllSegments(loadProjectInputs(project.dir));
    assert.deepEqual(a, b);
    const other = createTestProject();
    try {
      assert.deepEqual(fingerprintAllSegments(loadProjectInputs(other.dir)), a);
    } finally {
      other.cleanup();
    }
    assert.equal(new Set(a.map((f) => f.fingerprint)).size, SEGMENT_IDS.length);
    for (const f of a) assert.match(f.fingerprint, /^[0-9a-f]{64}$/);
  });

  test("mỗi thành phần đổi đúng một hash thành phần", () => {
    const before = fingerprintSegment(loadProjectInputs(project.dir), "c2.s01");
    appendFileSync(path.join(project.dir, "art/hat.svg"), "<!-- x -->\n");
    const after = fingerprintSegment(loadProjectInputs(project.dir), "c2.s01");
    const changed = (Object.keys(before.components) as (keyof typeof before.components)[]).filter((k) => before.components[k] !== after.components[k]);
    assert.deepEqual(changed, ["assets"]);
    assert.notEqual(before.fingerprint, after.fingerprint);
  });

  test("startFrame của phân đoạn trong timeline (tính từ đầu phim) không nằm trong vân tay", () => {
    const before = fingerprintSegment(loadProjectInputs(project.dir), "c2.s01");
    project.editJson("timeline.json", (t) => {
      // dời c2.s01 hợp lệ: kéo dài c1.s02 thêm 30 khung
      t.segments[1].durationFrames += 30;
      t.segments[1].takes[0].durationFrames += 30;
      t.segments[1].takes[0].samples += 30 * 1600;
      t.segments[2].startFrame += 30;
      t.durationFrames += 30;
    });
    assert.deepEqual(fingerprintSegment(loadProjectInputs(project.dir), "c2.s01"), before);
  });

  test("khoá bộ nhớ đệm clip: đổi vân tay, phiên bản hồ sơ, nội dung hồ sơ hay digest Docker đều đổi khoá", () => {
    const base = { segmentFingerprint: "a".repeat(64), encodeProfile: project.context.encodeProfile, dockerDigest: project.context.dockerDigest };
    const key = clipCacheKey(base);
    assert.match(key, /^[0-9a-f]{64}$/);
    assert.equal(clipCacheKey({ ...base }), key);
    assert.notEqual(clipCacheKey({ ...base, segmentFingerprint: "b".repeat(64) }), key);
    assert.notEqual(clipCacheKey({ ...base, encodeProfile: { ...base.encodeProfile, profileVersion: 2 } }), key);
    assert.notEqual(clipCacheKey({ ...base, encodeProfile: { ...base.encodeProfile, crf: 20 } }), key);
    assert.notEqual(clipCacheKey({ ...base, dockerDigest: "c".repeat(64) }), key);
  });
});
