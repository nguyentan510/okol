#!/usr/bin/env bash
# Sinh lại file nhị phân của fixtures/demo: giọng giả (sóng sin) cho từng take và clip testsrc.
# Các file đã sinh được commit; script này để tái tạo và để kiểm tham số.
# Dùng ffmpeg trong PATH, hoặc đặt OKOL_FFMPEG trỏ tới một ffmpeg khác.
set -euo pipefail

cd "$(dirname "$0")"
FFMPEG="${OKOL_FFMPEG:-ffmpeg}"
SAMPLES_PER_FRAME=1600

# take  khung  tần số (Hz)
TAKES=(
  "c1.g01.t01 45 440"
  "c1.g01.t02 45 494"
  "c1.g02.t01 60 523"
  "c2.g01.t01 30 587"
  "c2.g02.t01 45 659"
  "c2.g02.t02 45 698"
)

mkdir -p audio media
for row in "${TAKES[@]}"; do
  read -r take frames frequency <<<"$row"
  samples=$((frames * SAMPLES_PER_FRAME))
  "$FFMPEG" -hide_banner -loglevel error -y \
    -f lavfi -i "sine=frequency=${frequency}:sample_rate=48000" \
    -af "atrim=end_sample=${samples},volume=0.25" \
    -ac 1 -ar 48000 -c:a pcm_s16le \
    -map_metadata -1 -fflags +bitexact -flags:a +bitexact \
    "audio/${take}.wav"
done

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
  "segments/c1.s01.json": { name: "segment.spec", version: "1.0" },
  "segments/c1.s02.json": { name: "segment.spec", version: "1.0" },
  "segments/c2.s01.json": { name: "segment.spec", version: "1.0" },
  "timeline.json": { name: "timeline", version: "1.0" },
  "art/ly-ca-phe.svg": null,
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
