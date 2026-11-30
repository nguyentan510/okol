# okol — Thiết kế chính thức

Nov 30, 2026 · @Dev

## Quyết nghị của hội đồng

Hội đồng năm cố vấn giữ hướng đi của bản thảo nhưng đổi thứ tự làm: dựng animation thật bằng mã trước, rút ngữ pháp cảnh từ mã đã chạy sau, và cắt phần hạ tầng xây trước nhu cầu. Tài liệu này thay bản thảo ở mọi chỗ hai bên khác nhau; kế hoạch thực thi nằm ở tài liệu riêng "okol — Kế hoạch thực thi chính thức".

Cả năm cố vấn là tác nhân AI đọc bản thảo và phản biện trên giấy. Không ai chạy thử mã hay đo gì, nên mọi nhận định kỹ thuật ghi "cần kiểm chứng" vẫn phải qua phép thử ở mốc K0.

| # | Điểm tranh luận | Kết luận | Mức đồng thuận |
| --- | --- | --- | --- |
| T1 | Đơn vị dựng và tính liên tục | Phân đoạn cắt cứng là đơn vị dựng. Tính liên tục qua ranh giới đạt bằng `handoff`: hai phân đoạn kề nhau cùng khai một tư thế tĩnh cho khung cuối và khung đầu. Không dựng theo chương. | 5/5 |
| T2 | Thứ tự phát minh | Viết cảnh bằng mã TSX trước, theo kỷ luật bảng phác; ngữ pháp cảnh rút từ mã đã chạy ở mốc K3. Hợp đồng dành chỗ `scene.kind` ngay từ đầu. | 5/5; đạo diễn rút đề xuất thiết kế ngữ pháp trọn bộ trước |
| T3 | Cấu trúc mốc | Bảy mốc K0–K6 thay M0–M4; mỗi mốc thử một tiền đề và có điều kiện thoát máy kiểm được. | 5/5 |
| T4 | Hạ tầng giai đoạn đầu | Giữ: Zod, một provider, phong bì có lưu vết, sổ JSONL, tạo tác và file khoá là nguồn sự thật, hàng đợi tuần tự có một khoá máy. Hoãn: tập con bốn provider, tự chuyển đường, năm loại tài nguyên, căn chỉnh cưỡng bức. | 5/5 |
| T5 | Kiểm tất định | Ba phép cho ba câu hỏi: hash PNG, SSIM theo ô lưới, số đo `data-box`. | 5/5 |
| T6 | Chấm chất lượng | Tách dòng máy đo và dòng người chấm; người chấm bằng so cặp với clip neo, có trần số vòng; có đoạn chuẩn thứ hai giữ kín. | 5/5 |
| T7 | Đội xây dựng | Orchestrator không viết mã; Builder làm gói việc trong thư mục mình sở hữu; Reviewer kiểm bằng ngữ cảnh mới. Hợp đồng lõi do một Builder viết, Reviewer duyệt rồi đóng băng. | 4/5; kiến trúc sư muốn Orchestrator viết hợp đồng lõi |
| T8 | Ngưỡng | Các ngưỡng phần trăm bất khả đổi thành phép đếm; 40 ms đổi thành khung; ngưỡng nằm trong một file do chủ dự án giữ. | 5/5 |

Ba thay đổi lớn nhất so với bản thảo:

- **"Dựng tay" không còn nghĩa khi đội là tác nhân.** Đoạn chuẩn và video đầu tiên đều do Builder viết TSX, tức chính là "cảnh viết mã" mà bản thảo đẩy xuống mốc cuối. Thứ tự vì vậy đảo lại: mã trước, ngữ pháp sau.
- **Lịch 19 tuần bị rút.** Nó tính cho một người làm cùng tác nhân lập trình. Kế hoạch mới là đồ thị gói việc với điểm chờ người; hội đồng không ước lượng tốc độ của đội tác nhân trước khi đo các gói đầu.
- **Thiết kế cảnh của bản thảo vẫn ra "slide có chuyển động tốt hơn".** Đồ thị cảnh cũ chỉ có một diễn viên, một động từ, một mốc; thiếu quan hệ, trạng thái, tiêu điểm theo thời gian và tầng ý tưởng hình. Phần "Mô hình cảnh" bên dưới bổ sung các thứ này.

