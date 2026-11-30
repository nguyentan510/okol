// Dựng dự án đo trong out/bench/: bản sao fixtures/demo, bước giọng (provider giả) sinh lại timeline và take,
// cộng mã cảnh của bench (fixtures không có mã cảnh) và đặc tả c1.s02 đổi từ "template" sang "code".
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SegmentSpecSchema } from "../../packages/contracts/src/index.ts";
import { loadProjectInputs } from "../../packages/store/src/index.ts";
import type { ProjectInputs } from "../../packages/store/src/index.ts";
import { buildVoice, FakeToneProvider, TakeCache } from "../../packages/voice/src/index.ts";

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const OUT_DIR = path.join(REPO_ROOT, "out", "bench");
export const DEMO_DIR = path.join(REPO_ROOT, "fixtures", "demo");
export const DOCKERFILE = path.join(REPO_ROOT, "Dockerfile");
export const KIT_DIR = path.join(REPO_ROOT, "packages", "kit");
export const PROFILE_FILE = path.join(REPO_ROOT, "packages", "render", "encode-profile.json");

// Mốc lời cần xuất ngoài từ đầu mỗi beat: đúng như fixtures/demo/timeline.json.
const CUES = [
  { beatId: "c1.b02", text: "200" },
  { beatId: "c2.b02", text: "7" },
];

function sceneSource(beatId: string, caption: string, hue: number): string {
  return `import type { FC } from "react";
import { interpolate } from "remotion";
import { Caption, Stage, boxProps, useCue, zoneCenter } from "@okol/kit";

export const Scene: FC = () => {
  const cue = useCue(${JSON.stringify(beatId)}, 0, { lead: 2 });
  const from = zoneCenter("left");
  const to = zoneCenter("right");
  const t = interpolate(cue.framesSince, [0, 24], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const actors = [0, 1, 2].map((i) => {
    const x = from.x + (to.x - from.x) * Math.min(1, t * (1 + i * 0.15));
    return (
      <div
        key={i}
        {...boxProps("art", "hinh-" + String(i))}
        style={{
          position: "absolute",
          left: x - 90,
          top: from.y - 90 + (i - 1) * 130,
          width: 180,
          height: 180,
          borderRadius: 90,
          background: "radial-gradient(circle at 30% 30%, hsl(${hue + 40}, 85%, 70%), hsl(${hue}, 80%, 40%))",
          boxShadow: "0 18px 40px rgba(0, 0, 0, 0.35)",
          opacity: cue.reached ? 1 : 0,
        }}
      />
    );
  });
  return (
    <Stage>
      {actors}
      <Caption text=${JSON.stringify(caption)} />
    </Stage>
  );
};
`;
}

// Đầu vào cho từng phân đoạn: file cảnh theo thứ tự đặc tả.
const SCENES: Record<string, { beatId: string; caption: string; hue: number }[]> = {
  "c1.s01": [
    { beatId: "c1.b01", caption: "Một hạt cà phê", hue: 20 },
    { beatId: "c1.b02", caption: "Rang ở 200 độ", hue: 30 },
  ],
  "c1.s02": [{ beatId: "c1.b03", caption: "Rang càng lâu càng đắng", hue: 10 }],
  "c2.s01": [{ beatId: "c2.b01", caption: "Xay và pha", hue: 25 }],
};

export interface SliceProject {
  readonly dir: string;
  readonly inputs: ProjectInputs;
  // Số khung của từng cảnh theo phân đoạn (cảnh đầu = take đầu của phân đoạn nhiều cảnh).
  readonly sceneFrames: Readonly<Record<string, readonly number[]>>;
  readonly voice: { readonly cacheHits: number; readonly cacheMisses: number; readonly takes: number; readonly durationFrames: number };
}

export async function prepareProject(name = "project"): Promise<SliceProject> {
  const dir = path.join(OUT_DIR, name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  for (const entry of ["brief.json", "script.json", "segments", "art"]) cpSync(path.join(DEMO_DIR, entry), path.join(dir, entry), { recursive: true });

  // Đổi c1.s02 sang cảnh bằng mã: renderer K0 từ chối cảnh "template" (RENDER_SCENE_KIND).
  const specs = Object.keys(SCENES).map((id) => {
    const file = path.join(dir, "segments", `${id}.json`);
    const spec = SegmentSpecSchema.parse(JSON.parse(readFileSync(file, "utf8")));
    const scenes = SCENES[id] ?? [];
    const patched = { ...spec, scenes: scenes.map((s, i) => ({ id: `${id}.sc${i + 1}`, kind: "code" as const, determinism: "exact" as const, entry: `scenes/${id}/sc${i + 1}.tsx`, template: null })) };
    writeFileSync(file, `${JSON.stringify(patched, null, 2)}\n`);
    for (const [i, scene] of scenes.entries()) {
      const sceneFile = path.join(dir, "scenes", id, `sc${i + 1}.tsx`);
      mkdirSync(path.dirname(sceneFile), { recursive: true });
      writeFileSync(sceneFile, sceneSource(scene.beatId, scene.caption, scene.hue));
    }
    return patched;
  });

  // Bước giọng: provider giả tất định → take WAV và timeline.json thật (không dùng timeline của fixtures).
  const voice = await buildVoice({
    script: JSON.parse(readFileSync(path.join(dir, "script.json"), "utf8")),
    segments: specs,
    provider: new FakeToneProvider(),
    cache: new TakeCache(path.join(OUT_DIR, "voice-cache")),
    cues: CUES,
    outDir: dir,
  });
  const inputs = loadProjectInputs(dir);
  const sceneFrames: Record<string, number[]> = {};
  for (const segment of inputs.timeline.segments) {
    const count = SCENES[segment.id]?.length ?? 1;
    if (count === 1) sceneFrames[segment.id] = [segment.durationFrames];
    else {
      const first = segment.takes[0]?.durationFrames ?? 1;
      sceneFrames[segment.id] = [first, segment.durationFrames - first];
    }
  }
  if (!existsSync(path.join(dir, "timeline.json"))) throw new Error("BENCH_VOICE: buildVoice không ghi timeline.json");
  return {
    dir,
    inputs,
    sceneFrames,
    voice: { cacheHits: voice.cacheHits, cacheMisses: voice.cacheMisses, takes: voice.takes.length, durationFrames: voice.timeline.durationFrames },
  };
}
