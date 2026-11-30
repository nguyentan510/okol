import assert from "node:assert/strict";
import { test } from "node:test";
import { parseBoxes, serializeBoxes } from "./boxes.ts";
import type { BoxRow } from "./boxes.ts";
import { checkCueTimings, cueTimings, diffBoxes, motionMetrics } from "./metrics.ts";

const row = (frame: number, actor: string, x: number, opacity = 1): BoxRow => ({ frame, actor, box: "art", x, y: 0, w: 10, h: 10, opacity });

// a đứng yên cả đoạn; b chuyển động ở khung 2–4, rồi đứng yên tới khung 9; c chỉ chuyển động ở khung 3–4.
const ROWS: BoxRow[] = [];
for (let f = 0; f <= 9; f++) {
  ROWS.push(row(f, "a", 0));
  ROWS.push(row(f, "b", f <= 1 ? 0 : f >= 4 ? 30 : (f - 1) * 10));
  ROWS.push(row(f, "c", f <= 2 ? 100 : f >= 4 ? 120 : 110));
}

test("số đo nhịp: khung đứng yên dài nhất và số vật chuyển động cùng lúc", () => {
  const m = motionMetrics(ROWS);
  assert.equal(m.frames, 10);
  // b đổi ở khung 2, 3, 4; c đổi ở khung 3, 4. Khung 5–9 không ai đổi; khung 1 cũng không ai đổi.
  assert.equal(m.longestIdleFrames, 5);
  assert.equal(m.maxSimultaneousMovers, 2);
});

test("số đo nhịp: hộp không đổi cả đoạn thì toàn bộ là đứng yên", () => {
  const rows = [0, 1, 2, 3].map((f) => row(f, "a", 5));
  assert.deepEqual(motionMetrics(rows), { frames: 4, longestIdleFrames: 3, maxSimultaneousMovers: 0 });
});

test("diễn viên hiện ra hoặc biến mất tính là chuyển động", () => {
  const rows = [row(0, "a", 0), row(1, "a", 0), row(1, "b", 0), row(2, "a", 0), row(2, "b", 0)];
  assert.equal(motionMetrics(rows).maxSimultaneousMovers, 1);
});

test("sai khác dưới ngưỡng không phải chuyển động", () => {
  const rows = [row(0, "a", 0), row(1, "a", 0.3)];
  assert.equal(motionMetrics(rows).maxSimultaneousMovers, 0);
});

const CUES = [
  { beatId: "c1.b01", wordIndex: 0, frame: 3 },
  { beatId: "c1.b01", wordIndex: 2, frame: 6 },
];
const ACTOR_CUES = [
  { actor: "tieu-de", beatId: "c1.b01", wordIndex: 0 },
  { actor: "hinh-tron", beatId: "c1.b01", wordIndex: 2 },
];
const THRESHOLDS = { maxFramesFromCue: 2, shareOfCuesWithin: 0.95, lateAllowed: false };

function appearing(actor: string, appearAt: number): BoxRow[] {
  return Array.from({ length: 12 }, (_, f) => row(f, actor, 0, f >= appearAt ? 1 : 0));
}

test("hình tới muộn so với mốc lời được đo bằng số khung", () => {
  const timings = cueTimings([...appearing("tieu-de", 3), ...appearing("hinh-tron", 11)], CUES, ACTOR_CUES);
  assert.deepEqual(timings.map((t) => t.lateBy), [0, 5]);
  const verdict = checkCueTimings(timings, THRESHOLDS);
  assert.equal(verdict.ok, false);
  assert.deepEqual(verdict.late, ["hinh-tron"]);
});

test("hình tới sớm trong 2 khung thì đạt; tới sớm quá 2 khung thì không đạt phần chia sẻ", () => {
  const ok = checkCueTimings(cueTimings([...appearing("tieu-de", 2), ...appearing("hinh-tron", 5)], CUES, ACTOR_CUES), THRESHOLDS);
  assert.equal(ok.ok, true);
  const tooEarly = checkCueTimings(cueTimings([...appearing("tieu-de", 0), ...appearing("hinh-tron", 5)], CUES, ACTOR_CUES), THRESHOLDS);
  assert.equal(tooEarly.ok, false);
  assert.deepEqual(tooEarly.late, []);
});

test("tới muộn 1 khung vẫn hỏng khi lateAllowed là false", () => {
  const verdict = checkCueTimings(cueTimings([...appearing("tieu-de", 4), ...appearing("hinh-tron", 6)], CUES, ACTOR_CUES), THRESHOLDS);
  assert.equal(verdict.ok, false);
  assert.deepEqual(verdict.late, ["tieu-de"]);
});

test("diễn viên không bao giờ hiện, hoặc thiếu mốc, là chưa xác định và làm hỏng", () => {
  const never = checkCueTimings(cueTimings(appearing("tieu-de", 3), CUES, ACTOR_CUES), THRESHOLDS);
  assert.deepEqual(never.unresolved, ["hinh-tron"]);
  assert.equal(never.ok, false);
  const noCue = cueTimings(appearing("tieu-de", 3), [], [ACTOR_CUES[0] as (typeof ACTOR_CUES)[number]]);
  assert.equal(noCue[0]?.cueFrame, null);
});

test("diffBoxes bắt chữ biến mất, vật thừa, vật lệch và độ mờ", () => {
  const expected = [row(0, "a", 0), row(1, "a", 0), row(1, "b", 0)];
  assert.deepEqual(diffBoxes(expected, expected), []);
  assert.deepEqual(diffBoxes(expected, [row(0, "a", 0), row(1, "a", 0)]), [{ frame: 1, actor: "b", kind: "missing" }]);
  assert.deepEqual(diffBoxes(expected, [...expected, row(2, "c", 0)]), [{ frame: 2, actor: "c", kind: "extra" }]);
  assert.deepEqual(diffBoxes(expected, [row(0, "a", 0), row(1, "a", 9), row(1, "b", 0)]), [{ frame: 1, actor: "a", kind: "moved" }]);
  assert.deepEqual(diffBoxes(expected, [row(0, "a", 0, 0.5), row(1, "a", 0), row(1, "b", 0)]), [{ frame: 0, actor: "a", kind: "opacity" }]);
});

test("boxes.jsonl: một dòng một hộp, đúng tám khoá, đọc lại được", () => {
  const text = serializeBoxes([row(1, "b", 2), row(0, "a", 1)]);
  assert.equal(text.split("\n").length, 3);
  const first = JSON.parse(text.split("\n")[0] as string) as Record<string, unknown>;
  assert.deepEqual(Object.keys(first), ["frame", "actor", "box", "x", "y", "w", "h", "opacity"]);
  assert.deepEqual(parseBoxes(text).map((r) => r.actor), ["a", "b"]);
});

test("parseBoxes từ chối dòng sai khoá, sai kiểu hộp hoặc khung không nguyên", () => {
  const good = JSON.stringify(row(0, "a", 0));
  assert.throws(() => parseBoxes(good.replace('"opacity":1', '"alpha":1')), /VERIFY_BOXES_SHAPE/);
  assert.throws(() => parseBoxes(good.replace('"art"', '"image"')), /VERIFY_BOXES_KIND/);
  assert.throws(() => parseBoxes(good.replace('"frame":0', '"frame":0.5')), /VERIFY_BOXES_FRAME/);
});
