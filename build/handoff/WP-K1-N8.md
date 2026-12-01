# Bàn giao WP-K1-N8 (vòng 1): needs-decision

## 1. Đã làm
Chưa đo. Chỉ đọc file gói, `docs/k0-report.md` (mục đo concurrency), `bench/src/cli.ts`, `bench/src/workspace.ts`, `bench/src/phases.ts` và `goldens/qua-trinh/build.ts`. Không có file nào trong `owns` được tạo; chưa chạy lệnh kiểm nào.

## 2. Vì sao dừng
Công cụ đo hiện có không đo được `projects/v1`:
- `matrix` và `slice` của `bench/src/cli.ts` luôn gọi `prepareProject()`, vốn sao chép `fixtures/demo` và ghi đè mã cảnh bằng mã riêng của bench. Không có cờ hay biến môi trường để trỏ sang `projects/v1`.
- Đo ba phân đoạn `projects/v1` (c1.s01, c1.s02, c1.s03) với RSS đỉnh cả cây tiến trình, mức 1 đến 4 xen kẽ, chỉ làm được nếu thêm một lệnh vào `bench/src` hoặc viết công cụ mới; cả hai thuộc `ask_before` của gói và không nằm trong `owns`.
- Hai cảnh vàng đo được bằng công cụ có sẵn (`node goldens/<tên>/build.ts --concurrency N --skip-second-render` chạy dưới `node bench/src/cli.ts locked --`), nhưng đó chỉ là một nửa phạm vi.

## 3. Quyết định cần có
Xem mục `decisions` của báo cáo.

## 4. Số đo
Chưa có.

## 5. Chưa kiểm
Toàn bộ lệnh kiểm gói, mọi phép đo, ADR 0022.
