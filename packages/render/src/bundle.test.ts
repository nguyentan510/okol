import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { after, before, test } from "node:test";
import { ensureSceneBundle, sceneBundleHash } from "./bundle.ts";
import type { SceneBundleOptions } from "./bundle.ts";
import { createRenderProject, KIT_DIR, tempDir } from "./test-support.ts";
import type { RenderProject } from "./test-support.ts";

let project: RenderProject;
let work = "";
let calls = 0;

// Bộ gói giả: ghi một index.html tối thiểu và đếm số lần được gọi.
async function stubBundler(_gen: string, outDir: string): Promise<void> {
  calls += 1;
  mkdirSync(outDir, { recursive: true });
  writeFileSync(path.join(outDir, "index.html"), "<html></html>");
}

before(() => {
  project = createRenderProject();
  work = tempDir("bundle");
});

after(() => {
  project.cleanup();
  rmSync(work, { recursive: true, force: true });
});

function opts(over: Partial<SceneBundleOptions> = {}): SceneBundleOptions {
  return { entries: [path.join(project.dir, "scenes/c2.s01/sc1.tsx")], projectDir: project.dir, bundleDir: path.join(work, "bundles"), bundler: stubBundler, ...over };
}

test("gói đúng một lần cho mỗi hash mã cảnh: lần hai và lần gọi đồng thời không gói lại", async () => {
  calls = 0;
  const [a, b] = await Promise.all([ensureSceneBundle(opts()), ensureSceneBundle(opts())]);
  assert.equal(calls, 1, "hai lần gọi đồng thời chỉ gói một lần");
  assert.equal(a.serveUrl, b.serveUrl);
  assert.equal(a.cacheHit, false);
  const again = await ensureSceneBundle(opts());
  assert.equal(calls, 1, "lần hai không gói lại");
  assert.equal(again.cacheHit, true);
  assert.equal(again.hash, a.hash);
  assert.ok(existsSync(path.join(again.serveUrl, "index.html")));
});

test("đổi mã cảnh, kit hoặc phiên bản Remotion thì gói chung bị làm cũ", async () => {
  const base = sceneBundleHash(opts());
  assert.equal(sceneBundleHash(opts()), base);
  // Mã cảnh.
  const scene = path.join(project.dir, "scenes/c2.s01/sc1.tsx");
  const original = readFileSync(scene, "utf8");
  writeFileSync(scene, `${original}\n// đổi\n`);
  const scenesChanged = sceneBundleHash(opts());
  assert.notEqual(scenesChanged, base);
  writeFileSync(scene, original);
  assert.equal(sceneBundleHash(opts()), base);
  // Kit.
  const kit = path.join(work, "kit-copy");
  cpSync(path.join(KIT_DIR, "src"), path.join(kit, "src"), { recursive: true });
  const kitSame = sceneBundleHash(opts({ kitDir: kit }));
  writeFileSync(path.join(kit, "src/constants.ts"), `${readFileSync(path.join(kit, "src/constants.ts"), "utf8")}\n// đổi\n`);
  assert.notEqual(sceneBundleHash(opts({ kitDir: kit })), kitSame);
  // Phiên bản Remotion.
  assert.notEqual(sceneBundleHash(opts({ versions: { remotion: "0.0.0-khac" } })), base);
  // Gói cũ không được dùng lại: hash mới gói lại.
  calls = 0;
  writeFileSync(scene, `${original}\n// đổi lần hai\n`);
  const fresh = await ensureSceneBundle(opts());
  writeFileSync(scene, original);
  assert.equal(calls, 1);
  assert.equal(fresh.cacheHit, false);
  assert.notEqual(fresh.hash, base);
});

test("gói webpack thật: hai lần lấy gói, lần hai trúng đệm và cùng serveUrl", { timeout: 280_000 }, async () => {
  const real = { entries: [path.join(project.dir, "scenes/c2.s01/sc1.tsx")], projectDir: project.dir, bundleDir: path.join(work, "real") };
  const phases: [string, number][] = [];
  const first = await ensureSceneBundle({ ...real, onPhase: (n, ms) => phases.push([n, ms]) });
  assert.equal(first.cacheHit, false);
  assert.ok(existsSync(path.join(first.serveUrl, "index.html")));
  const second = await ensureSceneBundle({ ...real, onPhase: (n, ms) => phases.push([n, ms]) });
  assert.equal(second.cacheHit, true);
  assert.equal(second.serveUrl, first.serveUrl);
  assert.deepEqual(phases.map(([n]) => n), ["bundle", "bundle"]);
  assert.ok((phases[1]?.[1] ?? 99999) < (phases[0]?.[1] ?? 0));
});
