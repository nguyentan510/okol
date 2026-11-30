# Báo cáo Reviewer WP-K1-N5 (lượt 2)

## verdict

pass, commit đã duyệt `b38b426` (head `7afa4e6` của nhánh cộng merge `origin/main` `fa11136`). CI trên commit báo cáo ghi ở mục `ci`.

## verify_rerun

Chạy trên `b38b426` (nhánh đã chứa `origin/main` hiện tại, gồm WP-K1-03).

| Lệnh | Mã thoát |
| --- | --- |
| `pnpm install --frozen-lockfile` | 0 |
| `pnpm test` (các gói: 75, 23, 73, 62, 64, 25, 24, 28 ca đạt; 0 hỏng) | 0 |
| `pnpm typecheck` | 0 |
| `pnpm check:owns -- --package WP-K1-N5 --base origin/main` | 0 |
| `pnpm okol:project-check -- --project projects/v1` | 0 |
| `node packages/verify/metrics/cli.ts anchors --strict true` | 0 |

## ci

pending cho commit báo cáo (sẽ chạy sau khi đẩy). Đã đọc CI trên `7afa4e6` (head trước khi merge `main`): 6 job đều success. Commit `b38b426` chưa có CI riêng ở thời điểm viết; Orchestrator đọc lại CI trên head cuối trước khi gộp.

## done_check

- Ca project-check không phụ thuộc trạng thái sống của `projects/v1`: đạt. `project-check-cli.test.ts` tách thành ca `projects/v1` thật (chỉ kiểm thoát 0) và ca dự án dựng dở trong thư mục tạm (kiểm đúng ba dòng `chưa có:` theo thứ tự). Sau khi `main` có `timeline.json`, `pnpm test` thoát 0 (trước khi sửa thì ca cũ đỏ).
- Không nới, không bỏ ca: ca cũ (thoát 0 và ba dòng chưa có) được giữ, nay kiểm bằng `deepEqual` danh sách chính xác, chặt hơn regex; có thêm ca kiểm thoát 0 trên `projects/v1` thật. Ngưỡng không đổi.
- Các mục `done` khác: lượt 1 đã đạt; diff 2cd763a..HEAD không đụng chúng.
- Không file nào ngoài owns bị đổi: `check:owns` thoát 0 (20 file).

## scope_check

Diff 2cd763a..7afa4e6 (trừ file review): chỉ `packages/contracts/src/project-check-cli.test.ts`, nằm trong `packages/contracts/`. `okol.thresholds.json` không đổi.

## blocking

-

## non_blocking

- `packages/contracts/src/project-check-cli.test.ts`: ca dự án dựng dở vẫn chép `brief.json`, `script.json`, `board/` từ `projects/v1`; nếu các file đó đổi tên hoặc đổi hình dạng thì ca đỏ. Nên dùng fixture riêng khi có dịp.
- Local `wp/k1-n5` của môi trường Reviewer cũ hơn `origin/wp/k1-n5`; đã duyệt trên nhánh tạo từ `origin/wp/k1-n5`.

## unchecked

- CI trên `b38b426` và trên commit báo cáo: chưa xong lúc viết.
