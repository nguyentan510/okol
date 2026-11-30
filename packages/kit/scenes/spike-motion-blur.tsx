import { useEffect } from "react";
import type { FC } from "react";
import { HtmlInCanvasMotionBlur } from "@remotion/motion-blur";
import { interpolate, isHtmlInCanvasSupported, useCurrentFrame } from "remotion";
import { HEIGHT, Stage, WIDTH, boxProps, zoneCenter } from "@okol/kit";

// useCurrentFrame phải được gọi bên trong phần tử con: mỗi mẫu nhoè đóng băng ở một khung phân số riêng.
const MovingBox: FC = () => {
  const frame = useCurrentFrame();
  const from = zoneCenter("left");
  const x = interpolate(frame, [0, 45], [from.x - 100, from.x + 1000], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <div
      {...boxProps("art", "qua-cau")}
      style={{ position: "absolute", left: x, top: from.y - 100, width: 200, height: 200, borderRadius: 40, backgroundColor: "#7c3aed" }}
    />
  );
};

// Spike: HtmlInCanvasMotionBlur lấy mẫu nhiều khung phân số của phần tử con.
export const SpikeMotionBlur: FC = () => {
  // Bằng chứng cho ADR: Chrome đã ghim có bật HTML-in-canvas hay không.
  useEffect(() => {
    console.log(`htmlInCanvasSupported=${String(isHtmlInCanvasSupported())} userAgent=${navigator.userAgent}`);
  }, []);
  return (
    <Stage>
      <HtmlInCanvasMotionBlur width={WIDTH} height={HEIGHT} shutterAngle={180} samples={8}>
        <MovingBox />
      </HtmlInCanvasMotionBlur>
    </Stage>
  );
};
