#!/usr/bin/env bash
# Sinh lại file sinh ra được của fixtures/demo: timeline và take từ buildVoice, clip testsrc, file khoá.
# Các file đã sinh được commit; script này để tái tạo và để kiểm tham số.
# Dùng ffmpeg trong PATH, hoặc đặt OKOL_FFMPEG trỏ tới một ffmpeg khác.
set -euo pipefail

cd "$(dirname "$0")"
FFMPEG="${OKOL_FFMPEG:-ffmpeg}"

# Giọng giả của @okol/voice (FakeToneProvider, tất định): timeline.json và audio/*.wav là đầu ra của buildVoice,
# không viết tay. Mốc lời ngoài từ đầu beat lấy từ cueBindings của bảng phác (board/*.json).
# Số khung mỗi cảnh trong segments/*.json là do người viết; bước này kiểm tổng khớp timeline và dừng nếu lệch.
mkdir -p audio media
rm -f audio/*.wav
node --input-type=module - <<'JS'
import { readFileSync, readdirSync, mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { boardCueRefs, BoardSegmentSchema, checkProject, LockSchema, ProjectBriefSchema, ScriptSchema } from "../../packages/contracts/src/index.ts";
import { FakeToneProvider, TakeCache, buildVoice } from "../../packages/voice/src/index.ts";

const json = (file) => JSON.parse(readFileSync(file, "utf8"));
const script = ScriptSchema.parse(json("script.json"));
// Thứ tự phân đoạn theo thứ tự beat của kịch bản.
const firstBeat = (spec) => script.chapters.flatMap((c) => c.beats).findIndex((b) => b.id === spec.beats[0]);
const specs = readdirSync("segments").filter((f) => f.endsWith(".json")).map((f) => json(path.join("segments", f))).sort((a, b) => firstBeat(a) - firstBeat(b));
const boards = specs.map((spec) => BoardSegmentSchema.parse(json(`board/${spec.id}.json`)));
const cacheDir = mkdtempSync(path.join(os.tmpdir(), "okol-demo-voice-"));
try {
  const result = await buildVoice({
    script,
    segments: specs,
    provider: new FakeToneProvider(),
    cache: new TakeCache(cacheDir),
    cues: boards.flatMap(boardCueRefs),
    outDir: ".",
  });
  const sceneFrames = Object.fromEntries(specs.map((spec) => [spec.id, spec.scenes.map((scene) => scene.frames)]));
  for (const segment of result.timeline.segments) {
    const frames = sceneFrames[segment.id].filter((n) => n !== null);
    const total = frames.reduce((sum, n) => sum + n, 0);
    if (frames.length > 0 && total !== segment.durationFrames) {
      console.error(`generate.sh: ${segment.id} dài ${segment.durationFrames} khung, các cảnh cộng ${total}; sửa "frames" trong segments/${segment.id}.json`);
      process.exitCode = 1;
    }
  }
} finally {
  rmSync(cacheDir, { recursive: true, force: true });
}
JS

# 90 khung = 3 giây ở 30 khung/giây; tham số theo encode-profile.json.
"$FFMPEG" -hide_banner -loglevel error -y \
  -f lavfi -i "testsrc=size=1920x1080:rate=30" \
  -frames:v 90 \
  -c:v libx264 -profile:v high -pix_fmt yuv420p -preset medium -crf 23 \
  -bf 0 -g 30 -threads 1 \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv \
  -an -map_metadata -1 -fflags +bitexact -flags:v +bitexact -movflags +faststart \
  media/testsrc.mp4

# File khoá mẫu. Vân tay ở đây là SHA-256 của byte file: chỉ giữ chỗ, thuật toán vân tay thật
# thuộc packages/store (WP-K0-05).
node --input-type=module - <<'JS'
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const contracts = {
  "brief.json": { name: "project.brief", version: "1.0" },
  "script.json": { name: "script", version: "1.0" },
  "segments/c1.s01.json": { name: "segment.spec", version: "2.0" },
  "segments/c1.s02.json": { name: "segment.spec", version: "2.0" },
  "segments/c2.s01.json": { name: "segment.spec", version: "2.0" },
  "board/c1.s01.json": { name: "board.segment", version: "1.0" },
  "board/c1.s02.json": { name: "board.segment", version: "1.0" },
  "board/c2.s01.json": { name: "board.segment", version: "1.0" },
  "timeline.json": { name: "timeline", version: "1.0" },
  "art/ly-ca-phe.svg": null,
  "scenes/c1.s01/sc1.tsx": null,
  "scenes/c1.s01/sc2.tsx": null,
  "scenes/c1.s02/sc1.tsx": null,
  "scenes/c2.s01/sc1.tsx": null,
  "audio/c1.g01.t01.wav": null,
  "audio/c1.g01.t02.wav": null,
  "audio/c1.g02.t01.wav": null,
  "audio/c2.g01.t01.wav": null,
  "audio/c2.g02.t01.wav": null,
  "audio/c2.g02.t02.wav": null,
};
const fingerprint = (path) => createHash("sha256").update(readFileSync(path)).digest("hex");
const artifacts = Object.entries(contracts).map(([path, contract]) => ({ path, contract, fingerprint: fingerprint(path) }));
const approve = (...paths) => paths.map((path) => ({ path, fingerprint: fingerprint(path) }));
const lock = {
  project: "v0",
  artifacts,
  gates: [
    { gate: 1, approved: approve("brief.json") },
    { gate: 2, approved: approve("script.json") },
  ],
};
writeFileSync("project.lock.json", `${JSON.stringify(lock, null, 2)}\n`);
JS
