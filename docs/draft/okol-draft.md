# okol — Bản thảo kế hoạch

Nov 30, 2026 · @Dev

## Tóm tắt

Vedee là nền tốt về kỷ luật dữ liệu nhưng được tối ưu cho video 60 giây; okol nên giữ kỷ luật đó và đổi ba thứ: đơn vị công việc, cách mô tả cảnh, và cách nghiệm thu.

- **Giữ.** Mã beat làm xương sống, thời lượng sinh từ giọng đọc, file khoá, luật có máy kiểm, người làm không tự duyệt, mã lo phần cần chính xác.
- **Đổi.** Làm việc theo phân đoạn 20–60 giây có bộ nhớ đệm thay vì cả video. Thay 13 mẫu cảnh bằng ba mức: mẫu, ngữ pháp cảnh, cảnh viết mã. Cấp cho người duyệt dải khung, clip và số đo thay vì một khung tĩnh. Nới tất định từ trùng điểm ảnh sang ngưỡng SSIM để dùng được 3D và nhoè chuyển động.
- **Ba cổng.** Góc kể, kịch bản, video như Vedee; cổng 2 kèm animatic để chủ dự án thấy hình trước phần tốn kém. Giữa các cổng, tác nhân Sản xuất điều phối tự do và ghi sổ mọi chi phí.
- **Hạ tầng.** Một máy Linux 4 lõi 16 GB đủ dùng; GPU giúp giọng đọc, nhận dạng và cảnh 3D, không giúp nhiều cho dựng DOM và SVG.
- **Lộ trình.** Năm mốc, khoảng 19 tuần, bắt đầu bằng 12 ngày dựng đoạn chuẩn và đo thật trên máy mục tiêu.

## Vedee làm tốt điều gì

Vedee là một kiến trúc kỷ luật cao, và phần lớn kỷ luật đó nên được okol kế thừa nguyên vẹn. Đánh giá dưới đây dựa trên tài liệu kiến trúc tại commit `4aa47f0` (core 0.2.52); tôi không đọc được mã nguồn, nên mọi nhận định về triển khai là suy ra từ tài liệu.

| Điểm mạnh | Vì sao đáng giữ |
| --- | --- |
| Tách việc cần chính xác khỏi việc cần sáng tạo | Giọng đọc, căn mốc, dựng hình, bản đồ, kiểm tra và file khoá do mã làm. Tác nhân chỉ làm phần cần phán đoán. Đây là quyết định đúng nhất của dự án. |
| Mã beat là xương sống dữ liệu | Dữ kiện, phụ đề, cảnh và mốc thời gian đều trỏ vào một mã. Không gì nối bằng chép chữ, nên sửa một chỗ không làm lệch chỗ khác. |
| Thời lượng sinh ra từ giọng đọc | Mốc từng từ đo bằng Whisper từ chính file âm thanh. Hình luôn khớp lời mà không ai căn giờ bằng tay. |
| Sinh một lần, đóng băng | `project.lock.json` giữ dấu vân tay mọi đầu vào và đầu ra. Đầu vào đổi thì chỉ pha liên quan làm lại. |
| Người làm không tự duyệt | Hai người giao và duyệt, tiêu chí viết trước khi làm, router chặn cùng một model vừa làm vừa chấm (D11). |
| Luật có máy kiểm | 8 trong 9 luật nền có kiểm tra máy, con số nằm ở một chỗ (`tolerance`). Luật sinh ra từ sự cố thật. |
| Dựng tất định có kiểm chứng | `test:render` dựng hai lần và so từng khung. Ít dự án Remotion nào làm tới mức này. |
| Phụ thuộc một chiều | Dự án → kênh → core, có lint chặn. Core không biết tên đề tài nào. |

Tài liệu cũng tự ghi rõ những gì chưa có, điều này làm bản đánh giá dễ tin hơn: không tác nhân nào nghe được tiếng hay xem được chuyển động, router chưa nối vào các pha, và chưa chạy trọn một video qua chủ nhà trên máy thật.

## Điểm yếu về quy trình hạ tầng

Hạ tầng Vedee được tối ưu cho video 60 giây dựng lại nguyên khối; bảy điểm dưới đây sẽ gãy hoặc quá đắt khi video dài gấp 5–20 lần.

| # | Vấn đề | Dấu hiệu trong tài liệu | Hệ quả với mid/long-form |
| --- | --- | --- | --- |
| H1 | Đơn vị làm lại quá thô | "Đầu vào đổi thì pha làm lại cùng mọi pha sau." Chỉ minh hoạ và giọng đọc có vân tay mịn hơn; dựng hình là cả video. | Sửa một beat ở phút 9 phải dựng lại 15 phút. Cần bộ nhớ đệm theo phân đoạn, định địa chỉ bằng nội dung. |
| H2 | Tất định từng điểm ảnh, trả bằng vốn từ hình ảnh | Chỉ Linux, cố định 4 luồng, cấm transform 3D, cấm `opacity` trên nhóm, một lớp compositor. | Video không lưu git và luôn qua bộ nén, nên bằng nhau từng điểm ảnh ít giá trị thực. Cái giá là mất 3D, nhoè chuyển động, chiều sâu: đúng thứ okol cần. |
| H3 | Một số phiên bản cho mọi thay đổi hình | `core/VERSION` tăng mỗi khi bộ dựng có thể vẽ khác; mọi dự án đã duyệt phải quyết `lock` hay dựng lại. | Sửa cảnh `stat` làm "cũ" cả dự án không dùng `stat`. Cần phiên bản theo từng kiểu cảnh và vân tay theo phụ thuộc thật. |
| H4 | Hạ tầng xây trước nhu cầu | Bốn provider, router, hai cửa vào, chế độ chủ nhà; nhưng router chưa nối vào pha và chưa chạy trọn một video qua chủ nhà. | Công sức đi vào độ rộng trong khi điểm nghẽn chất lượng (bố cục chỉ có 13 mẫu) vẫn còn. |
| H5 | Không có sổ chi phí và đo lường | Tài liệu không nêu ngân sách token, thời gian, số lần gọi theo pha; không có bộ đề chuẩn để đo chất lượng tác nhân khi đổi prompt. | Long-form nhân chi phí lên theo số chương. Không đo thì tác nhân điều phối không có căn cứ để dừng hay đổi cách. |
| H6 | Chạy tuần tự trên một máy, không có hàng đợi | `vedee run` đi từng pha; song song chỉ ba nhánh và lô bốn hình. | Dựng hàng chục phút, TTS và căn chỉnh tranh nhau 4 lõi và 16 GB. Cần lập lịch theo loại tài nguyên và tiếp tục được sau khi hỏng giữa chừng. |
| H7 | Quy trình phát hành nặng so với tuổi dự án | Merge queue, CI Ubuntu và Windows (dù phát hành chỉ dựng trên Linux), 1 điều phối + 3 thợ + 1 rà soát, ở phiên bản 0.2.x. | Chi phí điều phối cao khi kiến trúc còn đổi nhanh. Không sai, nhưng okol nên bắt đầu nhẹ hơn và siết dần. |

Hai điểm nhỏ hơn: nguồn nghiên cứu chỉ lưu URL, không lưu bản chụp nội dung, nên "đóng băng" chưa phủ tới bằng chứng; và chỉ có một bộ đọc (VieNeu) không có đường dự phòng khi một chương khớp dưới 90%.

## Điểm yếu về logic pipeline

Điểm nghẽn chất lượng của Vedee nằm ở ba chỗ: người duyệt không thấy chuyển động, cảnh chỉ chọn từ 13 mẫu, và chủ kênh chỉ thấy hình ở cổng cuối cùng.

| # | Vấn đề | Dấu hiệu trong tài liệu | okol cần làm khác |
| --- | --- | --- | --- |
| P1 | Người nghiệm thu mù chuyển động và điếc | Đạo diễn xem mỗi cảnh một khung tĩnh; "không tác nhân nào nghe được". | Với video animation, đây là lỗi trung tâm. Cấp cho người duyệt dải khung theo mốc, clip độ phân giải thấp, số đo chuyển động và số đo âm thanh. |
| P2 | Cảnh là mẫu điền chỗ trống | 13 kiểu cảnh, `props` theo schema; `tableau` mới thí điểm. | 60 giây chịu được 13 mẫu; 10 phút thì lặp thấy rõ. Cần ngữ pháp cảnh ghép từ thành phần, và cảnh viết mã cho khoảnh khắc chính. |
| P3 | Hình chỉ được duyệt khi đã làm xong tất cả | Định hướng (pha 6) chỉ máy kiểm; chủ kênh thấy hình lần đầu ở cổng 3. | Sai hướng hình ở long-form là mất cả ngày dựng. Cổng 2 nên duyệt kịch bản kèm khung phong cách và bản xem thử. |
| P4 | Kịch bản viết trước khi nghĩ hình | Dựng cảnh đến sau cổng 2; sửa kịch bản sau duyệt phải duyệt lại. | Biên kịch viết ra beat không có cách thể hiện hay. Mỗi beat cần mang ý đồ hình ngay từ pha kịch bản. |
| P5 | Giới hạn đếm theo video, không theo thời lượng | `morph` 1 lần, `focus` 2 lần, 6 nét nhấn mỗi video; "dưới 6 dữ kiện" thì trả lại. | Con số tuyệt đối không co giãn. Đổi sang mật độ: mỗi phút, mỗi chương. |
| P6 | Hết hai lượt trả lại là dừng `failed` | `review` dừng, không tới cổng video. | Một cảnh hỏng trong 150 cảnh không nên chặn cả phim. Cần thang xử lý: đổi cách làm, hạ về cảnh an toàn, ghi vào báo cáo cổng 3. |
| P7 | Không có mô hình nhịp phim | Chống lặp chỉ so giữa các dự án (bảng màu, cặp chuyển cảnh). | Long-form sống nhờ nhịp: đường cong năng lượng, móc giữ người xem đầu mỗi chương, điểm đổi nhịp. Hiện không pha nào sở hữu việc này. |
| P8 | Sản phẩm của một pha là một file cho cả video | Một `6-storyboard.json`, một take giọng mỗi chương. | Storyboard 150 cảnh vượt ngữ cảnh một lần gọi và không song song được. Cần chia theo chương, dùng chung một "bible". |
| P9 | Lấy mốc từ bằng nghe lại | Whisper nghe file TTS để lấy mốc từng từ; chặn khi khớp dưới 90%. | Lời đã biết trước, nên dùng căn chỉnh cưỡng bức (forced alignment) cho mốc chính xác; nhận dạng giọng nói chỉ để kiểm chứng. |
| P10 | Nhạc là vòng tám ô nhịp cho cả video | `soundkit.py` tổng hợp một bed; tiếng động tự động theo sự kiện. | Tám ô nhịp lặp 10 phút là mệt tai. Nhạc cần theo cấu trúc chương và đường cong năng lượng. |
| P11 | Không có vòng phản hồi sau khi đăng | Luật chỉ thêm sau sự cố; không có dữ liệu giữ chân người xem quay về. | Chất lượng nội dung không được đo. okol nên nhận số liệu retention theo chương để chỉnh nhịp cho video sau. |

L-003 (tôn trọng, pháp lý) là luật tầng 1 duy nhất không có kiểm tra máy. Với long-form, lượng lời và hình tăng nhiều lần, nên cần ít nhất một lượt rà riêng bằng tác nhân độc lập.

## okol: mục tiêu và nguyên tắc

okol làm video animation mid-form (3–8 phút) và long-form (8–20 phút), khổ chính 16:9 ở 1920×1080, 30 khung/giây, lời tiếng Việt. Chủ dự án duyệt ở 3 cổng; mọi việc giữa các cổng do tác nhân điều phối quyết.

Giữ nguyên từ Vedee:

- Mã beat là xương sống; thời lượng sinh ra từ giọng đọc.
- Mã làm việc cần chính xác; tác nhân làm việc cần phán đoán.
- Người làm không tự duyệt; tiêu chí viết trước khi làm.
- Sinh một lần, đóng băng, có file khoá.
- Luật có tầng, có kiểm tra máy; chủ quyền bản đồ nằm trong core.

Đổi so với Vedee:

1. **Đơn vị công việc là phân đoạn, không phải video.** Mỗi phân đoạn (một chuỗi cảnh giữa hai lần cắt cứng, 20–60 giây) có vân tay riêng, dựng riêng, duyệt riêng, lưu đệm riêng.
2. **Cảnh được ghép, không chỉ được chọn.** Ba mức tự do: mẫu, ngữ pháp cảnh, cảnh viết mã.
3. **Người duyệt có mắt và tai.** Không hạng mục nào được nghiệm thu bằng một khung tĩnh.
4. **Tất định theo cảm nhận, không theo điểm ảnh.** Hai lần dựng phải giống nhau trong ngưỡng SSIM, đổi lại được dùng 3D, nhoè chuyển động, chiều sâu.
5. **Giới hạn là mật độ.** Mọi con số tính theo phút hoặc theo chương.
6. **Tự chủ có sổ sách.** Tác nhân điều phối được đổi kế hoạch. Không có hạn mức chi phí hay thời gian, nhưng mọi token, phút máy và lần thử đều được ghi sổ; số lần thử cho một phân đoạn vẫn có trần để tránh lặp vô hạn.
7. **Hạ cấp thay vì dừng.** Chỉ vi phạm luật tầng 1 mới chặn cả phim.

