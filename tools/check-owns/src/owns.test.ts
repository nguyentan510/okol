import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { type ChangedFile, findViolations, parseNameStatus, parseOwnsEntry } from "./owns.ts";

const CLI = path.join(path.dirname(fileURLToPath(import.meta.url)), "cli.ts");

function added(...paths: string[]): ChangedFile[] {
  return paths.map((file) => ({ path: file, status: "added" }));
}

function runCli(...args: string[]): { status: number | null; stderr: string; stdout: string } {
  const result = spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8" });
  return { status: result.status, stderr: result.stderr, stdout: result.stdout };
}

test("clean case: every change is inside owns", () => {
  const violations = findViolations(
    "WP-K0-05",
    ["packages/store/"],
    added("packages/store/src/segment-fingerprint.ts", "packages/store/package.json"),
  );
  assert.deepEqual(violations, []);
});

test("planted violation: a file outside owns is reported", () => {
  const violations = findViolations(
    "WP-K0-05",
    ["packages/store/"],
    added("packages/store/src/cache.ts", "packages/contracts/src/timeline.ts", "package.json"),
  );
  assert.deepEqual(violations, ["package.json", "packages/contracts/src/timeline.ts"]);
});

test("prefix must match a whole path segment", () => {
  assert.deepEqual(findViolations("WP-K0-05", ["packages/store/"], added("packages/store2/a.ts")), [
    "packages/store2/a.ts",
  ]);
  assert.deepEqual(findViolations("WP-K0-09", ["bench"], added("bench/run.ts", "bench2/run.ts")), [
    "bench2/run.ts",
  ]);
});

test("an owns entry may be a single file", () => {
  const owns = ["bench/", "docs/k0-report.md"];
  assert.deepEqual(findViolations("WP-K0-09", owns, added("docs/k0-report.md", "bench/a.json")), []);
  assert.deepEqual(findViolations("WP-K0-09", owns, added("docs/plan.md")), ["docs/plan.md"]);
});

test("root entry covers root-level files and tools/, not arbitrary subdirectories", () => {
  const owns = ["./ (gốc repo)", "build/", ".github/"];
  assert.deepEqual(parseOwnsEntry("./ (gốc repo)"), { kind: "root" });
  assert.deepEqual(
    findViolations(
      "WP-K0-01",
      owns,
      added("package.json", "Dockerfile", "tools/smoke/src/Root.tsx", ".github/workflows/ci.yml", "build/log/x.md"),
    ),
    [],
  );
  assert.deepEqual(
    findViolations("WP-K0-01", owns, added("packages/kit/src/Stage.tsx", "docs/plan.md", "projects/v1/brief.json")),
    ["docs/plan.md", "packages/kit/src/Stage.tsx", "projects/v1/brief.json"],
  );
});

test("own handoff and review notes are always allowed, other packages' are not", () => {
  const owns = ["packages/store/"];
  assert.deepEqual(
    findViolations(
      "WP-K0-05",
      owns,
      added("build/handoff/WP-K0-05.md", "build/review/WP-K0-05.md", "build/review/WP-K0-05.r1.md"),
    ),
    [],
  );
  assert.deepEqual(
    findViolations(
      "WP-K0-05",
      owns,
      added("build/handoff/WP-K0-06.md", "build/review/WP-K0-050.md", "build/STATE.md"),
    ),
    ["build/STATE.md", "build/handoff/WP-K0-06.md", "build/review/WP-K0-050.md"],
  );
});

test("adding an ADR is allowed; editing or deleting one, or other docs, is not", () => {
  const owns = ["packages/store/"];
  assert.deepEqual(findViolations("WP-K0-05", owns, added("docs/adr/0002-atomic-write.md")), []);
  assert.deepEqual(
    findViolations("WP-K0-05", owns, [
      { path: "docs/adr/0001-toolchain-versions.md", status: "modified" },
      { path: "docs/adr/0003-old.md", status: "deleted" },
      { path: "docs/adr/README.md", status: "added" },
      { path: "docs/adr/sub/0004-x.md", status: "added" },
    ]),
    ["docs/adr/0001-toolchain-versions.md", "docs/adr/0003-old.md", "docs/adr/README.md", "docs/adr/sub/0004-x.md"],
  );
});

