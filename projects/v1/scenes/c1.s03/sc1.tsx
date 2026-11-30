import type { CSSProperties, FC } from "react";
import { Easing, interpolate, useCurrentFrame } from "remotion";
import { Caption, Stage, boxProps, useCue, zoneCenter, zoneRect } from "@okol/kit";
import type { ZoneName } from "@okol/kit";

// Phân đoạn c1.s03 theo bảng phác board/c1.s03.json: từ con chip, máy quay lùi ra qua bo mạch, giá máy chủ, trung tâm dữ liệu;
// xung sáng chạy theo cáp quang rồi quay về màn hình điện thoại với câu trả lời. Không có handoff ra (cuối đoạn chuẩn).
// Khung đầu giữ tư thế `chip-giua-khung` của phân đoạn trước. Mốc thời gian lấy từ mốc lời của timeline.

const OUT = Easing.bezier(0.16, 1, 0.3, 1);
const INOUT = Easing.bezier(0.65, 0, 0.35, 1);
const INK = "#1f1b16";
const CREAM = "#f4efe6";

function seg(since: number, delay: number, dur: number, easing: (t: number) => number = OUT): number {
  return interpolate(since - delay, [0, dur], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing });
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

const CAPTIONS = [
  "Chip được gắn lên bo mạch, xếp vào từng giá máy chủ, rồi nối thành cả một trung tâm dữ liệu khổng lồ.",
  "Câu hỏi của bạn chạy qua cáp quang, băng qua hàng loạt con chip ấy, rồi quay về màn hình.",
  "Đó là hành trình của một con chip AI: từ hạt cát, tới trung tâm dữ liệu, tới câu trả lời của bạn.",
] as const;

const Captions: FC = () => {
  const b8 = useCue("c1.b08", 0);
  const b9 = useCue("c1.b09", 0);
  const text = b9.reached ? CAPTIONS[2] : b8.reached ? CAPTIONS[1] : CAPTIONS[0];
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

const Label: FC<{ actor: string; text: string; zone: ZoneName; enter: number; leave: number }> = ({ actor, text, zone, enter, leave }) => {
  if (enter <= 0 || leave >= 1) return null;
  const c = zoneCenter(zone);
  return (
    <div style={{ position: "absolute", left: c.x - 700, top: c.y - 50, width: 1400, height: 100, display: "flex", alignItems: "center", justifyContent: "center" }}>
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

// Con chip (art/con-chip.svg, 200×200).
const Chip: FC<{ style: CSSProperties }> = ({ style }) => (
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
      <rect x="64" y="64" width="72" height="72" rx="4" fill="#4a5a86" />
      <circle cx="50" cy="50" r="4" fill="#e9eefb" />
    </svg>
  </div>
);

// Bo mạch xanh (art/bo-mach.svg, 320×220).
const Board: FC<{ style: CSSProperties }> = ({ style }) => (
  <div {...boxProps("art", "bo-mach")} style={style}>
    <svg viewBox="0 0 320 220" width="100%" height="100%">
      <rect x="10" y="10" width="300" height="200" rx="10" fill="#1f7a4d" />
      <g fill="none" stroke="#9de5b8" strokeWidth="2">
        <path d="M30 40 h80 v40 h50" />
        <path d="M290 60 h-70 v70 h-40" />
        <path d="M30 180 h100 v-40 h30" />
      </g>
      <rect x="130" y="70" width="70" height="70" rx="6" fill="#2e3340" />
      <g fill="#e0b84a">
        <rect x="40" y="90" width="16" height="26" />
        <rect x="250" y="150" width="16" height="26" />
        <rect x="230" y="30" width="16" height="26" />
      </g>
    </svg>
  </div>
);

// Giá máy chủ (art/gia-may-chu.svg, 200×320): từng ngăn trượt vào một, đèn nháy.
const BAYS = [24, 74, 124, 174, 224] as const;
const Rack: FC<{ frame: number; style: CSSProperties; bayIn: readonly number[]; bayOut: readonly number[] }> = ({ frame, style, bayIn, bayOut }) => (
  <div {...boxProps("art", "gia-may-chu")} style={style}>
    <svg viewBox="0 0 200 320" width="100%" height="100%" overflow="visible">
      <rect x="10" y="10" width="180" height="300" rx="6" fill="#323847" />
      {BAYS.map((y, i) => {
        const p = (bayIn[i] ?? 0) * (1 - (bayOut[i] ?? 0));
        if (p <= 0) return null;
        const slide = (1 - (bayIn[i] ?? 0)) * 120 + (bayOut[i] ?? 0) * 120;
        return (
          <g key={y} {...boxProps("art", `ngan-${i + 1}`)} opacity={p} transform={`translate(${slide} 0)`}>
            <rect x="22" y={y} width="156" height="40" rx="3" fill="#4a5266" />
            <circle cx="160" cy={y + 20} r="5" fill={(i + Math.floor(frame / 10)) % 3 === 0 ? "#f4b860" : "#7be0a0"} opacity={0.6 + 0.4 * Math.sin(frame / 4 + i * 1.7) ** 2} />
          </g>
        );
      })}
    </svg>
  </div>
);

// Trung tâm dữ liệu (art/trung-tam-du-lieu.svg, 640×360 phóng 3 lần): nắng thở, xe tải đi qua, hàng giá nhân ra.
const DataCenter: FC<{ frame: number; rows: number; truck: number; style: CSSProperties }> = ({ frame, rows, truck, style }) => (
  <div {...boxProps("art", "trung-tam-du-lieu")} style={style}>
    <svg viewBox="0 0 640 360" width="100%" height="100%">
      <rect x="0" y="0" width="640" height="360" fill="#bfe0f5" />
      <circle cx="560" cy="50" r={32 + 3 * Math.sin(frame / 15)} fill="#ffe38a" opacity="0.55" />
      <circle cx="560" cy="50" r="28" fill="#ffd54a" />
      <rect x="0" y="290" width="640" height="70" fill="#7f8896" />
      <rect x="90" y="130" width="460" height="160" fill="#d7dce5" />
      <rect x="80" y="116" width="480" height="18" fill="#9aa3b3" />
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const order = i < 3 ? 2 - i : i - 3;
        const g = seg(rows, order * 0.18, 0.5);
        return <rect key={i} x={120 + i * 60 + 20 * (1 - g)} y={170 + 120 * (1 - g)} width="40" height={120 * g} fill="#4a5266" opacity={g} />;
      })}
      <g transform={`translate(${-160 + 780 * truck} 0)`}>
        <rect x="30" y="300" width="80" height="34" fill="#f0f0f0" />
        <rect x="110" y="310" width="30" height="24" fill="#c2453a" />
        <circle cx="55" cy="338" r="9" fill="#222831" />
        <circle cx="125" cy="338" r="9" fill="#222831" />
      </g>
    </svg>
  </div>
);

