import type { FC } from "react";
import { Composition } from "remotion";
import {
  COMPOSITION_ID,
  DURATION_IN_FRAMES,
  FPS,
  HEIGHT,
  WIDTH,
} from "./constants.ts";
import { Empty } from "./Empty.tsx";

export const Root: FC = () => {
  return (
    <Composition
      id={COMPOSITION_ID}
      component={Empty}
      width={WIDTH}
      height={HEIGHT}
      fps={FPS}
      durationInFrames={DURATION_IN_FRAMES}
    />
  );
};
