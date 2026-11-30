import type { FC } from "react";
import { Easing, interpolate } from "remotion";
import { Caption, Stage, Zone, boxProps, cueProgress, useCue } from "@okol/kit";
import type { ZoneName } from "@okol/kit";

// Cảnh vàng "so sánh": hai đối tượng chạy trên hai làn cùng quãng đường, rồi nhường chỗ cho hai cột thời gian đặt cạnh nhau.
// Hai làn và hai cột là hai nhóm so le (bộ phận thứ hai theo sau 3–4 khung). Hai người biến mất ở beat cuối nên khung cuối không đủ để kể lại cuộc đua.

const TRACK = "#dccfbb";
const WALK = "#2f7d6d";
const BIKE = "#c2410c";
const LINE = "#1f1b16";

// Làn cao 406, đỉnh ở y=214 (vạch đích), đáy ở y=620; tâm ô giữa là y=450.
const LANE_SHIFT = -33;
const RUN_FROM = 134;
const RUN_TO = -200;
// Cột thời gian cùng đáy với làn (y=620): 40 phút cao 360, 12 phút cao 108.
const BAR_BASE = 620;
const BAR_WIDTH = 110;

const OUT = Easing.bezier(0.22, 1, 0.36, 1);
// Người đi bộ khởi động nhanh rồi chậm dần tới đích: còn gia tốc nhưng không đều.
const WALK_CURVE = Easing.bezier(0.25, 0.6, 0.35, 1);

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

// Tiến độ 0–1 của một chuyển động dài `frames` khung, tính từ khung tới mốc (đã trừ `lead`) cộng `delay` khung so le.
function useRun(beatId: string, word: number, lead: number, frames: number, delay = 0): number {
  const cue = useCue(beatId, word, { lead });
  return cueProgress(Math.max(0, cue.framesSince - delay), frames);
}

const FinishLine: FC = () => {
  const draw = OUT(useRun("c1.b01", 2, 3, 24));
  return (
    <Zone name="top">
      <div {...boxProps("decor", "vach-dich")} style={{ width: 1400, height: 8, flexShrink: 0, borderRadius: 4, backgroundColor: LINE, transform: `scaleX(${draw})` }} />
    </Zone>
  );
};

const Distance: FC = () => {
  const t = OUT(useRun("c1.b01", 4, 3, 12));
  return (
    <Zone name="top">
      <div {...boxProps("text", "nhan-ba-km")} style={{ fontSize: 60, fontWeight: 700, opacity: t, transform: `translateY(${-64 - (1 - t) * 16}px)` }}>
        3 km
      </div>
    </Zone>
  );
};

// Làn mọc từ đáy lên; làn thứ hai so le `delay` khung sau làn thứ nhất.
const Lane: FC<{ readonly actor: string; readonly zone: ZoneName; readonly delay: number }> = ({ actor, zone, delay }) => {
  const grow = OUT(useRun("c1.b01", 2, 3, 26, delay));
  return (
    <Zone name={zone}>
      <div {...boxProps("decor", actor)} style={{ width: 80, height: 406, borderRadius: 40, backgroundColor: TRACK, transformOrigin: "50% 100%", transform: `translateY(${LANE_SHIFT}px) scaleY(${grow})` }} />
    </Zone>
  );
};

// Người chạy: hiện ở đáy làn ở mốc vào, chạy lên đích ở mốc chạy, nhường chỗ cho cột thời gian ở beat cuối.
const Runner: FC<{
  readonly actor: string;
  readonly zone: ZoneName;
  readonly color: string;
  readonly width: number;
  readonly height: number;
  readonly enter: number;
  readonly runBeat: string;
  readonly runFrames: number;
  readonly curve: (t: number) => number;
}> = ({ actor, zone, color, width, height, enter, runBeat, runFrames, curve }) => {
  const appear = OUT(useRun("c1.b01", enter, 3, 12));
  const go = curve(useRun(runBeat, 0, 3, runFrames));
  const leave = OUT(useRun("c1.b04", 0, 3, 14));
  const shown = appear * (1 - leave);
  return (
    <Zone name={zone}>
      <div
        {...boxProps("art", actor)}
        style={{ width, height, borderRadius: height / 2, backgroundColor: color, opacity: shown, transform: `translateY(${interpolate(go, [0, 1], [RUN_FROM, RUN_TO])}px) scale(${0.5 + 0.5 * appear - 0.3 * leave})` }}
      />
    </Zone>
  );
};