## Kiến trúc

Tạo tác trên đĩa cùng file khoá là nguồn sự thật duy nhất; mọi thứ khác (hàng đợi, bộ nhớ đệm, báo cáo) dựng lại được từ chúng.

### Nguồn sự thật và khả năng chạy tiếp

| Thứ | Vai trò | Quy tắc |
| --- | --- | --- |
| Tạo tác (file dữ liệu của dự án video) | Sự thật | Ghi dạng chuẩn hoá; ghi ra file tạm rồi đổi tên nguyên tử |
| File khoá | Sự thật | Chỉ mã ghi; chứa vân tay từng tạo tác và tập vân tay đã duyệt ở từng cổng |
| Sổ chi phí, nhật ký quyết định | Sự thật | JSONL chỉ ghi thêm |
| Hàng đợi | Dẫn xuất | Tuần tự, có trạng thái; việc `running` khi khởi động lại trở về `pending`. SQLite chỉ thêm khi cần chạy song song |
| Bộ nhớ đệm | Dẫn xuất | Xoá được bất cứ lúc nào |

Mọi việc đều lũy đẳng: chạy lại một việc đã xong không đổi kết quả. Phản hồi của model được lưu trước khi việc được đánh dấu xong.

### Đồ thị tạo tác và cổng

- Đồ thị phụ thuộc vẽ ở mức tạo tác; "pha" chỉ là nhãn để đọc. Nhờ vậy một phân đoạn mẫu dựng được trước cổng 2 mà không mâu thuẫn thứ tự pha.
- Một cổng là một tập vân tay đã duyệt. Tạo tác nào lệch khỏi vân tay đã duyệt thì cổng mở lại cho riêng phần chênh.
- Sửa lời kịch bản luôn quay về cổng 2 cho các beat bị sửa. Tác nhân điều phối không được tự quyết việc này.

### Vân tay phân đoạn

Mã tính vân tay và chỉ ghi vào file khoá; tác nhân không bao giờ viết trường này. Vân tay gồm:

1. Đặc tả cảnh đã phân giải: mọi mốc `at` đã đổi thành `{beat, chỉ số từ}` rồi thành số khung.
2. Nội dung tài sản nó dùng.
3. Mốc lời tính bằng khung từ đầu phân đoạn, không phải từ đầu phim.
4. Hash của bao đóng import: đúng các file mã mà phân đoạn này kéo vào.
5. Các token hình đã phân giải từ bible, không phải cả bible.
6. Tư thế `handoff` chung với phân đoạn kề.

Khoá bộ nhớ đệm của clip là vân tay trên cộng hồ sơ dựng (`EncodeProfile`) và digest của ảnh Docker. Đổi ảnh Docker hoặc hồ sơ dựng làm cũ mọi clip, nên hai thứ này chỉ đổi qua một gói việc tuần tự riêng.

### Quy tắc khung

- `timeline.json` ghi số khung nguyên ở 30 khung/giây, không ghi giây.
- Âm thanh 48 kHz, tức 1.600 mẫu mỗi khung. Mỗi take giọng được đệm lặng tới bội nguyên của khung.
- Nhờ hai quy tắc trên, sửa một beat không làm lệch mốc của phân đoạn sau; nó chỉ đổi thời lượng của phân đoạn chứa nó.
- Thời lượng đổi thì nhạc, file phụ đề và mốc chương cũng cũ theo; phối âm nằm trong đồ thị phụ thuộc.

### Nối phân đoạn

