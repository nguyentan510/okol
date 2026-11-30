import { createContext, createElement, useContext } from "react";
import type { FC, ReactNode } from "react";
import { useCurrentFrame } from "remotion";
import { cueState, resolveCueFrame } from "./cue.ts";
import type { Cue, CueState } from "./cue.ts";

const CueContext = createContext<readonly Cue[]>([]);

// Cung cấp mốc lời của một phân đoạn (`segments[].cues` của timeline) cho cảnh bên trong.
export const CueProvider: FC<{ readonly cues: readonly Cue[]; readonly children: ReactNode }> = ({
  cues,
  children,
}) => createElement(CueContext.Provider, { value: cues }, children);

export interface UseCueOptions {
  // Số khung nguyên cho hình tới trước mốc lời.
  readonly lead?: number;
}

export function useCue(beatId: string, wordIndex = 0, options: UseCueOptions = {}): CueState {
  const cues = useContext(CueContext);
  const frame = useCurrentFrame();
  return cueState(frame, resolveCueFrame(cues, beatId, wordIndex), options.lead ?? 0);
}
