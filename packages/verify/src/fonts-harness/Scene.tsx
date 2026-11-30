// Cảnh thử cho ca "font nạp chậm" (ADR 0019). Chỉ dùng trong ca thử: nhập Stage của kit bằng đường tương đối
// vì @okol/verify không phụ thuộc @okol/kit.
import type { FC } from "react";
import { useCurrentFrame } from "remotion";
import { FONT_FAMILY, Stage } from "../../../kit/src/index.ts";
import { withBoxProbe } from "../probe.tsx";

export const FONT_TEXT = "Quá trình bay hơi";
export type FontMode = "kit" | "kit-slow" | "fallback";

// Làm chậm FontFace.load một lần cho cả trang: bắt chước font nạp lâu hơn hai lần requestAnimationFrame.
export const SLOW_FONT_MS = 1500;
let patched = false;
function slowDownFontLoading(): void {
  if (patched) return;
  patched = true;
  const original = FontFace.prototype.load;
  FontFace.prototype.load = function slowLoad(this: FontFace): Promise<FontFace> {
    return new Promise((resolve) => setTimeout(resolve, SLOW_FONT_MS)).then(() => original.call(this));
  };
}

const Text: FC<{ readonly family: string }> = ({ family }) => {
  const frame = useCurrentFrame();
  return (
    <div
      data-box="text"
      data-actor="chu"
      style={{ position: "absolute", left: 40, top: 40 + frame, fontSize: 48, fontWeight: 700, fontFamily: family, opacity: 1 }}
    >
      {FONT_TEXT}
    </div>
  );
};

const KitScene: FC<{ readonly slow: boolean }> = ({ slow }) => {
  if (slow) slowDownFontLoading();
  return (
    <Stage>
      <Text family={`"${FONT_FAMILY}", sans-serif`} />
    </Stage>
  );
};

export const KitFastScene = withBoxProbe(() => <KitScene slow={false} />);
export const KitSlowScene = withBoxProbe(() => <KitScene slow />);
// Đối chứng: cùng chữ, không Stage, font hệ thống. Hộp của nó là hộp "đo bằng font thay thế".
export const FallbackScene = withBoxProbe(() => (
  <div style={{ position: "absolute", inset: 0, background: "#f4efe6" }}>
    <Text family="sans-serif" />
  </div>
));
