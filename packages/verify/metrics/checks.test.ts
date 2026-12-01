// Ca thử của tám dòng máy: ca đạt và ca hỏng trên boxes.jsonl thật của fixtures/demo (dựng bằng @okol/render) và trên bản cài lỗi của chúng.
import assert from "node:assert/strict";
import { test } from "node:test";
import { BoardSegmentSchema, TimelineSchema } from "@okol/contracts";
import type { BoardSegment } from "@okol/contracts";
import type { BoxRow } from "../src/boxes.ts";
import { actorCuesFromBoard, beatWindows, checkCarry, checkCue, checkCurve, checkFocus, checkRhythm, checkSound, checkStagger, checkText } from "./checks.ts";
import { REPO_ROOT, loadThresholds, paramsFrom, readBoxes, readJson } from "./lib.ts";
import path from "node:path";

const DEMO = path.join(REPO_ROOT, "fixtures/demo");
const FIXTURE_BOXES = path.join(REPO_ROOT, "packages/verify/metrics/fixtures/demo");
const timeline = TimelineSchema.parse(readJson(path.join(DEMO, "timeline.json")));
const script = readJson<{ chapters: { beats: { id: string; text: string; say: string | null }[] }[] }>(path.join(DEMO, "script.json"));
const beats = script.chapters.flatMap((c) => c.beats);
const P = paramsFrom(loadThresholds().motion);
const CUE_T = { maxFramesFromCue: 2, shareOfCuesWithin: 0.95, lateAllowed: false };

function demo(id: string): { rows: BoxRow[]; board: BoardSegment; seg: (typeof timeline.segments)[number] } {
  return {
    rows: readBoxes(path.join(FIXTURE_BOXES, `${id}.boxes.jsonl`)),
    board: BoardSegmentSchema.parse(readJson(path.join(DEMO, "board", `${id}.json`))),
    seg: timeline.segments.find((s) => s.id === id) as (typeof timeline.segments)[number],
  };
}

const row = (frame: number, actor: string, x: number, opacity = 1, w = 10): BoxRow => ({ frame, actor, box: "art", x, y: 0, w, h: 10, opacity });
// Chuỗi hàng cho một diễn viên theo hàm x(f).
const track = (actor: string, frames: number, x: (f: number) => number, opacity: (f: number) => number = () => 1): BoxRow[] =>
  Array.from({ length: frames }, (_, f) => row(f, actor, x(f), opacity(f)));
// Dịch mọi khung của một diễn viên muộn thêm n khung (giữ trạng thái đầu cho tới lúc đó).
function delay(rows: readonly BoxRow[], actor: string, n: number): BoxRow[] {
  const mine = rows.filter((r) => r.actor === actor).sort((a, b) => a.frame - b.frame);
  const first = mine[0] as BoxRow;
  const shifted = mine.map((r) => ({ ...r, ...(r.frame < n ? { x: first.x, y: first.y, w: first.w, h: first.h, opacity: first.opacity } : (() => { const s = mine[r.frame - n] as BoxRow; return { x: s.x, y: s.y, w: s.w, h: s.h, opacity: s.opacity }; })()) }));
  return [...rows.filter((r) => r.actor !== actor), ...shifted];
}

test("khớp lời: c2.s01 đạt; hình tới muộn 10 khung thì hỏng", () => {
  const { rows, board, seg } = demo("c2.s01");
  const ok = checkCue(rows, seg.cues, actorCuesFromBoard(board), CUE_T, P);
  assert.equal(ok.ok, true);
  assert.equal(ok.measures["worstLateFrames"], -2);
  const bad = checkCue(delay(rows, "ly-ca-phe", 10), seg.cues, actorCuesFromBoard(board), CUE_T, P);
  assert.equal(bad.ok, false);
  assert.match(bad.failures.join("\n"), /CUE_LATE: ly-ca-phe/);
});

test("khớp lời: c1.s01 đạt khi ly-ca-phe gắn mốc đầu c1.b02; gắn lại mốc đầu c1.b01 (lệch mã cảnh) thì hỏng muộn 53 khung", () => {
  const { rows, board, seg } = demo("c1.s01");
  const ok = checkCue(rows, seg.cues, actorCuesFromBoard(board), CUE_T, P);
  assert.equal(ok.ok, true);
  assert.equal(ok.measures["worstLateFrames"], 0);
  const bad = checkCue(rows, seg.cues, [{ actor: "ly-ca-phe", beatId: "c1.b01", wordIndex: 0 }], CUE_T, P);
  assert.equal(bad.ok, false);
  assert.equal(bad.measures["worstLateFrames"], 53);
});

