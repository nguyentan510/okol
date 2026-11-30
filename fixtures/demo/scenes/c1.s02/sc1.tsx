import type { FC } from "react";
import { Caption, Stage, Zone, boxProps, useCue } from "@okol/kit";

// Beat c1.b03: ba hạt xếp hàng từ nhạt tới sẫm; hạt sẫm là tiêu điểm, hiện ở mốc "sẫm"; ly thu về góc trái ở lần "càng" thứ ba.
const Bean: FC<{ actor: string; color: string; shown: boolean }> = ({ actor, color, shown }) => (
  <div {...boxProps("art", actor)} style={{ width: 120, height: 160, borderRadius: 60, backgroundColor: color, opacity: shown ? 1 : 0.4 }} />
);

export const Scene: FC = () => {
  const start = useCue("c1.b03", 0, { lead: 2 });
  const dark = useCue("c1.b03", 5, { lead: 2 });
  const cup = useCue("c1.b03", 7, { lead: 2 });
  return (
    <Stage>
      <Zone name="top-left">
        <div {...boxProps("art", "ly-ca-phe")} style={{ width: cup.reached ? 90 : 160, height: cup.reached ? 90 : 160, borderRadius: 20, backgroundColor: "#a47551", opacity: 0.5 }} />
      </Zone>
      <Zone name="left">
        <Bean actor="hat-nhat" color="#c8a27a" shown={start.reached} />
      </Zone>
      <Zone name="center">
        <Bean actor="hat-vua" color="#8a5a3c" shown={start.reached} />
      </Zone>
      <Zone name="right">
        <Bean actor="hat-sam" color="#3b2418" shown={dark.reached} />
      </Zone>
      <Caption text="Rang càng lâu, hạt càng sẫm và càng đắng." />
    </Stage>
  );
};
