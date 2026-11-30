import type { FC } from "react";
import { useGsapTimeline } from "@remotion/gsap";
import type { GsapTimelineBuildContext } from "@remotion/gsap";
import { Stage, boxProps, zoneCenter } from "@okol/kit";

// Spike: useGsapTimeline đặt timeline GSAP và tua theo số khung của Remotion.
export const SpikeGsap: FC = () => {
  const from = zoneCenter("left");
  const ref = useGsapTimeline<HTMLDivElement>(({ timeline, selector }: GsapTimelineBuildContext<HTMLDivElement>) => {
    timeline
      .fromTo(selector(".qua-cau"), { x: 0, scale: 0.5 }, { x: 1000, scale: 1, duration: 1, ease: "power2.inOut" })
      .to(selector(".qua-cau"), { rotation: 180, duration: 0.8, ease: "back.out(1.7)" }, ">");
  });
  return (
    <Stage>
      <div ref={ref} style={{ position: "absolute", inset: 0 }}>
        <div
          className="qua-cau"
          {...boxProps("art", "qua-cau")}
          style={{ position: "absolute", left: from.x - 100, top: from.y - 100, width: 200, height: 200, borderRadius: 40, backgroundColor: "#0e7490" }}
        />
      </div>
    </Stage>
  );
};