Nối không nén lại chỉ an toàn khi mọi clip chung một `EncodeProfile` (codec, profile, định dạng điểm ảnh, tham số nén, không gian màu, tốc độ khung, không có track tiếng) và có số khung nguyên. Phép kiểm là `framemd5` của bản nối phải bằng `framemd5` các clip ghép lại, lệch 0 khung. Khung B và edit list của MP4 có thể làm lệch thời điểm khi nối (cần kiểm chứng ở K0); đường lùi là tắt khung B. Hình dựng không tiếng, tiếng phối một lần cho cả phim rồi ghép vào.

### Ba phép kiểm tất định

| Câu hỏi | Phép kiểm |
| --- | --- |
| Cùng mã dựng hai lần, cảnh thường | Hash PNG từng khung phải trùng, kể cả khi đổi `concurrency` từ 1 sang 3 |
| Cùng mã dựng hai lần, cảnh có 3D hoặc nhoè | SSIM nhỏ nhất theo ô lưới cộng sai khác điểm ảnh tối đa, trên PNG trước nén, mọi khung |
| Hai bản mã khác nhau cho cùng một cảnh (chuyển sang kit, viết lại bằng ngữ pháp) | Quỹ đạo `data-box` theo khung trong dung sai, cộng người so cặp |

Mỗi cảnh khai `determinism: exact` hoặc `relaxed` trong hợp đồng. SSIM trung bình cả khung của bản thảo bị bỏ vì một chữ biến mất chiếm chưa tới 1% khung vẫn qua.

### Ranh giới module

| Thư mục | Nội dung | Ai được sửa sau khi đóng băng |
| --- | --- | --- |
| `packages/contracts` | Hợp đồng Zod, `EncodeProfile`, file ngưỡng mẫu | Chỉ qua gói tuần tự do Orchestrator mở |
| `fixtures/demo` | Dự án giả: clip `testsrc`, giọng ghi sẵn, đặc tả mẫu | Chỉ qua gói tuần tự |
| `packages/store` | Chuẩn hoá, vân tay, bộ nhớ đệm, file khoá | Builder sở hữu gói |
| `packages/voice` | TTS, take, timeline theo khung | Builder sở hữu gói |
| `packages/render` | Dựng phân đoạn, nối, ghép tiếng, phối | Builder sở hữu gói |
| `packages/kit` | Sân khấu 16:9, hook mốc lời, phụ đề, `data-box` | Lõi: chỉ qua gói tuần tự; thành phần mới vào qua gói "nâng vào kit" |
| `packages/verify` | Dải khung, `boxes.jsonl`, số đo, so khung | Builder sở hữu gói |
| `packages/agents` | Bộ chuyển provider, phong bì, `okol doctor`, prompt có phiên bản | Builder sở hữu gói |
| `projects/<id>/scenes/<phân đoạn>/` | Mã cảnh của từng phân đoạn | Mỗi phân đoạn một Builder |

## Hợp đồng dữ liệu

Hợp đồng lõi (phiên bản v0) được viết và đóng băng trong K0, trước khi mở làn song song; nó dành sẵn chỗ cho những thứ tới mốc sau mới hiện thực, để không vỡ khi ngữ pháp cảnh ra đời.

### Beat và phân đoạn

```json
{
  "beat": {
    "id": "c2.b07",
    "text": "phụ đề hiện trên màn hình",
    "say": "lời đọc khi khác phụ đề",
    "tokens": [{ "text": "1913", "say": ["một", "chín", "một", "ba"] }],
    "intent": "compare",
    "energy": 3,
    "visual": { "idea": "hình nào thay cho ý này", "motif": "ly-ca-phe", "onScreenText": ["1913"] },
    "claimIds": ["f012"],
    "voiceGroup": "c2.g03"
  },
  "segment": {
    "id": "c2.s02",
    "beats": ["c2.b05", "c2.b06", "c2.b07"],
    "tableau": "một hệ hình tiến hoá suốt phân đoạn",
    "scenes": [{ "id": "c2.s02.sc1", "kind": "code", "determinism": "exact", "entry": "scenes/c2.s02/sc1.tsx" }],
    "handoffIn": { "pose": "ly-giua-khung" },
    "handoffOut": { "pose": "ly-thu-nho-goc-trai" },
    "assets": ["art/ly-ca-phe.svg"]
  }
}
```

