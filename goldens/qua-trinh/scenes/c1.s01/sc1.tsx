import type { FC } from "react";
import { Easing, interpolate, interpolateColors } from "remotion";
import { Caption, Stage, Zone, boxProps, cueProgress, useCue } from "@okol/kit";

// Cảnh vàng "quá trình": ba bước của vòng nước, mỗi bước gắn một mốc lời. Nhóm (hơi, mưa, gợn) so le theo `delay`; bộ phận đầu nhóm tới đúng mốc, các bộ phận sau theo sau.
// Mọi đường cong có gia tốc (không có chuyển động đều); chữ thiết kế đổi chỗ nhau nên khung cuối không đủ để kể lại quá trình.

const SUN = "#f2a900";
const LAKE = "#5b9bd5";
const VAPOR = "#d7e6f4";
const CLOUD_LIGHT = "#dfe6ee";
const CLOUD_DARK = "#7f8b9a";
const DROP = "#3f7fc0";

const OUT = Easing.bezier(0.22, 1, 0.36, 1);
const IN_OUT = Easing.inOut(Easing.cubic);
const IN = Easing.in(Easing.quad);

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
// Mờ dần có gia tốc; mờ tuyến tính là vận tốc hằng và bị dòng đường cong bắt.
const fade = (frame: number, frames: number): number => OUT(clamp01(frame / frames));

// Tiến độ 0–1 của một chuyển động dài `frames` khung, tính từ khung tới mốc (đã trừ `lead`) cộng `delay` khung so le.
function useRun(beatId: string, word: number, lead: number, frames: number, delay = 0): { readonly t: number; readonly f: number } {
  const cue = useCue(beatId, word, { lead });
  const f = cue.framesSince - delay;
  return { t: cueProgress(Math.max(0, f), frames), f };
}

const Sun: FC = () => {
  const { t } = useRun("c1.b01", 1, 2, 22);
  const grow = OUT(t);
  return (
    <Zone name="top-left">
      <div
        {...boxProps("art", "mat-troi")}
        style={{ width: 200, height: 200, borderRadius: 100, backgroundColor: SUN, transform: `scale(${0.82 + 0.18 * grow})`, boxShadow: `0 0 ${70 * grow}px ${22 * grow}px rgba(242, 169, 0, 0.45)` }}
      />
    </Zone>
  );
};

const Lake: FC = () => (
  <Zone name="bottom">
    <div {...boxProps("art", "ho-nuoc")} style={{ width: 1500, height: 150, flexShrink: 0, borderRadius: 48, backgroundColor: LAKE }} />
  </Zone>
);

// Sợi hơi: bay từ mặt hồ lên chân mây, loe ra khi lên, mờ dần khi nhập vào mây.
const Wisp: FC<{ readonly actor: string; readonly dx: number; readonly delay: number }> = ({ actor, dx, delay }) => {
  const { t, f } = useRun("c1.b01", 7, 3, 100, delay);
  const rise = IN_OUT(t);
  const opacity = 0.9 * fade(f, 10) * (1 - fade(f - 92, 14));
  return (
    <Zone name="center">
      <div
        {...boxProps("art", actor)}
        style={{
          width: 64,
          height: 110,
          borderRadius: 40,
          backgroundColor: VAPOR,
          opacity,
          transform: `translate(${dx * (1 + 0.25 * rise)}px, ${interpolate(rise, [0, 1], [200, -140])}px) scale(${1 + 0.35 * rise})`,
        }}
      />
    </Zone>
  );
};

// Đám mây: tụ lại ở mốc "ngưng", rồi sẫm màu và chùng xuống ở mốc "nặng".
const Cloud: FC = () => {
  const form = OUT(useRun("c1.b02", 8, 3, 22).t);
  const heavy = OUT(useRun("c1.b03", 1, 3, 26).t);
  const color = interpolateColors(heavy, [0, 1], [CLOUD_LIGHT, CLOUD_DARK]);
  const lump = { position: "absolute", borderRadius: "50%", backgroundColor: color } as const;
  return (
    <Zone name="top">
      <div
        {...boxProps("art", "may")}
        style={{ position: "relative", width: 560, height: 190, opacity: form, transform: `translateY(${24 * heavy}px) scale(${(0.7 + 0.3 * form) * (1 + 0.08 * heavy)})` }}
      >
        <div style={{ ...lump, left: 0, top: 60, width: 340, height: 130 }} />
        <div style={{ ...lump, left: 160, top: 0, width: 260, height: 190 }} />
        <div style={{ ...lump, left: 300, top: 50, width: 260, height: 140 }} />
      </div>
    </Zone>
  );
};

