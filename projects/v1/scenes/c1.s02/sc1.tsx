import type { CSSProperties, FC } from "react";
import { Easing, interpolate, random, useCurrentFrame } from "remotion";
import { Caption, Stage, boxProps, useCue, zoneCenter, zoneRect } from "@okol/kit";
import type { ZoneName } from "@okol/kit";

// Phân đoạn c1.s02 theo bảng phác board/c1.s02.json: hạt cát biến hình thành tấm wafer, mạch khắc lên mặt wafer,
// wafer thu vào con chip; cuối cùng chip đứng cạnh hạt cát ban đầu rồi vào tư thế handoff `chip-giua-khung`.
// Khung đầu giữ tư thế `hat-cat-giua-khung` của phân đoạn trước. Mốc thời gian lấy từ mốc lời của timeline.

const OUT = Easing.bezier(0.16, 1, 0.3, 1);
const INOUT = Easing.bezier(0.65, 0, 0.35, 1);
const INK = "#1f1b16";
const CREAM = "#f4efe6";
const SAND = "#e8d3a2";

function seg(since: number, delay: number, dur: number, easing: (t: number) => number = OUT): number {
  return interpolate(since - delay, [0, dur], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing });
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

const CAPTIONS = [
  { beat: "c1.b03", text: "Cát được nấu chảy, tinh luyện thành silicon, rồi cắt thành những tấm wafer mỏng." },
  { beat: "c1.b04", text: "Ánh sáng khắc lên mỗi tấm từng lớp mạch, tinh vi như cả một thành phố thu nhỏ." },
  { beat: "c1.b05", text: "Bên trong mỗi con chip là vô số công tắc nhỏ xíu, nhiều đến mức không ai đếm nổi." },
  { beat: "c1.b06", text: "Cùng là cát, nhưng một bên là bãi biển, một bên biết tính toán." },
] as const;

const Captions: FC = () => {
  const b4 = useCue("c1.b04", 0);
  const b5 = useCue("c1.b05", 0);
  const b6 = useCue("c1.b06", 0);
  const text = b6.reached ? CAPTIONS[3].text : b5.reached ? CAPTIONS[2].text : b4.reached ? CAPTIONS[1].text : CAPTIONS[0].text;
  const rect = zoneRect("caption");
  return (
    <>
      <div
        {...boxProps("decor", "phu-de-nen")}
        style={{ position: "absolute", left: rect.x - 24, top: rect.y, width: rect.width + 48, height: rect.height, borderRadius: 32, backgroundColor: "rgba(244,239,230,0.92)" }}
      />
      <Caption text={text} />
    </>
  );
};

// Chữ thiết kế: nhãn nền mực, chữ kem. Vào bằng trượt nhẹ và hiện dần, ra bằng mờ dần.
const Label: FC<{ actor: string; text: string; zone: ZoneName; enter: number; leave: number }> = ({ actor, text, zone, enter, leave }) => {
  if (enter <= 0 || leave >= 1) return null;
  const c = zoneCenter(zone);
  return (
    <div style={{ position: "absolute", left: c.x - 450, top: c.y - 50, width: 900, height: 100, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div
        {...boxProps("text", actor)}
        style={{
          fontSize: 60, fontWeight: 700, whiteSpace: "nowrap", padding: "10px 30px", borderRadius: 20, backgroundColor: INK, color: CREAM,
          opacity: enter * (1 - leave), transform: `translateY(${(1 - enter) * 24}px)`,
        }}
      >
        {text}
      </div>
    </div>
  );
};

// Hạt cát (art/hat-cat.svg, 200×200).
const Grain: FC<{ style: CSSProperties }> = ({ style }) => (
  <div {...boxProps("art", "hat-cat")} style={style}>
    <svg viewBox="0 0 200 200" width="100%" height="100%">
      <path d="M100 30 L160 70 L170 130 L120 175 L55 165 L30 105 L55 55 Z" fill="#d9bb7c" />
      <path d="M100 30 L160 70 L120 85 L75 70 Z" fill="#ecd7a2" />
      <path d="M170 130 L120 175 L55 165 L110 130 Z" fill="#b99a5c" />
      <circle cx="125" cy="62" r="5" fill="#fff7dc" />
    </svg>
  </div>
);

// Tấm wafer (art/tam-wafer.svg, 240×240): các lát mỏng xếp chồng rồi xoay ra mặt tròn; tia sáng quét qua mặt.
const Wafer: FC<{ style: CSSProperties; flat: number; ring: number; sweep: number; beam: number; slices: number }> = ({ style, flat, ring, sweep, beam, slices }) => (
  <div {...boxProps("art", "tam-wafer")} style={style}>
    <svg viewBox="0 0 240 240" width="100%" height="100%" overflow="visible">
      <defs>
        <linearGradient id="anh-wafer" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#b6c4e0" />
          <stop offset="1" stopColor="#6d7fa8" />
        </linearGradient>
        <linearGradient id="tia-sang" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff6c8" stopOpacity="0.9" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[-2, -1, 1, 2].map((i) => (
        <ellipse key={i} cx="120" cy={120 + i * 26 * slices} rx="108" ry={108 * 0.18} fill="#8d9cc2" opacity={slices} />
      ))}
      <circle
        {...boxProps("art", "dia-wafer")} cx="120" cy="120" r="108" fill="url(#anh-wafer)"
        transform={`translate(120 120) scale(1 ${0.18 + 0.82 * flat}) translate(-120 -120)`}
      />
      {ring > 0 ? <circle {...boxProps("art", "vien-wafer")} cx="120" cy="120" r="108" fill="none" stroke="#e9eefb" strokeWidth="3" opacity={ring} /> : null}
      {ring > 0 ? <rect x="108" y="222" width="24" height="6" rx="3" fill="#0000" stroke="#e9eefb" strokeWidth="1" opacity={ring} /> : null}
      {beam > 0 && beam < 1 ? <rect x={-40 + 320 * beam} y="10" width="40" height="220" fill="url(#tia-sang)" opacity="0.8" /> : null}
      {sweep > 0 ? (
        <path
          {...boxProps("art", "vet-sang")} d="M50 70 q30 -40 90 -42" fill="none" stroke="#ffffff" strokeWidth="6" opacity={0.6}
          transform={`translate(${-30 + 70 * sweep} ${10 * sweep})`}
        />
      ) : null}
    </svg>
  </div>
);

