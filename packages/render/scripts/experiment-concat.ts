// In bảng phép thử nối (cho ADR). Thoát 0 khi mọi hàng khớp, 1 khi có hàng lệch.
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runConcatExperiment } from "../src/experiment.ts";
import { loadProfile } from "../src/profile.ts";

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = path.resolve(PKG, "../../fixtures/demo/media/testsrc.mp4");

const dir = mkdtempSync(path.join(os.tmpdir(), "okol-render-exp-"));
try {
  const rows = await runConcatExperiment(SOURCE, loadProfile(path.join(PKG, "encode-profile.json")), [0, 2], dir);
  for (const r of rows) {
    console.log(
      `bFrames=${r.bFrames} | ${r.layout} | khung ${r.actualFrames}/${r.expectedFrames} | lệch MD5 ${r.differingFrames.length} | pts đều ${String(r.ptsUniform)} (lệch tối đa ${r.maxPtsDriftFrames.toFixed(4)} khung) | clip ${r.clipBytes} B, bản nối ${r.concatBytes} B`,
    );
  }
  process.exitCode = rows.every((r) => r.differingFrames.length === 0 && r.ptsUniform && r.actualFrames === r.expectedFrames) ? 0 : 1;
} finally {
  rmSync(dir, { recursive: true, force: true });
}
