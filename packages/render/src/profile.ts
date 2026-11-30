import type { EncodeProfile } from "@okol/contracts";
import { hashJson, loadEncodeProfile } from "@okol/store";
import { RenderError } from "./errors.ts";
import { ffprobe } from "./ffmpeg.ts";

export const ENCODE_PROFILE_TAG_KEY = "comment";

export function loadProfile(file: string): EncodeProfile {
  return loadEncodeProfile(file);
}

// Thẻ ghi vào metadata của clip: định danh, phiên bản và hash nội dung hồ sơ.
// ffprobe không đọc được crf hay preset từ luồng, nên thẻ này là cách phân biệt hai clip chỉ khác tham số nén.
export function profileTag(profile: EncodeProfile): string {
  return `okol-encode-profile=${profile.id}@${profile.profileVersion}:${hashJson(profile).slice(0, 16)}`;
}

// Tham số x264 và metadata cho một clip theo hồ sơ. Không có track tiếng.
export function encodeArgs(profile: EncodeProfile): string[] {
  return [
    "-an",
    "-c:v", "libx264",
    "-profile:v", profile.codecProfile,
    "-preset", profile.preset,
    "-crf", String(profile.crf),
    "-pix_fmt", profile.pixelFormat,
    "-r", String(profile.fps),
    "-bf", String(profile.bFrames),
    "-g", String(profile.gopFrames),
    "-keyint_min", String(profile.gopFrames),
    "-sc_threshold", "0",
    "-colorspace", profile.colorSpace,
    "-color_primaries", profile.colorSpace,
    "-color_trc", profile.colorSpace,
    "-color_range", profile.colorRange,
    "-metadata", `${ENCODE_PROFILE_TAG_KEY}=${profileTag(profile)}`,
    "-movflags", "+faststart",
  ];
}

// ffprobe đi kèm Remotion in profile H.264 dưới dạng số profile_idc, bản khác in tên.
const PROFILE_NAMES: Readonly<Record<EncodeProfile["codecProfile"], readonly string[]>> = {
  high: ["High", "100"],
  main: ["Main", "77"],
  baseline: ["Baseline", "Constrained Baseline", "66"],
};

export interface ClipCheck {
  readonly ok: boolean;
  // Mỗi phần tử một điểm lệch, kèm giá trị thật và giá trị cần.
  readonly mismatches: readonly string[];
  readonly frameCount: number | null;
}

// Kiểm một clip so với hồ sơ: cấu trúc luồng, thẻ hồ sơ, không có track tiếng, số khung nguyên.
export async function checkClip(file: string, profile: EncodeProfile): Promise<ClipCheck> {
  const probe = await ffprobe(file);
  const mismatches: string[] = [];
  const expect = (name: string, actual: unknown, wanted: unknown): void => {
    if (actual !== wanted) mismatches.push(`${name}: có ${String(actual)}, cần ${String(wanted)}`);
  };
  const videos = probe.streams.filter((s) => s.codec_type === "video");
  expect("số luồng hình", videos.length, 1);
  expect("số luồng tiếng", probe.streams.filter((s) => s.codec_type === "audio").length, 0);
  expect("tổng số luồng", probe.streams.length, 1);
  const video = videos[0];
  if (video !== undefined) {
    expect("codec", video.codec_name, profile.codec);
    const names = PROFILE_NAMES[profile.codecProfile];
    expect("codecProfile", names.includes(String(video.profile)) ? profile.codecProfile : video.profile, profile.codecProfile);
    expect("pixelFormat", video.pix_fmt, profile.pixelFormat);
    expect("width", video.width, profile.width);
    expect("height", video.height, profile.height);
    expect("r_frame_rate", video.r_frame_rate, `${profile.fps}/1`);
    expect("avg_frame_rate", video.avg_frame_rate, `${profile.fps}/1`);
    expect("colorSpace", video.color_space, profile.colorSpace);
    expect("colorRange", video.color_range, profile.colorRange);
    const usesB = (video.has_b_frames ?? 0) > 0;
    expect("khung B", usesB ? "có" : "không", profile.bFrames > 0 ? "có" : "không");
  }
  expect("container", probe.format.format_name?.split(",").includes("mp4") === true ? "mp4" : probe.format.format_name, profile.container);
  expect("thẻ hồ sơ", probe.format.tags?.[ENCODE_PROFILE_TAG_KEY], profileTag(profile));
  const frameCount = video?.nb_read_frames === undefined ? null : Number(video.nb_read_frames);
  if (frameCount === null || !Number.isInteger(frameCount) || frameCount < 1) mismatches.push("số khung không phải số nguyên dương");
  return { ok: mismatches.length === 0, mismatches, frameCount };
}

export async function assertClip(file: string, profile: EncodeProfile): Promise<number> {
  const result = await checkClip(file, profile);
  if (!result.ok || result.frameCount === null) {
    throw new RenderError("RENDER_PROFILE_MISMATCH", `${file} lệch hồ sơ ${profile.id}@${profile.profileVersion}: ${result.mismatches.join("; ")}`);
  }
  return result.frameCount;
}
