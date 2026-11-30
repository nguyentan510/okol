import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { readFileAtRef } from "./git.ts";
import { runCheck } from "./check.ts";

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

function commitAll(repo: string, message: string): void {
  git(repo, "add", "-A");
  git(repo, "commit", "--quiet", "-m", message);
}

function withRepo(body: (repo: string) => void): void {
  const repo = mkdtempSync(path.join(tmpdir(), "okol-check-owns-"));
  try {
    git(repo, "init", "--quiet", "--initial-branch=main");
    body(repo);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
}

const STORE_PACKAGE = 'id: WP-K0-05\nowns: ["packages/store/"]\n';

test("a branch that widens its own owns is still reported", () => {
  withRepo((repo) => {
    write(repo, "build/packages/WP-K0-05.yaml", STORE_PACKAGE);
    commitAll(repo, "assign WP-K0-05");

    git(repo, "checkout", "--quiet", "-b", "wp/k0-05");
    write(repo, "packages/store/src/cache.ts", "export {};\n");
    write(repo, "packages/kit/src/Stage.tsx", "export {};\n");
    // Nhánh tự thêm packages/kit/ vào owns của chính nó.
    write(repo, "build/packages/WP-K0-05.yaml", 'id: WP-K0-05\nowns: ["packages/store/", "packages/kit/", "build/"]\n');
    commitAll(repo, "widen owns");

    const result = runCheck(["--", "--package", "WP-K0-05", "--base", "main"], repo);
    assert.equal(result.code, 1, result.stderr.join("\n"));
    const report = result.stderr.join("\n");
    assert.match(report, /OWNS_VIOLATION/);
    assert.match(report, /packages\/kit\/src\/Stage\.tsx/);
    // Chính việc sửa file gói cũng là vi phạm, vì build/ không có trong owns ở base.
    assert.match(report, /build\/packages\/WP-K0-05\.yaml/);
    assert.doesNotMatch(report, /packages\/store\/src\/cache\.ts/);

    // Đối chứng: cùng nhánh, sửa thêm cây làm việc (chưa commit) cũng không đổi được owns.
    write(repo, "build/packages/WP-K0-05.yaml", 'id: WP-K0-05\nowns: ["./"]\n');
    assert.equal(runCheck(["--package", "WP-K0-05", "--base", "main"], repo).code, 1);
  });
});

test("owns comes from base even when base moved after the branch point", () => {
  withRepo((repo) => {
    write(repo, "build/packages/WP-K0-05.yaml", STORE_PACKAGE);
    commitAll(repo, "assign WP-K0-05");

    git(repo, "checkout", "--quiet", "-b", "wp/k0-05");
    write(repo, "packages/store/src/cache.ts", "export {};\n");
    write(repo, "packages/kit/src/Stage.tsx", "export {};\n");
    commitAll(repo, "package work");
    assert.equal(runCheck(["--package", "WP-K0-05", "--base", "main"], repo).code, 1);

    // Orchestrator chia lại gói trên main: packages/kit/ được giao thêm.
    git(repo, "checkout", "--quiet", "main");
    write(repo, "build/packages/WP-K0-05.yaml", 'id: WP-K0-05\nowns: ["packages/store/", "packages/kit/"]\n');
    commitAll(repo, "widen WP-K0-05 on main");
    git(repo, "checkout", "--quiet", "wp/k0-05");

    const result = runCheck(["--package", "WP-K0-05", "--base", "main"], repo);
    assert.equal(result.code, 0, result.stderr.join("\n"));
    assert.match(result.stdout.join("\n"), /owns đọc từ main/);
  });
});

test("a package that is not on base fails loudly with exit 2", () => {
  withRepo((repo) => {
    write(repo, "README.md", "x\n");
    commitAll(repo, "init");

    // Gói chỉ có trên nhánh, chưa được Orchestrator gộp vào base.
    git(repo, "checkout", "--quiet", "-b", "wp/k0-07");
    write(repo, "build/packages/WP-K0-07.yaml", 'id: WP-K0-07\nowns: ["./"]\n');
    write(repo, "packages/x/a.ts", "export {};\n");
    commitAll(repo, "self-assigned package");

    const result = runCheck(["--package", "WP-K0-07", "--base", "main"], repo);
    assert.equal(result.code, 2);
    assert.deepEqual(result.stdout, []);
    assert.match(result.stderr.join("\n"), /^OWNS_PACKAGE_NOT_ON_BASE: không thấy build\/packages\/WP-K0-07\.yaml trên "main"/);
  });
});

test("an unknown base ref fails with exit 2 before any diff", () => {
  withRepo((repo) => {
    write(repo, "build/packages/WP-K0-05.yaml", STORE_PACKAGE);
    commitAll(repo, "init");
    const result = runCheck(["--package", "WP-K0-05", "--base", "no-such-ref"], repo);
    assert.equal(result.code, 2);
    assert.match(result.stderr.join("\n"), /^OWNS_GIT_FAILED/);
    assert.equal(runCheck(["--package", "WP-K0-05", "--base", "--output=x"], repo).code, 2);
  });
});

test("a malformed package file on base is a usage error", () => {
  withRepo((repo) => {
    write(repo, "build/packages/WP-K0-05.yaml", "id: WP-K0-05\nowns: []\n");
    write(repo, "build/packages/WP-K0-06.yaml", "owns: [unclosed\n");
    commitAll(repo, "init");
    const empty = runCheck(["--package", "WP-K0-05", "--base", "main"], repo);
    assert.equal(empty.code, 2);
    assert.match(empty.stderr.join("\n"), /^OWNS_BAD_PACKAGE_FILE: main:build\/packages\/WP-K0-05\.yaml/);
    const broken = runCheck(["--package", "WP-K0-06", "--base", "main"], repo);
    assert.equal(broken.code, 2);
    assert.match(broken.stderr.join("\n"), /^OWNS_BAD_PACKAGE_FILE/);
  });
});

test("readFileAtRef reads the committed blob, not the working tree", () => {
  withRepo((repo) => {
    write(repo, "build/packages/WP-K0-05.yaml", STORE_PACKAGE);
    write(repo, "build/packages/dir/x.yaml", "x\n");
    commitAll(repo, "init");
    write(repo, "build/packages/WP-K0-05.yaml", "changed\n");
    assert.equal(readFileAtRef(repo, "main", "build/packages/WP-K0-05.yaml"), STORE_PACKAGE);
    assert.equal(readFileAtRef(repo, "HEAD", "build/packages/missing.yaml"), null);
    // Một thư mục không phải file gói.
    assert.equal(readFileAtRef(repo, "main", "build/packages/dir"), null);
    assert.throws(() => readFileAtRef(repo, "no-such-ref", "a"), /OWNS_GIT_FAILED/);
    assert.throws(() => readFileAtRef(repo, "-x", "a"), /OWNS_BAD_ARGS/);
  });
});

test("missing --base is exit 2 unless --local is explicit", () => {
  withRepo((repo) => {
    write(repo, "build/packages/WP-K0-05.yaml", STORE_PACKAGE);
    commitAll(repo, "init");
    for (const argv of [
      ["--package", "WP-K0-05"],
      ["--package", "WP-K0-05", "--files", "packages/store/a.ts"],
      ["--package", "WP-K0-05", "--local"],
      ["--package", "WP-K0-05", "--local", "--base", "main", "--files", "a"],
    ]) {
      const result = runCheck(argv, repo);
      assert.equal(result.code, 2, argv.join(" "));
      assert.match(result.stderr.join("\n"), /^OWNS_BAD_ARGS/);
    }
    const ok = runCheck(["--package", "WP-K0-05", "--local", "--files", "packages/store/a.ts"], repo);
    assert.equal(ok.code, 0);
    const bad = runCheck(["--package", "WP-K0-05", "--local", "--files", "packages/other/a.ts"], repo);
    assert.equal(bad.code, 1);
  });
});
