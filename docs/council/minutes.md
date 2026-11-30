# Biên bản hội đồng cố vấn

## Thành phần và cách làm việc

Hội đồng gồm năm tác nhân AI, mỗi tác nhân một vai, làm việc qua hai vòng vào ngày 30/11/2026. Cả năm đọc toàn bộ bản thảo kế hoạch okol (khoảng 92 KB) và phản biện trên giấy; không ai chạy thử mã hay đo gì.

| Cố vấn | Phạm vi |
| --- | --- |
| Kiến trúc sư hệ thống | Pipeline dữ liệu, hợp đồng, hàng đợi, bộ nhớ đệm, file khoá, khả năng chạy tiếp |
| Đạo diễn animation | Ngôn ngữ chuyển động, ngữ pháp cảnh, tiêu chí chất lượng, quy trình tiền kỳ |
| Kỹ sư Remotion và media | Dựng hình, FFmpeg, tất định, giọng đọc, mốc lời, phối âm, nhạc |
| Kỹ sư hệ thống tác nhân AI | Đội xây dựng, phân vai, hợp đồng lời gọi, quyền, điều phối |
| Quản lý dự án kiêm người phản biện | Khả thi, phạm vi, thứ tự, mâu thuẫn nội bộ |

Vòng 1: mỗi cố vấn phản biện độc lập, không thấy bài của nhau. Vòng 2: mỗi người đọc bốn bài còn lại, trả lời câu hỏi gửi cho mình, nêu lập trường về tám điểm tranh luận và nói rõ điều mình rút lại. Người tổng hợp (Claude, trong phiên làm việc với chủ dự án) chọn tám điểm tranh luận, quyết các điểm còn bất đồng và viết hai tài liệu chính thức.

## Phát hiện chính của vòng 1

Năm cố vấn độc lập cùng chỉ ra ba lỗi: bản thảo xây hạ tầng trước nhu cầu, các ngưỡng phần trăm bất khả về số học, và lịch viết cho một người chứ không cho đội tác nhân.

| Cố vấn | Phát hiện nặng nhất | Phát hiện khác |
| --- | --- | --- |
| Kiến trúc sư | Vân tay phân đoạn chưa đủ đặc tả: đưa cả bible vào, để tác nhân viết trường vân tay, không nói mốc lời tuyệt đối hay tương đối | Đồ thị pha không tuyến tính (phân đoạn mẫu ở cổng 2 cần các pha sau cổng 2); ba kho trạng thái không kho nào là nguồn sự thật; hợp đồng "chốt tuần 1" sẽ vỡ khi đồ thị cảnh ra đời; mốc `at` bằng "vài chữ" không tất định |
| Đạo diễn | Ngữ pháp cảnh chỉ có "một diễn viên, một động từ, một mốc" nên vẫn ra slide có chuyển động; thiếu quan hệ, trạng thái, biến đổi | Không có tầng ý tưởng hình; bố cục tĩnh, không có tiêu điểm theo thời gian; chữ trên màn hình chưa được thiết kế; bảng chín tiêu chí trộn thứ đo được với thứ cần phán đoán; một đoạn chuẩn duy nhất dễ bị khớp đề |
| Kỹ sư Remotion | Điều kiện nối không nén lại nêu sai; vân tay thiếu bộ dựng và tham số nén | Chưa có quy tắc đổi thời gian sang khung; thiếu ánh xạ giữa lời đọc và chữ hiện; clip 480p là dựng hai lần và giấu lỗi giật; SSIM trung bình che lỗi cục bộ; phối âm và nhạc AI lạc quan; nhiều API chưa thử nằm trên đường găng |
| Kỹ sư tác nhân | Chưa có tầng đội xây dựng; điểm cần người nằm lẫn trên đường găng | Nhiều điều kiện "xong khi" máy không kiểm được; phong bì thiếu khoá lũy đẳng, phiên bản prompt, lưu vết; quyền của Sản xuất chưa kín; mười một vai nhiều hơn việc thật; một máy mục tiêu cho nhiều Builder |
| Người phản biện | "Dựng tay" không còn nghĩa khi đội là tác nhân: đoạn chuẩn chính là cảnh viết mã, thứ bản thảo để tới mốc cuối | Mười hai mâu thuẫn nội bộ, trong đó ngưỡng 15% bất khả và đoạn chuẩn đi trước kịch bản; chủ dự án là thước đo duy nhất và không có trần vòng; Reviewer của đội xây dựng cũng mù chuyển động; mốc M2 gộp ba phát minh |

## Tám điểm tranh luận

Sau vòng 2, bảy trong tám điểm đạt đồng thuận cả năm người; điểm còn lại và bốn chi tiết nhỏ do người tổng hợp quyết.

