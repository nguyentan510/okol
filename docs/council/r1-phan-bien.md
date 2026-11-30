# R1 — Phản biện khả thi (quản lý dự án)

`dN` là số dòng trong `okol-draft.md`. Mục C là phán đoán, chưa đo.

## A. Mâu thuẫn và số liệu không khớp

- **Ngưỡng 15% bất khả về số học** (d615): video 3 phút, phân đoạn 20–60 giây (d82) thì một phân đoạn 40 giây đã là 22% thời lượng. Cắt video còn 2 phút (d610) càng tệ.
- **Đoạn chuẩn đi trước kịch bản**: lời 40 giây mở đầu viết ở M0 ngày 3 (d428, d500), nhưng kịch bản video đó sinh ở M1 tuần 3 "từ một từ khoá, không sửa tay file nào" (d558, d607). Đề tài vừa "cần trước ngày 1" (d416) vừa "chọn ở tuần 3".
- **Thứ tự trong M0 ngược**: tiêu chí 9 cần nhạc và tiếng động ở ngày 5 (d441, d502), nhạc mới thử ngày 11; mốc lời gắn ngày 4, căn chỉnh đo ngày 9; E10 gửi hợp đồng `okol-strict` ngày 1, tập con chốt ngày 2.
- **"M0 không xây tính năng"** (d411) nhưng sinh `okol doctor` (lệnh chính thức, d467), `okol bench`, Dockerfile, đoạn chuẩn, và E7 đòi dải khung cùng số đo chuyển động: chính là nhánh V5 của M2.
- **Phân đoạn mẫu ở cổng 2** (pha 7, d106) cần pha 9, 10, 12 vốn nằm sau cổng 2. Vai "Dựng phim" không có trong bảng 11 vai.
- **Rà soát** nghiệm thu bible và Đạo diễn (d105, d152) nhưng tới M3 mới có; M2 không ai duyệt Đạo diễn.
- **Lộ trình lệch chi tiết**: sổ chi phí ghi ở M3 (d404) nhưng xây ở M1 W2; thang xử lý ghi M3 nhưng nằm trong V5 của M2.
- **Đếm video**: M3 chạy hai video (3 phút tuần 3, 6–8 phút tuần 4), gọi cái sau là "video thứ ba" (d810); M4 nói "cả bốn video" trong khi đã là năm.
- **Video 6–8 phút ở M3** đi trước "quy mô theo chương" và "nhạc theo chương" (M4): một bản nhạc 60 giây lặp 8 phút, đúng lỗi P10.
- **Provider**: "cả bốn provider cùng cưỡng chế" (d321) trong khi cột OpenAI chưa xác minh và chỉ nối một provider tới M3: lặp H4. Nhân vật và rig còn trong bible, bảng động từ (d105, d194) dù đã quyết bỏ.
- **Điều khoản subscription** là điều kiện thoát M3 (d820), sau khi M0–M2 đã chạy tự động bằng nó. L6 cần video đã đăng nhưng không mốc nào có bước đăng.
- **Trần số lần thử** nằm trong `brief.json` do tác nhân Chiến lược viết: tác nhân tự đặt trần cho mình.

## B. Rủi ro khả thi lớn nhất

1. **"Dựng tay" không còn nghĩa khi đội là tác nhân.** → Đoạn chuẩn (M0) và 140 giây của M1 đều do Builder viết TSX, tức chính là L3, thứ bản thảo đẩy xuống M4. → Đảo thứ tự: L3 trước, rút động từ và ngữ pháp sau; coi đoạn chuẩn là phép thử tiền đề số một.
2. **Chủ dự án là thước đo duy nhất.** → Đoạn chuẩn "mọi dòng từ 4", nghe mù, "chấp nhận nghe 3 phút", "cao hơn phương án L2"; không có trần vòng. → Mỗi cổng chủ quan có trần vòng do chủ đặt trước, và ví dụ neo cho từng mức điểm trước khi chấm.
3. **Reviewer của đội xây cũng mù chuyển động.** → Mắt và tai nằm ở M2 tuần 4, sau tác nhân hình (tuần 3). → Dải khung và số đo `data-box` tối thiểu đi ngay sau composition đầu tiên.
4. **M1 kéo pha chữ lên đường găng.** → Nghiên cứu, đối chiếu, hai cổng và 140 giây hình dồn vào tuần 3–4. → Video đầu dùng kịch bản chủ dự án duyệt trực tiếp; pha 1–5 tự động chạy song song, không chặn.
5. **Hạ tầng trước nhu cầu.** → `okol-strict` bốn provider, đường file, tự chuyển subscription sang API, hàng đợi năm loại tài nguyên trước video đầu. → Zod và một provider; hàng đợi tuần tự có trạng thái; sổ là file ghi nối.
6. **M2 gộp ba phát minh** (ngữ pháp, tác nhân hình, mắt tai) cùng animatic và video hai. → d730 đã thừa nhận. → Tách hai mốc.
7. **Phép đo mẫu quá nhỏ.** → 8 lỗi (ngưỡng 6/8) dùng lại ở M2 nên dễ khớp đề; "trùng 80%" trên vài quyết định của video đã chạy xong. → Tách bộ lỗi phát triển và bộ giữ kín; nêu cỡ mẫu.

