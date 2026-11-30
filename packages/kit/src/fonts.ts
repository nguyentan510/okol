import { useEffect, useState } from "react";
import { continueRender, delayRender } from "remotion";
import { FONT_FAMILY } from "./constants.ts";
import latin500 from "../fonts/be-vietnam-pro-latin-500-normal.woff2";
import latin700 from "../fonts/be-vietnam-pro-latin-700-normal.woff2";
import vietnamese500 from "../fonts/be-vietnam-pro-vietnamese-500-normal.woff2";
import vietnamese700 from "../fonts/be-vietnam-pro-vietnamese-700-normal.woff2";

const LATIN_RANGE =
  "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";
const VIETNAMESE_RANGE =
  "U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB";

const SOURCES = [
  { url: latin500, weight: "500", unicodeRange: LATIN_RANGE },
  { url: latin700, weight: "700", unicodeRange: LATIN_RANGE },
  { url: vietnamese500, weight: "500", unicodeRange: VIETNAMESE_RANGE },
  { url: vietnamese700, weight: "700", unicodeRange: VIETNAMESE_RANGE },
] as const;

let loading: Promise<void> | null = null;

// Nạp font từ file đóng gói trong package; không có yêu cầu mạng nào ra ngoài bundle.
function loadFonts(): Promise<void> {
  loading ??= Promise.all(
    SOURCES.map(async (source) => {
      const face = new FontFace(FONT_FAMILY, `url(${source.url})`, {
        weight: source.weight,
        unicodeRange: source.unicodeRange,
      });
      await face.load();
      document.fonts.add(face);
    }),
  ).then(() => undefined);
  return loading;
}

// Giữ khung lại tới khi font nạp xong, để không khung nào dựng bằng font thay thế.
export function useKitFonts(): void {
  const [handle] = useState(() => delayRender("okol-kit-fonts"));
  useEffect(() => {
    loadFonts().then(
      () => {
        continueRender(handle);
      },
      (error: unknown) => {
        throw error;
      },
    );
  }, [handle]);
}
