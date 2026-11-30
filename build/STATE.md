# Trạng thái

Chỉ Orchestrator ghi file này.

- **Mốc hiện tại:** K0, mở ngày 30/11/2026 theo yêu cầu trực tiếp của chủ dự án, khi "Điểm chờ 0" trong `build/HUMAN.md` chưa được điền. `WP-K0-01` không cần các đầu vào đó; các gói đo trên máy mục tiêu và gói gọi model (`WP-K0-07`, `WP-K0-09`) vẫn bị chặn cho tới khi có.
- **Gói đang chạy:** `WP-K0-01` (Builder, nhánh `wp/k0-01`).
- **Gói đã gộp:** không có.
- **Việc kế tiếp:** Reviewer duyệt `WP-K0-01`; gộp; giao `WP-K0-02`. Song song: chủ dự án hoàn tất điểm chờ 0.

## K0: thứ tự giao

1. `WP-K0-01` rồi `WP-K0-02` (tuần tự).
2. Song song: làn A `WP-K0-03`, `WP-K0-04`; làn B `WP-K0-06`; làn C `WP-K0-05`, `WP-K0-07`.
3. `WP-K0-08` (làn A, sau 03, 04, 05).
4. `WP-K0-09` (tích hợp, máy mục tiêu, sau 06, 07, 08).
5. Điểm chờ người: chủ dự án duyệt `docs/k0-report.md`.

## Ước lượng

Chưa có. Thời gian thực của từng gói K0 được ghi vào `build/ledger.jsonl`; Orchestrator lập ước lượng cho K1 trở đi sau khi K0 xong.
