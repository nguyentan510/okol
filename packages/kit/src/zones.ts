import { CAPTION_HEIGHT, HEIGHT, SAFE_MARGIN, WIDTH } from "./constants.ts";

// Tập vùng đóng. Thêm hoặc bớt một giá trị là đổi hợp đồng kit: chỉ qua gói tuần tự.
export const ZONES = [
  "top-left",
  "top",
  "top-right",
  "left",
  "center",
  "right",
  "bottom-left",
  "bottom",
  "bottom-right",
  "full",
  "caption",
] as const;

export type ZoneName = (typeof ZONES)[number];

export interface ZoneRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

const GRID_COLUMNS = 3;
const GRID_ROWS = 3;

// Vùng nội dung: sân khấu trừ lề an toàn và dải phụ đề.
export const CONTENT_AREA: ZoneRect = {
  x: SAFE_MARGIN,
  y: SAFE_MARGIN,
  width: WIDTH - 2 * SAFE_MARGIN,
  height: HEIGHT - 2 * SAFE_MARGIN - CAPTION_HEIGHT,
};

const CELL_WIDTH = CONTENT_AREA.width / GRID_COLUMNS;
const CELL_HEIGHT = CONTENT_AREA.height / GRID_ROWS;

function cell(column: number, row: number): ZoneRect {
  return {
    x: CONTENT_AREA.x + column * CELL_WIDTH,
    y: CONTENT_AREA.y + row * CELL_HEIGHT,
    width: CELL_WIDTH,
    height: CELL_HEIGHT,
  };
}

const RECTS: Readonly<Record<ZoneName, ZoneRect>> = {
  "top-left": cell(0, 0),
  top: cell(1, 0),
  "top-right": cell(2, 0),
  left: cell(0, 1),
  center: cell(1, 1),
  right: cell(2, 1),
  "bottom-left": cell(0, 2),
  bottom: cell(1, 2),
  "bottom-right": cell(2, 2),
  full: CONTENT_AREA,
  caption: {
    x: SAFE_MARGIN,
    y: HEIGHT - SAFE_MARGIN - CAPTION_HEIGHT,
    width: WIDTH - 2 * SAFE_MARGIN,
    height: CAPTION_HEIGHT,
  },
};

export function isZoneName(value: string): value is ZoneName {
  return (ZONES as readonly string[]).includes(value);
}

export function zoneRect(zone: ZoneName): ZoneRect {
  return RECTS[zone];
}

export function zoneCenter(zone: ZoneName): { readonly x: number; readonly y: number } {
  const rect = RECTS[zone];
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
}