| Trường | Nghĩa | Hiện thực từ mốc |
| --- | --- | --- |
| `tokens` | Bảng ánh xạ giữa chữ hiện (`text`) và âm tiết đọc (`say`), do mã sinh. Mốc `at` phân giải qua bảng này, nên cụm lặp lại hay số đọc thành chữ không còn mơ hồ | K0 |
| `visual.idea`, `tableau` | Tầng ý tưởng hình: hình nào thay cho ý này, và hệ hình chung của cả phân đoạn. Máy trả lại beat thiếu `visual.idea` | K1 |
| `scene.kind` | `code` (TSX), `graph` (ngữ pháp cảnh) hoặc `template` (mẫu có `props`) | `code` từ K1; `graph` từ K3; `template` khi cần |
| `determinism` | `exact` hoặc `relaxed`, quyết định phép kiểm tất định | K0 |
| `handoffIn`, `handoffOut` | Tư thế tĩnh chung với phân đoạn kề; định nghĩa tư thế nằm trong bảng phác | K2 |

Một beat thuộc đúng một phân đoạn và một nhóm giọng; ranh giới phân đoạn luôn trùng ranh giới nhóm giọng và đặt ở chỗ đổi ý. Vân tay không nằm trong các file này.

### Phong bì lời gọi model

Phong bì của bản thảo được giữ, thêm các trường lưu vết và một trạng thái:

| Trường thêm | Nghĩa |
| --- | --- |
| `idempotencyKey` | Hash của hợp đồng, phiên bản hợp đồng và vân tay đầu vào. Cũng là khoá bộ nhớ đệm của lời gọi |
| `promptHash` | Hash của prompt trong repo. Chỉ để lưu vết và chạy bộ đề; đổi prompt không làm cũ đầu ra đã đóng băng |
| `runId`, `parentTicket` | Lần chạy và lời gọi sinh ra lời gọi này |
| `outputFingerprint` | Vân tay của phản hồi đã chuẩn hoá |
| `errors[]` | Lỗi kiểm hoặc lỗi hạ tầng, có mã |

Sáu trạng thái: `ok`, `invalid`, `truncated`, `refused`, `quota`, và `error` cho lỗi hạ tầng (hết giờ, lỗi máy chủ). Nguyên văn yêu cầu và phản hồi được lưu cạnh sổ.

Tập con schema `okol-strict` chốt theo provider đầu tiên được nối, không theo bốn provider; hồ sơ cho provider khác chỉ thêm khi nối thật. Quy tắc phẳng vẫn giữ: không khoá động, mọi tập hợp là mảng tham chiếu bằng id.

### File ngưỡng

Mọi ngưỡng nằm trong một file `okol.thresholds.json` do chủ dự án giữ. Tác nhân đọc được nhưng không ghi được; đổi ngưỡng là một điểm chờ người. Trần số lần thử chuyển từ `brief.json` sang file này, vì trong bản thảo tác nhân tự đặt trần cho chính mình.

## Mô hình cảnh và chuyển động

Cảnh được viết bằng mã trước và bằng ngữ pháp sau; thứ giữ cho mã không thành "slide có chuyển động" là bảng phác, viết trước mọi dòng TSX.

### Bảng phác

Bảng phác là bước mới giữa kịch bản và thiết kế cảnh. Một tác nhân viết tuần tự cho cả chương, để motif và tư thế `handoff` nhất quán; việc thiết kế chi tiết từng phân đoạn mới chạy song song. Với mỗi phân đoạn, bảng phác ghi:

