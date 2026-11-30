import type { FC } from "react";
import { Composition } from "remotion";
import { FallbackScene, KitFastScene, KitSlowScene } from "./Scene.tsx";

export const FONT_FRAMES = 8;
export const FONT_COMPOSITIONS = [
  { id: "fonts-kit", component: KitFastScene },
  { id: "fonts-kit-slow", component: KitSlowScene },
  { id: "fonts-fallback", component: FallbackScene },
] as const;

export const Root: FC = () => (
  <>
    {FONT_COMPOSITIONS.map(({ id, component }) => (
      <Composition key={id} id={id} component={component} width={640} height={360} fps={30} durationInFrames={FONT_FRAMES} />
    ))}
  </>
);
