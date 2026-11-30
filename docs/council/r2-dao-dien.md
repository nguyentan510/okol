# R2 — Đạo diễn animation

## (1) Trả lời câu hỏi gửi cho tôi

- **Kiến trúc, Remotion (carry vượt phân đoạn?):** không cần. Cấm vượt ranh giới không giết "Liên tục" nếu ranh giới đặt ở chỗ đổi ý (một phân đoạn = một hệ hình trọn) và có `handoff` tĩnh: hai phân đoạn cùng tham chiếu một tư thế (tài sản, trạng thái, vùng) cho khung cuối A và khung đầu B. Vẫn cắt cứng; không cần dựng theo chương.
- **Tác nhân, Phản biện (tiêu chí nào máy đo?):**
  - Máy đo từ `data-box` và timeline, Builder tự lặp: 2 (hình không tới muộn), 4 (các bộ phận không cùng bắt đầu), 7 (đứng yên dài nhất, số vật động cùng lúc), một phần 3 (vận tốc không hằng), một phần 9 (tiếng động trùng mốc), chữ ở lại đủ lâu, chữ trùng nguyên lời.
  - Máy đo chỉ khi có khai báo: 5 (`focus`), 6 (tỷ lệ ranh giới có vật mang sang).
  - Chỉ người: 1, 8, "Hiểu", chất của 6. Chủ dự án chỉ chấm nhóm này.

## (2) Lập trường

- **T1. Hợp nhất:** đồng ý kiến trúc và Remotion (cắt cứng, `carry` trong phân đoạn); phản đối dựng theo chương. Thêm `handoff` tĩnh; tư thế chung vào vân tay cả hai phân đoạn.
- **T2. Đồng ý phản biện:** TSX trước, rút ngữ pháp sau. Điều kiện: TSX viết theo kỷ luật bảng phác (một hệ hình, tiêu điểm khai rõ, trạng thái đặt tên), nếu không thì không rút được gì.
- **T3. Đồng ý K0–K6**; thêm bảng phác trước K1 và K2, đoạn chuẩn giữ kín lấy từ một phân đoạn trầm của K2.
- **T4. Nhường.** Yêu cầu duy nhất: dải khung và số đo tối thiểu có từ K0.
- **T5. Nhường về kỹ thuật.** Riêng K3 (viết lại bằng L2): đồng ý phản biện, so bằng số đo `data-box` cộng người so cặp; hai bản mã chỉ cần chuyển động tương đương.
- **T6. Giữ đề xuất của tôi, đồng ý trần vòng.** Đồng ý Remotion: clip duyệt là bản 1080p hạ cỡ, đủ 30 khung/giây; 15 khung/giây giấu đúng lỗi nhịp. Neo "hỏng" do Builder cài lỗi vào đoạn chuẩn.
- **T7. Đồng ý mô hình của kỹ sư tác nhân.** Reviewer cần: dải khung ở mốc và giữa mốc, bảng số đo, bảng phác để đối chiếu ý đồ, ảnh ghép khung cuối mỗi cảnh. "Đẹp" là điểm chờ người. Gói hình chia theo phân đoạn; kit thuộc một gói tuần tự.
- **T8. Đồng ý** đếm phân đoạn thay 15%, cầu dao dưới ngưỡng qua mốc, và ≤2 khung thay 40 ms, kèm điều kiện một chiều: sớm được, muộn không. Ngưỡng các số đo của tôi lấy từ đoạn chuẩn đã được nhận, chưa có sẵn.

## (3) Rút lại hoặc sửa

- Rút "ngữ pháp v2 đầy đủ ngay từ đầu" (D1 vòng 1). Các trường đó thành giả thuyết, kiểm ở K3 trên mã thật.
- Sáu cảnh vàng viết bằng TSX trong K1–K2.
- `handoff` là tư thế tĩnh chung, không phải chuyển động vượt ranh giới.
- Giữ pha 6b bảng phác: cổng 2 duyệt bảng phác, đoạn mẫu dựng riêng.

## (4) Năm gói việc đầu tiên

1. **Mắt tối thiểu (K0).** Dải khung và số đo `data-box`. Xong: bắt đủ ca lỗi cài sẵn trên fixture, không báo sai trên fixture sạch.
2. **Bảng phác đoạn chuẩn.** `visual.idea`, `tableau`, `stages`. Xong: schema đạt; mỗi beat có ý tưởng hình và đúng một `focus`; mọi mốc `at` phân giải được.
3. **Bảng chấm v2.** Xong: mỗi dòng máy có lệnh trả mã thoát; mỗi dòng người có cặp clip neo tồn tại trong repo.
4. **Đoạn chuẩn TSX (K1).** Xong: số đo sạch (không mốc muộn, không chữ trùng lời, đứng yên dưới ngưỡng); sau đó mới chờ người chấm.
5. **Handoff và cảnh vàng (K2).** Xong: `data-box` khung cuối A khớp khung đầu B trong dung sai; nối vẫn đúng số khung.
