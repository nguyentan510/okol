# R2 — Phản biện khả thi (quản lý dự án)

## 1. Trả lời câu hỏi gửi cho tôi

- **Kiến trúc (việc tay ở M0 ai làm?)** Builder dựng đoạn chuẩn; số đo máy lọc trước, chủ dự án chỉ chấm. Bỏ đánh mốc tay 60 từ: tác nhân không nghe được, và Remotion đã chỉ ra ranh giới take là mốc chính xác sẵn có. Chủ dự án chỉ xác nhận "hình không tới muộn" khi chấm đoạn chuẩn.
- **Đạo diễn (thêm D1–D4 thì cắt gì?)** Không dồn cả bốn vào M2. D3 và phần tối thiểu của D2 lên trước đoạn chuẩn; D1 sau video đầu; D4 cùng tác nhân hình. Cắt: tác nhân Hoạ sĩ (đồng ý), clip 480p, animatic riêng (bảng phác mức xám của D4 thay thế).
- **Tác nhân (lịch theo điểm chờ người?)** Mỗi mốc ghi ba thứ: số gói trên đường găng, số điểm chờ người, trần vòng mỗi điểm. Độ trễ trả lời do chủ dự án tự khai và được ghi sổ; không ước lượng tốc độ tác nhân trước khi đo các gói đầu.

## 2. Lập trường T1–T8

- **T1. Hợp nhất.** Cắt cứng là mặc định (kiến trúc, Remotion); `handoff` của đạo diễn là ràng buộc trạng thái khai trong đặc tả: khung cuối A trùng khung đầu B, vào vân tay cả hai. Không chuyển cảnh chồng qua ranh giới. Dựng theo chương chỉ là đường lùi khi phép thử nối hỏng.
- **T2. Hợp nhất, phản đối thiết kế v2 trọn bộ trên giấy.** Sáu cảnh vàng của D1 viết bằng TSX trước, cùng đoạn chuẩn; ngữ pháp v2 rút từ mã đã chạy. Hợp đồng dành chỗ `scene.kind` từ đầu (kiến trúc) để không vỡ về sau.
- **T3. Chuyển sang K0–K6**, đã xếp D1–D4 (mục 4). Đoạn chuẩn thứ hai giữ kín: giữ, vì chỉ cần lời và clip neo, không dựng tay; dùng ở K4.
- **T4. Đồng ý kiến trúc và tác nhân.** Giữ: Zod, kiểm lại bằng mã, phong bì có `idempotencyKey` và `promptHash`, một provider, tạo tác cộng file khoá là sự thật, sổ JSONL, một khoá máy cho việc nặng. Hoãn: ma trận bốn provider, tự chuyển đường, năm loại tài nguyên, SQLite (dẫn xuất, thêm khi cần song song), căn chỉnh cưỡng bức. Đường file chỉ giữ nếu provider đầu là CLI subscription (phán đoán).
- **T5. Đồng ý Remotion** cho hai lần dựng cùng mã: hash PNG cảnh thường, SSIM theo ô lưới cảnh nới. Đề xuất của tôi chỉ áp cho hai bản mã khác nhau: số đo `data-box` cộng so cặp của người.
- **T6. Đồng ý đạo diễn**, thêm ràng buộc: chủ dự án chỉ chấm các dòng cần người, bằng so cặp với clip neo, có trần vòng đặt trước; hết trần thì ghi nhận mức đạt được và đi tiếp.
- **T7. Đồng ý tác nhân.** Bổ sung: `verify` của gói hình phải sinh dải khung, báo cáo R6 và số đo D2 để Reviewer duyệt chuyển động; gói có `human_gate` không được nằm trên đường găng của làn khác.
- **T8. Viết lại:**
  - 15% → đếm: đúng một phân đoạn dựng lại, một nhóm giọng đọc lại, còn lại trúng đệm.
  - 40 ms → không quá 2 khung ở 95% mốc cue, hình không tới muộn (Remotion).
  - Cầu dao hạ cấp → mã tính, luôn chặt hơn ngưỡng qua mốc hiện hành; con số chốt sau video hai.
  - 80% chế độ bóng → bộ tình huống chủ dự án gán nhãn trước; báo danh sách bất đồng; cỡ mẫu và ngưỡng do chủ chốt.
  - 6/8 lỗi → thêm bộ lỗi giữ kín.
  - "Mọi dòng từ 4" → thắng hoặc hoà clip neo ở từng dòng cần người.

## 3. Rút lại hoặc sửa

- "Mốc bằng Whisper" ở K0: đổi sang ranh giới take theo câu, Whisper chỉ để kiểm.
- "Hoãn E4": rút. Phép thử nối bằng `framemd5` trên fixture rẻ, phải ở K0.
- "K3 thoát bằng SSIM": rút, theo T5.
- "K0 không chờ người": sai. Điều khoản tự động hoá, tài khoản, máy phải có trước.
- "L3 trước" là bổ sung, không thay ngữ pháp; cần hợp đồng dành chỗ từ đầu.
- Thiếu trong bài tôi: quy tắc khung nguyên, `EncodeProfile` trong vân tay, bộ đề tối thiểu cho prompt từ sớm.

## 4. Cấu trúc mốc đề nghị thông qua

| Mốc | Mục tiêu | Thoát (máy kiểm) | Chờ người |
| --- | --- | --- | --- |
| K0 Nền | Hợp đồng G0, Docker, spike API, phép đo dựng và nối | Hai lần dựng trùng hash; `framemd5` nối khớp; `kill` rồi chạy tiếp; bảng khung/giây, RAM | Đầu vào: máy, tài khoản, điều khoản, video tham chiếu, đề tài |
| K1 Đoạn chuẩn | 40 giây và sáu cảnh vàng bằng TSX; D3, D2 tối thiểu | Số đo D2 sạch; cue trong 2 khung | Duyệt lời, nghe giọng, so cặp với neo |
| K2 Video một | 3 phút animation thật, kịch bản duyệt trực tiếp | Sửa một beat đổi đúng một phân đoạn; `okol check` sạch | Kịch bản, nhạc, cổng 3 |
| K3 Ngữ pháp v2 | D1 và D2 đầy đủ, rút từ mã K1–K2 | Đoạn chuẩn và cảnh vàng viết lại không ngoại lệ; số đo tương đương | So cặp |
| K4 Tác nhân hình | D4, bible, pha chữ, bộ đề; video hai | Tỷ lệ hạ cấp dưới ngưỡng; bộ lỗi kín; đoạn kín dựng được | Ba cổng; chấm đoạn kín |
| K5 Tự chủ | Sản xuất, Rà soát; chia theo chương đi trước | Bốn tình huống cài lỗi; không hành động ngoài quyền | Gán nhãn tình huống; cổng |
| K6 Long-form | Nhạc theo chương, nhịp phim, video 15 phút | Kiểm năng lượng và lặp hình | Nghe nhạc; cổng |
