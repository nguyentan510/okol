# Trạng thái

Chỉ Orchestrator ghi file này.

- **Mốc hiện tại:** chưa bắt đầu. K0 mở khi mọi mục ở "Điểm chờ 0" trong `build/HUMAN.md` đã được đánh dấu.
- **Gói đang chạy:** không có.
- **Gói đã gộp:** không có.
- **Việc kế tiếp:** chủ dự án hoàn tất điểm chờ 0; sau đó giao `WP-K0-01`.

## K0: thứ tự giao

1. `WP-K0-01` rồi `WP-K0-02` (tuần tự).
2. Song song: làn A `WP-K0-03`, `WP-K0-04`; làn B `WP-K0-06`; làn C `WP-K0-05`, `WP-K0-07`.
3. `WP-K0-08` (làn A, sau 03, 04, 05).
4. `WP-K0-09` (tích hợp, máy mục tiêu, sau 06, 07, 08).
5. Điểm chờ người: chủ dự án duyệt `docs/k0-report.md`.

## Ước lượng

Chưa có. Thời gian thực của từng gói K0 được ghi vào `build/ledger.jsonl`; Orchestrator lập ước lượng cho K1 trở đi sau khi K0 xong.
