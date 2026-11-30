import type { FC } from "react";
import { Caption, Stage, Zone, boxProps, useCue } from "@okol/kit";

// Beat c1.b02: nhiệt kế bên phải là tiêu điểm, ly ở giữa lùi xuống, chữ 200°C hiện ở mốc "200". Khung cuối là tư thế ly-giua-khung.
export const Scene: FC = () => {
  const start = useCue("c1.b02", 0, { lead: 2 });
  const degrees = useCue("c1.b02", 5, { lead: 2 });
  return (
    <Stage>
      <Zone name="center">
        <div {...boxProps("art", "ly-ca-phe")} style={{ width: 360, height: 360, borderRadius: 40, backgroundColor: "#a47551", opacity: 0.5 }} />
      </Zone>
      <Zone name="right">
        <div {...boxProps("art", "nhiet-ke")} style={{ width: 60, height: 420, borderRadius: 30, backgroundColor: "#c2410c", opacity: start.reached ? 1 : 0 }} />
      </Zone>
      <Zone name="top-right">
        <div {...boxProps("text", "nhan-nhiet-do")} style={{ fontSize: 96, fontWeight: 700, opacity: degrees.reached ? 1 : 0 }}>
          200°C
        </div>
      </Zone>
      <Caption text="Hạt được rang ở khoảng 200 độ." />
    </Stage>
  );
};
