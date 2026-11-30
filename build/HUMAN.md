# Điểm chờ người

Orchestrator soạn; chủ dự án trả lời bằng cách đánh dấu hoặc viết ngay dưới mỗi mục.

## Điểm chờ 0: đầu vào trước khi bắt đầu

Chặn: mọi gói việc. Không gói nào được giao trước khi đủ sáu mục đầu.

- [ ] **Máy mục tiêu.** Linux, 4 lõi, 16 GB, ít nhất 50 GB đĩa trống. Có GPU không:
- [ ] **Tài khoản model.** Gói subscription đã đăng nhập trên máy, hoặc khoá API. Dùng đường nào:
- [ ] **Xác nhận điều khoản.** Tôi đã đọc điều khoản của provider về chạy tự động bằng gói subscription. Kết luận (được phép / dùng API thay thế):
- [ ] **Bảng tham chiếu.** 3–5 video animation coi là đạt, mỗi video một câu nói rõ thích điều gì:
- [ ] **Đề tài video một.** Đoạn chuẩn 40 giây là phần mở đầu của video này:
- [ ] **Trần vòng chấm và thời gian phản hồi.** Số vòng tối đa ở mỗi điểm chấm, và thời gian phản hồi tự cam kết:
- [ ] **Đoạn lời giữ kín** (cấp trước K4, giữ ngoài repo). Khoảng 60 giây, nhịp trầm. Đã chuẩn bị:

## HG-K0-1: giấy phép GSAP

Không chặn gói nào đang chạy; chặn việc dùng GSAP trong video phát hành.

- [ ] Kit dùng `gsap` qua `@remotion/gsap` (thử ở `WP-K0-03`, đạt). Giấy phép GSAP ghi là dùng "no charge" theo điều khoản riêng của nhà phát hành. Chủ dự án đọc điều khoản hiện hành và xác nhận được dùng cho video của mình. Kết luận (được dùng / không, thay bằng `spring()` và `interpolate()`):

## Các điểm chờ kế tiếp (Orchestrator mở khi tới)

| Điểm | Mốc | Chủ dự án nhận | Câu hỏi |
| --- | --- | --- | --- |
| Duyệt báo cáo K0 | cuối K0 | `docs/k0-report.md` | Đi tiếp, đổi máy, hay giảm độ phức tạp cảnh |
| Duyệt lời và bảng phác | K1 | Lời 40 giây, bảng phác mức xám | Đạt, hoặc ghi chú cụ thể |
| Nghe giọng | K1 | File giọng 40 giây | Giọng này dùng được cho cả kênh không |
| So cặp đoạn chuẩn | cuối K1 | Đoạn chuẩn cạnh clip neo, bốn dòng người chấm | Thắng, hoà hay thua ở từng dòng |
| Duyệt kịch bản và bảng phác | K2 | Kịch bản kèm nguồn, bảng phác cả video | Đạt, hoặc ghi chú theo beat |
| Nghe nhạc | K2 | Một phút video có giọng và nhạc | Nghe được suốt 3 phút không |
| Cổng 3 video một | cuối K2 | Video, báo cáo K2, sổ chi phí | Ghi chú theo mốc thời gian |
