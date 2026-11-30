import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { changedSince } from "./git.ts";
import { findViolations } from "./owns.ts";

function git(cwd: string, ...args: string[]): string {
  return execFileSync(
    "git",
    ["-c", "user.name=test", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false", ...args],
    { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
  );
}

function write(repo: string, file: string, content: string): void {
  mkdirSync(path.dirname(path.join(repo, file)), { recursive: true });
  writeFileSync(path.join(repo, file), content);
}

test("changes are measured from the merge-base, not from the tip of base", () => {
  const repo = mkdtempSync(path.join(tmpdir(), "okol-check-owns-"));
  try {
    git(repo, "init", "--quiet", "--initial-branch=main");
    write(repo, "build/STATE.md", "v1\n");
    git(repo, "add", "-A");
    git(repo, "commit", "--quiet", "-m", "init");

    git(repo, "checkout", "--quiet", "-b", "wp/k0-05");
    write(repo, "packages/store/src/cache.ts", "export {};\n");
    git(repo, "add", "-A");
    git(repo, "commit", "--quiet", "-m", "package work");

    // Orchestrator ghi tiếp lên main sau khi nhánh gói đã rẽ.
    git(repo, "checkout", "--quiet", "main");
    write(repo, "build/STATE.md", "v2\n");
    write(repo, "build/log/2026-11-30.md", "log\n");
    git(repo, "add", "-A");
    git(repo, "commit", "--quiet", "-m", "orchestrator update");
    git(repo, "checkout", "--quiet", "wp/k0-05");

    const changes = changedSince(repo, "main");
    assert.deepEqual(changes, [{ path: "packages/store/src/cache.ts", status: "added" }]);
    assert.deepEqual(findViolations("WP-K0-05", ["packages/store/"], changes), []);

    // Đối chứng: hai chấm kéo cả file của main vào, tức là ca thử này phân biệt được hai cách.
    const twoDot = git(repo, "diff", "--name-only", "main..HEAD").trim().split("\n").sort();
    assert.deepEqual(twoDot, ["build/STATE.md", "build/log/2026-11-30.md", "packages/store/src/cache.ts"]);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test("an unknown base ref is an error, not an empty diff", () => {
  const repo = mkdtempSync(path.join(tmpdir(), "okol-check-owns-"));
  try {
    git(repo, "init", "--quiet", "--initial-branch=main");
    write(repo, "a.txt", "a\n");
    git(repo, "add", "-A");
    git(repo, "commit", "--quiet", "-m", "init");
    assert.throws(() => changedSince(repo, "no-such-ref"), /OWNS_GIT_FAILED/);
    assert.throws(() => changedSince(repo, "--output=x"), /OWNS_BAD_ARGS/);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});
