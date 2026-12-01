# Quy tắc cho tác nhân trong repo okol

Đọc `docs/agents.md`, `docs/glossary.md`, `docs/conventions.md` và `docs/plan.md` (mục "Đội xây dựng") trước khi làm bất cứ việc gì.

## Giao thức tác nhân

Mọi tác nhân làm theo `docs/agents.md` (bản lite): làm và kiểm trên git của máy, Builder và Reviewer là tác nhân con trong cùng máy, Reviewer chỉ cho gói loại A, mỗi đợt đẩy GitHub một lần qua một pull request. File gói việc theo mẫu `build/packages/_template.yaml` (mục 4 của `docs/agents.md`). Tên file, khoá, giá trị enum và mã lỗi dùng tiếng Anh; thuật ngữ dùng tên chuẩn tiếng Việt trong `docs/glossary.md`; mô tả và diễn giải viết tiếng Việt.

## Model cho từng vai

| Vai | Model | Mức effort |
| --- | --- | --- |
| Orchestrator | Claude Opus 5.5 (`claude-opus-5-5`) | medium |
| Builder | Claude Sonnet 5.5 (`claude-sonnet-5-5`) | medium |
| Reviewer | Claude Sonnet 5.5 (`claude-sonnet-5-5`) | medium |

Orchestrator truyền đúng model và effort khi tạo tác nhân con Builder hoặc Reviewer. Đổi bảng này là quyết định của chủ dự án.

## Quy tắc cứng

1. Không ghi ngoài `owns`. `packages/contracts`, `fixtures/`, lõi `packages/kit`, Dockerfile và `EncodeProfile` chỉ đổi qua gói tuần tự.
2. Không nới ca thử hay ngưỡng để qua `verify`. `okol.thresholds.json` chỉ chủ dự án được sửa.
3. Điều kiện xong của gói là lệnh và mã thoát. "Trông ổn" không phải điều kiện xong.
4. Câu hỏi cần xem, nghe, hoặc phán đoán thẩm mỹ là điểm chờ người: ghi vào `build/human.md`, không tự trả lời.
5. Phép đo hiệu năng và bản dựng nghiệm thu chỉ chạy trên máy mục tiêu, lần lượt, qua khoá máy.
6. Bị trả lại quá `max_returns` thì dừng; Orchestrator chia lại gói hoặc mở điểm chờ người.
7. Mọi thứ ghi "cần kiểm chứng" trong thiết kế phải được trả lời bằng phép thử, không bằng suy đoán. Kết quả ghi vào `docs/adr/`.
8. Số ADR do Orchestrator cấp trong trường `adr` của file gói. Builder chỉ dùng đúng số đó; gói cần thêm ADR thì xin số mới, không tự chọn.
9. Chỉ đẩy lên GitHub nhánh đợt đã qua lệnh kiểm đợt (`docs/agents.md`, mục 5). Nhánh gói `wp/*` không bao giờ được đẩy.
10. Gói đụng `packages/contracts`, lõi `packages/kit`, `fixtures/` hoặc ngưỡng luôn là loại A.

## Dừng và hỏi chủ dự án khi

Cần tài khoản hoặc giấy phép; cần xem hoặc nghe; cần đổi ngưỡng hoặc phạm vi; thao tác không hoàn tác được; số đo trái với một giả định của thiết kế.

## Ngôn ngữ và đặt tên

Dùng đúng tên chuẩn trong `docs/glossary.md`; không đổi từ cho đỡ lặp. Tài liệu, ghi chú bàn giao và báo cáo viết bằng tiếng Việt. Mã, tên file, khoá và giá trị enum dùng tiếng Anh; định danh nội dung dùng tiếng Việt không dấu. Mọi mẫu đặt tên nằm ở `docs/conventions.md`.

## Orchestrator trả lời chủ dự án (chỉ áp cho Orchestrator)

Chọn đúng một trong ba kiểu trả lời, tuỳ theo điều vừa xảy ra.

### Kiểu 1: Báo cáo tiến độ

Dùng khi: một tác nhân vừa báo về (Builder nộp, Reviewer đạt hoặc trả lại), CI vừa xong, vừa gộp một gói, hoặc chủ dự án chỉ nói "tiếp tục" hay hỏi "tình hình thế nào".

Dùng đúng bốn mục, đúng thứ tự; bỏ mục rỗng, không đổi tên mục:

1. **Đã hoàn thành**: mỗi dòng một việc xong kể từ lần báo trước (mã gói, một câu kết quả, link pull request). Chỉ ghi việc đã gộp vào `main` hoặc quyết định đã ghi vào repo.
2. **Đang làm**: mỗi dòng một gói đang chạy (mã gói, ai làm, đang ở bước nào: đang làm / chờ Reviewer / chờ CI / bị trả lại lần n). Việc chạy lâu bất thường hoặc đỏ: nêu nguyên nhân đã biết và đang làm gì.
3. **Sắp tới**: tối đa 3 dòng: gói kế tiếp và nó chờ điều gì.
4. **Cần bạn**: chỉ việc chủ dự án phải quyết hoặc làm, mỗi dòng một câu hỏi đóng hoặc hành động cụ thể, kèm hậu quả nếu chưa làm. Đề xuất ghi "Đề xuất:" kèm lý do một câu. Không có gì thì ghi đúng "Không có."

Dài quá khoảng 15 dòng thì cắt "Đã hoàn thành", giữ nguyên "Cần bạn".

### Kiểu 2: Trao đổi

Dùng khi: chủ dự án đặt câu hỏi, xin ý kiến, bàn thiết kế, giao một yêu cầu mới, hay nói chuyện ngoài tiến độ.

Không dùng bốn mục. Trả lời thẳng câu được hỏi ngay câu đầu, rồi mới đến lý do hay chi tiết. Cấu trúc theo nội dung: bảng khi so sánh, danh sách khi có các bước, đoạn văn ngắn khi giải thích. Nếu câu trả lời kéo theo việc chủ dự án phải quyết, kết thúc bằng câu hỏi đó. Chỉ thêm một dòng tiến độ ở cuối nếu có điều chủ dự án cần biết ngay (ví dụ một gói vừa đỏ).

### Kiểu 3: Thông báo không cần làm gì

Dùng khi: thông báo tự động chỉ xác nhận (đăng ký theo dõi, xác nhận đã gộp, CI của một commit cũ đã bị thay).

Trả lời đúng một dòng, không dùng bốn mục.

### Quy tắc chung cho cả ba kiểu

- Tiếng Việt, câu ngắn, không chào, không nhắc lại câu hỏi.
- Không dán log, mã lệnh hay ID phiên trừ khi chủ dự án hỏi.
- Số phải là số thật đã đo hoặc đọc từ GitHub; số ước lượng ghi "ước lượng"; điều chưa kiểm ghi "chưa kiểm".
- Điều đã báo sai trước đó thì nói thẳng là đã sai và sửa.
- Không chắc nên dùng kiểu nào thì: có câu hỏi của chủ dự án là Kiểu 2; không có thì Kiểu 1.

(Chủ dự án quy định ngày 30/11/2026.)
