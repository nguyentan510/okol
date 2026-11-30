import type { FC } from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { withBoxProbe } from "../src/probe.tsx";

// Cảnh thử nhỏ có lỗi cài sẵn, chọn bằng prop `fault`. Mốc lời giả: tieu-de ở khung 3, hinh-tron ở khung 6.
export type Fault = "none" | "patch" | "text-missing" | "late-actor";

export const TEXT_CUE_FRAME = 3;
export const ART_CUE_FRAME = 6;
export const PATCH_FRAME = 15;
export const TEXT_MISSING_FROM = 12;
export const LATE_BY = 5;

const SceneInner: FC<{ readonly fault: Fault }> = ({ fault }) => {
  const frame = useCurrentFrame();
  // Hình tới sớm 1 khung so với mốc lời; ở lỗi late-actor tới muộn LATE_BY khung.
  const artAppear = fault === "late-actor" ? ART_CUE_FRAME + LATE_BY : ART_CUE_FRAME - 1;
  const x = interpolate(frame, [ART_CUE_FRAME, 24], [40, 440], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const showText = fault !== "text-missing" || frame < TEXT_MISSING_FROM;
  return (
    <div style={{ position: "absolute", inset: 0, backgroundColor: "#f4efe6", fontFamily: "sans-serif" }}>
      {showText ? (
        <div
          data-box="text"
          data-actor="tieu-de"
          style={{ position: "absolute", left: 40, top: 24, fontSize: 36, fontWeight: 700, color: "#1f1b16", opacity: frame >= TEXT_CUE_FRAME ? 1 : 0 }}
        >
          Ly ca phe
        </div>
      ) : null}
      <div
        data-box="art"
        data-actor="hinh-tron"
        style={{ position: "absolute", left: x, top: 120, width: 80, height: 80, borderRadius: 40, backgroundColor: "#c2410c", opacity: frame >= artAppear ? 1 : 0 }}
      />
      <div data-box="decor" data-actor="duong-ke" style={{ position: "absolute", left: 40, top: 240, width: 560, height: 4, backgroundColor: "#1f1b16" }} />
      {fault === "patch" && frame === PATCH_FRAME ? (
        <div style={{ position: "absolute", left: 300, top: 290, width: 24, height: 24, backgroundColor: "#7c3aed" }} />
      ) : null}
    </div>
  );
};

export const Scene = withBoxProbe(SceneInner);