test("lockfile change is allowed when an owned package.json changed", () => {
  const changes: ChangedFile[] = [
    { path: "packages/store/package.json", status: "added" },
    { path: "packages/store/src/cache.ts", status: "added" },
    { path: "pnpm-lock.yaml", status: "modified" },
  ];
  assert.deepEqual(findViolations("WP-K0-05", ["packages/store/"], changes), []);
});

test("lockfile change without an owned package.json change is a violation", () => {
  const owns = ["packages/store/"];
  assert.deepEqual(
    findViolations("WP-K0-05", owns, [
      { path: "packages/store/src/cache.ts", status: "added" },
      { path: "pnpm-lock.yaml", status: "modified" },
    ]),
    ["pnpm-lock.yaml"],
  );
  // package.json của gói khác hoặc của gốc không mở khoá lockfile, và chính nó vẫn là vi phạm.
  assert.deepEqual(
    findViolations("WP-K0-05", owns, [
      { path: "packages/kit/package.json", status: "modified" },
      { path: "package.json", status: "modified" },
      { path: "pnpm-lock.yaml", status: "modified" },
    ]),
    ["package.json", "packages/kit/package.json", "pnpm-lock.yaml"],
  );
  // Lockfile lồng trong thư mục khác không được hưởng ngoại lệ.
  assert.deepEqual(
    findViolations("WP-K0-05", owns, [
      { path: "packages/store/package.json", status: "modified" },
      { path: "packages/kit/pnpm-lock.yaml", status: "added" },
    ]),
    ["packages/kit/pnpm-lock.yaml"],
  );
});

test("paths are normalized before matching", () => {
  assert.deepEqual(findViolations("WP-K0-05", ["./packages/store"], added("./packages/store/a.ts")), []);
  assert.throws(() => parseOwnsEntry("../outside/"), /OWNS_BAD_ENTRY/);
  assert.throws(() => findViolations("../x", ["a/"], []), /OWNS_BAD_PACKAGE_ID/);
});

test("git name-status output is parsed, deletions included", () => {
  assert.deepEqual(parseNameStatus("A\0a.ts\0M\0dir/b c.ts\0D\0old.ts\0"), [
    { path: "a.ts", status: "added" },
    { path: "dir/b c.ts", status: "modified" },
    { path: "old.ts", status: "deleted" },
  ]);
  assert.deepEqual(parseNameStatus(""), []);
});

test("cli exits 1 and lists the planted violation", () => {
  const result = runCli("--", "--package", "WP-K0-05", "--local", "--files", "packages/store/a.ts,packages/kit/b.ts");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /OWNS_VIOLATION/);
  assert.match(result.stderr, /packages\/kit\/b\.ts/);
  assert.doesNotMatch(result.stderr, /packages\/store\/a\.ts/);
});

test("cli exits 0 on a clean file list", () => {
  const result = runCli("--package", "WP-K0-05", "--local", "--files", "packages/store/a.ts,build/handoff/WP-K0-05.md");
  assert.equal(result.status, 0, result.stderr);
});

test("cli exits 2 on bad usage", () => {
  assert.equal(runCli("--package", "WP-K9-99", "--files", "a.ts").status, 2);
  assert.equal(runCli("--package", "WP-K0-05").status, 2);
  assert.equal(runCli("--files", "a.ts").status, 2);
  // Thiếu --base mà không nói rõ --local: không được thoát 0.
  assert.equal(runCli("--package", "WP-K0-05", "--files", "packages/store/a.ts").status, 2);
  assert.equal(runCli("--package", "WP-K0-05", "--base", "no-such-ref-zz").status, 2);
});
