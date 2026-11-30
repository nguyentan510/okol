import type { CSSProperties, FC } from "react";
import { Easing, interpolate, useCurrentFrame } from "remotion";
import { Caption, Stage, boxProps, useCue, zoneCenter, zoneRect } from "@okol/kit";

// Phân đoạn c1.s01 theo bảng phác board/c1.s01.json: khung chat trên bãi biển; máy quay thu phóng xuống cát
// cho tới khi cả khung chỉ còn một hạt cát (tư thế handoff `hat-cat-giua-khung`).
// Mọi mốc thời gian lấy từ mốc lời của timeline qua useCue; hình tới sớm 1–2 khung.

const OUT = Easing.bezier(0.16, 1, 0.3, 1);
const INOUT = Easing.bezier(0.65, 0, 0.35, 1);
const INK = "#1f1b16";
const CREAM = "#f4efe6";

// Tiến độ 0–1 của một chuyển động bắt đầu `delay` khung sau khi tới mốc và dài `dur` khung.
function seg(since: number, delay: number, dur: number, easing: (t: number) => number = OUT): number {
  return interpolate(since - delay, [0, dur], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing });
}

const CAPTIONS = [
  { beat: "c1.b01", text: "Bạn vừa hỏi AI một câu, và chỉ trong chốc lát, nó đã trả lời." },
  { beat: "c1.b02", text: "Nhưng hành trình của câu trả lời ấy bắt đầu từ rất xa, từ một hạt cát ngoài bãi biển." },
] as const;

