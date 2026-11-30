# Điểm chờ người

Orchestrator soạn; chủ dự án trả lời bằng cách đánh dấu hoặc viết ngay dưới mỗi mục.

## Điểm chờ 0: đầu vào trước khi bắt đầu

Chặn: mọi gói việc. Không gói nào được giao trước khi đủ sáu mục đầu.

- [x] **Máy mục tiêu.** Linux, 4 lõi, 16 GB, ít nhất 50 GB đĩa trống. Có GPU không: không có GPU. Chủ dự án chọn chạy trên container cloud (30/11/2026); cấu hình đo được: Linux, 4 lõi Intel Xeon 2,1 GHz, 15 GB RAM, khoảng 60 GB đĩa trống, không GPU, có Docker 29.9.3 (daemon phải tự khởi động bằng `dockerd`). Máy dự phòng: máy local của chủ dự án, Linux, 4 lõi, 16 GB RAM, 500 GB đĩa.
  - *Ghi chú của phiên hỗ trợ, Orchestrator cần cân nhắc:* RAM cloud 15 GB, thấp hơn mức 16 GB của thiết kế. Container cloud bị thu hồi sau mỗi phiên và phần cứng có thể khác giữa các phiên, nên số đo hiệu năng có thể không lặp lại được. Đề xuất: ghi `lscpu` và `free` vào mỗi lần đo; nếu hai lần đo cùng phép lệch nhau đáng kể thì chuyển phép đo sang máy local.
- [x] **Tài khoản model.** Gói subscription đã đăng nhập trên máy, hoặc khoá API. Dùng đường nào: gói subscription. Provider đầu tiên: Claude. Có thêm ChatGPT Codex (gói subscription); theo thiết kế, provider thứ hai hoãn tới K5 (Rà soát trên model khác).
- [ ] **Xác nhận điều khoản.** Tôi đã đọc điều khoản của provider về chạy tự động bằng gói subscription. Kết luận (được phép / dùng API thay thế): chủ dự án trả lời "xác nhận theo đề xuất", tức theo `docs/plan.md`: dùng gói subscription nếu điều khoản cho phép chạy tự động, nếu không thì dùng API.
  - *Ghi chú của phiên hỗ trợ:* câu trả lời này chưa nói chủ dự án đã đọc điều khoản và điều khoản có cho phép hay không, nên mục để trống. Chặn `WP-K0-07` và `WP-K0-09`. Chủ dự án cần ghi một trong hai: "đã đọc, được phép", hoặc "dùng API" kèm khoá API (khoá giữ ngoài repo).
- [x] **Bảng tham chiếu.** 3–5 video animation coi là đạt, mỗi video một câu nói rõ thích điều gì:
  1. https://www.youtube.com/watch?v=En0cxooTY_E (On Hand BI, "Skill, CLI, MCP server, Plugin: khác nhau ở đâu?")
  2. https://www.youtube.com/watch?v=nP32w13OE4Y (Mọt Công Nghệ, "Nếu ngay bây giờ Nvidia 'sập' thì ai được hưởng lợi nhiều nhất?")
  3. https://www.youtube.com/watch?v=L17E8J8yreQ (Mọt Công Nghệ, "Google, OpenAI hay Anthropic: cuộc đua AI nghìn tỷ đô...")
  4. https://www.youtube.com/watch?v=q7fKeP6S6Ds (Đất, "Sức Mạnh Của Claude?")
  5. https://www.youtube.com/watch?v=_muzyIA0594 (Đất, "ElevenLabs: Giọng Đọc AI Tốt Nhất Hiện Nay?")

  Điều thích, chung cho cả năm video (chủ dự án viết):
  - Minh hoạ động; cảnh đổi theo bối cảnh nội dung; chuyển cảnh mượt.
  - Tương tác ngay trên video: highlight, focus zoom.
  - Chuyển cảnh kiểu hành trình bằng thu phóng, ví dụ: quả trứng rớt vào rổ trứng, rổ trứng tới tay người mua, quả trứng tới bếp người nấu.
  - Chuyển động theo keyframe và đường cong (curve editor): glow, transition, góc máy quay.
  - Cảnh nền sống: mây trôi, chim bay, cây đung đưa, ánh nắng chiếu, người đi qua lại.
  - Focus vào một bài báo rồi quệt highlight lên chữ.

  *Ghi chú của phiên hỗ trợ:* chủ dự án yêu cầu cài `yt-dlp` để lấy các video này làm clip neo. Từ IP của container cloud, YouTube chặn tải ("Sign in to confirm you're not a bot"); tên video ở trên lấy qua oEmbed. Để tải được cần cookies YouTube của chủ dự án, hoặc tải trên máy local. Video tải về là tài liệu tham chiếu riêng, giữ ngoài repo. Thêm `yt-dlp` vào Dockerfile chỉ làm được qua gói tuần tự.
- [x] **Đề tài video một.** Đoạn chuẩn 40 giây là phần mở đầu của video này: chủ dự án để phiên hỗ trợ gợi ý; đổi được trước khi bắt đầu K1. Đề xuất: **"Hành trình của một con chip AI: từ hạt cát tới trung tâm dữ liệu"**. Đề tài cùng dòng công nghệ với bảng tham chiếu, và hợp kiểu chuyển cảnh hành trình bằng thu phóng mà chủ dự án thích: hạt cát, tấm wafer, nhà máy, bo mạch, giá máy chủ, trung tâm dữ liệu, câu trả lời trên màn hình người dùng. Hai phương án dự phòng: "Một câu hỏi gửi tới AI đi đâu trong 3 giây?"; "Hành trình quả trứng từ trang trại tới căn bếp".
- [x] **Trần vòng chấm và thời gian phản hồi.** Số vòng tối đa ở mỗi điểm chấm, và thời gian phản hồi tự cam kết: chủ dự án để phiên hỗ trợ đề xuất. Đề xuất: tối đa **3 vòng** ở mỗi điểm chấm; hết 3 vòng mà chưa đạt thì Orchestrator chia lại việc hoặc mở điểm chờ người mới. Thời gian phản hồi: **48 giờ** kể từ lúc Orchestrator mở điểm chờ. Ghi vào `okol.thresholds.json` ở `build.ownerScoringRoundsCap`.
- [x] **Đoạn lời giữ kín** (cấp trước K4, giữ ngoài repo). Khoảng 60 giây, nhịp trầm. Đã chuẩn bị: chủ dự án đồng ý cấp trước K4; chưa chuẩn bị.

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