- `tableau`: một hệ hình duy nhất tiến hoá suốt phân đoạn.
- `stages[]`: với từng beat, vật nào là tiêu điểm (`focus`), vật nào lùi xuống (`dim`), và vật nào ở vùng nào. Máy kiểm mỗi beat có đúng một `focus`.
- Tư thế `handoff` vào và ra.
- Chữ thiết kế trên màn hình, khác với phụ đề. Máy cấm chữ thiết kế trùng nguyên câu lời đọc.

Bảng phác dựng ở mức xám cùng giọng nháp chính là animatic ở cổng 2. Chủ dự án đã quyết cổng 2 có animatic; hội đồng chỉ đổi nguồn sinh ra nó.

### Cảnh bằng mã (K1–K2)

Builder viết TSX trên kit, theo năm ràng buộc máy kiểm được:

1. Chỉ import từ kit, React và Remotion; không đồng hồ thật, không ngẫu nhiên thiếu seed, không mạng.
2. Mọi chữ, hình, trang trí mang `data-box`; bộ dựng xuất `boxes.jsonl` theo khung.
3. Mọi chuyển động gắn vào mốc lời qua hook của kit; hình được tới sớm, không được tới muộn.
4. Trạng thái của vật được đặt tên trong mã, khớp tên trong bảng phác.
5. Khung đầu và khung cuối khớp tư thế `handoff` đã khai, vật đứng yên tại ranh giới.

Sáu "cảnh vàng" được viết trong K1 và K2 làm vốn cho ngữ pháp: quá trình, so sánh, bộ phận và toàn thể, biến hình, tích luỹ, phóng vào chi tiết.

### Ngữ pháp cảnh (K3)

Ở K3, động từ chuyển động và ngữ pháp được rút từ mã của đoạn chuẩn, sáu cảnh vàng và video một. Các cấu trúc dưới đây là giả thuyết của đạo diễn, chỉ được giữ cái nào mã thật đã dùng tới:

| Cấu trúc | Để diễn đạt |
| --- | --- |
| `actor.states[]` và hành động đổi trạng thái | Một vật biến đổi qua nhiều beat |
| `relations[]` (nối, chứa, so sánh, dòng chảy, nhân quả) | Quan hệ giữa các vật, tự nó động được |
| `groups[]` có cách xếp và độ so le | Nhiều vật hành xử như một |
| `stages[]` | Tiêu điểm và bố cục đổi theo thời gian; mã nội suy giữa các stage |
| `action.to`, `action.after` | Hành động có đích và nối tiếp nhau |
| `carry` với kiểu giữ, biến thành, thu thành nhãn | Vật ở lại sang cảnh sau trong cùng phân đoạn |
| Diễn viên chữ có vai (nhãn, từ khoá, trích, số) và cách hiện | Chữ được thiết kế, không lặp lời đọc |

Mọi cấu trúc là mảng ở cấp gốc, tham chiếu nhau bằng id, để vừa tập con schema. Điều kiện để ngữ pháp được nhận: đoạn chuẩn và sáu cảnh vàng viết lại được mà không cần ngoại lệ, với số đo `data-box` tương đương bản mã.

### Quy tắc chống lặp

Luật "hai phân đoạn liền nhau không dùng cùng tổ hợp vùng và động từ" của bản thảo được giữ, nhưng miễn trừ cho motif đã khai trong bible. Thiếu miễn trừ này, luật sẽ phạt đúng thứ tạo ra sự thống nhất của phim.

## Chấm chất lượng

Máy chấm mọi thứ đo được và Builder tự lặp trên đó; chủ dự án chỉ chấm bốn dòng cần phán đoán, bằng cách so cặp với clip neo.

