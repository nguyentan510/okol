// FPS và SAMPLES_PER_FRAME lấy từ hợp đồng để không có hai nguồn sự thật.
export { FPS, SAMPLES_PER_FRAME } from "@okol/contracts";

export const WIDTH = 1920;
export const HEIGHT = 1080;

// Lề an toàn quanh sân khấu và dải phụ đề; xem docs/adr/0003-kit-san-khau-va-spike-api.md.
export const SAFE_MARGIN = 96;
export const CAPTION_HEIGHT = 180;

export const FONT_FAMILY = "Be Vietnam Pro";
export const BACKGROUND_COLOR = "#f4efe6";
export const TEXT_COLOR = "#1f1b16";
