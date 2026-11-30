// Phép thử nối cho câu hỏi 1 của K0: khung B và edit list của MP4 có làm lệch khi nối không nén lại không.
// Nguồn là fixtures/demo/media/testsrc.mp4 (90 khung chuyển động); mỗi layout cắt vài clip, mã hoá theo hồ sơ,
// nối bằng concat demuxer -c copy, rồi so MD5 từng khung và mốc thời gian của bản nối với các clip ghép lại.
import { statSync } from "node:fs";
import path from "node:path";
import type { EncodeProfile } from "@okol/contracts";
import { concatClips } from "./concat.ts";
import { ffmpeg } from "./ffmpeg.ts";
import { compareConcat, frameHashes } from "./frames.ts";
import type { ConcatComparison } from "./frames.ts";
import { encodeArgs } from "./profile.ts";

// Mỗi layout là danh sách [giây bắt đầu, số khung] cắt từ nguồn 30 khung/giây.
export const LAYOUTS: Readonly<Record<string, readonly (readonly [number, number])[]>> = {
  "ba clip 30 khung": [[0, 30], [1, 30], [2, 30]],
  "hai clip 45 và 37 khung (37 không chia hết GOP)": [[0, 45], [1.5, 37]],
};

export async function makeClip(source: string, startSeconds: number, frames: number, profile: EncodeProfile, output: string): Promise<void> {
  await ffmpeg(["-ss", String(startSeconds), "-i", source, "-frames:v", String(frames), ...encodeArgs(profile), output]);
}

export interface ExperimentRow extends ConcatComparison {
  readonly bFrames: number;
  readonly layout: string;
  readonly clipBytes: number;
  readonly concatBytes: number;
}

export async function runConcatExperiment(source: string, base: EncodeProfile, bFramesValues: readonly number[], workDir: string): Promise<ExperimentRow[]> {
  const rows: ExperimentRow[] = [];
  for (const bFrames of bFramesValues) {
    const profile: EncodeProfile = { ...base, bFrames };
    for (const [layout, parts] of Object.entries(LAYOUTS)) {
      const tag = `b${bFrames}-${Object.keys(LAYOUTS).indexOf(layout)}`;
      const clips: string[] = [];
      for (const [i, [start, frames]] of parts.entries()) {
        const clip = path.join(workDir, `${tag}-clip${i}.mp4`);
        await makeClip(source, start, frames, profile, clip);
        clips.push(clip);
      }
      const output = path.join(workDir, `${tag}-concat.mp4`);
      await concatClips(clips, output, profile);
      const comparison = compareConcat(await Promise.all(clips.map((clip) => frameHashes(clip))), await frameHashes(output), profile.fps);
      rows.push({
        ...comparison,
        bFrames,
        layout,
        clipBytes: clips.reduce((sum, clip) => sum + statSync(clip).size, 0),
        concatBytes: statSync(output).size,
      });
    }
  }
  return rows;
}
