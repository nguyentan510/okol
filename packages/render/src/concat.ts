import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import type { EncodeProfile } from "@okol/contracts";
import { RenderError } from "./errors.ts";
import { ffmpeg } from "./ffmpeg.ts";
import { assertClip, ENCODE_PROFILE_TAG_KEY, profileTag } from "./profile.ts";

function listLine(file: string): string {
  return `file '${path.resolve(file).replaceAll("'", "'\\''")}'`;
}

// Nối các clip bằng concat demuxer với -c copy: không nén lại. Mọi clip phải cùng một hồ sơ.
export async function concatClips(clips: readonly string[], output: string, profile: EncodeProfile): Promise<number> {
  if (clips.length === 0) throw new RenderError("RENDER_CONCAT_EMPTY", "không có clip nào để nối");
  let expected = 0;
  for (const clip of clips) expected += await assertClip(clip, profile);
  const dir = mkdtempSync(path.join(os.tmpdir(), "okol-concat-"));
  try {
    const list = path.join(dir, "list.txt");
    writeFileSync(list, `${clips.map(listLine).join("\n")}\n`);
    mkdirSync(path.dirname(path.resolve(output)), { recursive: true });
    await ffmpeg(["-f", "concat", "-safe", "0", "-i", list, "-c", "copy", "-metadata", `${ENCODE_PROFILE_TAG_KEY}=${profileTag(profile)}`, "-movflags", "+faststart", output]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  const actual = await assertClip(output, profile);
  if (actual !== expected) {
    throw new RenderError("RENDER_CONCAT_COUNT", `bản nối có ${actual} khung, các clip có tổng ${expected}`);
  }
  return actual;
}
