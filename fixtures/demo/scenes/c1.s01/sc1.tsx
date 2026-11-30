import type { FC } from "react";
import { Caption, Stage, Zone, boxProps, useCue } from "@okol/kit";

// Beat c1.b01: hạt rơi vào giữa khung. Ly chỉ vào ở cảnh 2 (mốc đầu beat c1.b02, tư thế ly-giua-khung).
export const Scene: FC = () => {
  const cue = useCue("c1.b01", 0, { lead: 2 });
  return (
    <Stage>
      <Zone name="center">
        <div
          {...boxProps("art", "hat-ca-phe")}
          style={{ width: 120, height: 160, borderRadius: 60, backgroundColor: "#6f4e37", opacity: cue.reached ? 1 : 0 }}
        />
      </Zone>
      <Caption text="Mỗi sáng, một ly cà phê bắt đầu từ một hạt." />
    </Stage>
  );
};
