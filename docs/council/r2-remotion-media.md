# R2 — Kỹ sư Remotion và media

## 1. Trả lời câu hỏi gửi cho tôi

- **Kiến trúc sư, nối với GOP/khung B:** mỗi clip là file riêng nên tự mở bằng IDR; rủi ro còn lại là khung B và edit list làm lệch PTS (cần kiểm chứng). Chốt bằng `EncodeProfile` cố định và phép thử `framemd5`; đường lùi là tắt khung B. **Zod dùng chung:** Remotion ghim chặt phiên bản `zod` (cần kiểm chứng số cụ thể); `contracts` phải theo đúng phiên bản đó, và schema `props` của Remotion nên là lớp mỏng sinh từ contracts.
- **Đạo diễn, `stages` và `handoff`:** nội suy giữa các stage là hàm thuần của khung, không ảnh hưởng nối hay tất định. `handoff` giữ được nối không nén lại nếu là match cut: hai phân đoạn cùng đọc một trạng thái đã khai, diễn viên đứng yên tại ranh giới, không có hoà trộn vắt qua ranh giới. Vận tốc liên tục qua ranh giới thì không bảo đảm.
- **Kỹ sư tác nhân, container của Builder:** cùng digest ảnh Docker thì hash khung nhiều khả năng so được (khác dòng CPU: cần kiểm chứng). Số đo hiệu năng và bản dựng nghiệm thu chỉ lấy trên máy mục tiêu, qua khoá.
- **Phản biện, SSIM giữa hai bản mã (d557):** không thực tế; mã khác cho lệch khử răng cưa và lệch thời điểm. So bằng quỹ đạo `data-box` theo khung trong dung sai, cộng dải khung đặt cạnh nhau.

## 2. Lập trường

- **T1. Hợp nhất.** Giữ phân đoạn cắt cứng làm đơn vị dựng; nhận `handoff` của đạo diễn dưới dạng match cut trạng thái nghỉ, trạng thái này vào vân tay cả hai phía. Chuyển cảnh thật sự vắt ranh giới thì gộp hai phân đoạn thành một đơn vị dựng. Phản đối dựng theo chương: mất lợi ích dựng lại rẻ.
- **T2. Đồng ý phản biện.** TSX trước, rút ngữ pháp sau. Ngữ pháp v2 của đạo diễn viết thành đặc tả giấy và cảnh vàng, chỉ hiện thực phần mà mã đã chứng minh. Giữ `scene.kind` của kiến trúc sư từ đầu.
- **T3. Đồng ý K0–K6, có sửa.** Phép thử nối rút gọn (vài clip `testsrc`) phải ở K0 vì K2 dựng song song dựa vào nó. Nối take giọng thử ở K1, không hoãn.
- **T4. Giữ:** vân tay, đệm, file khoá, `EncodeProfile`, timeline theo khung, một provider. **Hoãn:** căn chỉnh cưỡng bức (take theo câu cộng Whisper trong câu, sau giao diện `Aligner`), hàng đợi năm loại (một khoá "việc nặng" là đủ), bốn provider. Tạo tác và file khoá là sự thật, theo kiến trúc sư.
- **T5. Hợp nhất, ba phép kiểm khác mục đích.** Cùng mã dựng hai lần: hash PNG, cảnh nới thì SSIM theo ô. Mã đổi (chuyển kit, viết lại bằng L2): số đo `data-box`. Khoá đệm: vân tay đầu vào cộng hồ sơ dựng.
- **T6. Nhường,** kèm cam kết: bộ dựng xuất `boxes.jsonl` theo khung để mọi số đo máy có nguồn.
- **T7. Đồng ý kỹ sư tác nhân.** Kit là điểm giẫm nhau, đổi qua gói tuần tự. Reviewer cần: dải khung, số đo từ `boxes.jsonl`, clip hạ cỡ, báo cáo `framemd5`.
- **T8.** 15% đổi thành đếm đúng một phân đoạn và một take. 40 ms đổi thành ≤2 khung ở 95% mốc cue. Phản đối "lệch ≤1 khung" trong G4 của kiến trúc sư: phải là 0. Các ngưỡng còn lại: nhường.

## 3. Rút lại hoặc sửa

- Rút "làm tròn trên mốc tuyệt đối toàn phim": cách của kiến trúc sư tốt hơn, take đệm tới bội nguyên khung và mốc tính từ đầu phân đoạn, nên sửa một beat không làm cũ phân đoạn sau.
- Rút "E2–E6 thiết yếu": căn chỉnh cưỡng bức và E5 đầy đủ hoãn được; còn E2, E3, E4 rút gọn, E6 chỉ đo Whisper.
- Sửa R5: "concurrency 1 và 3 trùng hash" chỉ áp cho cảnh thường.
- Bổ sung thiếu sót: thời lượng đổi làm cũ nhạc chương, `.srt`, mốc chương; phối âm phải nằm trong đồ thị phụ thuộc.

## 4. Năm gói việc đầu

1. **Hợp đồng dựng và fixture:** timeline theo khung, `EncodeProfile`, manifest. Xong khi: schema có ca đạt và ca hỏng; fixture `testsrc` sinh bằng một lệnh.
2. **Lát cắt dựng và spike API:** một composition trong Docker, cảnh thử `@remotion/gsap`. Xong khi: hash trùng ở concurrency 1 và 3; khung/giây và RAM ghi ra JSON trên máy mục tiêu.
3. **`render-segment` và `frame-verify`:** kèm `boxes.jsonl`. Xong khi: ffprobe đúng số khung và profile; trùng vân tay thì không dựng; bắt được khung lỗi cài sẵn.
4. **`voice-timeline`:** take theo câu, đệm khung. Xong khi: tổng mẫu bằng tổng khung nhân 1.600; sửa một beat chỉ đổi một take.
5. **`concat-mux` và `mix`:** Xong khi: `framemd5` khớp; lệch 0 khung; LUFS và true-peak trong ngưỡng; clip sai profile bị từ chối.