| Dòng | Ai chấm | Cách đo |
| --- | --- | --- |
| Khớp lời | Máy | Hình tới trong 2 khung quanh mốc ở 95% mốc; không mốc nào tới muộn |
| So le | Máy | Các bộ phận của một vật không cùng bắt đầu và cùng dừng, đo từ `boxes.jsonl` |
| Nhịp | Máy | Thời gian đứng yên dài nhất; số vật chuyển động cùng lúc |
| Đường cong | Máy, một phần | Vận tốc không hằng |
| Tiếng theo hình | Máy, một phần | Tiếng động trùng mốc chuyển động |
| Dẫn mắt | Máy, khi có khai báo | Mỗi beat đúng một `focus`; vật tiêu điểm là vật đang động |
| Liên tục (lượng) | Máy, khi có khai báo | Tỷ lệ ranh giới cảnh có vật mang sang hoặc có `handoff` |
| Chữ | Máy | Chữ ở lại đủ lâu so với số từ; chữ thiết kế không trùng nguyên lời đọc |
| Có lý do | Người | Mỗi chuyển động diễn đạt một ý trong lời |
| Chiều sâu và chất của liên tục | Người | Lớp trước sau, máy quay có chủ đích, biến đổi có nghĩa |
| Hiểu | Người | Tắt tiếng vẫn nắm được ý chính |
| Phép thử slide | Người | Chỉ xem khung cuối mỗi cảnh mà không mất thông tin thì hỏng |

Hai dòng cuối là mới. "Phép thử slide" là phép thử trực tiếp cho lỗi mà chủ dự án chê ở Vedee.

Quy tắc chấm:

- **So cặp, không cho điểm.** Với mỗi dòng người chấm, chủ dự án xem clip mới cạnh clip neo và chọn thắng, hoà hoặc thua. Điều kiện đạt là thắng hoặc hoà ở mọi dòng; thang 1–5 của bản thảo bị bỏ vì không có mức neo.
- **Clip neo.** Neo "đạt" là đoạn chuẩn đã được nhận; trước khi có nó, neo là các video tham chiếu chủ dự án chọn. Neo "hỏng" là đoạn chuẩn có lỗi do Builder cài vào.
- **Trần số vòng.** Mỗi điểm chấm có trần số vòng do chủ dự án đặt trước. Hết trần thì ghi nhận mức đạt được và đi tiếp, để chủ dự án không thành nút cổ chai vô hạn.
- **Hai bộ lỗi.** Bộ lỗi phát triển dùng để xây số đo; bộ lỗi giữ kín chỉ dùng để chấm, nằm ngoài tầm đọc của Builder.
- **Đoạn chuẩn thứ hai giữ kín.** Một đoạn lời khoảng 60 giây, nhịp trầm, một hệ hình, do chủ dự án giữ ngoài repo. Nó chỉ được đưa ra ở K4 để thử tác nhân hình, vì động từ, prompt và số đo đều đã rút từ đoạn chuẩn thứ nhất.
- **Ngưỡng số đo** lấy từ đoạn chuẩn đã được nhận, chưa có sẵn con số nào.

Vật liệu để duyệt chuyển động, cho cả Reviewer và tác nhân Đạo diễn: dải khung lấy ở mốc và giữa mốc, bảng số đo, ảnh ghép khung cuối mỗi cảnh, và bảng phác để đối chiếu ý đồ. Clip cho người xem là bản 1080p hạ cỡ, đủ 30 khung/giây. Clip 480p ở 15 khung/giây của bản thảo bị bỏ: nó là một lần dựng thứ hai chưa chắc rẻ, và giấu đúng loại lỗi giật một khung.

## Âm thanh

Giọng đọc theo câu cho mốc chính xác mà không cần model căn chỉnh; nhạc AI chỉ làm lớp nền không nhịp.