## Pipeline okol

Pipeline có 14 pha trong 4 chặng; ba cổng giữ đúng ý nghĩa của Vedee (góc kể, kịch bản, video) nhưng cổng 2 kèm thêm bản xem thử để chủ dự án thấy hình trước khi sản xuất.

&#91;embedded content: pipeline okol · 14 pha, 3 cổng, một vòng lặp theo phân đoạn\]

Sau cổng 2, năm pha sản xuất lặp theo từng phân đoạn; ghi chú ở cổng 3 quay lại đúng vòng lặp đó chứ không làm lại cả phim.

| Pha | Việc | Ai làm | Ghi ra | Nghiệm thu |
| --- | --- | --- | --- | --- |
| 1 Brief | Từ khoá thành ý định, người xem, thời lượng nhắm tới | Chiến lược | `brief.json` | máy |
| 2 Góc kể và dàn ý | 3–5 góc kể, mỗi góc kèm dàn ý chương và móc mở đầu | Chiến lược | `angles.json` | **Cổng 1** |
| 3 Nghiên cứu | Theo chương, song song; dữ kiện gắn nguồn | Nghiên cứu | `research/<ch>.json` | ở pha 4 |
| 4 Đối chiếu | Phán quyết từng dữ kiện; lưu bản chụp nội dung nguồn kèm hash | Biên tập trưởng | `verification.json`, `sources/` | máy: mật độ dữ kiện mỗi chương |
| 5 Kịch bản | Chương → beat; mỗi beat có lời, ý đồ hình và mức năng lượng 1–5 | Biên kịch | `script.json` | Biên tập trưởng |
| 6 Bible | Khung phong cách, bảng màu, nhân vật và đồ vật lặp lại, ngôn ngữ chuyển động, đường cong năng lượng, chủ đề nhạc | Đạo diễn | `bible.json`, `style/*.png` | máy + Rà soát |
| 7 Animatic | Giọng nháp cả phim, khung phác mỗi beat, một phân đoạn mẫu dựng hoàn chỉnh | Dựng phim + mã | `animatic.mp4` | **Cổng 2**: kịch bản + animatic + khung phong cách |
| 8 Giọng | Đọc theo nhóm beat, căn chỉnh cưỡng bức, kiểm bằng nhận dạng giọng nói | mã | `timeline.json`, `audio/` | máy |
| 9 Thiết kế cảnh | Đặc tả cảnh cho từng phân đoạn, mốc theo lời | Thiết kế cảnh | `scenes/<seg>.json` | ở pha 12 |
| 10 Tài sản | Minh hoạ SVG có bộ phận đặt tên, nền, Lottie hoặc Rive nếu cần | Hoạ sĩ | `art/`, manifest | Đạo diễn, xem bảng |
| 11 Nhạc và tiếng động | Nhạc theo chương từ chủ đề chung; tiếng động theo mốc | Âm thanh + mã | `music/<ch>.wav`, `sfx.json` | số đo + Tai |
| 12 Dựng phân đoạn | Animator hoàn thiện chuyển động; dựng clip; kiểm máy; Đạo diễn xem dải khung và clip | Animator + mã | `segments/<hash>.mp4` | Đạo diễn, từng phân đoạn |
| 13 Ghép và phối | Nối phân đoạn, phối giọng, nhạc, tiếng động; chuẩn hoá âm lượng | mã | `out/<id>.mp4`, `.srt`, mốc chương | máy |
| 14 Nghiệm thu phim | Xem cả phim về nhịp, tính liền mạch, luật; lập báo cáo và chọn bìa | Đạo diễn + Rà soát | `review.json`, bìa | **Cổng 3** |

Các pha 8–12 chạy theo phân đoạn và song song trong giới hạn tài nguyên. Giọng nháp ở pha 7 dùng lại làm giọng chính thức nếu kịch bản không đổi sau cổng 2, vì vân tay lời đọc vẫn trùng.

Ba cổng, mỗi cổng là một gói duyệt:

- **Cổng 1, hướng đi.** Chủ dự án chọn góc kể và dàn ý. Chi phí đến đây: vài phút.
- **Cổng 2, nội dung và diện mạo.** Kịch bản đã qua Biên tập trưởng, animatic cả phim, 4–6 khung phong cách, một phân đoạn mẫu. Đây là cổng quan trọng nhất: sau nó là phần tốn kém.
- **Cổng 3, bản hoàn chỉnh.** Video, báo cáo nghiệm thu ghi rõ mọi cảnh đã hạ cấp và lý do, nguồn, chi phí thực. Chủ dự án trả ghi chú theo mốc thời gian; chỉ phân đoạn bị ghi chú mới làm lại.

Khi một phân đoạn không đạt, thang xử lý thay cho `failed`:

1. Trả lại kèm ghi chú làm được ngay, tối đa hai lần.
2. Đổi cách làm: thiết kế lại cảnh ở mức tự do thấp hơn (mã → ngữ pháp → mẫu).
3. Hạ về cảnh an toàn của bible và ghi vào báo cáo cổng 3.
4. Chỉ dừng cả phim khi vi phạm luật tầng 1.

## Tác nhân và điều phối

Giữa các cổng, một tác nhân Sản xuất (Producer) quyết mọi việc; đồ thị công việc, vân tay và sổ chi phí vẫn do mã giữ để không quyết định nào mất dấu.

Ranh giới giữa mã và tác nhân điều phối:

| Mã giữ | Sản xuất quyết | Sản xuất không được |
| --- | --- | --- |
| Đồ thị pha và phụ thuộc, hàng đợi, vân tay, file khoá | Thứ tự và mức song song; giao việc cho vai nào, model nào | Qua cổng thay chủ dự án |
| Sổ chi phí: token, thời gian máy, số lần thử | Trả lại, đổi cách làm hay hạ cấp một phân đoạn | Sửa luật, ngưỡng `tolerance`, schema |
| Kiểm tra máy và kết quả đạt hay hỏng | Chia lại phân đoạn, gộp hay tách cảnh, xin thêm nghiên cứu cho một chương | Bỏ ghi sổ; vượt trần số lần thử trong `brief.json` |
| Nhật ký quyết định, ghi kèm lý do | Phân bổ công sức và số lần thử giữa các chương | Sửa lời kịch bản đã duyệt ở cổng 2; đăng video |

Mười một vai, mỗi vai một sản phẩm và một ngữ cảnh riêng:

| Vai | Sản phẩm | Ai nghiệm thu |
| --- | --- | --- |
| Sản xuất | Kế hoạch chạy, quyết định leo thang, báo cáo cổng | Chủ dự án, ở cổng |
| Chiến lược | Brief, góc kể, dàn ý | Chủ dự án, cổng 1 |
| Nghiên cứu | Dữ kiện gắn nguồn, theo chương | Biên tập trưởng |
| Biên tập trưởng | Phán quyết dữ kiện; nghiệm thu kịch bản | máy + Rà soát |
| Biên kịch | Kịch bản có ý đồ hình và năng lượng | Biên tập trưởng |
| Đạo diễn | Bible, tiêu chí; nghiệm thu hình và phim | Rà soát; chủ dự án ở cổng 2 và 3 |
| Thiết kế cảnh | Đặc tả cảnh theo phân đoạn | Đạo diễn |
| Hoạ sĩ | Minh hoạ, nền, bộ phận có tên để chuyển động | Đạo diễn |
| Animator | Chuyển động; cảnh viết mã cho khoảnh khắc chính | Đạo diễn |
| Âm thanh | Chủ đề nhạc, biến tấu theo chương, tiếng động | số đo + Tai |
| Rà soát | Đọc độc lập về luật L-003, tính liền mạch, nhịp cả phim | không ai; chạy trên model khác người làm |

Mắt và tai cho người duyệt (sửa P1):

- **Dải khung.** Mỗi cảnh một ảnh ghép 6–12 khung, lấy đúng ở các mốc lời và giữa các mốc. Đạo diễn thấy trình tự xuất hiện, không chỉ trạng thái cuối.
- **Clip thấp.** Phân đoạn dựng ở 480p, 15 khung/giây cho model đọc được video. Nếu provider không nhận video, dải khung dày hơn thay thế.
- **Số đo chuyển động.** Từ hộp `data-box` đo ở nhiều khung: vận tốc, độ giật, thời gian màn hình đứng yên (mốc đề xuất: không quá 4 giây), thời gian chữ ở lại so với số từ.
- **Tai.** Âm lượng EBU R128, đỉnh thật, khoảng cách giọng và nhạc theo từng đoạn, độ khớp chữ. Một model nghe được âm thanh cho ý kiến chủ quan nếu có.

Triển khai: Claude Agent SDK cho vòng tác nhân và tác nhân con có ngữ cảnh tách biệt; đầu ra có cấu trúc theo schema; bible đặt đầu prompt để được lưu đệm. Chỉ nối một provider lúc đầu; thêm provider thứ hai khi cần Rà soát trên model khác hoặc cần model xem video.

## Bộ dựng animation