// Các lớp mạch (art/mach-khac.svg, 240×240): lớp 1, 2, 3 hiện lần lượt, rồi mạch hoá thành thành phố thu nhỏ.
const BUILDINGS = [
  [74, 128, 22], [96, 112, 30], [118, 140, 18], [138, 118, 28], [160, 134, 20], [84, 160, 26], [128, 168, 24], [150, 158, 30],
] as const;

const Circuit: FC<{ style: CSSProperties; l1: number; l2: number; l3: number; city: number }> = ({ style, l1, l2, l3, city }) => (
  <div {...boxProps("art", "mach-khac")} style={style}>
    <svg viewBox="0 0 240 240" width="100%" height="100%">
      <circle cx="120" cy="120" r="108" fill="#3a4a73" />
      {BUILDINGS.map(([x, y, w], i) => {
        const g = seg(city, i * 0.07, 0.45);
        const h = (24 + (i % 3) * 14) * g;
        return <rect key={i} x={x} y={y - h} width={w * 0.5} height={h} fill="#c9d6f5" opacity={0.85 * g} />;
      })}
      <g {...boxProps("art", "lop-1")} opacity={l1} fill="none" stroke="#6fa8ff" strokeWidth="2">
        <path d="M40 90 h60 v40 h40 v-40 h60" />
        <path d="M40 150 h50 v30 h60 v-30 h50" />
      </g>
      {l2 > 0 ? (
        <g {...boxProps("art", "lop-2")} opacity={l2} fill="none" stroke="#f4b860" strokeWidth="2">
          <path d="M60 60 v50 h30 v50 h60 v-50 h30 v-50" />
          <path d="M80 200 v-30 h80 v30" />
        </g>
      ) : null}
      {l3 > 0 ? (
        <g {...boxProps("art", "lop-3")} opacity={l3} fill="#8de0a8">
          <rect x="96" y="96" width="14" height="14" />
          <rect x="130" y="130" width="14" height="14" />
          <rect x="70" y="150" width="10" height="10" />
          <rect x="160" y="80" width="10" height="10" />
        </g>
      ) : null}
    </svg>
  </div>
);