const Captions: FC = () => {
  const second = useCue("c1.b02", 0);
  const text = second.reached ? CAPTIONS[1].text : CAPTIONS[0].text;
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
const Label: FC<{ actor: string; text: string; zone: "top-left" | "top-right"; enter: number; leave: number | null }> = ({ actor, text, zone, enter, leave }) => {
  const out = leave === null ? 0 : leave;
  if (enter <= 0 || out >= 1) return null;
  const c = zoneCenter(zone);
  return (
    <div style={{ position: "absolute", left: c.x - 400, top: c.y - 50, width: 800, height: 100, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div
        {...boxProps("text", actor)}
        style={{
          fontSize: 60, fontWeight: 700, whiteSpace: "nowrap", padding: "10px 30px", borderRadius: 20, backgroundColor: INK, color: CREAM,
          opacity: enter * (1 - out), transform: `translateY(${(1 - enter) * 24}px)`,
        }}
      >
        {text}
      </div>
    </div>
  );
};

// Bãi biển sống (art/bai-bien.svg, 640×360): mây trôi, chim bay, sóng vỗ, nắng thở. Chuyển động bên trong nên hộp của vật đứng yên.
const Beach: FC<{ frame: number; veil: number; style: CSSProperties }> = ({ frame, veil, style }) => {
  const wave = (phase: number, amp: number): string => `translate(${amp * Math.sin(frame / 20 + phase)} 0)`;
  const wing = (phase: number): number => 0.55 + 0.45 * Math.sin(frame / 2.6 + phase);
  const row = "q40 -14 80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0";
  return (
    <div {...boxProps("art", "bai-bien")} style={style}>
      <svg viewBox="0 0 640 360" width="100%" height="100%" overflow="visible">
        <rect x="0" y="0" width="640" height="200" fill="#9fd3f5" />
        <circle cx="540" cy="60" r={34 + 3 * Math.sin(frame / 14)} fill="#ffe38a" opacity="0.55" />
        <circle cx="540" cy="60" r="30" fill="#ffd54a" />
        <g transform={`translate(${frame * 0.12} 0)`}>
          <ellipse cx="120" cy="60" rx="60" ry="18" fill="#ffffff" />
          <ellipse cx="330" cy="90" rx="48" ry="14" fill="#ffffff" />
        </g>
        <g transform={`translate(${frame * 0.45 - 40} ${4 * Math.sin(frame / 18)})`}>
          <g transform={`translate(260 40) scale(1 ${wing(0)}) translate(-260 -40)`}>
            <path d="M240 40 q10 -12 20 0 q10 -12 20 0" fill="none" stroke="#33415c" strokeWidth="3" />
          </g>
          <g transform={`translate(416 70) scale(1 ${wing(1.4)}) translate(-416 -70)`}>
            <path d="M400 70 q8 -10 16 0 q8 -10 16 0" fill="none" stroke="#33415c" strokeWidth="3" />
          </g>
        </g>
        <rect x="-200" y="200" width="1040" height="80" fill="#2f8fc4" />
        <g transform={wave(0, 18)}>
          <path d={`M-160 230 ${row} v20 h-1000 z`} fill="#5db2dc" />
        </g>
        <g transform={wave(2, 14)}>
          <path d={`M-160 262 ${row} v18 h-1000 z`} fill="#8fd0ea" />
        </g>
        <rect x="-200" y="280" width="1040" height="400" fill="#e8d3a2" />
        <rect x="-200" y="-100" width="1040" height="900" fill="#7f8a99" opacity={veil} />
      </svg>
    </div>
  );
};

// Khung chat (art/man-hinh-hoi.svg, 200×360): bóng hỏi, ba chấm gõ, bóng trả lời, nút gửi.
const Phone: FC<{ frame: number; ask: number; typing: boolean; answer: number; veil: number; style: CSSProperties }> = ({ frame, ask, typing, answer, veil, style }) => (
  <div {...boxProps("art", "man-hinh-hoi")} style={style}>
    <svg viewBox="0 0 200 360" width="100%" height="100%">
      <rect x="10" y="10" width="180" height="340" rx="24" fill="#2b2f3a" />
      <rect x="22" y="40" width="156" height="280" rx="8" fill="#f4f6fa" />
      {ask > 0 ? (
        <g {...boxProps("art", "bong-hoi")} opacity={ask} transform={`translate(0 ${(1 - ask) * 16})`}>
          <rect x="60" y="60" width="106" height="44" rx="14" fill="#3b82f6" />
          <rect x="72" y="76" width="70" height="6" rx="3" fill="#dbeafe" />
          <rect x="72" y="88" width="46" height="6" rx="3" fill="#dbeafe" />
        </g>
      ) : null}
      {typing && answer <= 0
        ? [0, 1, 2].map((i) => (
            <circle key={i} cx={54 + i * 16} cy={159 - 4 * Math.max(0, Math.sin(frame / 3 - i * 0.9))} r="5" fill="#8a94a6" />
          ))
        : null}
      {answer > 0 ? (
        <g {...boxProps("art", "bong-tra-loi")} opacity={answer} transform={`translate(0 ${(1 - answer) * 16})`}>
          <rect x="34" y="124" width="124" height="70" rx="14" fill="#d9dee8" />
          <rect x="46" y="140" width="90" height="6" rx="3" fill="#8a94a6" />
          <rect x="46" y="154" width="100" height="6" rx="3" fill="#8a94a6" />
          <rect x="46" y="168" width="60" height="6" rx="3" fill="#8a94a6" />
        </g>
      ) : null}
      <circle cx="150" cy="298" r="10" fill="#3b82f6" />
      <rect x="10" y="10" width="180" height="340" rx="24" fill="#000000" opacity={veil} />
    </svg>
  </div>
);

// Một hạt cát (art/hat-cat.svg, 200×200).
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

// Tâm của thế giới: nơi hạt cát nằm trên bãi, ngay dưới chân điện thoại.
const GRAIN = { x: 960, y: 940, size: 40 };
const PHONE = { cx: 960, cy: 520, w: 300, h: 540 };
const POSE_CENTER = zoneCenter("center");
const ZOOM = 15; // 40 điểm ảnh × 15 = 600: kích thước tư thế `hat-cat-giua-khung`.

export const Scene: FC = () => {
  const frame = useCurrentFrame();
  const open = useCue("c1.b01", 0, { lead: 2 });
  const answerCue = useCue("c1.b01", 14, { lead: 2 });
  const next = useCue("c1.b02", 0, { lead: 2 });
  const grainCue = useCue("c1.b02", 15, { lead: 1 });

  // Máy quay: lùi ra khỏi điện thoại (beat 1), rồi thu phóng xuống cát (beat 2).
  const pull = seg(open.framesSince, 0, 70, INOUT);
  let s: number;
  let tx: number;
  let ty: number;
  if (!next.reached) {
    const q = 1 - pull;
    s = 1 + 0.3 * q;
    tx = q * (POSE_CENTER.x - 1.3 * PHONE.cx);
    ty = q * (POSE_CENTER.y - 1.3 * PHONE.cy);
  } else {
    const slow = 0.3 * seg(next.framesSince, 0, 90, INOUT);
    const z = grainCue.reached ? 0.3 + 0.7 * seg(grainCue.framesSince, 0, 20, OUT) : slow;
    s = Math.pow(ZOOM, z);
    const sx = GRAIN.x + (POSE_CENTER.x - GRAIN.x) * z;
    const sy = GRAIN.y + (POSE_CENTER.y - GRAIN.y) * z;
    tx = sx - s * GRAIN.x;
    ty = sy - s * GRAIN.y;
  }

  // Điện thoại: đã hiện ở khung 0 (mốc đầu beat ở khung 0), vào bằng phóng nhẹ ở đầu beat 1, nảy khi câu trả lời hiện, trượt xuống góc dưới phải khi sang beat 2.
  const enter = seg(open.framesSince, 0, 16);
  const bump = seg(answerCue.framesSince, 0, 6) * (1 - seg(answerCue.framesSince, 6, 12, INOUT));
  const slide = seg(next.framesSince, 0, 70, INOUT);
  const phoneStyle: CSSProperties = {
    position: "absolute", left: PHONE.cx - PHONE.w / 2, top: PHONE.cy - PHONE.h / 2, width: PHONE.w, height: PHONE.h,
    transform: `translate(${slide * 470}px, ${slide * 170}px) scale(${(0.92 + 0.08 * enter) * (1 + 0.05 * bump) * (1 - 0.38 * slide)})`,
  };
  const ask = seg(open.framesSince, 6, 14);
  const typing = open.framesSince > 34;
  const answer = seg(answerCue.framesSince, 0, 12);

  // Nền bãi biển lùi xuống ở beat 1 (lớp phủ xám trong SVG, không đổi hộp, không dùng bộ lọc để dựng tất định), bình thường ở beat 2.
  const dim = 1 - seg(next.framesSince, 0, 20, INOUT);
  const beachStyle: CSSProperties = {
    position: "absolute", left: -192, top: -216, width: 2304, height: 1296,
  };

  const labelAsk = seg(open.framesSince, 12, 14);
  const labelAskOut = seg(next.framesSince, -12, 8, INOUT);
  const labelFrom = seg(next.framesSince, 6, 14);

  return (
    <Stage>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, transformOrigin: "0 0", transform: `translate(${tx}px, ${ty}px) scale(${s})` }}>
        <Beach frame={frame} veil={0.3 * dim} style={beachStyle} />
        <Phone frame={frame} ask={ask} typing={typing} answer={answer} veil={0.25 * slide} style={phoneStyle} />
        {grainCue.reached ? (
          <Grain style={{ position: "absolute", left: GRAIN.x - GRAIN.size / 2, top: GRAIN.y - GRAIN.size / 2, width: GRAIN.size, height: GRAIN.size }} />
        ) : null}
      </div>
      <Label actor="nhan-cau-hoi" text="câu hỏi" zone="top-right" enter={labelAsk} leave={labelAskOut} />
      <Label actor="nhan-xuat-phat" text="bắt đầu từ đâu?" zone="top-left" enter={labelFrom} leave={null} />
      <Captions />
    </Stage>
  );
};