test("khớp lời: mốc ở khung 0, vật đã hiện ở khung 0 là đã tới (kể cả giữ yên); vật chưa hiện ở khung 0 thì vẫn muộn", () => {
  const ref = [{ actor: "a", beatId: "c1.b01", wordIndex: 0 }];
  const cue0 = [{ beatId: "c1.b01", wordIndex: 0, frame: 0 }];
  const held = track("a", 12, (f) => (f < 5 ? 0 : (f - 4) * 10));
  const ok = checkCue(held, cue0, ref, CUE_T, P);
  assert.equal(ok.ok, true);
  assert.equal(ok.measures["worstLateFrames"], 0);
  const late = checkCue(track("a", 12, (f) => (f < 5 ? 0 : (f - 4) * 10), (f) => (f < 5 ? 0 : 1)), cue0, ref, CUE_T, P);
  assert.equal(late.ok, false);
  assert.match(late.failures.join("\n"), /CUE_LATE: a/);
  const absent = checkCue(track("a", 12, (f) => (f < 5 ? 0 : (f - 4) * 10)).filter((r) => r.frame >= 5).concat(track("z", 12, () => 0)), cue0, ref, CUE_T, P);
  assert.equal(absent.ok, false);
});

test("khớp lời: diễn viên không bao giờ chuyển động là mốc chưa giải được", () => {
  const rows = track("a", 10, () => 0);
  const r = checkCue(rows, [{ beatId: "c1.b01", wordIndex: 0, frame: 3 }], [{ actor: "a", beatId: "c1.b01", wordIndex: 0 }], CUE_T, P);
  assert.equal(r.ok, false);
  assert.match(r.failures[0] as string, /CUE_UNRESOLVED/);
});

test("so le: ba bộ phận cùng bắt đầu và cùng dừng thì hỏng; lệch một khung ở đầu thì đạt", () => {
  const together = ["a", "b", "c"].flatMap((p) => track(p, 12, (f) => Math.min(Math.max(f - 2, 0), 6) * 10));
  const groups = [{ object: "ly", parts: ["a", "b", "c"] }];
  const bad = checkStagger(together, groups, P);
  assert.equal(bad.ok, false);
  assert.match(bad.failures[0] as string, /STAGGER_TOGETHER: các bộ phận của ly/);
  const staggered = [
    ...track("a", 12, (f) => Math.min(Math.max(f - 2, 0), 6) * 10),
    ...track("b", 12, (f) => Math.min(Math.max(f - 3, 0), 6) * 10),
    ...track("c", 12, (f) => Math.min(Math.max(f - 4, 0), 6) * 10),
  ];
  const ok = checkStagger(staggered, groups, P);
  assert.equal(ok.ok, true);
  assert.equal(ok.measures["minSpreadFrames"], 2);
});

test("nhịp: c2.s01 đạt ở ngưỡng đề xuất; đứng yên 3 giây thì hỏng; 8 vật cùng động thì hỏng", () => {
  const { rows } = demo("c2.s01");
  assert.equal(checkRhythm(rows, { maxIdleSeconds: 2, maxSimultaneousMovers: 5 }).ok, true);
  const still = [...track("a", 100, (f) => (f < 5 ? f * 20 : 100)), ...track("b", 100, (f) => (f > 95 ? f * 3 : 0))];
  const idle = checkRhythm(still, { maxIdleSeconds: 2, maxSimultaneousMovers: 5 });
  assert.equal(idle.ok, false);
  assert.match(idle.failures[0] as string, /RHYTHM_IDLE/);
  const crowd = Array.from({ length: 8 }, (_, i) => track(`v${i}`, 10, (f) => f * 5)).flat();
  const movers = checkRhythm(crowd, { maxIdleSeconds: 2, maxSimultaneousMovers: 5 });
  assert.equal(movers.ok, false);
  assert.match(movers.failures[0] as string, /RHYTHM_MOVERS: 8 vật/);
});

test("đường cong: c2.s01 đạt; chuyển động đều thì hỏng; chuyển động có giảm tốc thì đạt", () => {
  assert.equal(checkCurve(demo("c2.s01").rows, P).ok, true);
  const linear = checkCurve(track("a", 12, (f) => f * 10), P);
  assert.equal(linear.ok, false);
  assert.match(linear.failures[0] as string, /CURVE_CONSTANT: a/);
  const eased = checkCurve(track("a", 12, (f) => 100 * (1 - (1 - Math.min(f / 10, 1)) ** 3)), P);
  assert.equal(eased.ok, true);
});

// Vật hiện ra từ khung 3 (chưa có hộp trước đó), độ mờ và vị trí tăng theo hàm cho trước trong 14 khung.
const appear = (ease: (t: number) => number): BoxRow[] =>
  Array.from({ length: 14 }, (_, i) => row(3 + i, "a", 200 * ease(i / 13), ease(i / 13)));

test("đường cong: vật hiện ra bằng chuyển động tuyến tính thì hỏng; hiện ra có giảm tốc thì đạt", () => {
  const linear = checkCurve(appear((t) => t), P);
  assert.equal(linear.ok, false);
  assert.match(linear.failures[0] as string, /CURVE_CONSTANT: a/);
  assert.equal(checkCurve(appear((t) => 1 - (1 - t) ** 3), P).ok, true);
});

