import type { FC } from "react";
import { boxProps } from "./box.ts";
import { Zone } from "./Stage.tsx";

// Phụ đề (`text` trong beat) ở vùng `caption`.
export const Caption: FC<{ readonly text: string; readonly actor?: string }> = ({
  text,
  actor = "phu-de",
}) => (
  <Zone name="caption">
    <div
      {...boxProps("text", actor)}
      style={{ fontSize: 56, fontWeight: 700, lineHeight: 1.25, textAlign: "center" }}
    >
      {text}
    </div>
  </Zone>
);
