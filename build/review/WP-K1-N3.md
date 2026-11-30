# Báo cáo Reviewer WP-K1-N3 (lượt 1)

## verdict

pass, commit đã duyệt 9836130.

## verify_rerun

| Lệnh | Mã thoát |
| --- | --- |
| `pnpm install --frozen-lockfile` | 0 |
| `pnpm test` | 0 |
| `pnpm typecheck` | 0 |
| `pnpm check:owns -- --package WP-K1-N3 --base origin/main` | 0 (7 file, đều trong owns) |
| `pnpm --filter @okol/kit run spike` | 0 (82 s) |

## ci

green trên 9836130: 6 job đều success (static checks, smoke render và kit determinism, spike-gsap, spike-motion-blur, test render, test verify).

## done_check

- Lint báo lỗi cho các cách lách nêu trong gói: Reviewer tự chạy mã thử riêng, `Math["random"]()`, `globalThis.fetch`, `const f = fetch; f()`, `const g = globalThis; g.fetch()`, `const D = Date; D.now()` đều bị bắt; thêm `const n = Date.now`, tách `{ now } = Date`, `window` bí danh, gán xuống dòng cũng bị bắt. Mỗi cách có một ca hỏng trong `lint.test.ts` (24 ca mới).
- Không báo sai trên mã hợp lệ: mã thử sạch (biến tên `fetch2`, khoá `{ fetch: 1 }`, `random` của remotion, chuỗi chứa chữ) không bị báo; `pnpm test` (kit gồm fixtures, harness) và `lint:scenes` mở rộng sang `harness/` đều thoát 0.
- Spike thoát khác 0 khi lệch: `spike-verdict.ts` trả 1 khi dựng hỏng, thiếu kết quả hoặc hash lệch ở một trong hai phép so; 4 ca thử trong `spike-verdict.test.ts` phủ đường đạt và ba đường lệch.
- Không file nào ngoài owns bị đổi: xem scope_check.

## scope_check

Đổi: `packages/kit/src/lint/` (lint.ts, 2 file test), `packages/kit/scripts/` (spike.ts, spike-verdict.ts, lint-scenes.ts), `build/handoff/WP-K1-N3.md`. Tất cả trong owns hoặc ngoại lệ đã nêu. Không nới ca thử hay ngưỡng. Không đổi `.github/workflows/ci.yml` hay API kit cho cảnh.

## blocking

Không có.

## non_blocking

- ADR 0005 mục "Lint" và ADR 0010 hàng "Kiểm tất định và spike trong CI" lỗi thời (spike giờ thoát 1 khi lệch, lint bắt `const f = fetch`); Orchestrator đã hoãn sang gói kit sau.
- `spike-motion-blur` khai `determinism: relaxed` nhưng giờ làm CI đỏ nếu hash lệch; ADR 0005 đo trùng 0/60 và CI xanh trên commit này. Cần chủ dự án biết nếu muốn cảnh nhoè chỉ cảnh báo.
- Lint vẫn lọt các cách ghi ở handoff mục 3: tham số hàm `(g => g.fetch())(globalThis)`, khoá tính toán `Math[k]`, `Reflect.get`, `eval`, `new Function`, tách lồng nhau. Muốn bắt cần cây cú pháp hoặc quy ước mới (hỏi chủ dự án).
- Bí danh theo dõi theo tên trong cả file, không theo phạm vi: có thể bắt thừa, không có ca sai trên mã hiện có.
- `spike.ts` đổi hành vi "dựng hỏng": trước thoát 0, nay thoát 1 (khớp ADR 0010 "chỉ bắt lỗi dựng" ở đầu file cũ nhưng trái bản ADR hiện hành).

## unchecked

- Không tự đảo ngược `lint.ts` để xác nhận 24 ca mới đỏ với bản cũ; tin lời handoff, nhưng đã tự chạy mã thử độc lập trên bản mới.
- Chưa thử thêm các ca lách ngoài danh sách của gói (đã liệt ở non_blocking).