| # | Lập trường ban đầu | Diễn biến ở vòng 2 | Kết luận |
| --- | --- | --- | --- |
| T1 | Kiến trúc sư và kỹ sư Remotion: cắt cứng. Đạo diễn: cần nối hình qua ranh giới. Kiến trúc sư hỏi có nên dựng theo chương | Đạo diễn xác nhận không cần chuyển động vượt ranh giới, chỉ cần tư thế tĩnh chung. Kỹ sư Remotion xác nhận tư thế tĩnh không ảnh hưởng nối | Cắt cứng cộng `handoff` tĩnh, vào vân tay cả hai phía |
| T2 | Đạo diễn: thiết kế ngữ pháp đầy đủ trước. Người phản biện: viết mã trước | Đạo diễn rút đề xuất, với điều kiện mã viết theo kỷ luật bảng phác. Kiến trúc sư rút ý "chỉ hiện thực mẫu trước" | Mã trước, ngữ pháp ở K3; các cấu trúc của đạo diễn là giả thuyết |
| T3 | Người phản biện đề xuất K0–K6 | Bốn người kia đồng ý, kèm điều kiện: hợp đồng đóng băng trong K0, phép thử nối ở K0, dải khung và số đo tối thiểu ở K0 | K0–K6 |
| T4 | Bốn người cùng nêu lỗi xây trước nhu cầu | Thống nhất danh sách giữ và hoãn | Xem phần "Hoãn hoặc bỏ" ở tab Thiết kế |
| T5 | Kỹ sư Remotion: hash và SSIM theo ô. Người phản biện: số đo `data-box` | Hai bên nhận ra đang trả lời hai câu hỏi khác nhau | Ba phép cho ba câu hỏi |
| T6 | Đạo diễn đề xuất tách máy và người, so cặp, đoạn giữ kín | Người phản biện thêm trần vòng; kỹ sư tác nhân yêu cầu đoạn giữ kín nằm ngoài tầm đọc của Builder | Như phần "Chấm chất lượng" |
| T7 | Kỹ sư tác nhân đề xuất mô hình ba vai | Đồng ý, trừ một điểm bên dưới | Như bản kế hoạch |
| T8 | Kiến trúc sư và người phản biện độc lập tìm ra ngưỡng 15% bất khả | Thống nhất viết lại | Như bảng ngưỡng ở bản kế hoạch |

Năm chỗ người tổng hợp phải quyết vì hội đồng không thống nhất hoặc không đủ thông tin:

- **Ai viết hợp đồng lõi.** Kiến trúc sư muốn Orchestrator viết; kỹ sư tác nhân muốn Orchestrator không viết mã. Quyết: một Builder viết, Reviewer duyệt, rồi đóng băng. Lý do: giữ nguyên tắc người làm không tự duyệt cho chính thứ quan trọng nhất.
- **Phiên bản prompt có nằm trong khoá lời gọi không.** Hai cố vấn đổi ý theo hai hướng ngược nhau ở vòng 2. Quyết: không; đổi prompt không làm cũ đầu ra đã đóng băng, muốn sinh lại thì dùng lệnh làm lại.
- **Đường file cho provider.** Ba cố vấn chỉ giữ nếu provider đầu là CLI subscription, và nói không chắc. Quyết: `okol doctor` ở K0 trả lời; bộ chuyển có một giao diện, hiện thực theo đường dò được.
- **Animatic.** Người phản biện muốn cắt animatic riêng; chủ dự án đã quyết cổng 2 có animatic. Quyết: giữ, nhưng sinh từ bảng phác mức xám cùng giọng nháp, không phải một sản phẩm làm riêng.
- **`okol doctor`.** Hai cố vấn muốn hoãn cả cơ chế dò provider; chủ dự án đã yêu cầu nó có ở mốc đầu. Quyết: giữ phần dò và gọi thử cho một provider ở K0; hoãn phần tự chuyển đường tới K5.

## Những điều chưa kiểm chứng

Chín nhận định dưới đây được chính các cố vấn ghi là không chắc; thiết kế dựa vào chúng nên mỗi điều có một chỗ kiểm trong kế hoạch.

| Nhận định | Ai nêu | Kiểm ở đâu |
| --- | --- | --- |
| Khung B và edit list của MP4 có thể làm lệch thời điểm khi nối không nén lại | Kỹ sư Remotion | WP-K0-08 |
| `@remotion/gsap`, nhoè chuyển động trong canvas và các API mới chạy được trên Chrome đã ghim và cho khung tất định | Kỹ sư Remotion, kiến trúc sư | WP-K0-03 |
| Hash khung dựng trong container của Builder trùng với máy mục tiêu khi cùng ảnh Docker | Kỹ sư Remotion | WP-K0-09 |
| Remotion ghim chặt phiên bản Zod, nên hợp đồng phải theo đúng phiên bản đó | Kỹ sư Remotion | WP-K0-02 |
| Model căn chỉnh tiếng Việt có thể có giấy phép phi thương mại | Kỹ sư Remotion | Trước khi bỏ hoãn căn chỉnh cưỡng bức |
| Giấy phép các plugin GSAP | Kỹ sư Remotion | WP-K0-03 |
| Claude nhận ảnh nhưng không nhận video hay âm thanh | Kỹ sư tác nhân | WP-K0-07 |
| Đồ thị cảnh nhiều tham chiếu chéo sẽ làm tăng tỷ lệ phản hồi sai schema | Kỹ sư tác nhân | K3 và K4 |
| Nhạc AI sinh trên CPU rất chậm và không giữ tempo, tông | Kỹ sư Remotion | K6 |

Hai giới hạn của chính hội đồng: năm cố vấn cùng là một dòng model nên có thể chung điểm mù, và không ai trong hội đồng xem được một video animation nào. Phán đoán về chất lượng hình của đạo diễn là suy luận từ đặc tả, và chỉ được kiểm khi chủ dự án so cặp đoạn chuẩn ở cuối K1.

Bài gốc của hai vòng (mười file) hiện nằm trong thư mục tạm của phiên làm việc và sẽ mất khi phiên kết thúc, trừ khi chủ dự án yêu cầu lưu lại.
