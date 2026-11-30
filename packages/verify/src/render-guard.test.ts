import assert from "node:assert/strict";
import { test } from "node:test";
import { maxConcurrency, renderProbed } from "./render.ts";

// Ca thử chạy được ở mọi máy, không cần Chrome: lỗi concurrency phải ném ngay, trước khi Remotion mở máy chủ.
const options = { serveUrl: "http://127.0.0.1:1/không-dùng", compositionId: "x", outputDir: "/nonexistent/okol-verify-guard" };

test("concurrency lớn hơn số lõi bị từ chối ngay bằng VERIFY_CONCURRENCY", async () => {
  await assert.rejects(renderProbed({ ...options, concurrency: maxConcurrency() + 1 }), /VERIFY_CONCURRENCY/);
});

test("concurrency 0 hoặc không nguyên bị từ chối", async () => {
  await assert.rejects(renderProbed({ ...options, concurrency: 0 }), /VERIFY_CONCURRENCY/);
  await assert.rejects(renderProbed({ ...options, concurrency: 1.5 }), /VERIFY_CONCURRENCY/);
});
