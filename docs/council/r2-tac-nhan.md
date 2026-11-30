# R2 — Kỹ sư hệ thống tác nhân AI

## 1. Trả lời câu hỏi

- **Kiến trúc (việc tay ở M0):** Builder viết đoạn chuẩn bằng TSX, chủ dự án chỉ chấm. Đánh mốc tay bỏ cùng căn chỉnh cưỡng bức; dùng ranh giới take và Whisper.
- **Đạo diễn (v2 và `okol-strict`):** vừa, nếu phẳng: `states`, `relations`, `groups`, `stages` là mảng cấp gốc tham chiếu bằng id; `layout` phải là mảng `{actor, zone}` vì khoá động trái `additionalProperties: false`. Nhiều tham chiếu chéo sẽ tăng `invalid` (phán đoán). Bảng phác: một tác nhân viết tuần tự từng chương.
- **Remotion (đọc video, âm thanh):** theo hiểu biết của tôi, Claude nhận ảnh, không nhận video hay âm thanh; `okol doctor` phải xác nhận. Bỏ clip 480p khỏi đường găng.
- **Phản biện (ranh giới, Reviewer):** lõi kit thuộc một gói tuần tự; mỗi Builder sở hữu `scenes/<phân đoạn>/`; thành phần dùng chung qua gói "nâng vào kit". Reviewer nhận dải khung, báo cáo số đo `data-box`, đặc tả; xác nhận kiểm máy, không chấm đẹp xấu.

## 2. Lập trường

- **T1. Hợp nhất.** Dựng cắt cứng; `handoff` là hợp đồng "trạng thái cuối A bằng trạng thái đầu B", kiểm bằng `data-box`, chốt ở bảng phác trước khi thiết kế song song, vào vân tay cả hai phân đoạn.
- **T2. Đồng ý phản biện.** Viết mã là việc tác nhân làm tốt nhất; ngữ pháp thiết kế trước chưa được kiểm chứng. Danh mục v2 làm danh sách rút trích; TSX có `data-box` và lint từ gói đầu.
- **T3. Đồng ý K0–K6.** Mỗi mốc thử một tiền đề, hợp với gói có điều kiện thoát máy kiểm. Thêm G0 của kiến trúc đầu K0, bộ đề tối thiểu từ K2.
- **T4. Giữ:** Zod, kiểm lại bằng mã, phong bì có lưu vết, một provider, sổ JSONL, tạo tác và file khoá là sự thật, hàng đợi tuần tự có khoá máy. **Hoãn:** bốn provider, đường file, tự chuyển đường, năm loại tài nguyên, căn chỉnh cưỡng bức.
- **T5. Hợp nhất.** Cùng mã dựng hai lần: hash PNG và SSIM theo ô. Hai bản mã khác nhau: số đo `data-box`.
- **T6. Đồng ý.** Thêm: đoạn chuẩn giữ kín nằm ngoài cây làm việc của Builder, nếu không sẽ lộ đề.
- **T7. Giữ mô hình vòng 1.** Khác kiến trúc: G0 do Builder làm, Reviewer duyệt rồi đóng băng; Orchestrator không viết mã.
- **T8. Sửa cả bốn.** 15% thành "đúng một phân đoạn, một nhóm giọng"; cầu dao dưới ngưỡng qua mốc; 40 ms thành "không quá 2 khung ở 95% cue, không tới muộn"; 80% cần bộ tình huống gán nhãn có cỡ mẫu. Ngưỡng nằm một file, đổi qua điểm chờ người.

## 3. Rút lại và sửa

- `idempotencyKey` không gồm phiên bản prompt: đổi prompt không được làm cũ đầu ra đã đóng băng (kiến trúc đúng). `promptHash` chỉ để lưu vết và chạy bộ đề.
- Bảng làn M0–M4 viết lại theo K0–K6.
- Pha chữ ra khỏi đường găng video đầu; E5, E6, E8 và đường file hoãn.

## 4. Năm gói đầu

Trước WP-00 là điểm chờ người: máy, tài khoản, điều khoản tự động hoá, đề tài, trần vòng chấm.

1. **WP-00 Khung repo và trạng thái.** Xong khi: CI dựng composition trống trên ảnh Docker ghim digest; lệnh kiểm "diff nằm trong `owns`" bắt ca vi phạm cài sẵn.
2. **WP-01 Hợp đồng G0 và `fixtures/demo`** (beat, segment, timeline theo khung, `EncodeProfile`, phong bì, sổ). Xong khi: mỗi hợp đồng có một ca đạt, một ca hỏng; fixtures qua kiểm.
3. **WP-02 Kit sân khấu và kiểm khung.** Xong khi: concurrency 1 và 3 cùng hash PNG; khung lỗi cài sẵn bị bắt, cảnh sạch không báo sai.
4. **WP-03 Giọng và timeline** (song song WP-02). Xong khi: mọi cue có khung nguyên; tổng mẫu bằng tổng khung nhân 1.600; sửa một beat chỉ đổi một take.
5. **WP-04 Dựng phân đoạn, lát cắt dọc K0.** Xong khi: ffprobe đúng số khung và profile; chạy lần hai trúng đệm hoàn toàn; khung/giây và RAM ghi ra JSON dưới khoá máy.