// Nền nhà máy sạch (art/phong-sach.svg, 640×360 phóng 3 lần): người đi qua lại, đèn vàng nhấp nháy nhẹ.
const CleanRoom: FC<{ frame: number; style: CSSProperties }> = ({ frame, style }) => (
  <div {...boxProps("art", "phong-sach")} style={style}>
    <svg viewBox="0 0 640 360" width="100%" height="100%">
      <rect x="0" y="0" width="640" height="360" fill="#e7ecf2" />
      <rect x="0" y="290" width="640" height="70" fill="#c3ccd8" />
      {[80, 260, 440].map((x, i) => (
        <rect key={x} x={x} y="20" width="120" height="14" fill="#ffd54a" opacity={0.85 + 0.15 * Math.sin(frame / 9 + i * 2)} />
      ))}
      <g transform={`translate(${120 * Math.sin(frame / 50)} 0)`}>
        <circle cx="180" cy="190" r="14" fill="#f2d4b7" />
        <rect x="160" y="206" width="40" height="84" rx="12" fill="#ffffff" />
        <rect x="164" y="290" width="32" height="12" fill="#8892a4" />
      </g>
      <g transform={`translate(${-100 * Math.sin(frame / 41 + 1) } 0)`}>
        <circle cx="440" cy="196" r="14" fill="#f2d4b7" />
        <rect x="420" y="212" width="40" height="78" rx="12" fill="#ffffff" />
        <rect x="424" y="290" width="32" height="12" fill="#8892a4" />
      </g>
    </svg>
  </div>
);

// Lưới công tắc (art/cong-tac.svg): ô sáng và ô tối đổi trạng thái liên tục, tràn khỏi khung.
const COLS = 24;
const ROWS = 14;
const Switches: FC<{ frame: number; style: CSSProperties }> = ({ frame, style }) => (
  <div {...boxProps("art", "cong-tac")} style={{ ...style, backgroundColor: "#1d2433", display: "grid", gridTemplateColumns: `repeat(${COLS}, 1fr)`, gridTemplateRows: `repeat(${ROWS}, 1fr)` }}>
    {Array.from({ length: COLS * ROWS }, (_, i) => {
      const on = random(`cong-tac-${i}-${Math.floor((frame + (i % 9)) / 9)}`) < 0.42;
      return (
        <div key={i} style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ width: 54, height: 54, borderRadius: 9, backgroundColor: on ? "#7be0a0" : "#3b4660" }} />
        </div>
      );
    })}
  </div>
);

// Con chip (art/con-chip.svg, 200×200): lõi sáng các đường tính toán khi `glow` > 0.
const Chip: FC<{ frame: number; glow: number; style: CSSProperties }> = ({ frame, glow, style }) => (
  <div {...boxProps("art", "con-chip")} style={style}>
    <svg viewBox="0 0 200 200" width="100%" height="100%">
      <g fill="#c9ced8">
        {[50, 80, 110, 140].map((p) => (
          <g key={p}>
            <rect x={p} y="14" width="10" height="26" />
            <rect x={p} y="160" width="10" height="26" />
            <rect x="14" y={p} width="26" height="10" />
            <rect x="160" y={p} width="26" height="10" />
          </g>
        ))}
      </g>
      <rect x="36" y="36" width="128" height="128" rx="10" fill="#2e3340" />
      <rect x="64" y="64" width="72" height="72" rx="4" fill={glow > 0 ? "#6f8cff" : "#4a5a86"} opacity={glow > 0 ? 0.65 + 0.35 * Math.sin(frame / 5) ** 2 : 1} />
      {glow > 0
        ? [0, 1, 2].map((i) => (
            <path key={i} d={`M70 ${80 + i * 20} h${16 + 36 * Math.abs(Math.sin(frame / 12 + i))} v10 h${20}`} fill="none" stroke="#e9f0ff" strokeWidth="3" opacity={glow} />
          ))
        : null}
      <circle cx="50" cy="50" r="4" fill="#e9eefb" />
    </svg>
  </div>
);

const LEFT = zoneCenter("left");
const RIGHT = zoneCenter("right");
const CENTER = zoneCenter("center");

