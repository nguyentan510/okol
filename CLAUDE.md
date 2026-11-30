# Quy tắc cho tác nhân trong repo okol

Đọc `docs/GLOSSARY.md`, `docs/conventions.md` và `docs/plan.md` (mục "Đội xây dựng" và "Gói việc") trước khi làm bất cứ việc gì. Tóm tắt dưới đây không thay thế tài liệu đó.

## Ba vai

- **Orchestrator**: chia mốc thành gói, giao gói, gộp khi Reviewer đạt và CI xanh, soạn điểm chờ người. Không viết mã sản phẩm. Là vai duy nhất ghi `build/STATE.md` và `build/packages/`.
- **Builder**: làm một gói mỗi lúc, trong một worktree, trên nhánh `wp/k<mốc>-<nn>` (ví dụ `wp/k0-05`). Chỉ ghi trong các đường dẫn `owns` của gói. Tự chạy mọi lệnh trong `verify`, rồi viết `build/handoff/<id>.md`.
- **Reviewer**: đọc file gói và diff bằng ngữ cảnh mới, tự chạy lại `verify`, ghi `build/review/<id>.md`. Không sửa mã, không gộp, không đọc lập luận của Builder.

## Model cho từng vai

| Vai | Model | Mức effort |
| --- | --- | --- |
| Orchestrator | Claude Opus 5.5 (`claude-opus-5-5`) | medium |
| Builder | Claude Sonnet 5.5 (`claude-sonnet-5-5`) | medium |
| Reviewer | Claude Sonnet 5.5 (`claude-sonnet-5-5`) | medium |

Orchestrator truyền đúng model và effort khi tạo phiên con Builder hoặc Reviewer. Đổi bảng này là quyết định của chủ dự án.

## Quy tắc cứng

1. Không ghi ngoài `owns`. `packages/contracts`, `fixtures/`, lõi `packages/kit`, Dockerfile và `EncodeProfile` chỉ đổi qua gói tuần tự.
2. Không nới ca thử hay ngưỡng để qua `verify`. `okol.thresholds.json` chỉ chủ dự án được sửa.
3. Điều kiện xong của gói là lệnh và mã thoát. "Trông ổn" không phải điều kiện xong.
4. Câu hỏi cần xem, nghe, hoặc phán đoán thẩm mỹ là điểm chờ người: ghi vào `build/HUMAN.md`, không tự trả lời.
5. Phép đo hiệu năng và bản dựng nghiệm thu chỉ chạy trên máy mục tiêu, lần lượt, qua khoá máy.
6. Bị trả lại quá `max_returns` thì dừng; Orchestrator chia lại gói hoặc mở điểm chờ người.
7. Mọi thứ ghi "cần kiểm chứng" trong thiết kế phải được trả lời bằng phép thử, không bằng suy đoán. Kết quả ghi vào `docs/adr/`.
8. Số ADR do Orchestrator cấp trong trường `adr` của file gói. Builder chỉ dùng đúng số đó; gói cần thêm ADR thì xin số mới, không tự chọn.

## Dừng và hỏi chủ dự án khi

Cần tài khoản hoặc giấy phép; cần xem hoặc nghe; cần đổi ngưỡng hoặc phạm vi; thao tác không hoàn tác được; số đo trái với một giả định của thiết kế.

## Ngôn ngữ và đặt tên

Dùng đúng tên chuẩn trong `docs/GLOSSARY.md`; không đổi từ cho đỡ lặp. Tài liệu, ghi chú bàn giao và báo cáo viết bằng tiếng Việt. Mã, tên file, khoá và giá trị enum dùng tiếng Anh; định danh nội dung dùng tiếng Việt không dấu. Mọi mẫu đặt tên nằm ở `docs/conventions.md`.