| Phần | Thiết kế | Thay cho |
| --- | --- | --- |
| Giọng | Mỗi câu một take, có seed, chuẩn hoá mức, cắt lặng, khoảng nghỉ có thiết kế; đệm tới bội nguyên khung | Đọc theo nhóm beat rồi nối mà không nêu cách |
| Mốc lời | Ranh giới take là mốc chính xác sẵn có; mốc từ bên trong câu lấy từ Whisper, sau một giao diện `Aligner` để thay sau | Căn chỉnh cưỡng bức (hoãn: model tiếng Việt có thể vướng giấy phép, cần kiểm chứng) |
| Kiểm giọng | Nhận dạng giọng nói chỉ để chấm độ khớp chữ; đánh mốc tay bị bỏ | Đánh mốc tay 60 từ |
| Hạ nhạc dưới giọng | Đường bao âm lượng tính từ timeline, vì mốc lời đã biết | `sidechaincompress` |
| Chuẩn hoá | `loudnorm` hai lượt, tuyến tính, 48 kHz; đích LUFS và đỉnh thật ghi trong file ngưỡng | `loudnorm` một lượt |
| Nhạc bằng mã | Chủ đề và biến tấu từ MIDI, giữ vai chính và giữ nhất quán | Giữ nguyên |
| Nhạc AI | Lớp nền không nhịp, sinh qua API, giữ stem riêng; vào ở K6 | Chồng nhạc AI lên chủ đề (model không bảo đảm tempo và tông) |

Quyết định "nhạc bằng mã và AI" của chủ dự án được giữ; hội đồng chỉ chia vai và dời phần AI về K6. Video một và video hai dùng nhạc bằng mã. Giấy phép của model nhạc và của bộ tiếng nhạc cụ vẫn phải kiểm trước khi dùng.

Font chỉ nạp từ file cục bộ; không tải font qua mạng lúc dựng.

## Tác nhân trong sản phẩm

Các vai làm video được bật dần theo mốc, không bật cả mười một vai một lúc; mỗi vai là một hợp đồng cộng một prompt có phiên bản trong repo. Đây là tầng tác nhân chạy trong pipeline; đội tác nhân xây nên okol được mô tả ở bản kế hoạch.

| Mốc | Vai được bật | Ghi chú |
| --- | --- | --- |
| K1–K3 | Chưa có vai nào | Đội xây dựng làm trực tiếp lời, bảng phác, hình và mã cảnh, để chứng minh chất lượng trước khi tự động hoá |
| K4 | Chiến lược, Nghiên cứu, Biên tập trưởng, Biên kịch; Đạo diễn (bible, bảng phác, nghiệm thu); Thiết kế cảnh | Bộ đề tối thiểu để đo mỗi lần đổi prompt có từ mốc này |
| K5 | Sản xuất, Rà soát | Rà soát được đo bằng lỗi cài sẵn; chạy trên model khác người làm |
| K6 | Âm thanh, Animator | Animator viết cảnh bằng mã cho khoảnh khắc chính |

Tác nhân Hoạ sĩ bị hoãn không hẹn mốc: minh hoạ SVG do Builder vẽ thành gói việc cho tới khi phong cách ổn định. Vai "Dựng phim" trong bản thảo không tồn tại trong bảng vai và bị bỏ; animatic do mã dựng từ bảng phác.

Ba điểm người dễ hỏng nhất, theo đạo diễn: Biên kịch viết cho tai chứ không cho mắt; Thiết kế cảnh chạy song song mặc định về "vào, giữ, ra"; Đạo diễn AI chấm rộng tay. Ba cơ chế đối lại là `visual.idea` bắt buộc, bảng phác tuần tự trước khi song song, và số đo đi trước ý kiến.

### Sản xuất

Thiết kế của bản thảo được giữ (chỉ gọi ở điểm quyết định, quyền kiểm trong mã của công cụ, không đọc trang web thô), với năm chỗ siết:

