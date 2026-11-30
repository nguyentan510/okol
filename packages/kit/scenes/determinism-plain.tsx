import type { FC } from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Caption, CueProvider, Stage, Zone, boxProps, useCue, zoneCenter } from "@okol/kit";

// Cảnh thường: không 3D, không nhoè; chuyển động bám mốc lời, hình tới sớm 3 khung.
const CUES = [
  { beatId: "c1.b01", wordIndex: 0, frame: 6 },
  { beatId: "c1.b01", wordIndex: 3, frame: 30 },
] as const;

const Mover: FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const first = useCue("c1.b01", 0, { lead: 3 });
  const second = useCue("c1.b01", 3, { lead: 3 });
  const enter = spring({ frame: first.framesSince, fps, config: { damping: 200 }, durationInFrames: 24 });
  const travel = spring({ frame: second.framesSince, fps, config: { damping: 200 }, durationInFrames: 24 });
  const pulse = interpolate(frame, [0, 59], [0.9, 1.1]);
  const from = zoneCenter("left");
  const to = zoneCenter("right");
  const x = interpolate(travel, [0, 1], [from.x, to.x]);
  return (
    <>
      <div
        {...boxProps("art", "hinh-tron")}
        style={{
          position: "absolute",
          left: x - 120,
          top: from.y - 120,
          width: 240,
          height: 240,
          borderRadius: 120,
          backgroundColor: "#c2410c",
          opacity: enter,
          transform: `scale(${pulse * enter})`,
        }}
      />
      <div
        {...boxProps("decor", "duong-ke")}
        style={{ position: "absolute", left: 96, top: 700, width: interpolate(travel, [0, 1], [0, 1728]), height: 8, backgroundColor: "#1f1b16" }}
      />
    </>
  );
};

export const DeterminismPlain: FC = () => (
  <CueProvider cues={CUES}>
    <Stage>
      <Mover />
      <Zone name="top">
        <div {...boxProps("text", "tieu-de")} style={{ fontSize: 72, fontWeight: 700, whiteSpace: "nowrap" }}>
          Quy trình ủ cà phê
        </div>
      </Zone>
      <Caption text="Ủ lạnh chiết xuất chậm, ít chua hơn." />
    </Stage>
  </CueProvider>
);
