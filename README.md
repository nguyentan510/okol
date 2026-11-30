# okol

Hệ thống sản xuất video animation mid-form và long-form (16:9, 1920×1080, 30 khung/giây, lời tiếng Việt) bằng Remotion, do tác nhân AI thực hiện. Chủ dự án duyệt ở ba cổng: góc kể, kịch bản kèm animatic, video hoàn chỉnh.

Thư mục này mới chỉ có tài liệu và trạng thái của đội xây dựng. Chưa có mã: mã bắt đầu từ gói việc `WP-K0-01`.

## Đọc theo thứ tự

1. `docs/GLOSSARY.md` và `docs/conventions.md`: thuật ngữ, chuẩn ngữ, quy tắc đặt tên.
2. `docs/design.md`: bản thiết kế chính thức.
3. `docs/plan.md`: kế hoạch thực thi cho đội Orchestrator, Builder, Reviewer.
4. `build/HUMAN.md`: những gì chủ dự án phải cấp trước khi bắt đầu.
5. `build/STATE.md`: trạng thái hiện tại và việc kế tiếp.

## Cấu trúc

| Đường dẫn | Nội dung |
| --- | --- |
| `docs/GLOSSARY.md` | Thuật ngữ: mỗi khái niệm một tên chuẩn và một định danh |
| `docs/conventions.md` | Chuẩn ngữ và quy tắc đặt tên |
| `docs/design.md` | Bản thiết kế chính thức |
| `docs/plan.md` | Kế hoạch thực thi: bảy mốc K0–K6, gói việc K0–K2 |
| `docs/council/` | Biên bản hội đồng cố vấn và bài gốc của hai vòng |
| `docs/draft/` | Bản thảo ban đầu, đã bị thay thế; chỉ để tra cứu |
| `docs/adr/` | Quyết định kiến trúc, mỗi quyết định một file |
| `build/STATE.md` | Mốc hiện tại, gói đang chạy, gói đã gộp. Chỉ Orchestrator ghi |
| `build/HUMAN.md` | Điểm chờ người. Orchestrator soạn, chủ dự án trả lời |
| `build/packages/` | Định nghĩa gói việc (YAML). Chỉ Orchestrator ghi |
| `build/handoff/` | Ghi chú bàn giao của Builder, mỗi gói một file |
| `build/review/` | Kết quả của Reviewer, mỗi gói một file |
| `build/log/` | Nhật ký, chỉ ghi thêm |
| `build/ledger.jsonl` | Sổ: token, thời gian, số vòng của từng gói |
| `okol.thresholds.json` | Ngưỡng. Chủ dự án giữ; tác nhân chỉ đọc. Giá trị `null` là chưa chốt; xem `docs/plan.md`, mục "Ngưỡng đã viết lại" |
| `CLAUDE.md` | Quy tắc cho tác nhân làm việc trong repo này |
| `projects/` | Dự án video (tạo từ K1) |

Các thư mục mã (`packages/`, `fixtures/`, `bench/`, `goldens/`) do các gói việc K0 và K1 tạo ra; ranh giới của chúng nằm trong `docs/design.md`, mục "Ranh giới module".

## Nguồn của tài liệu

`docs/design.md`, `docs/plan.md` và `docs/council/minutes.md` được xuất ngày 30/11/2026 từ hai tài liệu Claude Docs. Nếu sửa ở một nơi, nơi kia không tự cập nhật.
