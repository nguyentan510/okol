import type { FC } from "react";
import { Caption, Stage, Zone, boxProps, useCue } from "@okol/kit";

// Ba beat trong một cảnh: bột chảy vào ly (c2.b01), cân hiện 7 g (c2.b02), ly phóng to chiếm khung (c2.b03).
// Khung đầu là tư thế ly-thu-nho-goc-trai.
export const Scene: FC = () => {
  const grind = useCue("c2.b01", 0, { lead: 2 });
  const weigh = useCue("c2.b02", 0, { lead: 2 });
  const grams = useCue("c2.b02", 6, { lead: 2 });
  const finish = useCue("c2.b03", 0, { lead: 2 });
  const caption = finish.reached
    ? "Và thế là bạn có ly cà phê của mình."
    : weigh.reached
      ? "Một ly espresso chỉ cần khoảng 7 gam bột."
      : "Rồi hạt được xay và pha.";
  return (
    <Stage>
      <Zone name={finish.reached ? "full" : weigh.reached ? "left" : "top-left"}>
        <div
          {...boxProps("art", "ly-ca-phe")}
          style={{ width: finish.reached ? 640 : 120, height: finish.reached ? 640 : 120, borderRadius: 40, backgroundColor: "#a47551", opacity: finish.reached ? 1 : 0.5 }}
        />
      </Zone>
      {finish.reached ? null : (
        <Zone name="center">
          {weigh.reached ? (
            <div {...boxProps("art", "can-dien-tu")} style={{ width: 320, height: 200, borderRadius: 24, backgroundColor: "#d4d4d8" }} />
          ) : (
            <div {...boxProps("art", "bot-ca-phe")} style={{ width: 160, height: 100, borderRadius: 50, backgroundColor: "#4b2e1e", opacity: grind.reached ? 1 : 0 }} />
          )}
        </Zone>
      )}
      <Zone name="top">
        <div {...boxProps("text", "nhan-bay-gam")} style={{ fontSize: 96, fontWeight: 700, opacity: grams.reached && !finish.reached ? 1 : 0 }}>
          7 g
        </div>
      </Zone>
      <Caption text={caption} />
    </Stage>
  );
};
