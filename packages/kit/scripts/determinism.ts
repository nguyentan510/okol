// Phép thử tất định chặt cho cảnh thường: hash PNG từng khung ở concurrency 1 và N phải trùng,
// với N = min(3, số lõi được dùng); trên máy mục tiêu (nhiều lõi) N = 3.
// Thoát 0 khi mọi khung trùng; thoát 1 khi có khung lệch; thoát 2 khi dựng thất bại hoặc máy dưới 2 lõi.
import { CompareConcurrencyError, bundleHarness, compareConcurrency, differingFrames, renderHashes } from "./frames.ts";

const COMPOSITION_ID = "plain";

async function main(): Promise<number> {
  const n = compareConcurrency();
  console.log(`Concurrency so sánh: 1 và ${String(n)}`);
  const serveUrl = await bundleHarness();
  const one = await renderHashes(serveUrl, COMPOSITION_ID, 1, "c1");
  const many = await renderHashes(serveUrl, COMPOSITION_ID, n, "cn");
  const differing = differingFrames(one, many);
  console.log(`${COMPOSITION_ID}: ${one.hashes.length} khung; concurrency 1 và ${String(n)} lệch ${differing.length} khung`);
  if (new Set(one.hashes).size === 1) {
    console.error("KIT_DETERMINISM_STATIC: mọi khung giống nhau, phép thử không chứng minh gì");
    return 1;
  }
  if (differing.length > 0) {
    console.error(`KIT_DETERMINISM_MISMATCH: khung lệch: ${differing.join(", ")}`);
    return 1;
  }
  console.log(`Tất định chặt đạt: hash PNG mọi khung trùng giữa concurrency 1 và ${String(n)}.`);
  return 0;
}

main().then(
  (code) => {
    process.exit(code);
  },
  (error: unknown) => {
    if (error instanceof CompareConcurrencyError) {
      console.error(error.message);
    } else {
      console.error("KIT_DETERMINISM_FAILED: dựng thất bại.");
      console.error(error);
    }
    process.exit(2);
  },
);
