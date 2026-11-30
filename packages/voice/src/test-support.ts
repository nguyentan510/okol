import { mkdtempSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
export const DEMO_DIR = path.join(REPO_ROOT, "fixtures/demo");

export function readDemo(relative: string): unknown {
  return JSON.parse(readFileSync(path.join(DEMO_DIR, relative), "utf8"));
}

export function demoSegments(): unknown[] {
  return ["c1.s01", "c1.s02", "c2.s01"].map((id) => readDemo(`segments/${id}.json`));
}

export function tempDir(): string {
  return mkdtempSync(path.join(os.tmpdir(), "okol-voice-"));
}
