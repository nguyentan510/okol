import type { FC } from "react";
import { Composition } from "remotion";
import { FPS, HEIGHT, WIDTH } from "@okol/kit";
import { DeterminismPlain } from "../scenes/determinism-plain.tsx";
import { SpikeGsap } from "../scenes/spike-gsap.tsx";
import { SpikeMotionBlur } from "../scenes/spike-motion-blur.tsx";

// 60 khung ở 30 khung/giây = 2 giây.
export const HARNESS_COMPOSITIONS = [
  { id: "plain", component: DeterminismPlain },
  { id: "spike-gsap", component: SpikeGsap },
  { id: "spike-motion-blur", component: SpikeMotionBlur },
] as const;

export const Root: FC = () => (
  <>
    {HARNESS_COMPOSITIONS.map(({ id, component }) => (
      <Composition key={id} id={id} component={component} width={WIDTH} height={HEIGHT} fps={FPS} durationInFrames={60} />
    ))}
  </>
);