- Quyết định là tham số bắt buộc của mọi công cụ có tác động, không phải một lời gọi rời có thể bị bỏ qua.
- Công cụ `assign` tự từ chối khi cùng một model vừa làm vừa chấm.
- Bỏ công cụ xin thêm nghiên cứu sau khi lời đã khoá ở cổng 2.
- Cầu dao do mã tính; ngưỡng cầu dao hạ cấp luôn chặt hơn ngưỡng qua mốc hiện hành, nằm trong file ngưỡng.
- Chế độ bóng so với một bộ tình huống do chủ dự án gán nhãn trước và báo danh sách bất đồng; con số 80% của bản thảo không có cỡ mẫu nên bị bỏ.

### Provider

`okol doctor` được giữ ở K0 theo yêu cầu của chủ dự án, nhưng thu gọn: dò đường subscription hoặc API của một provider, gọi thử từng năng lực, ghi `providers.json`, và mỗi dòng sổ ghi đường đã dùng. Tự chuyển từ subscription sang API khi hết hạn ngạch dời về K5.

Hai điều cần biết trước khi bắt đầu:

- Theo hiểu biết của cố vấn tác nhân, Claude nhận ảnh nhưng không nhận video hay âm thanh. `okol doctor` phải xác nhận; cho tới khi đó, việc duyệt chuyển động dựa vào dải khung và số đo, và việc nghe là của người.
- Điều khoản của provider về chạy tự động bằng gói subscription phải được đọc trước K0, không phải trước K5: đội xây dựng đã chạy tự động từ gói việc đầu tiên.

## Hoãn hoặc bỏ so với bản thảo

Hội đồng hoãn hoặc bỏ mười lăm hạng mục; lý do chung là chúng được xây trước khi có video nào cần tới, đúng lỗi H4 mà bản thảo đã chê ở Vedee.

| Hạng mục | Quyết định | Khi nào xét lại |
| --- | --- | --- |
| Tập con schema cho bốn provider | Hoãn; chốt theo một provider | K5, khi nối provider thứ hai |
| Tự chuyển subscription sang API | Hoãn | K5 |
| Hàng đợi năm loại tài nguyên, SQLite | Hoãn; dùng hàng đợi tuần tự có một khoá "việc nặng" | Khi cần chạy song song trong sản phẩm |
| Căn chỉnh cưỡng bức, đánh mốc tay | Hoãn, bỏ | Khi mốc theo câu không đủ chính xác |
| Clip 480p ở 15 khung/giây | Bỏ | Chỉ xét nếu đo được rẻ hơn ít nhất 3 lần |
| SSIM trung bình cả khung | Bỏ; thay bằng ba phép kiểm | Không |
| Thang điểm 1–5 | Bỏ; thay bằng so cặp | Không |
| Phép đo E1 dựng ảnh hai lần, E4 bản nguyên khối 10 phút, E5 đầy đủ, E9 | Bỏ hoặc rút gọn | Không |
| Phép đo E8 nhạc AI | Hoãn | K6 |
| Tác nhân Hoạ sĩ | Hoãn | Sau K4 |
| Provider thứ hai | Hoãn | K5 |
| Báo cáo cổng dạng HTML | Hoãn; báo cáo là file văn bản | K5 |
| Phản hồi retention sau khi đăng | Hoãn; không mốc nào có bước đăng video | Sau K6 |
| Rive, Lottie, Three.js, `Interactive.create()`, tải font qua mạng | Bỏ khỏi danh sách cài | Khi một video cần |
| Nhân vật và rig còn sót trong bible và bảng động từ | Bỏ, theo quyết định của chủ dự án | Không |

Những gì giữ nguyên từ bản thảo: mã beat làm xương sống; thời lượng sinh từ giọng đọc; sinh một lần rồi đóng băng; kiểm lại bằng mã sau mọi phản hồi của model; vùng thay cho toạ độ; hành động gắn mốc lời; ba cổng của chủ dự án; animatic ở cổng 2; thang hạ cấp và cầu dao; không hạn mức chi phí nhưng ghi sổ đầy đủ.

Biên bản đầy đủ của hội đồng nằm ở tab "Biên bản hội đồng".
