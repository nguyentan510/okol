// Phép thử tất định chặt cho cảnh thường: hash PNG từng khung ở concurrency 1 và 3 phải trùng.
// Thoát 0 khi mọi khung trùng; thoát 1 khi có khung lệch; thoát 2 khi dựng thất bại.
import { bundleHarness, differingFrames, renderHashes } from "./frames.ts";

const COMPOSITION_ID = "plain";

async function main(): Promise<number> {
  const serveUrl = await bundleHarness();
  const one = await renderHashes(serveUrl, COMPOSITION_ID, 1, "c1");
  const three = await renderHashes(serveUrl, COMPOSITION_ID, 3, "c3");
  const differing = differingFrames(one, three);
  console.log(`${COMPOSITION_ID}: ${one.hashes.length} khung; concurrency 1 và 3 lệch ${differing.length} khung`);
  if (new Set(one.hashes).size === 1) {
    console.error("KIT_DETERMINISM_STATIC: mọi khung giống nhau, phép thử không chứng minh gì");
    return 1;
  }
  if (differing.length > 0) {
    console.error(`KIT_DETERMINISM_MISMATCH: khung lệch: ${differing.join(", ")}`);
    return 1;
  }
  console.log("Tất định chặt đạt: hash PNG mọi khung trùng giữa concurrency 1 và 3.");
  return 0;
}

main().then(
  (code) => {
    process.exit(code);
  },
  (error: unknown) => {
    console.error("KIT_DETERMINISM_FAILED: dựng thất bại.");
    console.error(error);
    process.exit(2);
  },
);
