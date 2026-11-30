import type { FC } from "react";
import { AbsoluteFill } from "remotion";
import { BACKGROUND_COLOR } from "./constants.ts";

export const Empty: FC = () => {
  return <AbsoluteFill style={{ backgroundColor: BACKGROUND_COLOR }} />;
};