**Đơn vị lịch đề xuất**: gói việc gồm đầu vào đóng băng, điều kiện thoát máy kiểm, phụ thuộc, trần vòng review trước khi leo thang, điểm chờ người. Lịch là đồ thị phụ thuộc cộng độ sâu đường găng và số điểm chờ người, không ghi ngày. Đo thời gian thực các gói đầu rồi mới ngoại suy.

## C. Cấu trúc mốc cắt gọt

**Đầu vào trước khi bắt đầu**: máy mục tiêu (có GPU hay không); 3–5 video tham chiếu kèm lý do; đề tài video đầu; tài khoản model và xác nhận điều khoản tự động hoá; trần vòng cho các cổng chủ quan; thời gian phản hồi chủ dự án tự cam kết.

- **K0 Lát cắt dọc.** Docker, một composition, giọng, mốc bằng Whisper, dải khung và số đo tối thiểu; chỉ giữ E1, E2, E3, E6. *Thoát*: hai lần dựng đạt SSIM; bảng khung/giây và RAM; sai số mốc. *Chờ người*: không.
- **K1 Đoạn chuẩn 40 giây.** Builder viết TSX trên kit sơ khai. *Thoát*: kiểm bố cục và số đo sạch. *Chờ người*: duyệt lời, chấm chín tiêu chí, nghe giọng.
- **K2 Video 3 phút animation thật.** Kịch bản duyệt trực tiếp; các Builder dựng song song theo phân đoạn; vân tay, bộ nhớ đệm, nối, một bản nhạc. *Thoát*: thử sửa một beat (chỉ một phân đoạn đổi vân tay); thử tắt máy; `okol check` sạch. *Chờ người*: duyệt kịch bản, nghe nhạc, cổng 3.
- **K3 Ngữ pháp.** Động từ và L2 rút từ mã K1–K2. *Thoát*: K1 viết lại bằng L2 đạt SSIM hoặc số đo tương đương. *Chờ người*: chấm so sánh.
- **K4 Tác nhân hình.** Bible, Thiết kế cảnh, animatic, pha chữ; video hai. *Thoát*: tỷ lệ hạ cấp dưới ngưỡng; bộ lỗi giữ kín. *Chờ người*: ba cổng.
- **K5 Tự chủ**, **K6 Long-form**: giữ M3, M4; chuyển chia theo chương và nhạc theo chương lên trước video 6–8 phút.

**Hoãn hoặc bỏ**: E4 (thử trên K2), E5, E8 nhạc AI, E9, căn chỉnh cưỡng bức, provider thứ hai, tác nhân Hoạ sĩ, báo cáo HTML, L6, 3D, Rive và Lottie.

## D. Câu hỏi cho cố vấn khác

1. **Kỹ sư Remotion**: nối không nén lại và SSIM từ 0,99 giữa hai bản mã khác nhau (d557) có thực tế không, hay nên so bằng số đo `data-box`?
2. **Đạo diễn animation**: tiêu chí nào trong chín dòng máy đo được, để giảm số lần chủ dự án chấm?
3. **Kỹ sư tác nhân**: các Builder song song chia ranh giới theo gì để không giẫm nhau trên kit, và Reviewer cần tối thiểu gì để duyệt chuyển động?