// Cáp quang (art/cap-quang.svg, 640×80): sợi cáp vẽ ra, xung sáng chạy dọc theo đường cong.
const CABLE = "M0 40 C120 10 200 70 320 40 S520 10 640 40";
function onCable(u: number): { x: number; y: number } {
  const first = u < 0.5;
  const t = first ? u * 2 : (u - 0.5) * 2;
  const p = first
    ? [[0, 40], [120, 10], [200, 70], [320, 40]]
    : [[320, 40], [440, 10], [520, 10], [640, 40]];
  const m = 1 - t;
  const w = [m * m * m, 3 * m * m * t, 3 * m * t * t, t * t * t];
  return {
    x: w[0]! * p[0]![0]! + w[1]! * p[1]![0]! + w[2]! * p[2]![0]! + w[3]! * p[3]![0]!,
    y: w[0]! * p[0]![1]! + w[1]! * p[1]![1]! + w[2]! * p[2]![1]! + w[3]! * p[3]![1]! ,
  };
}

const Cable: FC<{ style: CSSProperties; draw: number; pulse: number }> = ({ style, draw, pulse }) => {
  const at = onCable(pulse);
  return (
    <div {...boxProps("art", "cap-quang")} style={style}>
      <svg viewBox="0 0 640 80" width="100%" height="100%" overflow="visible">
        <path d={CABLE} fill="none" stroke="#5a6478" strokeWidth="10" strokeLinecap="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - draw} />
        <path d={CABLE} fill="none" stroke="#bfe6ff" strokeWidth="3" strokeLinecap="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - draw} />
        {pulse > 0 ? <circle {...boxProps("art", "xung-sang")} cx={at.x} cy={at.y} r="8" fill="#ffffff" /> : null}
      </svg>
    </div>
  );
};

