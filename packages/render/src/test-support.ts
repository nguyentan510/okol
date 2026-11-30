// Hỗ trợ cho ca thử: dự án thử trong thư mục tạm, lấy fixtures/demo làm gốc (gói này không được sửa fixtures).
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { EncodeProfile } from "@okol/contracts";
import { loadProjectInputs } from "@okol/store";
import type { ProjectInputs } from "@okol/store";
import { loadProfile } from "./profile.ts";

export const PACKAGE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const REPO_ROOT = path.resolve(PACKAGE_DIR, "../..");
export const DEMO_DIR = path.join(REPO_ROOT, "fixtures/demo");
export const SOURCE_CLIP = path.join(DEMO_DIR, "media/testsrc.mp4");
export const DOCKERFILE = path.join(REPO_ROOT, "Dockerfile");
export const KIT_DIR = path.join(REPO_ROOT, "packages/kit");
export const PROFILE_FILE = path.join(PACKAGE_DIR, "encode-profile.json");

export function baseProfile(): EncodeProfile {
  return loadProfile(PROFILE_FILE);
}

export function tempDir(prefix: string): string {
  return mkdtempSync(path.join(os.tmpdir(), `okol-render-${prefix}-`));
}

// Cảnh thử dùng kit: hình tròn đi từ vùng trái sang vùng phải bám mốc lời c2.b01, kèm phụ đề.
const SCENE_SOURCE = `import type { FC } from "react";
import { interpolate } from "remotion";
import { Caption, Stage, boxProps, useCue, zoneCenter } from "@okol/kit";

export const Scene: FC = () => {
  const cue = useCue("c2.b01", 0, { lead: 2 });
  const from = zoneCenter("left");
  const to = zoneCenter("right");
  const x = interpolate(cue.framesSince, [0, 18], [from.x, to.x], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <Stage>
      <div
        {...boxProps("art", "hinh-tron")}
        style={{ position: "absolute", left: x - 100, top: from.y - 100, width: 200, height: 200, borderRadius: 100, backgroundColor: "#c2410c", opacity: cue.reached ? 1 : 0 }}
      />
      <Caption text="Ly cà phê" />
    </Stage>
  );
};
`;

export interface RenderProject {
  readonly dir: string;
  readonly inputs: ProjectInputs;
  cleanup(): void;
}

// Bản sao fixtures/demo với phân đoạn cuối c2.s01 rút còn 30 khung (một take, một mốc lời ở khung 8) và có mã cảnh thật.
export function createRenderProject(): RenderProject {
  const dir = tempDir("project");
  for (const entry of ["brief.json", "script.json", "timeline.json", "segments", "art", "audio"]) {
    cpSync(path.join(DEMO_DIR, entry), path.join(dir, entry), { recursive: true });
  }
  const timelineFile = path.join(dir, "timeline.json");
  const timeline = JSON.parse(readFileSync(timelineFile, "utf8")) as {
    durationFrames: number;
    segments: { id: string; durationFrames: number; takes: unknown[]; cues: { beatId: string; wordIndex: number; frame: number }[] }[];
  };
  const last = timeline.segments[timeline.segments.length - 1];
  if (last === undefined || last.id !== "c2.s01") throw new Error("fixtures/demo đổi: c2.s01 không còn là phân đoạn cuối");
  const removed = last.durationFrames - 30;
  last.durationFrames = 30;
  last.takes = last.takes.slice(0, 1);
  last.cues = [{ beatId: "c2.b01", wordIndex: 0, frame: 8 }];
  timeline.durationFrames -= removed;
  writeFileSync(timelineFile, `${JSON.stringify(timeline, null, 2)}\n`);
  mkdirSync(path.join(dir, "scenes/c2.s01"), { recursive: true });
  writeFileSync(path.join(dir, "scenes/c2.s01/sc1.tsx"), SCENE_SOURCE);
  return { dir, inputs: loadProjectInputs(dir), cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}
