// node packages/verify/art/cli.ts [--project v1] [--manifest <file>]
// Thoát 0: sạch. Thoát 1: có lỗi. Thoát 2: gọi sai hoặc thiếu đầu vào.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { checkProject } from "./svg-check.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "..", "..", "..");
const args = process.argv.slice(2);
const opt = (name: string, def: string): string => {
  const i = args.indexOf(name);
  return i >= 0 ? (args[i + 1] ?? "") : def;
};
const project = opt("--project", "v1");
const manifest = opt("--manifest", path.join(here, `parts.${project}.json`));
if (!project || !manifest || args.some((a, i) => a.startsWith("--") && !["--project", "--manifest"].includes(a) && i >= 0)) {
  console.error("Dùng: node packages/verify/art/cli.ts [--project v1] [--manifest file]");
  process.exit(2);
}
try {
  const { issues, checked } = checkProject(repoRoot, project, manifest);
  for (const i of issues) console.error(`${i.code} ${path.relative(repoRoot, i.file)}: ${i.message}`);
  console.log(`kiểm ${checked} file SVG: ${issues.length} lỗi`);
  process.exitCode = issues.length === 0 ? 0 : 1;
} catch (e) {
  console.error(`VERIFY_ART_INPUT ${(e as Error).message}`);
  process.exitCode = 2;
}
