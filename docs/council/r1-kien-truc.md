# R1 — Kiến trúc sư hệ thống

## (A) Phát hiện, theo mức nghiêm trọng

**1. Vân tay phân đoạn chưa đủ đặc tả.**
Bằng chứng: mục "dựng theo phân đoạn" đưa cả "bible" vào vân tay, M1 lại ghi "các hằng số hình nó dùng"; `fingerprint` nằm trong file `segment` do tác nhân viết; "phiên bản thành phần nó import" không nói cách tính; thiếu ảnh Docker và hồ sơ dựng (480p, 1080p). Không nói mốc lời tuyệt đối hay tương đối: nếu tuyệt đối, sửa một beat làm cũ mọi phân đoạn sau.
Sửa: mã tính vân tay, chỉ ghi vào file khoá; mốc lời là số khung tính từ đầu phân đoạn; thành phần = hash bao đóng import; bible = chỉ token đã phân giải. Khoá đệm = vân tay đầu vào + hồ sơ dựng, không phải hash đầu ra, vì đã nới sang SSIM thì đầu ra không trùng bit.

**2. Đồ thị pha không tuyến tính; nghĩa của "đã duyệt" chưa định.**
Bằng chứng: pha 7 cần "một phân đoạn mẫu dựng hoàn chỉnh", tức cần pha 8–12 trước cổng 2. Sản xuất bị cấm "sửa lời kịch bản đã duyệt", nhưng M3 cho nó quyết "sửa hình hay sửa lời". Không nói điều gì xảy ra khi đầu vào của cổng đã duyệt bị đổi.
Sửa: đồ thị ở mức tạo tác (artifact), pha chỉ là nhãn. Cổng = tập vân tay đã duyệt; lệch thì cổng mở lại cho phần chênh. Sửa lời luôn quay về cổng 2.

**3. Ba kho trạng thái, không kho nào là nguồn sự thật.**
Bằng chứng: "tiếp tục được" chỉ ghi "mỗi việc có trạng thái"; quan hệ SQLite, file khoá, thư mục đệm không được nêu.
Sửa: tạo tác + file khoá là sự thật; hàng đợi SQLite là dẫn xuất, dựng lại được; sổ chi phí và nhật ký là JSONL chỉ ghi thêm. Mọi việc lũy đẳng: ghi tạm rồi đổi tên nguyên tử; `running` khi khởi động lại về `pending`; lưu phản hồi model trước khi đánh dấu xong. Khoá việc tác nhân = vân tay đầu vào + phiên bản hợp đồng; đổi prompt không làm cũ đầu ra đã đóng băng.

**4. Hợp đồng "chốt tuần 1" sẽ vỡ ở M2; `at` không tất định.**
Bằng chứng: `segment.scenes[{type, props, cues}]` (M1) khác hẳn đồ thị cảnh `actors/actions/camera` (M2). `at` là "vài chữ": cụm lặp thì mơ hồ; "một chín một ba" khớp `say`, không khớp `text`.
Sửa: từ M1 dùng `scene.kind: template | graph | code`, chỉ hiện thực `template`. Mã phân giải `at` thành `{beat, chỉ số từ}`; bản đã phân giải mới vào vân tay.

**5. "Ranh giới luôn cắt cứng" mâu thuẫn nội bộ; thiếu quy tắc làm tròn khung.**
Bằng chứng: "chuyển chương" dùng `TransitionSeries`; `carry` không cấm vượt phân đoạn. Sửa một beat đổi thời lượng nên làm cũ `music/<ch>.wav`, `.srt`, mốc chương; bản thảo chỉ tính giọng và hình.
Sửa: chuyển cảnh và `carry` nằm trong một phân đoạn. Nhóm giọng đệm tới bội nguyên khung (48 kHz, 30 fps: 1.600 mẫu).

**6. Lặp lại lỗi H4 đã chê Vedee.**
Bằng chứng: `okol-strict` cho bốn provider, tự chuyển subscription/API ngay M0, trong khi "chỉ nối một provider lúc đầu".
Hoãn: ma trận bốn provider, chuyển đường, hàm chuyển file cũ, Lambda, L6.

**7. Ngưỡng M1 có thể bất khả.**
"Dưới 15% một lần dựng đầy đủ": video 3 phút có khoảng 5 phân đoạn, một phân đoạn đã khoảng 20%. Sửa: đếm đúng 1 phân đoạn dựng lại, 1 nhóm giọng đọc lại.

## (B) Giữ nguyên
Mã beat; thời lượng từ giọng; sinh một lần rồi đóng băng; kiểm lại bằng mã sau mọi phản hồi; phong bì năm `status`; `zone` thay toạ độ; quyền kiểm trong công cụ; cầu dao; M0 đo trước.

## (C) Gói việc
Orchestrator làm **G0** trước rồi đóng băng: `packages/contracts` (ID, beat, segment, timeline, khoá, phong bì, bản ghi sổ) và dự án giả `fixtures/demo`. Sau đó chỉ Orchestrator sửa contracts; mỗi gói một thư mục, một Builder. G1–G4 song song nhờ fixtures; G5 sau G1, G2.

| Gói | Đầu vào | Đầu ra | Nghiệm thu máy |
| --- | --- | --- | --- |
| G1 `store` | contracts | Chuẩn hoá, vân tay, đệm, khoá | Đổi từng loại đầu vào thì đúng tập phân đoạn bị cũ |
| G2 `queue`, `ledger` | contracts | Đồ thị tạo tác, lập lịch, JSONL | `kill -9` ở 20 điểm ngẫu nhiên: chạy tiếp, không việc xong nào chạy lại |
| G3 `voice` | fixtures | `timeline.json`, âm thanh đệm khung | Sửa một beat: đúng một nhóm đọc lại; tổng mẫu = tổng khung × 1.600 |
| G4 `render` | fixtures | Clip, nối, phối | Số khung đúng; lệch hình–tiếng ≤ 1 khung; chạy lần hai trúng đệm 100% |
| G5 `gates`, CLI | G1, G2 | `approve`, `note`, `status` | Đổi tạo tác đã duyệt thì cổng mở lại; `note` đánh dấu đúng một phân đoạn |


## (D) Câu hỏi
1. (Remotion) Nối không nén lại có bền với GOP và khung B mặc định của x264? `Interactive.create()`, `HtmlInCanvasMotionBlur`, `@remotion/gsap` từ 4.0.517: tôi không xác minh được. Một bản Zod dùng chung cho `props` Remotion và `okol-strict` có tương thích phiên bản không?
2. (Đạo diễn) Cấm `carry` và chuyển cảnh vượt phân đoạn có giết tiêu chí "Liên tục"? Nếu có, đơn vị dựng nên là chương.
3. (Tác nhân/PM) M0 cần chủ dự án năm lần và việc tay (đánh mốc 60 từ, dựng đoạn chuẩn), trái với "người chỉ duyệt cuối mốc": ai làm?
