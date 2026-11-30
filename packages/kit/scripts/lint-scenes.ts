// Lint mã kit và mã cảnh. Không đối số: kiểm mã của chính package này.
//   node scripts/lint-scenes.ts                       kiểm src/ và scenes/ của kit
//   node scripts/lint-scenes.ts --mode scene <file…>  kiểm các file theo luật mã cảnh (thêm giới hạn import)
//   node scripts/lint-scenes.ts --mode kit <file…>    kiểm các file theo luật mã kit (chỉ cấm API)
// Thoát 0 khi sạch, 1 khi có vi phạm, 2 khi dùng sai.
import { readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lintFiles } from "../src/lint/index.ts";
import type { FileViolation, LintMode } from "../src/lint/index.ts";

const KIT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function list(dir: string, keep: (name: string) => boolean): string[] {
  return readdirSync(path.join(KIT_DIR, dir)).filter(keep).map((name) => path.join(KIT_DIR, dir, name));
}

function main(argv: readonly string[]): number {
  const found: FileViolation[] = [];
  if (argv.length === 0) {
    const kit = list("src", (n) => /\.tsx?$/.test(n) && !n.endsWith(".test.ts") && !n.endsWith(".d.ts"));
    // Cảnh spike cần @remotion/gsap và @remotion/motion-blur nên chỉ chịu luật mã kit.
    const spikes = list("scenes", (n) => n.startsWith("spike-") && n.endsWith(".tsx"));
    const scenes = list("scenes", (n) => !n.startsWith("spike-") && n.endsWith(".tsx"));
    const harness = list("harness", (n) => /\.tsx?$/.test(n));
    found.push(...lintFiles([...kit, ...spikes, ...harness], "kit"), ...lintFiles(scenes, "scene"));
  } else {
    const [flag, mode, ...files] = argv;
    if (flag !== "--mode" || (mode !== "kit" && mode !== "scene") || files.length === 0) {
      console.error("KIT_LINT_USAGE: dùng: lint-scenes.ts [--mode kit|scene <file…>]");
      return 2;
    }
    found.push(...lintFiles(files, mode as LintMode));
  }
  for (const v of found) console.error(`${v.file}:${v.line}: ${v.code}: ${v.message}`);
  if (found.length > 0) {
    console.error(`KIT_LINT_VIOLATIONS: ${found.length} vi phạm`);
    return 1;
  }
  console.log("Lint sạch.");
  return 0;
}

process.exit(main(process.argv.slice(2)));
