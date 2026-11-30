import { mkdirSync } from "node:fs";
import path from "node:path";
import type { Capability } from "@okol/contracts";
import { writeHalvesMp4, writeHalvesPng, writeToneWav } from "./media.ts";
import type { Attachment } from "./transport.ts";

const BLUE = [0, 0, 255] as const;
const YELLOW = [255, 255, 0] as const;
const TONE_HZ = 1337;

export interface Probe {
  capability: Capability;
  prompt: string;
  jsonSchema: Record<string, unknown> | null;
  attachments: Attachment[];
  web: boolean;
  // Trả null nếu đạt, hoặc lý do hỏng.
  check(text: string): string | null;
}

export interface ProbeSkip {
  capability: Capability;
  reason: string;
}

const HALVES_PROMPT = "Mô tả bằng tiếng Anh màu của nửa trái và nửa phải. Trả lời đúng một dòng dạng: left=<màu>, right=<màu>. Nếu không đọc được tệp, nói rõ là không đọc được.";

function halves(text: string): string | null {
  const ok = /left\s*=\s*blue/i.test(text) && /right\s*=\s*yellow/i.test(text);
  return ok ? null : `không mô tả đúng nội dung thử; trả lời: "${excerpt(text)}"`;
}

// Cắt gọn và bỏ chuỗi dài giống khoá khỏi lý do ghi vào file.
export function excerpt(text: string, max = 100): string {
  return text
    .replace(/\s+/g, " ")
    .replace(/[A-Za-z0-9+/_=-]{40,}/g, "…")
    .trim()
    .slice(0, max);
}

export function buildProbes(dir: string): { probes: Probe[]; skipped: ProbeSkip[] } {
  mkdirSync(dir, { recursive: true });
  const probes: Probe[] = [];
  const skipped: ProbeSkip[] = [];
  probes.push({ capability: "text", prompt: "Trả lời đúng một từ: pong", jsonSchema: null, attachments: [], web: false, check: (t) => (/pong/i.test(t) ? null : `trả lời không chứa "pong": "${excerpt(t)}"`) });
  probes.push({
    capability: "schema",
    prompt: "Trả về đối tượng có name là Ada và age là 36.",
    jsonSchema: { type: "object", properties: { name: { type: "string" }, age: { type: "integer" } }, required: ["name", "age"], additionalProperties: false },
    attachments: [],
    web: false,
    check: (t) => {
      try {
        const v = JSON.parse(t) as Record<string, unknown>;
        return v.name === "Ada" && v.age === 36 ? null : `JSON sai giá trị: "${excerpt(t)}"`;
      } catch {
        return `không phải JSON: "${excerpt(t)}"`;
      }
    },
  });
  const png = path.join(dir, "halves.png");
  writeHalvesPng(png, BLUE, YELLOW);
  probes.push({ capability: "image", prompt: HALVES_PROMPT, jsonSchema: null, attachments: [{ kind: "image", path: png }], web: false, check: halves });
  const mp4 = path.join(dir, "halves.mp4");
  if (writeHalvesMp4(mp4)) {
    probes.push({ capability: "video", prompt: HALVES_PROMPT, jsonSchema: null, attachments: [{ kind: "video", path: mp4 }], web: false, check: halves });
  } else {
    skipped.push({ capability: "video", reason: "máy không có ffmpeg để tạo video thử" });
  }
  const wav = path.join(dir, "tone.wav");
  writeToneWav(wav, TONE_HZ);
  probes.push({
    capability: "audio",
    prompt: "Tệp âm thanh chứa một âm thuần. Nêu tần số bằng Hz, chỉ trả một số. Nếu không nghe được tệp, nói rõ là không nghe được.",
    jsonSchema: null,
    attachments: [{ kind: "audio", path: wav }],
    web: false,
    check: (t) => (new RegExp(`\\b${TONE_HZ}\\b|1[.,]${String(TONE_HZ).slice(1)}\\s*k`, "i").test(t) ? null : `không nêu đúng tần số: "${excerpt(t)}"`),
  });
  probes.push({
    capability: "web",
    prompt: "Dùng công cụ WebFetch lấy https://example.com rồi trả đúng nội dung thẻ h1 của trang. Nếu không lấy được, nói rõ là không lấy được.",
    jsonSchema: null,
    attachments: [],
    web: true,
    check: (t) => (/Example Domain/.test(t) ? null : `không trả đúng tiêu đề trang: "${excerpt(t)}"`),
  });
  return { probes, skipped };
}
