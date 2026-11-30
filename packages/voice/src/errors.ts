// Mã lỗi tiền tố VOICE_ theo docs/conventions.md mục 5.2.
export type VoiceErrorCode =
  | "VOICE_BAD_AUDIO"
  | "VOICE_TAKE_SILENT"
  | "VOICE_UNKNOWN_BEAT"
  | "VOICE_TOKENS_MISMATCH"
  | "VOICE_TOKEN_UNUSED"
  | "VOICE_CUE_UNKNOWN_BEAT"
  | "VOICE_CUE_UNRESOLVED"
  | "VOICE_CUE_AMBIGUOUS"
  | "VOICE_CUE_OUT_OF_RANGE"
  | "VOICE_ALIGNER_FAILED"
  | "VOICE_CACHE_CORRUPT"
  | "VOICE_PROVIDER_FAILED";

export class VoiceError extends Error {
  readonly code: VoiceErrorCode;

  constructor(code: VoiceErrorCode, message: string) {
    super(`${code}: ${message}`);
    this.name = "VoiceError";
    this.code = code;
  }
}