// Màn hình điện thoại hiện câu trả lời (art/man-hinh-tra-loi.svg, 200×360).
const Phone: FC<{ style: CSSProperties; text: number; done: number }> = ({ style, text, done }) => (
  <div {...boxProps("art", "man-hinh-tra-loi")} style={style}>
    <svg viewBox="0 0 200 360" width="100%" height="100%">
      <rect x="10" y="10" width="180" height="340" rx="24" fill="#2b2f3a" />
      <rect x="22" y="40" width="156" height="280" rx="8" fill="#f4f6fa" />
      {text > 0 ? (
        <g {...boxProps("art", "bong-tra-loi")} opacity={text} transform={`translate(0 ${(1 - text) * 14})`}>
          <rect x="34" y="70" width="132" height="120" rx="14" fill="#d9dee8" />
          <rect x="46" y="88" width="100" height="7" rx="3" fill="#8a94a6" />
          <rect x="46" y="104" width="108" height="7" rx="3" fill="#8a94a6" />
          <rect x="46" y="120" width="92" height="7" rx="3" fill="#8a94a6" />
          <rect x="46" y="136" width="104" height="7" rx="3" fill="#8a94a6" />
          <rect x="46" y="152" width="60" height="7" rx="3" fill="#8a94a6" />
        </g>
      ) : null}
      {done > 0 ? (
        <g {...boxProps("art", "dau-hieu-xong")} transform={`translate(150 226) scale(${done}) translate(-150 -226)`}>
          <circle cx="150" cy="226" r="14" fill="#22c55e" />
          <path d="M143 226 l5 6 l9 -12" fill="none" stroke="#ffffff" strokeWidth="3" />
        </g>
      ) : null}
    </svg>
  </div>
);

const CENTER = zoneCenter("center");
const LEFT = zoneCenter("left");
const BOTTOM = zoneCenter("bottom");
const BOTTOM_LEFT = zoneCenter("bottom-left");
const TOP_RIGHT = zoneCenter("top-right");

function placed(cx: number, cy: number, w: number, h: number): CSSProperties {
  return { position: "absolute", left: cx - w / 2, top: cy - h / 2, width: w, height: h };
}