test("đường cong: khung độ mờ dưới 0,5 không tính vào tốc độ; đoạn còn quá ít khung tính được thì không xét", () => {
  // Hộp đã có từ khung 0 nhưng mờ 0 rồi tăng tuyến tính: các khung dưới 0,5 bị bỏ, phần còn lại đều nên hỏng.
  const fade = track("a", 14, (f) => f * 10, (f) => Math.min(1, f / 13));
  const hidden = checkCurve(fade, P);
  assert.equal(hidden.ok, false);
  // Chỉ 3 khung đủ rõ trong đoạn 14 khung: dưới curveMinRunFrames nên không xét.
  const brief = checkCurve(track("a", 14, (f) => f * 10, (f) => (f < 11 ? 0 : 1)), P);
  assert.equal(brief.measures["runsChecked"], 0);
});

test("đường cong: đoạn chuyển động ngắn hơn ngưỡng không bị xét", () => {
  assert.equal(checkCurve(track("a", 3, (f) => f * 10), P).measures["runsChecked"], 0);
});

test("tiếng theo hình: tiếng trùng mốc bắt đầu chuyển động đạt; tiếng lạc chỗ hỏng", () => {
  const rows = track("a", 20, (f) => (f < 8 ? 0 : (f - 7) * 10));
  const T = { maxFramesFromCue: 2, shareOfCuesWithin: 0.95 };
  assert.equal(checkSound(rows, [{ frame: 9, label: "vut" }], T).ok, true);
  const bad = checkSound(rows, [{ frame: 9, label: "vut" }, { frame: 18, label: "bup" }], T);
  assert.equal(bad.ok, false);
  assert.match(bad.failures[0] as string, /SOUND_UNMATCHED: tiếng bup/);
});

test("dẫn mắt: demo đạt; tiêu điểm đứng yên thì hỏng; số tiêu điểm khác một thì hỏng", () => {
  const { rows, board, seg } = demo("c2.s01");
  const windows = beatWindows(seg.cues, seg.durationFrames);
  assert.equal(checkFocus(rows, board, windows, 2).ok, true);
  const bad = checkFocus([...rows.filter((r) => r.actor !== "can-dien-tu"), ...track("can-dien-tu", 130, () => 0)], board, windows, 2);
  assert.equal(bad.ok, false);
  assert.match(bad.failures[0] as string, /FOCUS_STILL: tiêu điểm can-dien-tu của beat c2.b02/);
  const twoFocus = { ...board, stages: board.stages.map((s, i) => (i === 0 ? { ...s, placements: s.placements.map((p) => ({ ...p, role: "focus" as const })) } : s)) };
  assert.match(checkFocus(rows, twoFocus, windows, 2).failures[0] as string, /FOCUS_COUNT: beat c2.b01 có 2 tiêu điểm/);
});

test("liên tục: c1.s01 không có vật mang sang qua ranh cảnh nên hỏng ở 0,75; khai handoff thì đạt", () => {
  const { rows, board } = demo("c1.s01");
  const actors = board.actors.map((a) => a.id);
  const bad = checkCarry(rows, actors, [53, 39], [], { minCarryRatio: 0.75 }, P);
  assert.equal(bad.ok, false);
  assert.equal(bad.measures["ratio"], 0);
  assert.equal(checkCarry(rows, actors, [53, 39], [0], { minCarryRatio: 0.75 }, P).ok, true);
});

test("liên tục: vật cùng mã hiện rõ ở hai bên ranh giới là mang sang; phụ đề không tính", () => {
  const rows = [...track("ly", 20, () => 0), ...track("phu-de", 20, () => 0)];
  assert.equal(checkCarry(rows, ["ly"], [10, 10], [], { minCarryRatio: 1 }, P).ok, true);
  assert.equal(checkCarry(rows, ["hat"], [10, 10], [], { minCarryRatio: 1 }, P).ok, false);
});

test("chữ: c2.s01 hỏng vì '7 g' hiện 15 khung; chữ ở lại đủ lâu thì đạt; chữ trùng nguyên lời đọc thì hỏng", () => {
  const { rows, board } = demo("c2.s01");
  const short = checkText(rows, board, beats, P);
  assert.equal(short.ok, false);
  assert.match(short.failures[0] as string, /TEXT_SHORT: chữ khoi-luong-bot hiện 15 khung, cần ít nhất 31 cho 2 từ/);
  const long = [...rows.filter((r) => r.actor !== "nhan-bay-gam"), ...track("nhan-bay-gam", 130, () => 0)];
  assert.equal(checkText(long, board, beats, P).ok, true);
  const verbatim = { ...board, designText: [{ id: "chep-loi", actor: "nhan-bay-gam", beatId: "c2.b02", text: (beats.find((b) => b.id === "c2.b02") as { text: string }).text }] };
  assert.match(checkText(long, verbatim, beats, P).failures.join("\n"), /TEXT_VERBATIM: chữ chep-loi/);
});
