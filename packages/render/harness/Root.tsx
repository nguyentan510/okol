import type { FC } from "react";
import { AbsoluteFill, Composition, useCurrentFrame } from "remotion";
import { CueProvider, FPS, HEIGHT, WIDTH } from "@okol/kit";
import { withBoxProbe } from "@okol/verify/probe";
import { SCENES } from "okol-scenes";

export const SEGMENT_COMPOSITION_ID = "segment";

// Dùng `type` thay `interface`: Remotion đòi props có chữ ký chỉ mục.
export type SegmentProps = {
  durationFrames: number;
  cues: { beatId: string; wordIndex: number; frame: number }[];
  // Số khung của từng cảnh, cùng thứ tự với SCENES; tổng bằng durationFrames.
  sceneFrames: number[];
};

// Cảnh nào đang hoạt động được gắn trực tiếp chứ không qua <Sequence>: <Sequence> làm useCurrentFrame thành khung của cảnh,
// còn mốc lời của kit tính từ đầu phân đoạn. Cảnh luôn thấy số khung của phân đoạn.
const SegmentView: FC<SegmentProps> = ({ cues, sceneFrames }) => {
  const frame = useCurrentFrame();
  let start = 0;
  const active = SCENES.map((Scene, index) => {
    const from = start;
    start += sceneFrames[index] ?? 0;
    return frame >= from && frame < start ? <Scene key={index} /> : null;
  });
  return (
    <CueProvider cues={cues}>
      <AbsoluteFill>{active}</AbsoluteFill>
    </CueProvider>
  );
};

const Probed = withBoxProbe(SegmentView);

export const Root: FC = () => (
  <Composition
    id={SEGMENT_COMPOSITION_ID}
    component={Probed}
    width={WIDTH}
    height={HEIGHT}
    fps={FPS}
    durationInFrames={FPS}
    defaultProps={{ durationFrames: FPS, cues: [], sceneFrames: [FPS] } satisfies SegmentProps}
    calculateMetadata={({ props }) => ({ durationInFrames: props.durationFrames })}
  />
);
