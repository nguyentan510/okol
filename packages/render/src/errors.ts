// Mã lỗi RENDER_*; thông báo tiếng Việt kèm mã tiếng Anh (docs/conventions.md mục 1.1).
export type RenderErrorCode =
  | "RENDER_FFMPEG_FAILED"
  | "RENDER_FFMPEG_TIMEOUT"
  | "RENDER_PROFILE_MISMATCH"
  | "RENDER_CONCAT_EMPTY"
  | "RENDER_CONCAT_COUNT"
  | "RENDER_AUDIO_FORMAT"
  | "RENDER_SCENE_KIND"
  | "RENDER_SCENE_MISSING"
  | "RENDER_SCENE_SPLIT"
  | "RENDER_TIMEOUT"
  | "RENDER_CONCURRENCY";

export class RenderError extends Error {
  readonly code: RenderErrorCode;

  constructor(code: RenderErrorCode, message: string) {
    super(`${code}: ${message}`);
    this.name = "RenderError";
    this.code = code;
  }
}
