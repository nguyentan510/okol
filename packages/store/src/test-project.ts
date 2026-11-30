// Dự án thử cho ca thử: bản sao của fixtures/demo trong thư mục tạm, thêm mã cảnh và một tài sản.
// Mã cảnh của c1.s01 và c2.s01 ở đây là mã giả cho ca thử vân tay, không phải mã cảnh của fixtures/demo.
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { EncodeProfile } from "@okol/contracts";
import { dockerCacheDigest } from "./docker.ts";
import { buildLock, writeLock, type LockContext } from "./lock.ts";
import { loadEncodeProfile, loadProjectInputs } from "./project.ts";

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
export const DEMO_DIR = path.join(REPO_ROOT, "fixtures/demo");
export const DOCKERFILE = path.join(REPO_ROOT, "Dockerfile");

export const SEGMENT_IDS = ["c1.s01", "c1.s02", "c2.s01"] as const;

const SOURCES: Record<string, string> = {
  // c1.s01: dùng theme (chung) và ease (kéo theo deep).
  "scenes/shared/theme.tsx": 'export const THEME = { ink: "#222" };\n',
  "scenes/shared/ease.tsx": 'import { deep } from "./deep.ts";\nexport const ease = (t: number) => deep(t);\n',
  "scenes/shared/deep.ts": "export const deep = (t: number) => t * t;\n",
  "scenes/c1.s01/sc1.tsx":
    'import { Stage } from "@okol/kit";\nimport { THEME } from "../shared/theme.tsx";\nexport const Sc1 = () => THEME.ink + String(Stage);\n',
  "scenes/c1.s01/sc2.tsx":
    '// import "../nothing.ts" nằm trong chú thích nên không tính\nimport { ease } from "../shared/ease.tsx";\nexport const Sc2 = () => ease(0.5);\n',
  // c2.s01: theme (chung) và local (chỉ c2.s01).
  "scenes/c2.s01/local.ts": "export const LOCAL = 1;\n",
  "scenes/c2.s01/sc1.tsx":
    'import { useCurrentFrame } from "remotion";\nimport { THEME } from "../shared/theme.tsx";\nimport { LOCAL } from "./local.ts";\nexport const Sc1 = () => THEME.ink + LOCAL + String(useCurrentFrame);\n',
  // Không ai import.
  "scenes/unused.tsx": "export const UNUSED = 0;\n",
  "art/hat.svg": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle id="hat" cx="5" cy="5" r="4"/></svg>\n',
};

export interface TestProject {
  dir: string;
  context: LockContext;
  read(relative: string): string;
  write(relative: string, content: string | Uint8Array): void;
  editJson(relative: string, edit: (json: any) => void): void;
  cleanup(): void;
}

export function createTestProject(): TestProject {
  const dir = mkdtempSync(path.join(os.tmpdir(), "okol-store-"));
  for (const entry of ["brief.json", "script.json", "timeline.json", "segments", "art", "audio"]) {
    cpSync(path.join(DEMO_DIR, entry), path.join(dir, entry), { recursive: true });
  }
  const project: TestProject = {
    dir,
    context: {
      encodeProfile: loadEncodeProfile(path.join(DEMO_DIR, "encode-profile.json")),
      dockerDigest: dockerCacheDigest(DOCKERFILE),
    },
    read: (relative) => readFileSync(path.join(dir, relative), "utf8"),
    write(relative, content) {
      mkdirSync(path.dirname(path.join(dir, relative)), { recursive: true });
      writeFileSync(path.join(dir, relative), content);
    },
    editJson(relative, edit) {
      const json = JSON.parse(project.read(relative));
      edit(json);
      project.write(relative, `${JSON.stringify(json, null, 2)}\n`);
    },
    cleanup: () => rmSync(dir, { recursive: true, force: true }),
  };
  for (const [relative, content] of Object.entries(SOURCES)) project.write(relative, content);
  // fixtures/demo nay có mã cảnh cho c1.s02, nhưng ma trận cũ cần một phân đoạn cảnh mẫu (không có mã, đổi `props` là đổi đầu vào):
  // dự án thử ghi lại c1.s02 thành cảnh mẫu, như trước khi fixtures đổi. Cảnh `frames` null vì phân đoạn một cảnh.
  project.editJson("segments/c1.s02.json", (spec) => {
    spec.scenes = [
      {
        id: "c1.s02.sc1",
        kind: "template",
        determinism: "exact",
        entry: null,
        template: { id: "so-sanh-ba-cot", props: [{ id: "count", value: 3 }, { id: "label", value: "độ rang" }] },
        frames: null,
      },
    ];
  });
  // c2.s01 có thêm một tài sản riêng.
  project.editJson("segments/c2.s01.json", (spec) => {
    spec.assets = ["art/hat.svg", "art/ly-ca-phe.svg"];
  });
  return project;
}

// Dựng file khoá cơ sở trên đĩa và trả về nó.
export function lockBaseline(project: TestProject): ReturnType<typeof buildLock> {
  const lock = buildLock(loadProjectInputs(project.dir), project.context);
  writeLock(project.dir, lock);
  return lock;
}

export function withProfileVersion(profile: EncodeProfile, profileVersion: number): EncodeProfile {
  return { ...profile, profileVersion };
}