const TimeLabel: FC<{ readonly actor: string; readonly zone: ZoneName; readonly text: string; readonly beatId: string }> = ({ actor, zone, text, beatId }) => {
  const t = OUT(useRun(beatId, 5, 3, 12));
  return (
    <Zone name={zone}>
      <div {...boxProps("text", actor)} style={{ fontSize: 72, fontWeight: 700, opacity: t, transform: `translateY(${(1 - t) * 20}px)` }}>
        {text}
      </div>
    </Zone>
  );
};

// Cột thời gian mọc từ đáy; cột thứ hai so le `delay` khung.
const Bar: FC<{ readonly actor: string; readonly color: string; readonly height: number; readonly dx: number; readonly delay: number }> = ({ actor, color, height, dx, delay }) => {
  const grow = OUT(useRun("c1.b04", 0, 3, 34, delay));
  const dy = BAR_BASE - (450 + height / 2);
  return (
    <Zone name="center">
      <div
        {...boxProps("art", actor)}
        style={{ width: BAR_WIDTH, height, borderRadius: "14px 14px 0 0", backgroundColor: color, transformOrigin: "50% 100%", transform: `translate(${dx}px, ${dy}px) scaleY(${grow})` }}
      />
    </Zone>
  );
};

const Ratio: FC = () => {
  const t = OUT(useRun("c1.b04", 5, 3, 14));
  return (
    <Zone name="center">
      <div {...boxProps("text", "nhan-gap-ba")} style={{ fontSize: 64, fontWeight: 700, opacity: t, transform: `translate(${220}px, ${70 + (1 - t) * 20}px)` }}>
        Gấp 3 lần
      </div>
    </Zone>
  );
};

const Subtitle: FC = () => {
  const second = useCue("c1.b02", 0, { lead: 2 }).reached;
  const third = useCue("c1.b03", 0, { lead: 2 }).reached;
  const fourth = useCue("c1.b04", 0, { lead: 2 }).reached;
  const text = fourth
    ? "Cùng đường, nhưng thời gian chênh nhau hơn ba lần."
    : third
      ? "Người đạp xe chỉ mất mười hai phút."
      : second
        ? "Người đi bộ mất gần bốn mươi phút."
        : "Cùng một quãng đường ba cây số, một người đi bộ và một người đạp xe.";
  return <Caption text={text} />;
};

export const Scene: FC = () => {
  return (
    <Stage>
      <FinishLine />
      <Distance />
      <Lane actor="duong-di-bo" zone="left" delay={0} />
      <Lane actor="duong-dap-xe" zone="right" delay={3} />
      <Runner actor="nguoi-di-bo" zone="left" color={WALK} width={72} height={72} enter={10} runBeat="c1.b02" runFrames={86} curve={WALK_CURVE} />
      <Runner actor="nguoi-dap-xe" zone="right" color={BIKE} width={96} height={56} enter={15} runBeat="c1.b03" runFrames={26} curve={OUT} />
      <TimeLabel actor="nhan-di-bo" zone="bottom-left" text="40 phút" beatId="c1.b02" />
      <TimeLabel actor="nhan-dap-xe" zone="bottom-right" text="12 phút" beatId="c1.b03" />
      <Bar actor="thanh-di-bo" color={WALK} height={360} dx={-160} delay={0} />
      <Bar actor="thanh-dap-xe" color={BIKE} height={108} dx={-20} delay={4} />
      <Ratio />
      <Subtitle />
    </Stage>
  );
};
