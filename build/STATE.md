# Trạng thái

Chỉ Orchestrator ghi file này.

- **Mốc hiện tại:** K0, mở ngày 30/11/2026 theo yêu cầu trực tiếp của chủ dự án, khi "Điểm chờ 0" trong `build/HUMAN.md` chưa được điền. `WP-K0-01` không cần các đầu vào đó; các gói đo trên máy mục tiêu và gói gọi model (`WP-K0-07`, `WP-K0-09`) vẫn bị chặn cho tới khi có.
- **Gói đang chạy:** `WP-K0-02` (phiên con Builder, nhánh `wp/k0-02`); `WP-K0-N1` (phiên con Builder, nhánh `wp/k0-n1`), song song vì không chung `owns`.
- **Gói đã gộp:** `WP-K0-01` (pull request #2, 30/11/2026; Reviewer đạt, CI xanh).
- **Việc kế tiếp:** Reviewer duyệt `WP-K0-02` và `WP-K0-N1`; gộp; mở ba làn K0. Song song: chủ dự án hoàn tất điểm chờ 0.

## Quyền và cách thực thi

- **Gộp:** chủ dự án cho phép Orchestrator tự gộp pull request của gói việc vào `main` khi Reviewer cho đạt và CI xanh (30/11/2026). Thiếu một trong hai điều kiện thì không gộp.
- **Thực thi song song:** phiên chính là Orchestrator. Builder và Reviewer chạy trong phiên con riêng trên môi trường "okol", mỗi gói một nhánh `wp/k<mốc>-<nn>` và một pull request; Reviewer là phiên con mới cho mỗi pull request. Gói tuần tự có thể chạy trong phiên chính.
- **Máy mục tiêu:** phiên con không phải máy mục tiêu; phép đo hiệu năng và bản dựng nghiệm thu chờ máy của chủ dự án.

## K0: thứ tự giao

1. `WP-K0-01` (đã gộp) rồi `WP-K0-02` (tuần tự). `WP-K0-N1` (gói phát sinh từ review của `WP-K0-01`) chạy song song với `WP-K0-02`.
2. Song song: làn A `WP-K0-03`, `WP-K0-04`; làn B `WP-K0-06`; làn C `WP-K0-05`, `WP-K0-07`.
3. `WP-K0-08` (làn A, sau 03, 04, 05).
4. `WP-K0-09` (tích hợp, máy mục tiêu, sau 06, 07, 08).
5. Điểm chờ người: chủ dự án duyệt `docs/k0-report.md`.

## Ước lượng

Chưa có. Thời gian thực của từng gói K0 được ghi vào `build/ledger.jsonl`; Orchestrator lập ước lượng cho K1 trở đi sau khi K0 xong.
