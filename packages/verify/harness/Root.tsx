import type { FC } from "react";
import { Composition } from "remotion";
import { Scene } from "./Scene.tsx";
import type { Fault } from "./Scene.tsx";

export const HARNESS_ID = "probe-scene";
export const HARNESS_FRAMES = 30;

export const Root: FC = () => (
  <Composition
    id={HARNESS_ID}
    component={Scene}
    width={640}
    height={360}
    fps={30}
    durationInFrames={HARNESS_FRAMES}
    defaultProps={{ fault: "none" as Fault }}
  />
);
