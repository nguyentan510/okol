// Ca thử ADR 0019: hộp đo chỉ sau khi font cục bộ của kit đã nạp xong, kể cả khi font nạp chậm.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import type { BoxRow } from "./boxes.ts";
import { bundleEntry, maxConcurrency, renderProbed } from "./render.ts";

const VERIFY_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RENDER_TIMEOUT_MS = 240_000;
const PARALLEL = Math.min(4, maxConcurrency());

let root = "";
let serveUrl = "";
const out = new Map<string, readonly BoxRow[]>();

async function render(name: string, id: string, concurrency: number): Promise<void> {
  const result = await renderProbed({ serveUrl, compositionId: id, outputDir: path.join(root, name), concurrency });
  out.set(name, result.boxes);
}

before(async () => {
  root = mkdtempSync(path.join(os.tmpdir(), "okol-verify-fonts-"));
  serveUrl = await bundleEntry(path.join(VERIFY_DIR, "src", "fonts-harness", "index.ts"), VERIFY_DIR);
  await render("fallback", "fonts-fallback", 1);
  await render("kit", "fonts-kit", 1);
  await render("slow-1", "fonts-kit-slow", 1);
  await render("slow-n", "fonts-kit-slow", PARALLEL);
}, { timeout: RENDER_TIMEOUT_MS });

after(() => {
  if (root !== "") rmSync(root, { recursive: true, force: true });
});

const widths = (name: string): number[] => (out.get(name) as readonly BoxRow[]).map((r) => r.w);
// Chiều rộng của hộp chữ theo font thật của kit; font thay thế cho số khác.
const fallbackWidth = (): number => widths("fallback")[0] as number;

test("đối chứng: font thay thế cho hộp rộng khác font của kit", () => {
  assert.notEqual(fallbackWidth(), widths("kit")[0]);
});

test("font nạp chậm 1,5 giây: mọi khung vẫn đo bằng font của kit, ở concurrency 1 và nhiều", () => {
  const expected = widths("kit")[0] as number;
  for (const name of ["kit", "slow-1", "slow-n"]) {
    assert.deepEqual(widths(name), Array(widths(name).length).fill(expected), `${name}: chiều rộng hộp chữ mọi khung`);
  }
  assert.deepEqual(out.get("slow-1")?.map(({ y, ...rest }) => rest), out.get("slow-n")?.map(({ y, ...rest }) => rest));
});