const Drop: FC<{ readonly actor: string; readonly dx: number; readonly delay: number }> = ({ actor, dx, delay }) => {
  const { t, f } = useRun("c1.b03", 5, 3, 26, delay);
  const fall = IN(t);
  const opacity = fade(f, 5) * (1 - fade(f - 22, 6));
  return (
    <Zone name="center">
      <div
        {...boxProps("art", actor)}
        style={{ width: 28, height: 46, borderRadius: "50% 50% 50% 50% / 62% 62% 38% 38%", backgroundColor: DROP, opacity, transform: `translate(${dx}px, ${interpolate(fall, [0, 1], [-140, 190])}px)` }}
      />
    </Zone>
  );
};

// Gợn sóng nở ra nơi giọt mưa chạm mặt hồ (sau 26 khung kể từ lúc giọt rơi) rồi tan.
const Ripple: FC<{ readonly actor: string; readonly dx: number; readonly delay: number }> = ({ actor, dx, delay }) => {
  const { t, f } = useRun("c1.b03", 5, 3, 24, delay + 26);
  const grow = OUT(t);
  const opacity = f < 0 ? 0 : 0.8 * (1 - grow);
  return (
    <Zone name="bottom">
      <div
        {...boxProps("decor", actor)}
        style={{ width: 30 + 150 * grow, height: 8 + 24 * grow, borderRadius: "50%", border: "3px solid #ffffff", opacity, transform: `translate(${dx}px, -64px)` }}
      />
    </Zone>
  );
};

// Chữ thiết kế của một bước: hiện ở mốc vào, nhường chỗ ở mốc ra (nếu có).
const StepLabel: FC<{
  readonly actor: string;
  readonly text: string;
  readonly enter: readonly [string, number];
  readonly leave?: readonly [string, number];
}> = ({ actor, text, enter, leave }) => {
  const inRun = useRun(enter[0], enter[1], 3, 12);
  const outRun = useRun(leave?.[0] ?? enter[0], leave?.[1] ?? enter[1], 3, 10);
  const shown = OUT(inRun.t) * (leave === undefined ? 1 : 1 - OUT(outRun.t));
  return (
    <Zone name="top-right">
      <div {...boxProps("text", actor)} style={{ fontSize: 80, fontWeight: 700, opacity: shown, transform: `translateY(${(1 - OUT(inRun.t)) * 18}px)` }}>
        {text}
      </div>
    </Zone>
  );
};

const Subtitle: FC = () => {
  const second = useCue("c1.b02", 0, { lead: 2 }).reached;
  const third = useCue("c1.b03", 0, { lead: 2 }).reached;
  const text = third
    ? "Mây nặng dần, rồi nước rơi xuống thành mưa."
    : second
      ? "Hơi nước bay lên cao, gặp lạnh và ngưng lại thành mây."
      : "Nắng sưởi mặt hồ, nước bắt đầu bốc hơi.";
  return <Caption text={text} />;
};

export const Scene: FC = () => (
  <Stage>
    <Lake />
    <Wisp actor="hoi-nuoc-1" dx={-150} delay={0} />
    <Wisp actor="hoi-nuoc-2" dx={0} delay={4} />
    <Wisp actor="hoi-nuoc-3" dx={150} delay={8} />
    <Cloud />
    <Drop actor="mua-1" dx={-110} delay={0} />
    <Drop actor="mua-2" dx={10} delay={4} />
    <Drop actor="mua-3" dx={120} delay={8} />
    <Ripple actor="gon-nuoc-1" dx={-110} delay={0} />
    <Ripple actor="gon-nuoc-2" dx={10} delay={4} />
    <Ripple actor="gon-nuoc-3" dx={120} delay={8} />
    <Sun />
    <StepLabel actor="nhan-bay-hoi" text="Bay hơi" enter={["c1.b01", 4]} leave={["c1.b02", 10]} />
    <StepLabel actor="nhan-ngung-tu" text="Ngưng tụ" enter={["c1.b02", 10]} leave={["c1.b03", 5]} />
    <StepLabel actor="nhan-mua-roi" text="Mưa rơi" enter={["c1.b03", 5]} />
    <Subtitle />
  </Stage>
);