export const Scene: FC = () => {
  const frame = useCurrentFrame();
  const c7 = useCue("c1.b07", 0, { lead: 2 });
  const boardCue = useCue("c1.b07", 4, { lead: 1 });
  const rackCue = useCue("c1.b07", 9, { lead: 1 });
  const centerCue = useCue("c1.b07", 17, { lead: 1 });
  const c8 = useCue("c1.b08", 0, { lead: 2 });
  const cableCue = useCue("c1.b08", 6, { lead: 1 });
  const phoneCue = useCue("c1.b08", 18, { lead: 1 });
  const c9 = useCue("c1.b09", 0, { lead: 2 });
  const answerCue = useCue("c1.b09", 19, { lead: 2 });

  // Nền nối với phân đoạn trước (nửa cát, nửa tối) rồi chuyển về màu kem.
  const calm = seg(c7.framesSince, 0, 40, INOUT);
  const bgLeft = `rgb(${Math.round(mix(0xe8, 0xf4, calm))}, ${Math.round(mix(0xd3, 0xef, calm))}, ${Math.round(mix(0xa2, 0xe6, calm))})`;
  const bgRight = `rgb(${Math.round(mix(0x2e, 0xf4, calm))}, ${Math.round(mix(0x33, 0xef, calm))}, ${Math.round(mix(0x40, 0xe6, calm))})`;

  // Con chip: giữ tư thế `chip-giua-khung` vài khung đầu, rồi lùi xuống góc dưới trái (mờ); rút đi cuối beat 7.
  const chipShrink = seg(c7.framesSince, 4, 28, INOUT);
  const chipOut = seg(c8.framesSince, -14, 12, INOUT);
  const chipStyle: CSSProperties = {
    ...placed(CENTER.x, CENTER.y, 400, 400),
    opacity: 1 - chipOut,
    transform: `translate(${(BOTTOM_LEFT.x - CENTER.x) * chipShrink}px, ${(BOTTOM_LEFT.y - CENTER.y) * chipShrink}px) scale(${1 - 0.6 * chipShrink})`,
    filter: `brightness(${1 - 0.3 * chipShrink})`,
  };

  // Bo mạch: hiện tại "bo mạch", ở bên trái.
  const boardIn = seg(boardCue.framesSince, 0, 14);
  const boardStyle: CSSProperties = {
    ...placed(LEFT.x, LEFT.y, 384, 264),
    opacity: boardIn * (1 - chipOut),
    transform: `translate(${(1 - boardIn) * -80}px, 0px) scale(${0.85 + 0.15 * boardIn})`,
  };

  // Giá máy chủ: hiện tại "giá máy chủ" ở giữa, từng ngăn trượt vào lần lượt; rút đi từng ngăn ở đầu beat 8.
  const rackIn = seg(rackCue.framesSince, 0, 12);
  const bayIn = BAYS.map((_, i) => seg(rackCue.framesSince, 4 + i * 7, 12));
  const bayOut = BAYS.map((_, i) => seg(c8.framesSince, 2 + (BAYS.length - 1 - i) * 4, 10, INOUT));
  const rackOut = seg(c8.framesSince, 26, 12, INOUT);
  const rackStyle: CSSProperties = {
    ...placed(CENTER.x, CENTER.y + 20, 240, 384),
    opacity: rackIn * (1 - rackOut),
    transform: `scale(${0.7 + 0.3 * rackIn})`,
  };

  // Trung tâm dữ liệu: hiện tại "trung tâm dữ liệu" (nền mờ, toàn khung); beat 8 thu nhỏ ra giữa; beat 9 trở lại toàn khung và đẩy chậm vào.
  const centerIn = seg(centerCue.framesSince, 0, 28, OUT);
  const shrink = seg(c8.framesSince, 2, 26, INOUT);
  const grow = seg(c9.framesSince, 3, 34, INOUT);
  const dolly = seg(c9.framesSince, 3, 175, INOUT);
  const wide = 1.25 - 0.25 * centerIn;
  const scale = c9.reached ? mix(0.62, 1, grow) * (1 + 0.08 * dolly) : wide * (1 - 0.38 * shrink);
  const dcStyle: CSSProperties = {
    position: "absolute", left: 0, top: 0, width: 1920, height: 1080,
    opacity: centerIn,
    transform: `scale(${scale})`,
    filter: `brightness(${0.82 + 0.1 * shrink * (1 - grow)})`,
  };
  const rows = seg(centerCue.framesSince, 6, 40, OUT);
  const truck = seg(c8.framesSince, 0, 300, INOUT);

  // Cáp quang: vẽ ra tại "cáp quang", xung sáng chạy dọc, rút đi ở beat 9.
  const cableDraw = seg(cableCue.framesSince, 0, 16);
  const pulseU = seg(cableCue.framesSince, 4, 72, INOUT);
  const cableOut = seg(c9.framesSince, 6, 12, INOUT);
  const cableStyle: CSSProperties = { ...placed(BOTTOM.x, BOTTOM.y, 1500, 188), opacity: 1 - cableOut };

  // Màn hình trả lời: hiện nhỏ ở góc trên phải tại "màn hình", vào giữa ở beat 9, nảy khi câu trả lời hiện đủ.
  const phoneIn = seg(phoneCue.framesSince, 0, 12);
  const phoneMove = seg(c9.framesSince, 3, 44, INOUT);
  const bump = seg(answerCue.framesSince, 0, 6) * (1 - seg(answerCue.framesSince, 6, 14, INOUT));
  const px = mix(TOP_RIGHT.x, CENTER.x, phoneMove);
  const py = mix(TOP_RIGHT.y + 46, CENTER.y, phoneMove);
  const phoneStyle: CSSProperties = {
    ...placed(px, py, 200, 360),
    opacity: phoneIn,
    transform: `scale(${mix(0.55, 1.35, phoneMove) * (0.9 + 0.1 * phoneIn) * (1 + 0.06 * bump)})`,
    filter: `brightness(${1 - 0.18 * (1 - phoneMove)})`,
  };
  const answerText = seg(phoneCue.framesSince, 6, 14);
  const done = seg(answerCue.framesSince, 0, 10, Easing.bezier(0.34, 1.56, 0.64, 1));

  const labelChain = seg(c7.framesSince, 8, 14);
  const labelChainOut = seg(c8.framesSince, -12, 8, INOUT);
  const labelJourney = seg(c9.framesSince, 44, 14);

  return (
    <Stage>
      <div {...boxProps("decor", "nen-phan-doan")} style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, backgroundColor: bgLeft, backgroundImage: `linear-gradient(90deg, ${bgLeft} 50%, ${bgRight} 50%)` }} />
      {centerCue.reached ? <DataCenter frame={frame} rows={rows} truck={truck} style={dcStyle} /> : null}
      {boardCue.reached && chipOut < 1 ? <Board style={boardStyle} /> : null}
      {rackCue.reached && rackOut < 1 ? <Rack frame={frame} style={rackStyle} bayIn={bayIn} bayOut={bayOut} /> : null}
      {chipOut < 1 ? <Chip style={chipStyle} /> : null}
      {cableCue.reached && cableOut < 1 ? <Cable style={cableStyle} draw={cableDraw} pulse={pulseU} /> : null}
      {phoneCue.reached ? <Phone style={phoneStyle} text={answerText} done={done} /> : null}
      <Label actor="nhan-chuoi" text="chip → bo mạch → giá máy chủ" zone="top" enter={labelChain} leave={labelChainOut} />
      <Label actor="nhan-hanh-trinh" text="Hạt cát → câu trả lời" zone="bottom" enter={labelJourney} leave={0} />
      <Captions />
    </Stage>
  );
};