export const Scene: FC = () => {
  const frame = useCurrentFrame();
  const c3 = useCue("c1.b03", 0, { lead: 2 });
  const waferCue = useCue("c1.b03", 13, { lead: 1 });
  const c4 = useCue("c1.b04", 0, { lead: 2 });
  const layerCue = useCue("c1.b04", 6, { lead: 1 });
  const c5 = useCue("c1.b05", 0, { lead: 2 });
  const switchCue = useCue("c1.b05", 8, { lead: 1 });
  const c6 = useCue("c1.b06", 0, { lead: 2 });
  const chipCue = useCue("c1.b06", 12, { lead: 2 });

  // Nền: cát (nối với phân đoạn trước) ấm lên rồi trở về màu kem; ở beat 6 chia đôi khung.
  const warm = seg(c3.framesSince, 0, 45, INOUT);
  const split = seg(c6.framesSince, 0, 24, INOUT);
  const bgBase = `rgb(${Math.round(mix(0xe8, 0xf4, warm))}, ${Math.round(mix(0xd3, 0xef, warm))}, ${Math.round(mix(0xa2, 0xe6, warm))})`;
  const dark = `rgb(${Math.round(mix(0xf4, 0x2e, split))}, ${Math.round(mix(0xef, 0x33, split))}, ${Math.round(mix(0xe6, 0x40, split))})`;
  const sandLeft = `rgb(${Math.round(mix(0xf4, 0xe8, split))}, ${Math.round(mix(0xef, 0xd3, split))}, ${Math.round(mix(0xe6, 0xa2, split))})`;
  const bgImage = c6.reached ? `linear-gradient(90deg, ${sandLeft} 50%, ${dark} 50%)` : "none";

  // Hạt cát: tư thế giữa khung; nóng chảy, kéo thành thanh, trượt sang trái và lùi xuống; ở beat 6 trở lại ở bên trái.
  // Giữ yên 4 khung đầu để khung đầu phân đoạn khớp handoff `hat-cat-giua-khung`.
  const hold = c3.framesSince - 4;
  const heat = seg(hold, 0, 36, INOUT);
  const stretch = seg(hold, 30, 60, INOUT);
  const swell = 1 + 0.08 * seg(hold, 0, 18) * (1 - seg(hold, 18, 16, INOUT));
  const grainOut = seg(c4.framesSince, 0, 10, INOUT);
  const base = 1 - 0.62 * stretch;
  const grainBack = seg(c6.framesSince, 0, 18);
  let grainStyle: CSSProperties | null = null;
  if (!c4.reached || grainOut < 1) {
    grainStyle = {
      position: "absolute", left: 660, top: 150, width: 600, height: 600,
      opacity: 1 - grainOut,
      transform: `translate(${(LEFT.x - CENTER.x) * stretch}px, 0px) scale(${base * swell * (1 + 0.7 * stretch)}, ${base * swell * (1 - 0.55 * stretch)})`,
      filter: `sepia(${heat}) saturate(${1 + 3 * heat}) brightness(${1 + 0.35 * heat}) hue-rotate(${-15 * heat}deg)`,
    };
  } else if (c6.reached) {
    grainStyle = {
      position: "absolute", left: 660, top: 150, width: 600, height: 600,
      opacity: grainBack,
      transform: `translate(${LEFT.x - CENTER.x}px, 0px) scale(${0.34 + 0.16 * grainBack})`,
    };
  }
  // Ở cuối beat 6, hạt cát lùi ra để chip vào giữa khung.
  const grainLeave = seg(chipCue.framesSince, 0, 8, INOUT);
  if (grainStyle !== null && c6.reached) grainStyle = { ...grainStyle, opacity: grainBack * (1 - grainLeave) };

  // Tấm wafer: hiện đúng tại "wafer", các lát xoay ra mặt tròn, rồi tia sáng quét lên mặt (beat 4).
  const waferIn = seg(waferCue.framesSince, 0, 10);
  const waferFlat = seg(waferCue.framesSince, 0, 20, INOUT);
  const waferRing = seg(waferCue.framesSince, 11, 10, INOUT);
  const sweep = seg(c4.framesSince, 0, 36, INOUT);
  const beam = interpolate(c4.framesSince, [0, 36], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: INOUT });
  const circuitOut = seg(c5.framesSince, 3, 12, INOUT);
  const waferOut = seg(c5.framesSince, 15, 12, INOUT);
  const waferStyle: CSSProperties = {
    position: "absolute", left: CENTER.x - 180, top: CENTER.y - 180, width: 360, height: 360,
    opacity: waferIn * (1 - waferOut),
    transform: `scale(${(0.8 + 0.2 * waferIn) * (1 - 0.7 * waferOut)}) translate(${(LEFT.x - CENTER.x) * waferOut * 0.9}px, 0px)`,
  };

  // Các lớp mạch: ba lớp hiện lần lượt tại "từng lớp mạch", đẩy vào dần, mạch hoá thành thành phố.
  const circuitIn = seg(layerCue.framesSince, 0, 10);
  const push = seg(layerCue.framesSince, 6, 70, INOUT);
  const circuitStyle: CSSProperties = {
    position: "absolute", left: CENTER.x - 180, top: CENTER.y - 180, width: 360, height: 360,
    opacity: circuitIn * (1 - circuitOut),
    transform: `scale(${(0.9 + 0.1 * circuitIn) * (1 + 0.25 * push) * (1 - 0.7 * circuitOut)}) translate(${(LEFT.x - CENTER.x) * circuitOut * 0.9}px, 0px)`,
  };

  // Nền nhà máy sạch: hiện ở beat 4, rút đi ở beat 5.
  const roomIn = seg(c4.framesSince, 0, 14, INOUT);
  const roomOut = seg(c5.framesSince, 3, 14, INOUT);

  // Lưới công tắc: tràn khung, máy quay lùi ra mãi vẫn tràn.
  const switchIn = seg(switchCue.framesSince, 0, 10);
  const switchBack = seg(switchCue.framesSince, 0, 72, OUT);
  const switchOut = seg(c6.framesSince, 0, 10, INOUT);

  // Con chip: cắt ra từ wafer (beat 5, bên trái, lùi xuống), sang bên phải (beat 6), rồi vào giữa khung.
  const chipIn = seg(c5.framesSince, 28, 24);
  const chipSwing = seg(c6.framesSince, 0, 28, INOUT);
  const chipPose = seg(chipCue.framesSince, 0, 8, INOUT);
  const side = c6.reached ? mix(LEFT.x - CENTER.x, RIGHT.x - CENTER.x, chipSwing) : (LEFT.x - CENTER.x) * chipIn;
  const chipX = mix(side, 0, chipPose);
  const chipScale = mix(c6.reached ? mix(0.55, 0.8, chipSwing) : mix(0.3, 0.55, chipIn), 1, chipPose);
  const chipStyle: CSSProperties = {
    position: "absolute", left: CENTER.x - 200, top: CENTER.y - 200, width: 400, height: 400,
    opacity: chipIn,
    transform: `translate(${chipX}px, 0px) scale(${chipScale})`,
    filter: !c6.reached ? `brightness(${1 - 0.28 * chipIn})` : `brightness(${0.72 + 0.28 * Math.max(chipSwing, chipPose)})`,
  };
  const glow = seg(c6.framesSince, 24, 20);

  const labelMaterial = seg(c3.framesSince, 8, 14);
  const labelMaterialOut = seg(c4.framesSince, -12, 8, INOUT);
  const labelLayer = seg(c4.framesSince, 10, 14);
  const labelLayerOut = seg(c5.framesSince, -12, 8, INOUT);
  const labelCount = seg(switchCue.framesSince, -10, 14);
  const labelCountOut = seg(c6.framesSince, -12, 8, INOUT);
  const labelSame = seg(c6.framesSince, 6, 14);

  return (
    <Stage>
      <div {...boxProps("decor", "nen-phan-doan")} style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, backgroundColor: bgBase, backgroundImage: bgImage }} />
      {c4.reached && roomOut < 1 ? (
        <CleanRoom frame={frame} style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, opacity: roomIn * (1 - roomOut) * 0.9, filter: "saturate(0.6) brightness(0.92)" }} />
      ) : null}
      {grainStyle !== null && (!c4.reached || c6.reached || grainOut < 1) ? <Grain style={grainStyle} /> : null}
      {waferCue.reached && waferOut < 1 ? <Wafer style={waferStyle} flat={waferFlat} ring={waferRing} sweep={sweep} beam={beam} slices={1 - waferFlat} /> : null}
      {layerCue.reached && circuitOut < 1 ? (
        <Circuit style={circuitStyle} l1={seg(layerCue.framesSince, 0, 10)} l2={seg(layerCue.framesSince, 14, 10)} l3={seg(layerCue.framesSince, 28, 10)} city={seg(layerCue.framesSince, 40, 36, INOUT)} />
      ) : null}
      {switchCue.reached && switchOut < 1 ? (
        <Switches
          frame={frame}
          style={{ position: "absolute", left: CENTER.x - 1200, top: 540 - 700, width: 2400, height: 1400, opacity: switchIn * (1 - switchOut), transform: `scale(${1.45 - 0.45 * switchBack})` }}
        />
      ) : null}
      {chipIn > 0 ? <Chip frame={frame} glow={glow} style={chipStyle} /> : null}
      <Label actor="nhan-vat-lieu" text="cát → silicon" zone="top" enter={labelMaterial} leave={labelMaterialOut} />
      <Label actor="nhan-tung-lop" text="từng lớp một" zone="bottom-right" enter={labelLayer} leave={labelLayerOut} />
      <Label actor="nhan-vo-so" text="vô số" zone="top-right" enter={labelCount} leave={labelCountOut} />
      <Label actor="nhan-cung-nguyen-lieu" text="cùng nguyên liệu" zone="bottom" enter={labelSame} leave={0} />
      <Captions />
    </Stage>
  );
};
