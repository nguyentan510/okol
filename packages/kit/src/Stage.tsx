import type { CSSProperties, FC, ReactNode } from "react";
import { AbsoluteFill } from "remotion";
import { BACKGROUND_COLOR, FONT_FAMILY, TEXT_COLOR } from "./constants.ts";
import { useKitFonts } from "./fonts.ts";
import { zoneRect } from "./zones.ts";
import type { ZoneName } from "./zones.ts";

export const Stage: FC<{ readonly children?: ReactNode }> = ({ children }) => {
  useKitFonts();
  return (
    <AbsoluteFill
      style={{
        backgroundColor: BACKGROUND_COLOR,
        color: TEXT_COLOR,
        fontFamily: `"${FONT_FAMILY}", sans-serif`,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

// Đặt nội dung vào một vùng của lưới; nội dung được căn giữa vùng.
export const Zone: FC<{
  readonly name: ZoneName;
  readonly children?: ReactNode;
  readonly style?: CSSProperties;
}> = ({ name, children, style }) => {
  const rect = zoneRect(name);
  return (
    <div
      data-zone={name}
      style={{
        position: "absolute",
        left: rect.x,
        top: rect.y,
        width: rect.width,
        height: rect.height,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        ...style,
      }}
    >
      {children}
    </div>
  );
};
