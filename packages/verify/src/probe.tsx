// Đo hộp trong trang dựng. Kit không đổi: probe chạy cùng cảnh, đọc DOM bằng `data-box` và `data-actor`,
// rồi phát một dòng console mà phía Node bắt bằng onBrowserLog của renderFrames.
import { useLayoutEffect, useMemo } from "react";
import type { ComponentType, FC } from "react";
import { continueRender, delayRender, useCurrentFrame } from "remotion";
import { BOX_KINDS, round2 } from "./boxes.ts";
import type { BoxKind, BoxRow } from "./boxes.ts";
import { PROBE_PREFIX } from "./probe-protocol.ts";


function effectiveOpacity(element: Element): number {
  let opacity = 1;
  for (let node: Element | null = element; node !== null; node = node.parentElement) {
    const style = getComputedStyle(node);
    if (style.display === "none" || style.visibility === "hidden") return 0;
    opacity *= Number(style.opacity);
  }
  return opacity;
}

// Hàm thuần theo DOM: dùng được trong ca thử với jsdom-like, và trong trang dựng thật.
export function collectBoxes(root: ParentNode, frame: number): BoxRow[] {
  const rows: BoxRow[] = [];
  for (const element of Array.from(root.querySelectorAll("[data-box]"))) {
    const box = element.getAttribute("data-box");
    const actor = element.getAttribute("data-actor");
    if (box === null || !(BOX_KINDS as readonly string[]).includes(box)) {
      throw new Error(`VERIFY_PROBE_BOX: data-box="${String(box)}" ngoài text, art, decor`);
    }
    if (actor === null || actor === "") {
      throw new Error(`VERIFY_PROBE_ACTOR: phần tử data-box="${box}" thiếu data-actor`);
    }
    const rect = element.getBoundingClientRect();
    rows.push({
      frame,
      actor,
      box: box as BoxKind,
      x: round2(rect.x),
      y: round2(rect.y),
      w: round2(rect.width),
      h: round2(rect.height),
      opacity: round2(effectiveOpacity(element)),
    });
  }
  return rows;
}

export const BoxProbe: FC = () => {
  const frame = useCurrentFrame();
  // Mỗi khung một lần giữ: Remotion tua khung bằng cách dựng lại cùng cây React.
  const handle = useMemo(() => delayRender(`okol-box-probe-${frame}`), [frame]);
  useLayoutEffect(() => {
    // Chờ tới khi handle của probe là handle duy nhất còn giữ: mọi delayRender khác (font của kit, ảnh) đã xong.
    // Một frame hoặc hai rAF không đủ khi font nạp chậm; khung sẽ chụp đúng, còn hộp lại đo bằng font thay thế.
    const settle = (): void => {
      if (window.remotion_delayRenderHandles.some((other) => other !== handle)) {
        requestAnimationFrame(settle);
        return;
      }
      // Hai lần rAF để bố cục sau khi font áp dụng đã ổn định trước khi đo.
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const rows = collectBoxes(document.body, frame);
          console.log(`${PROBE_PREFIX}${JSON.stringify({ frame, rows })}`);
          continueRender(handle);
        });
      });
    };
    requestAnimationFrame(settle);
  }, [frame, handle]);
  return null;
};

// Bọc một cảnh để mỗi khung dựng đều phát hộp của nó.
export function withBoxProbe<P extends object>(Scene: ComponentType<P>): FC<P> {
  const Probed: FC<P> = (props) => (
    <>
      <Scene {...props} />
      <BoxProbe />
    </>
  );
  return Probed;
}
