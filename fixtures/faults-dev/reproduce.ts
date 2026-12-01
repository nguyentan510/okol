// Tái tạo một lỗi (hoặc bản sạch) của bộ lỗi phát triển từ projects/v1 và so với file đã lưu.
//   node fixtures/faults-dev/reproduce.ts <thư-mục-lỗi | clean> [--out THƯ_MỤC]
// Lỗi sửa mã cảnh: sao projects/v1 vào thư mục làm việc, áp scene.patch, dựng phân đoạn c1.s01 một lần bằng renderSegment (cần Chrome và ffmpeg),
// rồi so boxes.jsonl với bản đã lưu. Lỗi sửa đầu vào: dựng lại file đã sửa từ bản sạch, không dựng hình.
// Thoát 0 khi bản tái tạo giống hệt bản đã lưu, 1 khi lệch, 2 khi gọi sai. Đầu ra ở .cache/faults-dev/<tên> (đã gitignore).
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const SEGMENT = "c1.s01";

const args = process.argv.slice(2);
const slug = args[0];
if (slug === undefined || slug.startsWith("--")) {
  console.error("FAULTS_USAGE: node fixtures/faults-dev/reproduce.ts <thư-mục-lỗi | clean> [--out THƯ_MỤC]");
  process.exit(2);
}
const outFlag = args.indexOf("--out");
const out = path.resolve(outFlag >= 0 ? (args[outFlag + 1] ?? "") : path.join(ROOT, ".cache/faults-dev", slug));
const dir = path.join(HERE, slug);
if (!existsSync(dir)) {
  console.error(`FAULTS_USAGE: không có thư mục ${slug}`);
  process.exit(2);
}
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const readJson = (file: string): any => JSON.parse(readFileSync(file, "utf8"));
const writeJson = (file: string, value: unknown): void => writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
const same = (a: string, b: string): boolean => readFileSync(a).equals(readFileSync(b));

let failed = 0;
const compare = (name: string, rebuilt: string): void => {
  const ok = same(rebuilt, path.join(dir, name));
  console.log(`${slug}/${name}: ${ok ? "giống hệt bản đã lưu" : "LỆCH"}`);
  if (!ok) failed += 1;
};

if (existsSync(path.join(dir, "scene.patch"))) {
  // Lỗi (hoặc bản sạch) sửa mã cảnh. Thư mục làm việc nằm trong repo để mã cảnh import được @okol/kit.
  const work = path.join(out, "v1");
  cpSync(path.join(ROOT, "projects/v1"), work, { recursive: true, filter: (src) => path.basename(src) !== "out" });
  const patched = spawnSync("patch", ["-p1", "-d", work, "-i", path.join(dir, "scene.patch")], { encoding: "utf8" });
  if (patched.status !== 0) {
    console.error(`FAULTS_PATCH: không áp được scene.patch: ${patched.stdout}${patched.stderr}`);
    process.exit(1);
  }
  const { loadProjectInputs, loadEncodeProfile } = await import(path.join(ROOT, "packages/store/src/index.ts"));
  const { renderSegment } = await import(path.join(ROOT, "packages/render/src/index.ts"));
  const project = loadProjectInputs(work);
  const profile = loadEncodeProfile(path.join(ROOT, "packages/render/encode-profile.json"));
  const spec = project.segments.find((s: { id: string }) => s.id === SEGMENT);
  const timeline = project.timeline.segments.find((s: { id: string }) => s.id === SEGMENT);
  const result = await renderSegment({ projectDir: project.dir, spec, timeline, profile, outputFile: path.join(out, `${SEGMENT}.mp4`), workDir: path.join(out, "work"), concurrency: 4 });
  const boxes = path.join(out, "boxes.jsonl");
  cpSync(result.boxesFile, boxes);
  compare("boxes.jsonl", boxes);
  // spec.json của dòng carry là spec của phân đoạn đã vá.
  if (existsSync(path.join(dir, "spec.json"))) {
    const specFile = path.join(out, "spec.json");
    cpSync(path.join(work, "segments", `${SEGMENT}.json`), specFile);
    compare("spec.json", specFile);
  }
} else {
  // Lỗi sửa đầu vào: sửa một file của bản sạch.
  const clean = path.join(HERE, "clean");
  const info = readJson(path.join(dir, "fault.json"));
  if (info.row === "sound") {
    const events = readJson(path.join(clean, "events.json"));
    events[1].frame = 207;
    writeJson(path.join(out, "events.json"), events);
    compare("events.json", path.join(out, "events.json"));
  } else if (info.row === "focus") {
    const board = readJson(path.join(clean, "board.json"));
    const stage = board.stages.find((s: { beatId: string }) => s.beatId === "c1.b01");
    stage.placements.find((p: { actor: string }) => p.actor === "man-hinh-hoi").role = "dim";
    stage.placements.push({ actor: "hat-cat", zone: "center", role: "focus" });
    writeJson(path.join(out, "board.json"), board);
    compare("board.json", path.join(out, "board.json"));
  } else if (info.row === "text") {
    const board = readJson(path.join(clean, "board.json"));
    const script = readJson(path.join(clean, "script.json"));
    const beat = script.chapters.flatMap((c: { beats: { id: string; text: string }[] }) => c.beats).find((b: { id: string }) => b.id === "c1.b02");
    board.designText.find((t: { id: string }) => t.id === "nhan-xuat-phat-b02").text = beat.text;
    writeJson(path.join(out, "board.json"), board);
    compare("board.json", path.join(out, "board.json"));
  } else {
    console.error(`FAULTS_USAGE: ${slug} không có cách tái tạo`);
    process.exit(2);
  }
}
console.log(failed === 0 ? `${slug}: tái tạo khớp` : `${slug}: ${failed} file lệch`);
process.exit(failed === 0 ? 0 : 1);