Bộ dựng vẫn là Remotion, mỗi khung là hàm thuần của số khung ([ý tưởng cốt lõi](https://www.remotion.dev/docs/idea)); khác biệt nằm ở cách mô tả cảnh, cách chuyển động được chọn theo ngữ cảnh, và cách dựng theo phân đoạn.

### Ba mức tự do của cảnh

| Mức | Cảnh được mô tả bằng | Dùng khi | Tỷ lệ đề xuất |
| --- | --- | --- | --- |
| L1 Mẫu | Kiểu cảnh + `props` (như 13 kiểu của Vedee) | Số liệu, so sánh, bản đồ: nơi cần đúng hơn cần lạ | khoảng 30% thời lượng |
| L2 Ngữ pháp cảnh | Đồ thị cảnh: diễn viên (hình, chữ, số), bố cục, động từ chuyển động gắn mốc lời, máy quay | Mặc định cho kể chuyện | khoảng 60% |
| L3 Cảnh viết mã | TSX do Animator viết, chỉ import từ kit của okol | Khoảnh khắc chính của chương; có hạn mức mỗi chương | khoảng 10% |

Cả ba mức qua cùng kiểm tra máy. L3 qua thêm lint chặn import ngoài kit, chặn đồng hồ và ngẫu nhiên không seed, và phải dựng được hai lần giống nhau. Một cảnh L3 dùng lại ở hai dự án thì nâng thành thành phần L2, theo đúng quy tắc nâng cấp của Vedee.

### Chuyển động theo ngữ cảnh

Biên kịch gắn cho mỗi beat một ý đồ và một mức năng lượng; Thiết kế cảnh chọn động từ chuyển động từ hai giá trị đó và từ ngôn ngữ chuyển động trong bible.

| Ý đồ của beat | Động từ chuyển động | Thư viện |
| --- | --- | --- |
| Giới thiệu, gọi tên | vào, vẽ hiện dần, nét nhấn tay | `@remotion/paths`, `@remotion/rough-notation` |
| So sánh, đối lập | tách đôi, cân, trượt thay thế | `spring()`, `interpolate()` |
| Quá trình, nhân quả | nối, chạy theo đường, biến hình | GSAP MotionPath, MorphSVG qua `@remotion/gsap` |
| Số liệu | đếm lên, cột mọc, đơn vị xếp hàng | `d3-scale`, `d3-shape` |
| Địa lý, hành trình | máy quay lướt bản đồ, đường đi vẽ dần | bản đồ của core, `d3-geo` |
| Cảm xúc, nhấn mạnh | phóng vào, nhoè chuyển động, ánh sáng | `HtmlInCanvasMotionBlur`, `@remotion/noise` |
| Nhân vật | tư thế, cử chỉ, mắt và miệng | rig SVG có bộ phận đặt tên; Rive hoặc Lottie |
| Chuyển chương | cắt cứng hoặc chuyển cảnh đặc biệt | `TransitionSeries` của `@remotion/transitions` |

Mức năng lượng 1–5 đổi thời lượng, độ nảy của đường cong và biên độ máy quay, nên cùng một động từ trông khác nhau ở đoạn mở đầu và đoạn trầm. Đạo diễn đặt đường cong năng lượng cả phim trong bible; máy kiểm rằng không có quá 90 giây liên tiếp cùng một mức (mốc đề xuất, chỉnh sau video đầu).

GSAP dùng qua gói chính thức [`@remotion/gsap`](https://www.remotion.dev/docs/gsap) (có từ Remotion 4.0.517): hook `useGsapTimeline()` tạo timeline dừng sẵn và tua theo khung hiện tại. Việc này thay được lớp bọc tự viết `core/renderer/gsap/` của Vedee.

### Cấu trúc composition và dựng theo phân đoạn

- Mỗi phân đoạn là một `<Composition>` riêng, cảnh bên trong xếp bằng `Series` hoặc `TransitionSeries` ([thành phần](https://www.remotion.dev/docs/components)). Thời điểm đặt bằng `from` và `durationInFrames` tính từ `timeline.json` ([timing](https://www.remotion.dev/docs/timing)).
- Phân đoạn chỉ dựng hình, không tiếng. Vân tay của nó gồm đặc tả cảnh, tài sản, mốc lời, bible và phiên bản của đúng các thành phần nó dùng. Vân tay trùng thì lấy clip từ bộ nhớ đệm.
- Ranh giới phân đoạn luôn là cắt cứng, nên nối các clip bằng FFmpeg không cần nén lại. Tiếng được phối một lần cho cả phim rồi ghép vào.
- Thành phần dùng lại được bọc bằng `Interactive.create()` và có schema, để mở được trong Remotion Studio khi cần chỉnh tay ([composing](https://www.remotion.dev/docs/composing)).

### Tất định

- Giữ: hàm thuần theo khung, seed từ mã cảnh, cấm CSS transition và đồng hồ thật, font đóng gói, Chrome Headless Shell ghim phiên bản trong một ảnh Docker.
- Đổi: tiêu chí "hai lần dựng bằng nhau" là SSIM từ 0,99 trên khung mẫu (mốc đề xuất), không phải trùng từng điểm ảnh. Nhờ đó transform 3D, nhoè và `opacity` lồng nhau được phép.
- Kiểm tra bố cục bằng `data-box` giữ nguyên, nhưng đo ở mọi mốc lời và điểm giữa, không chỉ khung cuối.

## Thư viện và giải pháp

Ngăn xếp đề xuất chạy được trọn trên một máy Linux 4 lõi 16 GB không GPU; các mục ghi "GPU" là tuỳ chọn. Các gói Remotion lấy từ [trang thành phần](https://www.remotion.dev/docs/components) và [trang GSAP](https://www.remotion.dev/docs/gsap); các thư viện ngoài Remotion là đề xuất từ hiểu biết của tôi, cần thử ở mốc M0.

| Lớp | Thư viện | Dùng cho | Ghi chú |
| --- | --- | --- | --- |
| Dựng hình | `remotion`, `@remotion/renderer`, `@remotion/bundler` | Dựng khung và nén, gọi từ Node | Ghim một phiên bản ≥ 4.0.517 |
| Chuyển động | `@remotion/gsap` + `gsap` | Timeline, MotionPath, MorphSVG, SplitText, CustomEase | Ghim `gsap` chính xác phiên bản |
| Chuyển động | `spring()`, `interpolate()`, `Easing` | Chuyển động vật lý và nội suy đơn | Có sẵn trong `remotion` |
| Chuyển cảnh | `@remotion/transitions` | `TransitionSeries`, fade, wipe, slide | Thay bộ chuyển cảnh tự viết |
| Đường và hình | `@remotion/paths`, `@remotion/shapes` | Vẽ hiện dần, đo đường, hình cơ bản | `evolvePath` Vedee đã dùng |
| Nét tay | `@remotion/rough-notation` | Khoanh, gạch chân, tô sáng vẽ tay | Thay `marks` tự viết |
| Hiệu ứng | `HtmlInCanvasMotionBlur`, `@remotion/noise` | Nhoè chuyển động, nhiễu có seed | Nhoè tốn thời gian dựng; chỉ ở năng lượng 4–5 |
| Chữ | `@remotion/layout-utils`, `@remotion/google-fonts` hoặc font cục bộ | Đo chữ, vừa khung, nạp font | Font cần đủ dấu tiếng Việt |
| Phụ đề | `@remotion/captions` | Chia trang phụ đề từ mốc từ, xuất `.srt` | Thay `captions.mjs` |
| Nhân vật | `@remotion/rive`, `@remotion/lottie` | Rig nhân vật, hoạt ảnh có sẵn | Không có nhân vật dẫn chuyện; chỉ dùng cho hoạt ảnh có sẵn |
| 3D | `@remotion/three` | Cảnh có chiều sâu thật | GPU; không GPU thì dùng parallax 2D |
| Dữ liệu | `d3-scale`, `d3-shape`, `d3-geo` | Biểu đồ, phép chiếu bản đồ | Bản đồ chỉ vẽ trong core (L-001) |
| Schema | `zod` | Một nguồn cho kiểu TS, schema `props` của Remotion và đầu ra có cấu trúc của tác nhân | Thay 27 file JSON Schema rời |
| Tác nhân | Claude Agent SDK | Vòng tác nhân, tác nhân con, công cụ | Sản xuất gọi `okol` CLI như công cụ |
| Trạng thái | SQLite (`better-sqlite3`) | Hàng đợi công việc, sổ chi phí, nhật ký quyết định | Một máy thì không cần Redis hay Temporal |
| Lưu đệm | Thư mục định địa chỉ bằng nội dung (SHA-256) | Clip phân đoạn, take giọng, tài sản | File khoá trỏ vào hash |
| Giọng đọc | VieNeu-TTS sau một giao diện provider | Đọc theo nhóm beat | Thêm một giọng dự phòng (đám mây hoặc model GPU) |
| Căn chỉnh | Căn chỉnh cưỡng bức CTC (WhisperX hoặc `ctc-forced-aligner`) | Mốc từng từ từ lời đã biết | Cần kiểm model tiếng Việt ở M0 |
| Kiểm giọng | `faster-whisper` | Nghe lại để chấm độ khớp chữ | Chạy CPU được; GPU nhanh hơn |
| Nhạc | MIDI (`pretty_midi`) + FluidSynth với SoundFont | Chủ đề và biến tấu theo chương, tất định, chạy CPU | Kiểm giấy phép SoundFont; kết hợp model sinh nhạc cho chất liệu và không khí |
| Phối âm | FFmpeg: `sidechaincompress`, `loudnorm`, `ebur128` | Hạ nhạc dưới giọng, chuẩn hoá, đo | Giữ ngưỡng 12 dB của Vedee |
| Kiểm hình | `sharp`, `ssim.js`, `svgo` | Dải khung, so hai lần dựng, làm sạch SVG |  |
| Nguồn | `@mozilla/readability` + hash | Bản chụp nội dung nguồn lúc đối chiếu | Sửa điểm "đóng băng chưa phủ bằng chứng" |

Ba điểm cần quyết trước khi cài:

- **Giấy phép Remotion.** Đã quyết: dùng cá nhân, không cần giấy phép công ty. Xem lại nếu đội lớn lên.
- **Nhạc sinh bằng model.** Một số model nhạc mã mở có trọng số cấm dùng thương mại. Hướng này đã được chọn, nên E8 kiểm giấy phép từng model trước khi thử.
- **Không thêm thư viện timeline thứ hai.** GSAP cùng `spring()` đủ cho mọi động từ ở trên; thêm Framer Motion hay anime.js chỉ tạo hai cách làm cùng một việc.

## Hạ tầng: 4 lõi, 16 GB, GPU tuỳ chọn

Một máy 4 lõi 16 GB đủ cho video 20 phút nếu ba loại việc nặng không bao giờ chạy cùng lúc và không phân đoạn nào bị dựng hai lần. Các con số thời gian dưới đây là ước lượng của tôi, chưa đo; mốc M0 tồn tại để thay chúng bằng số thật.

Lập lịch theo loại tài nguyên:

| Loại việc | Ví dụ | Chạy cùng lúc | Bộ nhớ dự tính |
| --- | --- | --- | --- |
| Mạng | Gọi model, tìm kiếm web, tải nguồn | 6–8 | không đáng kể |
| CPU nhẹ | Kiểm schema, luật, SVG, dải khung | 4 | dưới 1 GB |
| Model cục bộ | TTS, căn chỉnh, nhận dạng giọng nói | 1, độc quyền | 3–6 GB |
| Dựng hình | Remotion, 3 tab Chrome (`concurrency: 3`) | 1, độc quyền | 6–9 GB |
| Nén và phối | FFmpeg nối, phối âm, chuẩn hoá | 1 | dưới 2 GB |

Việc mạng chạy song song với mọi thứ, nên tác nhân vẫn thiết kế cảnh cho chương sau trong lúc máy dựng chương trước. "Model cục bộ" và "dựng hình" loại trừ nhau vì cộng lại vượt 16 GB. Dựng hình để 3 luồng thay vì 4 để chừa một lõi cho FFmpeg và hàng đợi.

Ngân sách thời gian ước lượng cho video 10 phút (18.000 khung ở 30 khung/giây):

| Việc | Ước lượng không GPU | Giả định |
| --- | --- | --- |
| Giọng đọc + căn chỉnh + kiểm | 20–40 phút | TTS và nhận dạng chạy CPU chậm hơn thời gian thực 1–2 lần mỗi bước |
| Dựng lần đầu, toàn bộ phân đoạn | 30–75 phút | 4–10 khung/giây ở 1080p; cảnh có nhoè hoặc nhiều SVG chậm hơn |
| Dựng lại sau một ghi chú ở cổng 3 | 2–5 phút | Chỉ một phân đoạn 40 giây dựng lại, còn lại lấy từ bộ nhớ đệm |
| Clip thấp cho Đạo diễn (480p, 15 khung/giây) | 5–10 phút cả phim | Ít điểm ảnh hơn khoảng 5 lần, nửa số khung |
| Nối + phối + chuẩn hoá | dưới 5 phút | Nối không nén lại hình |

Hàng thứ ba là lý do chính của thiết kế phân đoạn: với cách của Vedee, mỗi ghi chú của chủ dự án tốn lại cả hàng thứ hai.

Nguyên tắc vận hành:

- **Duyệt rẻ trước, dựng đắt sau.** Phân đoạn chỉ dựng 1080p khi đã qua kiểm máy và Đạo diễn đã nhận bản 480p.
- **Tiếp tục được.** Mỗi việc trong hàng đợi SQLite có trạng thái; máy tắt giữa chừng thì chạy lại từ việc dở, không từ đầu pha.
- **Một ảnh Docker.** Ubuntu, Node, Chrome Headless Shell, FFmpeg, Python và các model đều ghim phiên bản. Chỉ một nền dựng, nên CI không cần Windows.
- **Đĩa.** Dự trù khoảng 5–10 GB bộ nhớ đệm mỗi video dài; dọn theo dự án đã khoá.

Khi có GPU (mức 8–12 GB VRAM là đủ):

| Hạng mục | Không GPU | Có GPU |
| --- | --- | --- |
| Nhận dạng và căn chỉnh giọng | Chậm hơn thời gian thực | Nhanh hơn nhiều lần; dùng được model lớn hơn |
| Giọng đọc | VieNeu trên CPU | Thêm lựa chọn model TTS lớn, nhiều take để chọn |
| Cảnh WebGL, shader, Three.js | Tránh; dùng parallax 2D | Dựng được với Chrome bật GL |
| Nền và chất liệu raster | Qua provider đám mây | Sinh cục bộ |
| Nén video | x264 trên CPU, đủ dùng | Nén phần cứng ở bước cuối, lợi ít |

GPU không làm phần dựng DOM và SVG nhanh lên đáng kể; phần đó phụ thuộc CPU. Nếu dựng hình là nút cổ chai, cách tăng tốc là thêm lõi hoặc dựng phân đoạn trên Remotion Lambda, vì phân đoạn độc lập nên chia máy được ngay.

## Hợp đồng schema giữa tác nhân và mã

Mọi trao đổi giữa mã và model đi qua một hợp đồng viết một lần bằng Zod, biên dịch xuống tập con JSON Schema mà cả bốn provider cùng cưỡng chế; hệ này được chốt ở M0 và xây ở tuần 1 của M1. Làm sớm là đúng, vì mọi pha, file khoá và kiểm tra đều đọc dữ liệu qua hợp đồng, nên đổi muộn là đổi cả hệ thống.

"Tất định" ở đây có giới hạn rõ: hợp đồng bảo đảm hình dạng, cách kiểm và vân tay của dữ liệu, không bảo đảm nội dung model viết ra giống nhau giữa hai lần gọi. Nội dung vẫn theo nguyên tắc sinh một lần rồi đóng băng.

### Bốn provider khác nhau ở đâu

|  | Claude | ChatGPT (OpenAI) | Gemini | Grok (xAI) |
| --- | --- | --- | --- | --- |
| Cách yêu cầu đầu ra theo schema | `output_config.format`; `strict: true` trên tool | `text.format` kiểu `json_schema` với `strict: true` (Responses API) | `response_format` với `mime_type: application/json` và `schema` | `text.format` kiểu `json_schema` (Responses API) |
| Điều kiện với object | Mọi object phải có `additionalProperties: false` | Các ví dụ đều đặt `additionalProperties: false`, mọi trường trong `required`, gốc là object | Không nêu | `additionalProperties` mặc định `false` khi có `properties` |
| Ràng buộc không được cưỡng chế | `minimum`, `maximum`, `multipleOf`, `minLength`, `maxLength`, ràng buộc mảng phức tạp | Chưa xác minh: phần "supported schemas" tôi chưa đọc được | `minLength`, `maxLength`, `minProperties`, `maxProperties`, `uniqueItems`, `contains`: bị bỏ lặng lẽ, không báo lỗi | `not`, `if/then/else`, `multipleOf`, `uniqueItems`, `contains`: nhận nhưng không cưỡng chế; `format` chỉ kiểm cú pháp |
| Schema đệ quy | Không hỗ trợ | Có trong ví dụ (`$ref` tới `#`) | Bị giới hạn bởi độ phức tạp; quá ngưỡng trả 400 | Có, qua `$defs` |
| Khi không ra đúng schema | `stop_reason: refusal` hoặc cắt vì `max_tokens`: đầu ra có thể không khớp | Phần nội dung kiểu `refusal`; `status: incomplete` khi bị cắt | JSON đúng cú pháp nhưng vẫn phải kiểm giá trị | Bảo đảm khớp với các tính năng được cưỡng chế |

Nguồn: tài liệu structured outputs của [OpenAI](https://developers.openai.com/api/docs/guides/structured-outputs), [Gemini](https://aistudio.google.com/docs/structured-output) và [xAI](https://docs.x.ai/docs/guides/structured-outputs), đọc ngày 30/11/2026; phần Claude lấy từ tài liệu tham chiếu Claude API.

Antigravity không nằm trong bảng vì theo hiểu biết của tôi nó là môi trường tác nhân, không phải API cưỡng chế schema; tôi chưa đọc tài liệu của nó. Với loại này, và với mọi CLI chạy bằng subscription, hợp đồng đi qua file: tác nhân đọc phiếu giao việc, ghi file nộp, và mã kiểm file nộp bằng đúng schema như đường API.

Hai hệ quả từ bảng: không provider nào cưỡng chế đủ mọi ràng buộc, và có provider bỏ ràng buộc mà không báo. Vì vậy schema gửi đi chỉ là lớp đầu; lớp quyết định luôn là kiểm lại bằng mã.

### Tập con chung `okol-strict`

Schema gửi cho model chỉ dùng những gì cả bốn provider cùng cưỡng chế:

- Gốc là object. Mọi object có `additionalProperties: false` và liệt kê mọi trường trong `required`.
- Trường tuỳ chọn viết thành kiểu cho phép `null`, không bỏ khỏi `required`.
- Chỉ dùng `string`, `integer`, `number`, `boolean`, `null`, `array`, `object`, `enum`, `const`, `anyOf`, và `$ref` tới `$defs` không đệ quy.
- Không đệ quy; lồng tối đa 4 mức (mốc đề xuất). Danh sách dài chia theo chương thay vì lồng sâu.
- Giá trị thuộc tập đóng (ý đồ, phán quyết, kiểu cảnh) là `enum`, không phải chuỗi tự do.
- Khoảng số, độ dài chuỗi, `pattern`, tính duy nhất: không gửi trong schema; giữ trong Zod và kiểm ở mã.

### Ba lớp

| Lớp | Làm gì | Bảo đảm |
| --- | --- | --- |
| 1 Nguồn Zod | Định nghĩa đầy đủ: kiểu, khoảng, độ dài, và luật nghiệp vụ (mã beat tồn tại, `claimIds` trỏ đúng, mỗi beat được phủ một lần) | Một định nghĩa cho kiểu TypeScript, `props` của Remotion và đầu ra tác nhân |
| 2 Trình biên dịch | Sinh schema gửi đi theo `okol-strict`; báo lỗi khi một hợp đồng dùng tính năng ngoài tập con | CI đỏ trước khi schema tới provider |
| 3 Bộ chuyển provider | Một hàm `ask` cho mọi đường; đổi phiếu giao việc sang định dạng của provider và đổi phản hồi về một dạng chung | Phần còn lại của okol không biết tên provider |

Sau lớp 3, mọi phản hồi đi qua cùng bốn bước: kiểm trạng thái, kiểm đầy đủ bằng Zod, kiểm tham chiếu chéo, rồi ghi file dạng chuẩn hoá (khoá sắp xếp, Unicode NFC) và tính vân tay. Dạng chuẩn hoá là điều kiện để vân tay ổn định giữa các provider.

### Phong bì chung

Mỗi phiếu giao việc và mỗi phản hồi mang cùng một phong bì, dù đi đường API hay đường file:

```json
{
  "ticket": "p3.c2.a1",
  "contract": "research.chapter",
  "contractVersion": "1.0",
  "role": "nghien-cuu",
  "needs": ["text", "schema", "web"],
  "inputs": [{ "name": "script.outline", "fingerprint": "sha256..." }],
  "attachments": [{ "kind": "image", "path": "strips/c2.s02.png" }],
  "payload": {}
}
```

```json
{
  "ticket": "p3.c2.a1",
  "status": "ok",
  "payload": {},
  "provider": "...",
  "model": "...",
  "route": "subscription",
  "attempt": 1,
  "usage": { "inputTokens": 0, "outputTokens": 0, "ms": 0 }
}
```

`needs` nối hợp đồng với bảng năng lực của `okol doctor`: đường nào thiếu một năng lực trong `needs` thì không được chọn. `status` có năm giá trị và mỗi giá trị có một cách xử lý:

| `status` | Nghĩa | Xử lý |
| --- | --- | --- |
| `ok` | Đúng schema và qua kiểm Zod | Ghi file, tính vân tay |
| `invalid` | Sai schema hoặc sai luật nghiệp vụ | Gửi lại một lần kèm đúng lỗi kiểm; tính vào trần số lần thử |
| `truncated` | Bị cắt vì giới hạn đầu ra | Không đọc nội dung; chia nhỏ việc rồi gửi lại |
| `refused` | Model từ chối | Không đọc nội dung; ghi sổ và leo thang |
| `quota` | Đường hết hạn ngạch | Chuyển đường theo quy tắc subscription trước, API sau |

### Phiên bản và kiểm thử

- Mỗi hợp đồng có số phiên bản. Thay đổi phá vỡ tăng số chính và kèm một hàm chuyển file cũ; file khoá ghi phiên bản hợp đồng của từng file.
- Mỗi hợp đồng có ít nhất một ca đạt và một ca hỏng trong bộ thử.
- `okol doctor` gửi hợp đồng phức tạp nhất tới từng đường và xác nhận provider nhận schema và trả đúng hình dạng. Đây là cách phát hiện sớm khi một provider đổi tập con họ hỗ trợ.
- Không dựa vào `temperature` để có kết quả lặp lại: một số model Claude mới từ chối tham số này, và các provider khác không cam kết kết quả trùng nhau.

### Vào kế hoạch ở đâu

| Mốc | Việc |
| --- | --- |
| M0, ngày 1–2 | Chốt tập con `okol-strict`; E10 thêm bài thử gửi một hợp đồng mẫu qua từng đường dò được; đọc phần "supported schemas" của OpenAI để lấp ô chưa xác minh |
| M1, tuần 1 | Nhánh W1: hợp đồng Zod, trình biên dịch, phong bì, bộ chuyển cho một provider và cho đường file |
| M3 | Bộ chuyển thứ hai, khi Rà soát cần chạy trên model khác người làm |

## Lộ trình

Năm mốc, khoảng 19 tuần theo ước lượng của tôi; mỗi mốc kết thúc bằng một video thật hoặc một bảng số đo, không bằng một danh sách tính năng.

| Mốc | Thời lượng | Làm gì | Điều kiện qua mốc |
| --- | --- | --- | --- |
| M0 Đo nền | 12 ngày | Ảnh Docker; dựng thử 3 loại cảnh ở 1080p; thử TTS, căn chỉnh cưỡng bức tiếng Việt, ngưỡng SSIM | Bảng số đo thay cho mọi ước lượng trong tài liệu này |
| M1 Xương sống | 4 tuần | Schema Zod, hàng đợi SQLite, bộ nhớ đệm, file khoá, giọng và mốc, dựng phân đoạn và nối; hợp đồng okol-strict; cảnh dựng tay từ thành phần của đoạn chuẩn | Một video 3 phút 16:9 chạy hết pipeline; sửa một beat chỉ dựng lại một phân đoạn |
| M2 Cảnh động và mắt tai | 5 tuần | Ngữ pháp cảnh L2, thư viện động từ chuyển động, bible, animatic, dải khung, clip thấp, số đo chuyển động và âm thanh | Tác nhân dựng lại đoạn chuẩn đạt trung bình từ 3,5 điểm; video thứ hai 3–4 phút có hình do tác nhân làm; cổng 2 có animatic |
| M3 Tự chủ | 4 tuần | Tác nhân Sản xuất, sổ chi phí, thang xử lý, Rà soát độc lập | Một video 6–8 phút chạy từ cổng 2 tới cổng 3 không cần người can thiệp, có sổ chi phí đầy đủ |
| M4 Long-form | 4 tuần | Nhạc theo chương, cảnh L3, bộ đề chuẩn để đo tác nhân khi đổi prompt, nhập số liệu retention | Một video 15 phút qua cổng 3 với không quá 10% cảnh phải hạ cấp |

M0 là mốc không nên bỏ: Vedee đã xây router và chế độ chủ nhà trước khi có video chạy qua chúng, và okol tránh lặp lại bằng cách đo trước khi xây.

## Chi tiết mốc M0

M0 dựng một đoạn chuẩn và chạy mười phép đo trong 12 ngày làm việc trên đúng máy mục tiêu, và kết thúc bằng một bảng số đo cùng quyết định giữ hay bỏ cho từng giả định của kế hoạch này. M0 không xây tính năng; ngoài đoạn chuẩn, mã viết ra chỉ là mã đo và có thể bỏ. Mọi ngưỡng dưới đây là đề xuất của tôi để chủ dự án chỉnh trước ngày 1.

### Cần có trước ngày 1

- [ ] Máy mục tiêu: Linux, 4 lõi, 16 GB, ít nhất 50 GB đĩa trống. Ghi rõ có GPU hay không.
- [ ] Bảng tham chiếu: 3–5 video animation chủ dự án coi là đạt, mỗi video kèm một câu nói rõ thích điều gì; và đề tài của video okol đầu tiên.
- [ ] Một đoạn lời mẫu khoảng 3 phút cho thử giọng (có số, năm, tên riêng, từ mượn).
- [ ] Tài khoản model: gói subscription đã đăng nhập trên máy, hoặc khoá API; có cả hai thì E10 thử được việc chuyển đường.
- [ ] Chọn model sinh nhạc để thử ở E8, đã kiểm giấy phép cho mục đích dùng.

### Đoạn chuẩn

Đoạn chuẩn là một phân đoạn 40 giây viết mới hoàn toàn và dựng bằng tay trong ngày 3–5; nó định nghĩa "đạt chất lượng" cho mọi tác nhân về sau. Nó không lấy từ Vedee, vì Vedee là storyboard có chuyển cảnh chứ chưa phải animation, nên không dùng làm căn cứ được.

Chuẩn đến từ ba nguồn:

1. **Bảng tham chiếu của chủ dự án.** 3–5 video animation bạn coi là đạt, mỗi video kèm một câu nói rõ thích điều gì (nhịp, cách biến hình, máy quay, cách làm số liệu). Chỉ rút nguyên tắc chuyển động; không chép hình, nhân vật hay bố cục.
2. **Lời viết riêng cho animation.** 40 giây mở đầu của chính video okol đầu tiên, đề tài do chủ dự án chọn, để công dựng không bỏ đi. Lời phải chứa năm ý đồ (giới thiệu, quá trình, so sánh, số liệu, nhấn mạnh) và đi qua ít nhất ba mức năng lượng.
3. **Bảng tiêu chí chuyển động** dưới đây, chủ dự án chấm từng dòng từ 1 tới 5.

| # | Tiêu chí | Đạt khi |
| --- | --- | --- |
| 1 | Có lý do | Mỗi chuyển động diễn đạt một ý trong lời; không có chuyển động chỉ để trang trí |
| 2 | Khớp lời | Hình tới ngay trước hoặc đúng từ khoá, không tới sau |
| 3 | Đường cong | Không có chuyển động đều đều; có lấy đà và quá đà ở đoạn năng lượng cao |
| 4 | So le | Các phần của một vật không cùng bắt đầu và cùng dừng |
| 5 | Dẫn mắt | Mỗi thời điểm chỉ có một tiêu điểm |
| 6 | Liên tục | Vật biến đổi sang ý kế tiếp thay vì biến mất rồi hiện vật mới |
| 7 | Nhịp | Có khoảng nghỉ; không đứng yên quá lâu và không quá nhiều thứ động cùng lúc |
| 8 | Chiều sâu | Có lớp trước sau và máy quay có chủ đích |
| 9 | Tiếng theo hình | Tiếng động và nhạc đổi theo chuyển động và năng lượng |

Đoạn chuẩn được nhận khi mọi dòng đạt từ 4 điểm. Sau đó nó có ba việc dùng:

- Ba cảnh mẫu của E2 và E3 và bộ lỗi của E7 được tách từ nó, nên số đo phản ánh đúng loại cảnh okol sẽ làm.
- Các động từ chuyển động đầu tiên của M2 được rút từ mã của nó, không thiết kế trên giấy.
- Cuối M2, tác nhân dựng lại đúng lời này và được chấm theo cùng bảng tiêu chí; khoảng cách điểm so với bản dựng tay là thước đo tiến độ.

### Dò provider model

Lệnh `okol doctor` chạy trong ngày 1 và trả lời một câu: máy này tới được model bằng đường nào, gói subscription hay API, và mỗi đường làm được gì. Mọi lời gọi model về sau đều đi qua kết quả dò này, không đoạn mã nào tự đọc khoá hay tự gọi CLI.

| Bước | Làm gì | Kết quả |
| --- | --- | --- |
| 1 Phát hiện | Tìm CLI của provider đã cài và đã đăng nhập bằng tài khoản gói cước; tìm khoá API trong biến môi trường | Danh sách đường: provider × `subscription` hoặc `api` |
| 2 Gọi thử | Mỗi đường nhận một lời gọi nhỏ cho từng năng lực: văn bản, đầu ra theo schema, đọc ảnh, đọc video, nghe âm thanh, tìm kiếm web | Đạt hay hỏng và độ trễ cho từng ô |
| 3 Hạn ngạch | Ghi kiểu giới hạn của đường: subscription giới hạn theo cửa sổ thời gian, API tính tiền theo token | Cách nhận biết lỗi hết hạn ngạch của từng đường |
| 4 Ghi lại | Viết `providers.json` theo máy: đường, năng lực, ngày dò, phiên bản CLI | File không chứa khoá hay token đăng nhập |
| 5 Chọn đường | Với mỗi lời gọi: lọc đường có đủ năng lực, subscription trước, API khi subscription hết hạn ngạch hoặc thiếu năng lực | Mỗi dòng sổ chi phí ghi đường đã dùng |

Ba điểm cần làm đúng:

- **Báo đường thực dùng, không phải đường có mặt.** Một số CLI chuyển sang tính tiền API khi thấy khoá API trong môi trường, dù đã đăng nhập gói cước. Bước 2 phải xác nhận lời gọi thử đi đường nào; hành vi cụ thể của từng CLI cần kiểm khi cài.
- **Sổ chi phí ghi khác nhau theo đường.** Đường API ghi token và tiền. Đường subscription không có giá theo lời gọi, nên ghi token, thời gian và số lần chạm giới hạn.
- **Điều khoản dùng gói cước cho tự động hoá.** Mỗi provider quy định khác nhau về việc chạy pipeline không người giám sát bằng tài khoản subscription. Cần đọc điều khoản của provider đã chọn trước M3.

M0 chỉ dò và chọn đường cho một provider. Quy tắc "người duyệt chạy trên model khác người làm" dùng cùng bảng này nhưng để tới M3. `okol doctor` được giữ lại làm lệnh chính thức từ M1 và chạy lại mỗi khi đổi máy.

### Mười phép đo

| # | Câu hỏi | Cách đo | Ngưỡng đạt | Nếu không đạt |
| --- | --- | --- | --- | --- |
| E1 | Môi trường có dựng lại được không? | Dựng ảnh Docker hai lần từ đầu; dựng cùng một cảnh trong cả hai | Hai ảnh cho khung giống nhau theo ngưỡng E3 | Ghim thêm phiên bản (font, Chrome, thư viện hệ thống) cho tới khi đạt |
| E2 | Dựng 1080p nhanh cỡ nào? | Ba cảnh mẫu 16:9, mỗi cảnh 20 giây, với `concurrency` 2, 3, 4; ghi khung/giây và RAM đỉnh | Cảnh nhẹ và cảnh trung bình từ 6 khung/giây; RAM đỉnh dưới 10 GB | Hạ `concurrency`; dựng 720p để duyệt; tính Lambda cho bản cuối |
| E3 | Nới tất định sang SSIM có an toàn không? | Mỗi cảnh mẫu dựng 3 lần, đổi `concurrency`; tính SSIM thấp nhất trên mọi khung | SSIM thấp nhất từ 0,99; không khung nào lệch nhìn thấy bằng mắt | Tìm hiệu ứng gây lệch và cấm riêng nó, không cấm cả nhóm |
| E4 | Nối phân đoạn có lệch không? | 15 phân đoạn 40 giây dựng riêng, nối bằng FFmpeg không nén lại, ghép một track tiếng 10 phút; so với bản dựng nguyên khối | Tổng số khung đúng; lệch hình và tiếng ở cuối không quá 1 khung | Nén lại ở bước nối, hoặc dựng theo chương thay vì phân đoạn |
| E5 | Giọng đọc theo nhóm beat có liền không? | Đọc đoạn mẫu 3 phút theo hai cách: một take cả chương và nhiều take theo nhóm beat rồi nối; ghi thời gian và RAM | Chủ dự án nghe mù không chỉ ra được chỗ nối; thời gian đọc không quá 2 lần thời lượng | Giữ take theo chương; thử giọng dự phòng |
| E6 | Mốc từ chính xác cỡ nào? | Đánh mốc tay 60 từ trong đoạn mẫu làm chuẩn; so với căn chỉnh cưỡng bức và với mốc của Whisper | Sai số trung vị không quá 40 ms; 95% số từ dưới 100 ms; số và năm khớp đúng | Dùng cách của Vedee (mốc Whisper) và giữ ngưỡng khớp 90% |
| E7 | Người duyệt có thấy lỗi chuyển động không? | Cài 8 lỗi có chủ ý vào cảnh mẫu; so tỷ lệ bắt được của bốn cách: một khung tĩnh, dải khung, clip 480p, số đo máy | Dải khung cộng số đo bắt từ 6 trong 8; không báo sai trên cảnh sạch | Tăng mật độ khung; viết thêm số đo cho loại lỗi bị lọt |
| E8 | Nhạc tổng hợp có nghe được không? | Một chủ đề và hai biến tấu tổng hợp bằng mã, cộng hai bản từ model sinh nhạc, mỗi bản 60 giây, phối dưới giọng mẫu với khoảng cách 12 dB | Chủ dự án chấp nhận nghe 3 phút liên tục; đo đạt 12 dB | Dùng nguồn còn lại đạt yêu cầu; cả hai hỏng thì xét thư viện nhạc có bản quyền |
| E9 | Phần chữ tốn bao nhiêu? | Chạy tay pha 1–5 cho một đề tài 5 phút bằng prompt thô; ghi token, số lần gọi, thời gian | Sổ chi phí ghi đủ theo pha; trần số lần thử đặt trong `brief.json`; không có ngưỡng đạt hay hỏng | không áp dụng |
| E10 | Máy tới được model bằng đường nào, subscription hay API? | Chạy okol doctor: dò CLI đã đăng nhập và khoá API, gọi thử từng năng lực và gửi một hợp đồng mẫu theo okol-strict trên từng đường; giả lập hết hạn ngạch subscription | Ít nhất một đường đạt văn bản, đầu ra theo schema và đọc ảnh; lời gọi tự chuyển sang API khi subscription báo hết hạn ngạch; sổ ghi đúng đường đã dùng | Chạy M0 bằng một đường duy nhất và ghi rõ năng lực còn thiếu |

Ba cảnh mẫu của E2 và E3, tách từ đoạn chuẩn, cùng khổ 1920×1080 ở 30 khung/giây:

- **Nhẹ.** Cảnh số liệu kiểu `stat` trong đoạn chuẩn: chữ, một minh hoạ, đếm số.
- **Trung bình.** Sáu diễn viên SVG, timeline GSAP qua `@remotion/gsap`, máy quay đẩy vào, một nét nhấn vẽ tay, phụ đề.
- **Nặng.** Cảnh trung bình thêm nhoè chuyển động, nhiễu nền, transform 3D và `opacity` lồng nhau: đúng những thứ Vedee cấm.

Tám lỗi cài sẵn của E7: chữ chồng nhau giữa chừng chuyển động; vật giật một khung; màn hình đứng yên 6 giây; vật trôi ra ngoài khung; chữ biến mất trước khi đọc kịp; hình xuất hiện lệch lời 0,5 giây; chuyển cảnh quá gấp; nhấp nháy. Phương án "một khung tĩnh" là mức nền của Vedee, nên E7 cũng cho biết cải tiến này đáng bao nhiêu.

### Lịch 12 ngày

Lịch tính cho một người làm cùng tác nhân lập trình; có hai người thì nhánh hình (ngày 6–7, 10) và nhánh tiếng (ngày 8–9, 11) chạy song song và M0 còn khoảng 9 ngày.

| Ngày | Việc | Sản phẩm cuối ngày |
| --- | --- | --- |
| 1 | Repo `okol`, ảnh Docker, composition 16:9 trống dựng được; E10: dò provider model | Lệnh `okol bench` chạy và ghi kết quả ra JSON; bảng đường và năng lực provider |
| 2 | E1; chốt khổ hình: vùng an toàn 16:9, cỡ chữ tối thiểu, vùng phụ đề; chốt tập con schema okol-strict | Kết quả E1; bản nháp hằng số khung hình |
| 3 | Đoạn chuẩn: rút nguyên tắc từ bảng tham chiếu, viết lời 40 giây, đọc giọng, phác từng cảnh và vẽ minh hoạ | Lời đã chốt, file giọng, bản phác cảnh để chủ dự án xem |
| 4 | Đoạn chuẩn: dựng tay các cảnh trong Remotion, gắn mốc lời | Bản thô 40 giây xem được trong Remotion Studio |
| 5 | Đoạn chuẩn: tinh chỉnh chuyển động, thêm tiếng; chủ dự án chấm theo bảng tiêu chí | Đoạn chuẩn được nhận, hoặc danh sách điểm còn dưới 4 |
| 6 | Tách ba cảnh mẫu từ đoạn chuẩn; chạy E2 và E3 | Bảng khung/giây, RAM, SSIM theo cảnh và `concurrency` |
| 7 | E4 | Kết quả nối; ước lượng lại thời gian dựng video 10 phút |
| 8 | E5: đọc đoạn lời 3 phút theo hai cách | Hai file giọng cho chủ dự án nghe mù |
| 9 | E6: đánh mốc tay, chạy hai cách căn chỉnh | Bảng sai số mốc từ |
| 10 | E7: cài lỗi vào đoạn chuẩn, dựng dải khung và clip, chạy bốn cách duyệt | Bảng 8 lỗi × 4 cách |
| 11 | E8 và E9 | Năm bản nhạc đã phối; sổ chi phí pha 1–5 |
| 12 | Viết báo cáo, cập nhật kế hoạch này, họp quyết định với chủ dự án | Báo cáo M0 và bốn quyết định bên dưới |

Chủ dự án cần tham gia năm lần, mỗi lần dưới 30 phút: xem bản phác cảnh cuối ngày 3, chấm đoạn chuẩn ngày 5, nghe mù giọng đọc sau ngày 8, nghe nhạc sau ngày 11, và họp quyết định ngày 12.

### Sản phẩm bàn giao

- `docs/m0-report.md`: bảng số đo của E1–E10, kèm cấu hình máy và phiên bản từng thành phần.
- `bench/`: ba cảnh mẫu, bộ 8 lỗi cài sẵn và lệnh `okol bench`. Bộ này giữ lại làm ca thử hồi quy cho M1 và M2.
- `Dockerfile` đã ghim phiên bản.
- Bốn bản ghi quyết định (ADR): tiêu chí tất định, đơn vị dựng, cách lấy mốc từ, cách đọc và giọng dự phòng.
- Kế hoạch này với mọi ước lượng đã thay bằng số đo.

### Bốn quyết định cuối M0

| Quyết định | Dựa trên | Lựa chọn |
| --- | --- | --- |
| Tiêu chí tất định | E1, E3 | Ngưỡng SSIM và danh sách hiệu ứng được phép; hoặc quay về trùng điểm ảnh như Vedee |
| Đơn vị dựng và `concurrency` | E2, E4 | Phân đoạn nối không nén lại; phân đoạn có nén lại; hoặc theo chương |
| Giọng và mốc từ | E5, E6 | Nhóm beat với căn chỉnh cưỡng bức; hoặc take theo chương với mốc Whisper |
| Phạm vi M2 | E7, E8, E9 | Ưu tiên số đo máy hay clip cho model; cách chia vai giữa nhạc mã và nhạc AI; mẫu sổ chi phí |

M0 qua khi cả bốn quyết định được ghi lại, kể cả khi một phép đo không đạt ngưỡng: kết quả xấu vẫn là kết quả, miễn là kế hoạch M1 đổi theo nó.

## Chi tiết mốc M1

M1 xây xương sống trong 4 tuần và kết thúc khi một video 3 phút 16:9 đi hết pipeline, trong đó sửa một beat chỉ làm lại một phân đoạn. Video đó là video okol đầu tiên: đoạn chuẩn của M0 làm 40 giây mở đầu, phần còn lại dựng từ các thành phần rút ra từ nó. M1 chứng minh hạ tầng, chưa chứng minh tác nhân làm được hình đẹp; phần hình sau 40 giây đầu do người và tác nhân lập trình dựng tay, nên sẽ kém đều hơn đoạn chuẩn.

Kế hoạch này giả định các phép đo M0 đạt ngưỡng. Nếu E4 hỏng thì đơn vị dựng đổi sang chương; nếu E6 hỏng thì mốc từ lấy từ Whisper. Cả hai chỉ đổi nhánh W3 và W4, không đổi lịch.

### Trong và ngoài phạm vi

| Trong M1 | Để sau |
| --- | --- |
| Hợp đồng dữ liệu bằng Zod cho mọi file của pipeline | Ngữ pháp cảnh L2, thư viện động từ (M2) |
| Hàng đợi, bộ nhớ đệm, file khoá, sổ chi phí | Tác nhân Sản xuất; M1 điều phối bằng lệnh `okol` (M3) |
| Giọng đọc, mốc từ, `timeline.json` | Animatic và bible đầy đủ; cổng 2 của M1 chỉ duyệt kịch bản (M2) |
| Dựng phân đoạn, nối, phối âm, phụ đề | Dải khung, clip thấp, số đo chuyển động (M2) |
| Pha chữ 1–5 bằng tác nhân, prompt đơn giản | Thiết kế cảnh, Hoạ sĩ, Animator bằng tác nhân (M2) |
| Ba cổng qua `okol approve` | Nhạc theo chương; M1 dùng một bản nhạc chọn từ E8 (M4) |
| Kiểm tra bố cục, tương phản, số liệu khớp dữ kiện | Provider thứ hai, cảnh L3, 3D |

### Sáu nhánh việc

| Nhánh | Làm gì | Xong khi |
| --- | --- | --- |
| W1 Hợp đồng dữ liệu | Schema Zod cho brief, góc kể, nghiên cứu, đối chiếu, kịch bản, đặc tả phân đoạn, timeline, file khoá, sổ chi phí; trình biên dịch sang tập con okol-strict, phong bì chung, bộ chuyển cho một provider và cho đường file | Mỗi schema có một ca đạt và một ca hỏng trong bộ thử |
| W2 Lõi chạy | Hàng đợi SQLite với năm loại tài nguyên; đồ thị phụ thuộc; vân tay và bộ nhớ đệm theo nội dung; file khoá; sổ chi phí; lệnh `okol` | Tắt máy giữa chừng rồi `okol run` thì chạy tiếp từ việc dở |
| W3 Giọng và mốc | Giao diện provider cho TTS; đọc theo nhóm beat; căn chỉnh; kiểm độ khớp; ghi `timeline.json` | Sửa lời một beat chỉ đọc lại nhóm chứa nó |
| W4 Bộ dựng | Kit: sân khấu 16:9, thời gian theo mốc lời, phụ đề, `data-box`; composition theo phân đoạn; dựng, lưu đệm, nối, phối âm | Đoạn chuẩn dựng lại trên kit cho hình khớp bản M0 theo ngưỡng SSIM |
| W5 Pha chữ | Tác nhân cho pha 1–5 với đầu ra theo schema; lưu bản chụp nguồn; cổng 1 và cổng 2 | Từ một từ khoá ra kịch bản 3 phút đã đối chiếu, không sửa tay file nào |
| W6 Kiểm tra và CI | Kiểm bố cục ở mọi mốc lời, tương phản, số trên màn hình khớp dữ kiện, âm lượng; thử dựng hai lần; một job CI trên Ubuntu | CI đỏ khi cài một lỗi bất kỳ trong bộ ca hỏng |

### Hai cấu trúc phải chốt trong tuần 1

Mọi thứ khác trỏ vào beat và phân đoạn, nên hai cấu trúc này được duyệt trước khi viết mã phụ thuộc vào chúng.

```json
{
  "beat": {
    "id": "c2.b07",
    "text": "phụ đề hiện trên màn hình",
    "say": "lời đọc khi khác phụ đề",
    "intent": "so-sanh",
    "energy": 3,
    "claimIds": ["k12"],
    "voiceGroup": "c2.g03"
  },
  "segment": {
    "id": "c2.s02",
    "beats": ["c2.b05", "c2.b06", "c2.b07"],
    "scenes": [{ "type": "...", "props": {}, "cues": [{ "at": "vài chữ", "do": "..." }] }],
    "assets": ["art/ly-ca-phe.svg"],
    "fingerprint": "sha256 của mọi thứ ở dưới"
  }
}
```

Vân tay của phân đoạn gồm năm thứ: đặc tả cảnh, nội dung tài sản, mốc lời của các beat nó phủ, các hằng số hình nó dùng, và phiên bản của đúng các thành phần nó import. Một thành phần đổi chỉ làm cũ những phân đoạn dùng nó; đây là chỗ sửa điểm H3 của Vedee. Một beat thuộc đúng một phân đoạn và một nhóm giọng; ranh giới phân đoạn luôn trùng ranh giới nhóm giọng.

### Lệnh `okol` của M1

| Lệnh | Làm gì |
| --- | --- |
| `okol init <id>` | Tạo dự án từ một từ khoá |
| `okol run <id>` | Chạy tới khi xong, một kiểm tra hỏng, hoặc một cổng chờ |
| `okol status <id>` | Pha nào xong, phân đoạn nào cũ, việc nào đang chạy |
| `okol approve <id> <cổng>` | Qua cổng; ghi vân tay của đúng thứ đã duyệt |
| `okol note <id> <thời điểm> "..."` | Ghi chú cổng 3 theo mốc thời gian; đánh dấu phân đoạn liên quan là cần làm lại |
| `okol check <id>` | Chạy mọi kiểm tra máy, không dựng |
| `okol ledger <id>` | In sổ chi phí theo pha, vai, model |
| `okol bench` | Bộ đo của M0, giữ làm hồi quy |

### Lịch 4 tuần

| Tuần | Việc | Chủ dự án thấy gì cuối tuần |
| --- | --- | --- |
| 1 | W1 toàn bộ; W2 phần hàng đợi, vân tay, bộ nhớ đệm, sổ chi phí | Duyệt cấu trúc beat và phân đoạn; `okol status` trên một dự án giả |
| 2 | W3; W4 phần kit và dựng một phân đoạn; chuyển đoạn chuẩn sang kit | Đoạn chuẩn dựng bằng `okol run`, có giọng và phụ đề |
| 3 | W5; W4 phần nối và phối âm; W6; chọn đề tài, chạy cổng 1 và cổng 2 thật | Góc kể để chọn; kịch bản 3 phút để duyệt |
| 4 | Dựng tay các phân đoạn còn lại từ thành phần của đoạn chuẩn; chạy trọn video; ba bài thử nghiệm thu bên dưới; báo cáo | Video 3 phút ở cổng 3 và sổ chi phí của nó |

Tuần 4 là tuần dễ trượt nhất, vì khoảng 140 giây hình phải dựng tay. Nếu thiếu thời gian, cắt video xuống 2 phút chứ không bỏ bài thử nào: mục tiêu của M1 là xương sống, không phải thời lượng.

### Điều kiện qua mốc

- [ ] Một video 16:9 dài khoảng 3 phút đi từ từ khoá tới cổng 3, qua đủ ba cổng bằng `okol approve`.
- [ ] **Thử sửa một beat.** Đổi lời một beat ở giữa video: chỉ một nhóm giọng đọc lại và một phân đoạn dựng lại; thời gian dưới 15% một lần dựng đầy đủ.
- [ ] **Thử tắt máy.** Ngắt tiến trình giữa lúc dựng: `okol run` chạy tiếp, không phân đoạn đã xong nào dựng lại.
- [ ] **Thử ghi chú cổng 3.** `okol note` tại một mốc thời gian đánh dấu đúng một phân đoạn; sau khi sửa, video mới chỉ khác ở phân đoạn đó.
- [ ] Hai lần dựng sạch đạt tiêu chí tất định đã chốt ở M0.
- [ ] Sổ chi phí có dòng ghi cho mọi lời gọi model và mọi việc máy; `okol ledger` cộng được theo pha.
- [ ] Không còn lỗi chặn nào từ kiểm tra bố cục, tương phản, số liệu và âm lượng trên video.
- [ ] Đoạn chuẩn vẫn đạt bảng tiêu chí chuyển động sau khi chuyển sang kit.

### Rủi ro riêng của M1

| Rủi ro | Dấu hiệu sớm | Xử lý |
| --- | --- | --- |
| Kit làm mất chất của đoạn chuẩn khi ép vào khuôn | Tuần 2: đoạn chuẩn trên kit chấm thấp hơn bản M0 | Kit nới theo đoạn chuẩn, không sửa đoạn chuẩn theo kit |
| Vân tay bỏ sót một phụ thuộc, clip cũ bị dùng lại sai | Thử sửa một beat cho hình không đổi | Bài thử đổi từng loại đầu vào và kiểm clip có đổi theo |
| Sửa lời làm lệch mốc của các beat sau trong cùng nhóm giọng | Phân đoạn kế bên cũng bị đánh dấu cũ | Giữ ranh giới phân đoạn trùng ranh giới nhóm giọng |
| Pha chữ cho kịch bản khó dựng thành hình | Tuần 3: nhiều beat không gán được ý đồ | Biên kịch phải điền `intent` cho từng beat; thiếu thì máy trả lại |

## Chi tiết mốc M2

M2 làm cho tác nhân dựng được hình động, trong 5 tuần, và kết thúc bằng hai phép thử: tác nhân dựng lại đoạn chuẩn từ lời và được chấm theo cùng bảng chín tiêu chí, và một video thứ hai dài 3–4 phút có toàn bộ phần hình do tác nhân làm. Đây là mốc rủi ro nhất của kế hoạch, vì đây là lần đầu chất lượng hình phụ thuộc vào tác nhân thay vì vào người dựng tay. Tôi tăng nó từ 4 lên 5 tuần so với bảng lộ trình ban đầu, vì sáu nhánh dưới đây không xếp vừa 4 tuần.

### Trong và ngoài phạm vi

| Trong M2 | Để sau |
| --- | --- |
| Thư viện động từ chuyển động rút từ đoạn chuẩn | Cảnh viết mã L3; Animator ở M2 chỉ chỉnh tham số (M4) |
| Ngữ pháp cảnh L2 và trình dịch sang Remotion | Tác nhân Sản xuất; M2 vẫn điều phối bằng lệnh `okol` (M3) |
| Bible và khung phong cách | Rà soát độc lập trên model khác (M3) |
| Tác nhân Đạo diễn, Thiết kế cảnh, Hoạ sĩ | Nhạc theo chương (M4) |
| Dải khung, clip thấp, số đo chuyển động và âm thanh | Bản đồ, 3D, nhân vật |
| Animatic và cổng 2 đầy đủ | Video dài hơn 4 phút |

### Sáu nhánh việc

| Nhánh | Làm gì | Xong khi |
| --- | --- | --- |
| V1 Động từ chuyển động | Rút khoảng tám động từ từ mã đoạn chuẩn (vào, ra, nhấn, nối, chạy theo đường, đếm, biến hình, máy quay đẩy); mỗi động từ nhận mức năng lượng 1–5, có schema tham số và thời lượng tối thiểu | Đoạn chuẩn viết lại chỉ bằng động từ mà điểm chấm không giảm |
| V2 Ngữ pháp cảnh L2 | Hợp đồng đồ thị cảnh; trình dịch sang thành phần Remotion; bộ kiểm cấu trúc | Một phân đoạn viết tay bằng đồ thị cảnh dựng đúng và qua kiểm bố cục |
| V3 Bible | Hợp đồng bible; 4–6 khung phong cách dựng bằng kit từ chính bible | Đổi bảng màu trong bible đổi mọi khung phong cách mà không sửa cảnh |
| V4 Tác nhân hình | Đạo diễn viết bible; Thiết kế cảnh viết đồ thị cảnh theo phân đoạn, song song; Hoạ sĩ vẽ SVG có bộ phận đặt tên | Từ kịch bản đã duyệt ra đủ đồ thị cảnh và tài sản, không sửa tay file nào |
| V5 Mắt và tai | Dải khung, clip 480p, số đo chuyển động, số đo âm thanh; hợp đồng nghiệm thu phân đoạn; vòng trả lại và thang hạ cấp | Bắt từ 6 trong 8 lỗi cài sẵn, không báo sai trên đoạn chuẩn |
| V6 Animatic và cổng 2 | Giọng nháp cả phim, khung phác mỗi beat, một phân đoạn mẫu hoàn chỉnh; gói cổng 2 | `okol approve` ở cổng 2 ghi vân tay của kịch bản, bible và animatic |

### Đồ thị cảnh

Đồ thị cảnh là thứ Thiết kế cảnh viết ra và là hợp đồng quan trọng nhất của M2; nó tuân theo tập con `okol-strict`.

```json
{
  "scene": "c2.s02.k1",
  "beats": ["c2.b05", "c2.b06"],
  "actors": [
    { "id": "ly", "kind": "art", "asset": "art/ly-ca-phe.svg", "zone": "trai", "depth": 2, "carry": "c2.s02.k2" },
    { "id": "so", "kind": "number", "value": 1913, "claimId": "k12", "zone": "phai", "depth": 3, "carry": null }
  ],
  "actions": [
    { "verb": "vao", "actor": "ly", "at": "ly cà phê", "energy": 2 },
    { "verb": "dem", "actor": "so", "at": "một chín một ba", "energy": 3 }
  ],
  "camera": { "verb": "day-vao", "target": "so", "at": "một chín một ba" }
}
```

Ba điểm thiết kế:

- **`zone` thay cho toạ độ.** Tác nhân chọn vùng trên lưới của sân khấu 16:9; mã tính vị trí và kích thước. Nhờ đó lỗi bố cục phần lớn không thể viết ra được, thay vì phải bắt sau.
- **`carry` tạo tính liên tục.** Một diễn viên khai `carry` sẽ ở lại và biến đổi sang cảnh sau thay vì biến mất. Đây là tiêu chí số 6 của bảng chấm và là khác biệt lớn nhất giữa animation và storyboard có chuyển cảnh.
- **Mọi hành động gắn vào lời.** `at` là vài chữ trong lời đọc; máy từ chối hành động có `at` không tìm thấy trong beat mà cảnh phủ.

Máy kiểm trước khi dựng: mỗi beat có ít nhất một hành động; không diễn viên nào thiếu hành động vào; số trên màn hình có `claimId`; động từ nằm trong danh sách bible cho phép; hai phân đoạn liền nhau không dùng cùng tổ hợp vùng và động từ chính.

### Bible chứa gì

| Phần | Nội dung | Ai dùng |
| --- | --- | --- |
| Diện mạo | Bảng màu, kiểu chữ, nét vẽ, nền, quy tắc vẽ cho Hoạ sĩ | Hoạ sĩ, kit |
| Ngôn ngữ chuyển động | Động từ ưu tiên và động từ cấm, chất chuyển động, cách chuyển phân đoạn | Thiết kế cảnh |
| Đường cong năng lượng | Mức 1–5 cho từng beat, lấy từ kịch bản và được Đạo diễn điều chỉnh | Thiết kế cảnh, Âm thanh |
| Đồ vật lặp lại | Hình xuất hiện nhiều lần trong phim, vẽ một lần | Hoạ sĩ, Thiết kế cảnh |
| Cảnh an toàn | Một cảnh mức L1 dùng khi phân đoạn bị hạ cấp | Thang xử lý |
| Tiêu chí nghiệm thu | Bảng chín tiêu chí cộng điểm riêng của video này | Đạo diễn khi chấm |

Khung phong cách được dựng bằng kit từ bible, không phải ảnh sinh bằng model. Thứ chủ dự án duyệt ở cổng 2 vì vậy đúng là thứ sẽ xuất hiện trong phim.

### Đạo diễn nhận gì khi chấm một phân đoạn

1. Dải khung: một ảnh ghép lấy ở từng mốc lời và giữa các mốc, mỗi khung ghi thời điểm và chữ đang đọc.
2. Bảng số đo do mã tính: vận tốc và độ giật của từng diễn viên, thời gian đứng yên dài nhất, thời gian chữ ở lại so với số từ, độ lệch giữa hình và mốc lời, số thứ chuyển động cùng lúc.
3. Clip 480p, nếu đường model đã dò có năng lực đọc video.
4. Đồ thị cảnh và phần bible liên quan.

Đạo diễn trả về điểm cho từng tiêu chí và danh sách lỗi; mỗi lỗi ghi cảnh, diễn viên, thời điểm và một ghi chú làm được ngay. Số đo đi trước ý kiến: lỗi mà mã đo được thì mã chặn, không chờ model nhìn ra.

### Lịch 5 tuần

| Tuần | Việc | Chủ dự án thấy gì cuối tuần |
| --- | --- | --- |
| 1 | V1; hợp đồng đồ thị cảnh của V2 | Đoạn chuẩn dựng lại chỉ bằng động từ, đặt cạnh bản gốc |
| 2 | V2: trình dịch và bộ kiểm; V3 | Một phân đoạn viết bằng đồ thị cảnh; khung phong cách đầu tiên |
| 3 | V4 | Tác nhân dựng lại đoạn chuẩn lần đầu; chấm điểm lần 1 |
| 4 | V5; sửa prompt và ngữ pháp theo kết quả chấm | Bảng 8 lỗi cài sẵn; đoạn chuẩn do tác nhân dựng lần 2 và điểm lần 2 |
| 5 | V6; chạy video thứ hai từ từ khoá tới cổng 3 | Gói cổng 2 có animatic, rồi video thứ hai hoàn chỉnh |

Nếu M2 trượt, thứ cắt đầu tiên là tác nhân Hoạ sĩ: dùng một bộ hình vẽ tay cho video thứ hai. Mắt và tai không cắt, vì thiếu chúng thì không đo được phần còn lại.

### Điều kiện qua mốc

- [ ] **Dựng lại đoạn chuẩn.** Tác nhân dựng từ lời, không xem mã bản gốc; chủ dự án chấm: mọi tiêu chí từ 3 điểm, trung bình từ 3,5 (mốc đề xuất; bản dựng tay đạt từ 4).
- [ ] **Video thứ hai.** Dài 3–4 phút, đề tài mới; toàn bộ đồ thị cảnh và tài sản do tác nhân làm, không sửa tay; không quá 15% phân đoạn bị hạ về cảnh an toàn.
- [ ] Cổng 2 của video thứ hai có kịch bản, animatic, khung phong cách và một phân đoạn mẫu.
- [ ] Mắt và tai bắt từ 6 trong 8 lỗi cài sẵn và không báo sai trên đoạn chuẩn dựng tay.
- [ ] Trong video thứ hai, không có hai phân đoạn liền nhau dùng cùng tổ hợp vùng và động từ chính.
- [ ] Sổ chi phí tách được theo vai, và cho ra chi phí cùng thời gian máy trên mỗi phút video.
- [ ] Mọi hợp đồng mới của M2 qua trình biên dịch `okol-strict`.

Nếu phép thử dựng lại đoạn chuẩn không đạt sau tuần 4, M2 dừng lại để sửa ngữ pháp và động từ trước khi làm video thứ hai. Một video dài hơn dựng trên ngữ pháp chưa đạt chỉ nhân lỗi lên.

### Rủi ro riêng của M2

| Rủi ro | Dấu hiệu sớm | Xử lý |
| --- | --- | --- |
| Ngữ pháp quá hẹp, không diễn đạt nổi đoạn chuẩn | Tuần 1–2: phải thêm ngoại lệ để viết lại đoạn chuẩn | Mở rộng ngữ pháp; không thêm lối thoát viết mã tự do ở M2 |
| Ngữ pháp quá rộng, tác nhân viết cảnh hợp lệ mà xấu | Tuần 3: đồ thị qua máy kiểm nhưng điểm dưới 3 | Chuyển lựa chọn từ tác nhân về bible: ít vùng hơn, ít động từ cho phép hơn |
| Hình SVG của Hoạ sĩ lệch phong cách giữa các lần vẽ | Tuần 3: bảng minh hoạ trông như của nhiều người vẽ | Quy tắc vẽ chặt trong bible; vẽ theo lô có hình mẫu; bộ hình vẽ tay làm đường lùi |
| Model xem clip không phân biệt được chuyển động tốt và xấu | Tuần 4: điểm của Đạo diễn không khớp điểm chủ dự án | Dựa vào số đo; chủ dự án chấm mẫu định kỳ để hiệu chỉnh tiêu chí |
| Điểm chấm chủ quan, khó so giữa hai lần | Hai lần chấm cùng một clip lệch nhau | Mỗi mức điểm có ví dụ cụ thể lấy từ bảng tham chiếu |

## Chi tiết mốc M3

M3 trao quyền điều phối cho tác nhân Sản xuất trong 4 tuần, và kết thúc khi một video 6–8 phút đi từ sau cổng 2 tới cổng 3 mà nhật ký không có lệnh nào do người gõ. Tới M3, mọi pha đã chạy ổn bằng tay qua hai video, nên việc còn lại là thay người gõ lệnh bằng tác nhân, không phải phát minh quy trình mới.

### Sản xuất được gọi khi nào

Mã vẫn chạy đồ thị pha. Sản xuất chỉ được gọi ở sáu điểm quyết định, nên nó không thể lập lại kế hoạch liên tục và mỗi lần gọi đều có lý do ghi được.

| Điểm quyết định | Sản xuất quyết |
| --- | --- |
| Sau mỗi cổng | Kế hoạch chạy: thứ tự chương, mức song song, đường model cho từng vai |
| Một việc hỏng kiểm máy sau lần trả lại đầu | Gửi lại với ghi chú khác, đổi vai model, hoặc chia nhỏ việc |
| Đạo diễn trả lại một phân đoạn lần hai | Đổi cách làm (L2 về L1), tách hoặc gộp cảnh, hoặc hạ về cảnh an toàn |
| Đường model hết hạn ngạch hoặc hàng đợi nghẽn | Chuyển đường, xếp lại thứ tự, hoặc chờ |
| Trước mỗi cổng | Viết báo cáo cổng từ nhật ký và sổ chi phí |
| Chủ dự án ghi chú ở cổng | Dịch ghi chú thành việc: phân đoạn nào, sửa hình hay sửa lời |

### Công cụ và quyền

Sản xuất chỉ tác động lên dự án qua công cụ, và quyền được kiểm trong mã của công cụ, không dựa vào lời dặn trong prompt.

| Công cụ | Cho phép |
| --- | --- |
| `status`, `read` | Xem trạng thái và đọc file đã qua schema; chỉ đọc |
| `enqueue`, `redo` | Xếp một pha hoặc một phân đoạn vào hàng đợi |
| `assign` | Chọn đường model cho một vai, trong bảng `okol doctor` đã dò |
| `set_level` | Đổi mức tự do của một phân đoạn hoặc hạ về cảnh an toàn |
| `resegment` | Tách hoặc gộp phân đoạn, giữ ranh giới nhóm giọng |
| `request_research` | Xin thêm dữ kiện cho một chương |
| `decide` | Ghi một quyết định vào nhật ký; bắt buộc trước mọi công cụ có tác động |
| `ask_owner` | Hỏi chủ dự án; chỉ ở cổng hoặc khi cầu dao ngắt |

Không có công cụ nào để qua cổng, sửa luật hay ngưỡng, sửa schema, sửa lời kịch bản đã duyệt, xoá file hay đăng video. Sản xuất cũng không đọc nội dung trang web thô: nó chỉ thấy dữ kiện đã qua hợp đồng, để một trang nguồn không chèn được chỉ dẫn vào tác nhân có quyền điều phối.

Mỗi quyết định là một bản ghi theo hợp đồng: điểm kích hoạt, các lựa chọn đã xét, lựa chọn, lý do, và chi phí dự tính. Báo cáo cổng 3 được dựng từ các bản ghi này.

### Cầu dao thay cho hạn mức

Bạn đã chọn không đặt hạn mức chi phí, nên thứ chặn một lần chạy hỏng không phải là ngân sách mà là bốn cầu dao. Cầu dao ngắt thì lần chạy tạm dừng và hỏi chủ dự án; nó không huỷ gì. Các ngưỡng là đề xuất, chỉnh theo sổ chi phí của M1 và M2.

| Cầu dao | Ngắt khi |
| --- | --- |
| Lặp | Cùng một lỗi trên cùng một việc xuất hiện 3 lần |
| Đứng | 10 việc liên tiếp không làm thêm phân đoạn nào đạt |
| Hạ cấp | Hơn 15% phân đoạn đã về cảnh an toàn |
| Vượt xa | Thời gian máy hoặc token vượt 3 lần mức của video trước tính theo phút thành phẩm |

Cầu dao "Hạ cấp" quan trọng nhất: thiếu nó, Sản xuất có thể đưa mọi phân đoạn khó về cảnh an toàn và vẫn tới được cổng 3 với một video tẻ.

### Năm nhánh việc

| Nhánh | Làm gì | Xong khi |
| --- | --- | --- |
| A1 Công cụ và cầu dao | Tám công cụ có kiểm quyền; bốn cầu dao; hợp đồng quyết định | Mọi lời gọi ngoài quyền bị công cụ từ chối trong bộ thử |
| A2 Tác nhân Sản xuất | Vòng tác nhân bằng Claude Agent SDK; prompt cho sáu điểm quyết định; chế độ bóng | Ở chế độ bóng, đề xuất của Sản xuất trùng quyết định của người từ 80% |
| A3 Rà soát độc lập | Bộ chuyển provider thứ hai; vai Rà soát đọc cả phim về luật L-003, tính liền mạch, nhịp | Rà soát chạy trên model khác người làm và bắt được lỗi L-003 cài sẵn |
| A4 Gói cổng và ghi chú | Báo cáo cổng dạng một trang HTML; `okol inbox` liệt kê việc chờ chủ dự án; dịch ghi chú thành việc | Một ghi chú theo mốc thời gian dẫn tới đúng một phân đoạn được làm lại, không cần người dịch |
| A5 Chạy thử có cài lỗi | Bốn tình huống: phân đoạn luôn hỏng, hết hạn ngạch, model từ chối, tài sản hỏng | Cả bốn được xử lý đúng thang, không tình huống nào lặp vô hạn |

Chế độ bóng là cách chuyển giao an toàn: ở tuần 2, Sản xuất chỉ đề xuất, người vẫn quyết, và hai bên được so với nhau trên các tình huống thật của video thứ hai. Chỉ khi tỷ lệ trùng đủ cao thì Sản xuất mới được tự quyết.

### Lịch 4 tuần

| Tuần | Việc | Chủ dự án thấy gì cuối tuần |
| --- | --- | --- |
| 1 | A1 | Danh sách công cụ, quyền và ngưỡng cầu dao để duyệt |
| 2 | A2 ở chế độ bóng, chạy lại trên dự án video thứ hai | Bảng so quyết định của Sản xuất với của người |
| 3 | A3, A4; Sản xuất tự quyết trên một video 3 phút | Báo cáo cổng 3 đầu tiên do Sản xuất viết |
| 4 | A5; video 6–8 phút chạy tự chủ | Video thứ ba ở cổng 3, kèm nhật ký quyết định và sổ chi phí |

### Điều kiện qua mốc

- [ ] Một video 6–8 phút đi từ sau cổng 2 tới cổng 3; nhật ký không có lệnh nào do người gõ trong khoảng đó.
- [ ] Bốn tình huống cài lỗi đều kết thúc bằng xử lý đúng thang hoặc cầu dao ngắt, không lặp vô hạn.
- [ ] Không hành động ngoài quyền nào thành công, kể cả khi prompt thử yêu cầu Sản xuất qua cổng hoặc sửa ngưỡng.
- [ ] Mọi quyết định có bản ghi kèm lý do; đọc báo cáo cổng 3 là biết vì sao từng phân đoạn bị hạ cấp.
- [ ] Rà soát chạy trên model khác người làm.
- [ ] Ghi chú cổng 3 của chủ dự án được làm lại đúng phân đoạn mà không cần người can thiệp.
- [ ] Điều khoản của provider về chạy tự động bằng gói subscription đã được đọc; nếu không cho phép, lần chạy không người giám sát dùng đường API.

### Rủi ro riêng của M3

| Rủi ro | Dấu hiệu sớm | Xử lý |
| --- | --- | --- |
| Sản xuất che lỗi bằng hạ cấp | Tỷ lệ cảnh an toàn tăng so với video thứ hai | Cầu dao "Hạ cấp"; báo cáo cổng 3 nêu tỷ lệ này ở dòng đầu |
| Quyết định đúng hình thức nhưng lý do sáo rỗng | Bản ghi không nêu số đo hay lỗi cụ thể | Hợp đồng quyết định bắt buộc trỏ tới mã lỗi hoặc số đo đã kích hoạt |
| Hai provider cho đầu ra lệch hợp đồng | Trạng thái `invalid` tăng trên đường mới | Bài thử hợp đồng của `okol doctor` chạy trên đường mới trước khi dùng |
| Chạy không người trông treo giữa chừng | Không có việc mới trong hàng đợi mà chưa tới cổng | Cầu dao "Đứng"; `okol inbox` hiện lý do dừng |

## Chi tiết mốc M4

M4 đưa okol lên long-form trong 4 tuần và kết thúc khi một video 15 phút qua cổng 3 với không quá 10% phân đoạn phải hạ cấp. Ở độ dài này có ba thứ mới phải đúng mà video ngắn bỏ qua được: nhịp cả phim, nhạc không lặp, và hình không lặp qua khoảng 25–35 phân đoạn.

### Sáu nhánh việc

| Nhánh | Làm gì | Xong khi |
| --- | --- | --- |
| L1 Bộ đề chuẩn | 5–8 đề tài cố định cộng đoạn chuẩn; một lệnh chạy lại các pha đã chọn và so điểm, số đo, chi phí trước và sau một thay đổi | Bộ đề phát hiện được một thay đổi prompt xấu cài sẵn |
| L2 Quy mô theo chương | Nghiên cứu và thiết kế cảnh tách theo chương; mỗi tác nhân chỉ nhận bible, tóm tắt các chương khác và chương của mình; kiểm giọng ổn định qua cả phim | Không lời gọi nào bị cắt vì quá dài trên video 15 phút |
| L3 Nhịp phim | Móc giữ người xem đầu mỗi chương; điểm đổi nhịp định kỳ; kiểm đường cong năng lượng; kiểm lặp hình trên cả phim; mốc chương khi xuất | Rà soát chỉ ra được đoạn trầm cài sẵn dài hơn 90 giây |
| L4 Nhạc theo chương | Chủ đề và biến tấu bằng mã để giữ nhất quán; model AI sinh chất liệu và không khí; chuyển tiếp ở ranh giới chương; theo đường cong năng lượng | Chủ dự án nghe trọn 15 phút mà không chỉ ra chỗ lặp hay chỗ nối |
| L5 Cảnh viết mã L3 | Animator viết TSX chỉ import từ kit; lint chặn đồng hồ, ngẫu nhiên không seed, mạng và file; tối đa một cảnh mỗi chương | Một cảnh L3 qua mọi kiểm tra và được chấm cao hơn phương án L2 của cùng beat |
| L6 Phản hồi sau đăng | Nhập file retention xuất từ nền tảng; gắn vào phân đoạn và beat; báo cáo điểm rơi | Một video đã đăng có báo cáo chỉ ra ba phân đoạn mất người xem nhiều nhất |

L1 đi trước vì năm nhánh còn lại đều đổi prompt hoặc hợp đồng; không có bộ đề thì không biết một thay đổi giúp hay hại. Đây là điểm H5 của phần đánh giá Vedee. L6 phụ thuộc vào việc đã có video được đăng; nếu chưa có, nhánh này dừng ở việc nhập và gắn dữ liệu mẫu.

### Lịch 4 tuần

| Tuần | Việc | Chủ dự án thấy gì cuối tuần |
| --- | --- | --- |
| 1 | L1; L2 | Kết quả bộ đề chuẩn lần đầu; cổng 1 của video 15 phút |
| 2 | L3; L4 | Cổng 2: kịch bản, animatic 15 phút, nhạc mẫu của hai chương |
| 3 | L5; chạy sản xuất tự chủ video 15 phút | Tiến độ qua `okol inbox`; cảnh L3 đầu tiên |
| 4 | Cổng 3 và vòng ghi chú; L6; báo cáo tổng kết | Video 15 phút hoàn chỉnh; sổ chi phí theo phút thành phẩm qua bốn video |

### Điều kiện qua mốc

- [ ] Một video 15 phút qua cổng 3 với không quá 10% phân đoạn ở cảnh an toàn.
- [ ] Một ghi chú cổng 3 được làm lại và ghép xong mà không dựng lại phân đoạn nào khác.
- [ ] Trên cả phim không có đoạn nào dài hơn 90 giây ở cùng một mức năng lượng, và không tổ hợp vùng với động từ chính nào chiếm quá 15% số phân đoạn (mốc đề xuất).
- [ ] Chủ dự án chấm ba phân đoạn lấy ngẫu nhiên theo bảng chín tiêu chí: không tiêu chí nào dưới 3.
- [ ] Nhạc qua bài nghe của chủ dự án và giữ khoảng cách 12 dB dưới giọng trên cả phim.
- [ ] Bộ đề chuẩn chạy bằng một lệnh và đã được dùng để chấp nhận hoặc từ chối ít nhất một thay đổi prompt.
- [ ] Sổ chi phí cho ra chi phí và thời gian máy trên mỗi phút thành phẩm của cả bốn video, để thấy xu hướng khi video dài ra.

### Rủi ro riêng của M4

| Rủi ro | Dấu hiệu sớm | Xử lý |
| --- | --- | --- |
| Hình lặp thấy rõ sau phút thứ 5 | Kiểm lặp cả phim báo vượt ngưỡng ở animatic | Thêm động từ và vùng vào thư viện trước khi sản xuất; không nới ngưỡng |
| Nhạc AI lệch tông giữa các chương | Bài nghe chỉ ra chỗ nối | Giảm vai nhạc AI xuống lớp nền; chủ đề bằng mã giữ vai chính |
| Cảnh L3 đẹp nhưng dựng chậm hoặc lệch giữa hai lần dựng | Thử dựng hai lần hỏng trên cảnh L3 | Cảnh L3 phải qua cùng ngưỡng SSIM; hỏng thì về L2 |
| Giọng đọc đổi chất qua 15 phút | Số đo giọng lệch giữa nhóm đầu và nhóm cuối | Đọc lại nhóm lệch; cố định mẫu giọng tham chiếu cho mọi nhóm |
| Bộ đề chuẩn tốn nhiều thời gian máy nên ít được chạy | Một lần chạy dài hơn một đêm | Chỉ chạy các pha bị ảnh hưởng bởi thay đổi; dựng 480p cho bộ đề |

### Sau M4

Những việc cố ý để ngoài năm mốc, xếp theo thứ tự tôi nghĩ nên xét: bản đồ Việt Nam trong core cùng luật chủ quyền; bản cắt 9:16 từ video dài; dựng phân đoạn trên nhiều máy; cảnh 3D khi có GPU; nhiều kênh với bible riêng.

## Rủi ro và quyết định

Rủi ro lớn nhất là chất lượng cảnh do tác nhân ghép và viết không đều; ba mức tự do và thang hạ cấp là cách giới hạn thiệt hại, nhưng chỉ video thật ở M2 mới cho biết mức độ.

| Rủi ro | Khi nào lộ ra | Cách giảm |
| --- | --- | --- |
| Cảnh L2 và L3 trông vụng hoặc lỗi bố cục nhiều | M2 | Bắt đầu với ít động từ, mở rộng dần; giữ L1 làm đường lùi |
| Model xem video không đủ tinh để chấm chuyển động | M2 | Dựa vào số đo chuyển động trước, ý kiến model sau |
| Giọng TTS mệt tai hoặc lệch giọng qua 15 phút | M0, M4 | Đọc theo nhóm beat, kiểm độ ổn định giữa các take, có giọng dự phòng |
| Thời gian dựng vượt ước lượng | M0 | Hạn chế nhoè, dựng 480p để duyệt, Lambda cho bản cuối |
| Chi phí model tăng theo số chương | M3 | Ghi sổ theo pha và theo chương, lưu đệm bible, model nhỏ cho kiểm hàng loạt |
| Nới tất định sang SSIM che mất lỗi dựng chập chờ | M1 | So nhiều khung mẫu mỗi phân đoạn; hỏng là chặn |

Chủ dự án đã quyết (30/11/2026):

- Khổ hình và thời lượng: 16:9, 3–8 phút và 8–20 phút.
- Cổng 2 kèm animatic và khung phong cách.
- okol là repo mới; mang sang từ Vedee file khoá, kiểm tra bố cục, luật và bản đồ.
- Không đặt hạn mức chi phí và thời gian; ghi sổ đầy đủ token, thời gian máy và số lần thử cho mọi việc.
- Nhạc: tổng hợp bằng mã kết hợp model AI sinh nhạc.
- Không có nhân vật dẫn chuyện; không đầu tư rig.
- Giấy phép Remotion: dùng cá nhân, không cần giấy phép công ty.

## Nguồn

- Tài liệu "Kiến trúc Vedee và pipeline dựng video" bạn đính kèm (commit `4aa47f0`, 30/11/2026).
- Remotion: [ý tưởng cốt lõi](https://www.remotion.dev/docs/idea), [API](https://www.remotion.dev/docs/api), [GSAP](https://www.remotion.dev/docs/gsap), [thành phần](https://www.remotion.dev/docs/components), [timing](https://www.remotion.dev/docs/timing), [composing](https://www.remotion.dev/docs/composing). Trang [animating-properties](https://www.remotion.dev/docs/animating-properties) tôi chưa mở; phần `spring()` và `interpolate()` viết từ hiểu biết sẵn có.
