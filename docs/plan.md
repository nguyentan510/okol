# okol — Kế hoạch thực thi chính thức

Nov 30, 2026 · @Dev

## Cách đọc kế hoạch

Kế hoạch này là một đồ thị gói việc cho đội tác nhân xây okol (một Orchestrator, hai tới ba Builder, một Reviewer), chia thành bảy mốc K0–K6. Nó không ghi ngày hay tuần: hội đồng cố vấn không ước lượng tốc độ của đội tác nhân trước khi đo các gói đầu tiên. Thiết kế mà kế hoạch này hiện thực nằm ở tài liệu "okol — Bản thiết kế chính thức".

Ba đơn vị thay cho "tuần":

- **Gói việc.** Một việc có đầu vào đóng băng, thư mục sở hữu, và điều kiện xong mà máy kiểm được bằng lệnh.
- **Trần vòng.** Số lần Reviewer được trả lại một gói (mặc định hai), và số vòng chủ dự án chấm ở mỗi điểm chấm.
- **Điểm chờ người.** Chỗ duy nhất đội dừng lại chờ chủ dự án. Từ lúc bắt đầu tới hết K2 có tám điểm như vậy, liệt kê ở từng mốc.

Thời gian thực của mỗi gói được ghi sổ từ gói đầu tiên. Sau K0, Orchestrator dùng số đo đó để ước lượng các mốc sau; lịch 19 tuần của bản thảo bị rút vì nó tính cho một người làm.

K0, K1 và K2 được chia tới từng gói việc. K3–K6 chỉ chia tới tên gói; Orchestrator chi tiết hoá khi mở mốc, vì nội dung của chúng phụ thuộc vào mã và số đo sinh ra ở ba mốc đầu.

## Đội xây dựng

Ba vai có quyền tách bạch: Orchestrator chia và gộp nhưng không viết mã, Builder viết mã nhưng không gộp, Reviewer kiểm nhưng không sửa. Đội làm theo bản lite: mọi gói làm và kiểm trên git của máy, gom theo đợt, mỗi đợt đẩy GitHub một lần. Cách làm chi tiết nằm ở `docs/agents.md`.

| Vai | Làm | Không được làm | Ngữ cảnh được nhận |
| --- | --- | --- | --- |
| Orchestrator | Chia mốc thành gói và đợt; giao gói; đọc diff gói loại B; tích hợp gói vào nhánh đợt khi lệnh kiểm gói đạt (và Reviewer đạt với gói loại A); đẩy đợt khi lệnh kiểm đợt đạt, gộp khi CI xanh; soạn điểm chờ người; ghi trạng thái | Viết mã sản phẩm; tự qua điểm chờ người; đổi ngưỡng | Bản thiết kế, kế hoạch, trạng thái, báo cáo của Reviewer |
| Builder (tối đa 2) | Tác nhân con; một gói mỗi lúc, trong một worktree, nhánh `wp/<id viết thường>` chỉ trên máy; tự chạy lệnh kiểm gói; viết ghi chú bàn giao | Ghi ngoài `owns`; sửa hợp đồng, `package.json`, Dockerfile, lõi kit ngoài gói tuần tự; nới ca thử hoặc ngưỡng | File gói việc, các đường dẫn trong `reads`, phần thiết kế liên quan |
| Reviewer (chỉ gói loại A) | Đọc gói và diff bằng ngữ cảnh mới; tự chạy lại `verify`; kiểm điều kiện xong, phạm vi, và việc ca thử hay ngưỡng có bị nới | Sửa mã; gộp; đọc lập luận của Builder ngoài ghi chú bàn giao; chấm đẹp xấu | File gói việc, diff, ghi chú bàn giao, kết quả `verify`, vật liệu duyệt hình |

Model: Orchestrator dùng Claude Opus 5.5 với effort medium; Builder và Reviewer dùng Claude Sonnet 5.5 với effort medium (quyết định của chủ dự án ngày 30/11/2026, bảng ở `CLAUDE.md`).

Quy tắc song song:

- Mỗi mốc mở bằng các gói tuần tự (hợp đồng, khung chung) và đóng bằng một gói tích hợp làm ra sản phẩm thật. Ở giữa, các làn A, B, C chạy song song trên fixtures.
- Mỗi thư mục có đúng một gói sở hữu tại một thời điểm. `check:owns` từ chối diff chạm file ngoài `owns` trước khi gói được tích hợp vào nhánh đợt.
- `packages/contracts`, `fixtures/`, lõi `packages/kit`, Dockerfile và `EncodeProfile` chỉ đổi qua gói tuần tự. Hợp đồng lõi do một Builder viết, Reviewer duyệt rồi đóng băng.
- Thử chức năng chạy trong container của từng Builder, cùng digest ảnh Docker. Phép đo hiệu năng và bản dựng nghiệm thu chỉ chạy trên máy mục tiêu, lần lượt, qua một khoá máy.
- Gói có điểm chờ người không được nằm trên đường găng của làn khác.

Reviewer duyệt gói hình bằng vật liệu do `verify` sinh ra: dải khung ở mốc và giữa mốc, bảng số đo từ `boxes.jsonl`, ảnh ghép khung cuối mỗi cảnh, báo cáo `framemd5`, và bảng phác để đối chiếu ý đồ. Reviewer xác nhận các phép kiểm máy; câu hỏi "có đẹp không" luôn là điểm chờ người.

Đội dừng và hỏi chủ dự án trong sáu trường hợp: cần tài khoản hoặc giấy phép; cần xem hoặc nghe; cần đổi ngưỡng hoặc phạm vi; thao tác không hoàn tác được; số đo trái với một giả định của thiết kế; một gói bị trả lại quá trần vòng và chia lại gói không giải quyết được.

## Gói việc

Mỗi gói là một file YAML trong repo; Builder chỉ cần file này và các đường dẫn nó liệt kê để làm việc. Mẫu đầy đủ ở `build/packages/_template.yaml`, ý nghĩa từng khoá và vòng đời chi tiết ở `docs/agents.md`. Ví dụ rút gọn:

```yaml
id: WP-K0-05
goal: Tính vân tay phân đoạn và bộ nhớ đệm theo nội dung
lane: C
depends: [WP-K0-02]
owns: [packages/store/]
reads: [packages/contracts/, fixtures/demo/, docs/design.md#van-tay]
out_of_scope: [hợp đồng, CLI, dựng hình]
verify:
  - pnpm test store
  - pnpm okol:stale-matrix
done: verify thoát 0; không file nào ngoài owns bị đổi
human_gate: null
max_returns: 2
```

Vòng đời một gói:

1. Orchestrator giao gói khi mọi gói trong `depends` đã gộp.
2. Builder làm trong worktree riêng, chạy `verify`, viết ghi chú bàn giao: đã làm gì, quyết định nào đã chọn, điều gì chưa chắc, số đo, cách kiểm lại.
3. Reviewer chạy lại `verify` từ đầu, đọc CI trên cùng commit, và trả một trong hai kết quả: đạt (`pass`), hoặc trả lại (`returned`) kèm danh sách lỗi cụ thể.
4. Bị trả lại quá `max_returns` thì Orchestrator chia lại gói hoặc mở điểm chờ người.
5. Đạt và CI xanh trên đúng head đang gộp thì Orchestrator gộp và cập nhật trạng thái. Nếu `main` đã đổi phần mã sau lần CI xanh, merge `main` vào nhánh và chờ CI chạy lại trước khi gộp.

Điều kiện xong có hai lớp. Lớp máy (lệnh và mã thoát) quyết định việc gộp. Lớp người (xem, nghe, so cặp) chỉ quyết định việc qua mốc; không gói nào được viết điều kiện xong kiểu "điểm chấm không giảm".

File trạng thái trong repo, để đội chạy tiếp qua nhiều phiên:

| File | Nội dung | Ai ghi |
| --- | --- | --- |
| `build/state.md` | Mốc hiện tại, gói đang chạy, gói đã gộp, việc kế tiếp | Chỉ Orchestrator |
| `build/packages/*.yaml` | Định nghĩa gói việc | Chỉ Orchestrator |
| `build/handoff/<id>.md` | Ghi chú bàn giao của Builder | Builder của gói |
| `build/review/<id>.md` | Kết quả của Reviewer | Reviewer |
| `build/human.md` | Điểm chờ người: vật phẩm đã chuẩn bị, câu hỏi đóng, gói bị chặn, gói vẫn chạy | Orchestrator; chủ dự án trả lời |
| `build/log/` | Nhật ký, chỉ ghi thêm | Chỉ Orchestrator |
| `build/ledger.jsonl` | Chi phí, thời gian, số vòng của từng phiên | Chỉ Orchestrator, lúc lưu trữ phiên |
| `docs/adr/` | Quyết định kiến trúc, mỗi quyết định một file | Builder, qua gói |

Mỗi điểm chờ người trong `build/human.md` phải là một câu hỏi đóng kèm vật phẩm đã chuẩn bị sẵn (clip, file giọng, bảng so cặp), để chủ dự án trả lời trong một lần ngồi.

## Đầu vào của chủ dự án trước khi bắt đầu

Bảy đầu vào dưới đây là điểm chờ người số 0; không gói việc nào được giao trước khi có đủ.

- [ ] **Máy mục tiêu.** Linux, 4 lõi, 16 GB, ít nhất 50 GB đĩa trống; ghi rõ có GPU hay không.
- [ ] **Tài khoản model.** Gói subscription đã đăng nhập trên máy, hoặc khoá API.
- [ ] **Xác nhận điều khoản.** Chủ dự án đã đọc điều khoản của provider về chạy tự động bằng gói subscription; nếu không cho phép thì đội dùng đường API.
- [ ] **Bảng tham chiếu.** 3–5 video animation chủ dự án coi là đạt, mỗi video một câu nói rõ thích điều gì. Chúng làm clip neo cho tới khi có đoạn chuẩn.
- [ ] **Đề tài video một.** Đoạn chuẩn 40 giây là phần mở đầu của video này.
- [ ] **Trần vòng chấm.** Số vòng tối đa chủ dự án chấm ở mỗi điểm chấm, và thời gian phản hồi chủ dự án tự cam kết. Cả hai được ghi sổ.
- [ ] **Đoạn lời giữ kín.** Khoảng 60 giây, nhịp trầm, chủ dự án giữ ngoài repo tới K4. Có thể cấp muộn hơn, miễn trước K4.

## Bảy mốc

Mỗi mốc thử một tiền đề; mốc sau chỉ mở khi điều kiện thoát của mốc trước đạt và chủ dự án đã qua các điểm chờ của nó.

| Mốc | Tiền đề được thử | Làm gì | Điều kiện thoát (máy kiểm) | Điểm chờ người |
| --- | --- | --- | --- | --- |
| K0 Nền | Dựng tất định và nối an toàn trên máy mục tiêu | Repo, Docker, hợp đồng lõi, kit, giọng, vân tay, dựng và nối, `okol doctor`, lát cắt dọc trên fixtures | Hai lần dựng trùng hash ở `concurrency` 1 và 3; `framemd5` bản nối khớp; ngắt tiến trình rồi chạy tiếp đúng; bảng khung/giây và RAM ghi ra file | Duyệt báo cáo K0 |
| K1 Đoạn chuẩn | Đội tác nhân viết được animation thật bằng mã | Bảng chấm và số đo; lời, bảng phác, giọng, hình, mã cho 40 giây; hai cảnh vàng; bộ lỗi | Mọi dòng máy của bảng chấm sạch; mốc hình trong 2 khung, không muộn; số đo bắt đủ bộ lỗi phát triển | Duyệt lời và bảng phác; nghe giọng; so cặp đoạn chuẩn |
| K2 Video một | Xương sống chịu được một video 3 phút dựng song song | Kịch bản, bảng phác cả video, các phân đoạn, bốn cảnh vàng, nhạc bằng mã, phối, hàng đợi, cổng, lệnh `okol` | Sửa một beat: đúng một phân đoạn dựng lại, một nhóm giọng đọc lại; thử tắt máy; `handoff` khớp ở mọi ranh giới; `okol check` sạch | Duyệt kịch bản và bảng phác; nghe nhạc; cổng 3 |
| K3 Ngữ pháp | Mã đã viết rút được thành ngữ pháp cảnh | Động từ, hợp đồng đồ thị cảnh, trình dịch, số đo đầy đủ | Đoạn chuẩn và sáu cảnh vàng viết lại không ngoại lệ; số đo `data-box` tương đương bản mã | So cặp bản ngữ pháp với bản mã |
| K4 Tác nhân hình | Tác nhân trong sản phẩm làm được lời và hình | Pha chữ, bible, bảng phác, thiết kế cảnh, nghiệm thu, thang hạ cấp, bộ đề tối thiểu; video hai | Tỷ lệ hạ cấp dưới ngưỡng trong file ngưỡng; bắt được bộ lỗi giữ kín; đoạn lời giữ kín dựng được và qua dòng máy | Ba cổng của video hai; so cặp đoạn giữ kín |
| K5 Tự chủ | Tác nhân Sản xuất điều phối thay người gõ lệnh | Chia theo chương, Sản xuất, cầu dao, Rà soát trên model khác, tự chuyển đường; video 6–8 phút | Bốn tình huống cài lỗi xử lý đúng; không hành động ngoài quyền nào thành công; nhật ký không có lệnh người gõ từ sau cổng 2 tới cổng 3 | Gán nhãn bộ tình huống; ba cổng |
| K6 Long-form | Chất lượng giữ được qua 15 phút | Nhạc theo chương và lớp nền AI, nhịp phim, cảnh bằng mã trong sản phẩm, bộ đề đầy đủ; video 15 phút | Kiểm đường cong năng lượng và lặp hình trên cả phim; một ghi chú cổng 3 chỉ dựng lại đúng phân đoạn liên quan | Nghe nhạc; ba cổng |

So với bản thảo, hai thứ được kéo lên sớm và hai thứ bị đẩy lùi. Kéo lên: dải khung và số đo `data-box` về K0 (vì Reviewer cũng mù chuyển động nếu thiếu chúng), và chia theo chương về đầu K5 (trước video 6–8 phút). Đẩy lùi: pha chữ bằng tác nhân về K4 (video một dùng kịch bản chủ dự án duyệt trực tiếp), và ngữ pháp cảnh về K3.

## Gói việc K0: Nền

K0 có chín gói: hai gói tuần tự mở đầu, sáu gói chia ba làn, một gói tích hợp chạy trên máy mục tiêu. Không gói nào trong K0 cần chủ dự án, ngoài đầu vào đã cấp và việc duyệt báo cáo cuối mốc.

| Gói | Làn | Phụ thuộc | Sở hữu | Việc | Xong khi (máy kiểm) |
| --- | --- | --- | --- | --- | --- |
| WP-K0-01 Khung repo | tuần tự | đầu vào chủ dự án | gốc repo, `build/`, CI | Repo mới, ảnh Docker ghim digest, CI một job, thư mục trạng thái, lệnh kiểm "diff nằm trong `owns`" | CI dựng một composition trống đúng số khung; lệnh kiểm `owns` bắt được ca vi phạm cài sẵn |
| WP-K0-02 Hợp đồng v0 và fixtures | tuần tự | 01 | `packages/contracts/`, `fixtures/demo/` | Beat, phân đoạn (`scene.kind`, `determinism`, `handoff`), timeline theo khung, `EncodeProfile`, phong bì, bản ghi sổ, file ngưỡng; dự án giả với clip `testsrc` và giọng ghi sẵn | Mỗi hợp đồng có một ca đạt và một ca hỏng; fixtures qua kiểm; sau gói này hợp đồng đóng băng |
| WP-K0-03 Kit sân khấu | A | 02 | `packages/kit/` | Sân khấu 16:9, hằng số hình, font cục bộ, hook mốc lời, phụ đề, `data-box`; lint cấm đồng hồ, ngẫu nhiên thiếu seed, mạng; mỗi API định dùng (`@remotion/gsap`, nhoè chuyển động) một cảnh thử 2 giây | Cảnh thường cho cùng hash PNG ở `concurrency` 1 và 3; mỗi API thử có kết quả đạt hoặc hỏng ghi trong ADR kèm đường lùi |
| WP-K0-04 Kiểm khung | A | 02 | `packages/verify/` | Xuất `boxes.jsonl` theo khung, dải khung, ảnh ghép khung cuối, so hai thư mục khung (hash, SSIM theo ô lưới), số đo tối thiểu | Bắt đủ các khung lỗi cài sẵn trên fixtures; không báo sai trên fixtures sạch |
| WP-K0-05 Vân tay và kho | C | 02 | `packages/store/` | Ghi chuẩn hoá, vân tay phân đoạn, bộ nhớ đệm theo nội dung, file khoá, ghi nguyên tử | Đổi từng loại đầu vào thì đúng tập phân đoạn bị đánh dấu cũ; ngắt tiến trình giữa lúc ghi không để lại file hỏng |
| WP-K0-06 Giọng và timeline | B | 02 | `packages/voice/` | Giao diện provider TTS, mỗi câu một take, đệm khung, giao diện `Aligner` với bản Whisper, bảng `tokens` | Mọi mốc có số khung nguyên; tổng mẫu bằng tổng khung nhân 1.600; sửa một beat chỉ đổi một take |
| WP-K0-07 Provider và sổ | C | 02 | `packages/agents/` | `okol doctor` cho một provider (dò đường subscription hoặc API, gọi thử từng năng lực kể cả ảnh, video, âm thanh), phong bì, sổ JSONL | `providers.json` không chứa khoá; một lời gọi theo hợp đồng mẫu trả `ok`; mỗi lời gọi có một dòng sổ ghi đường đã dùng |
| WP-K0-08 Dựng và nối | A | 03, 04, 05 | `packages/render/` | Dựng phân đoạn không tiếng, nối không nén lại, ghép tiếng; từ chối clip lệch `EncodeProfile` | `ffprobe` đúng số khung và hồ sơ; `framemd5` bản nối bằng các clip ghép lại, lệch 0 khung; chạy lần hai trúng đệm hoàn toàn |
| WP-K0-09 Lát cắt dọc | tích hợp, máy mục tiêu | 06, 07, 08 | `bench/`, `docs/k0-report.md` | Chạy trọn fixtures: giọng → dựng → nối → ghép; đo khung/giây, RAM đỉnh theo thời gian, chi phí cố định mỗi phân đoạn, với `concurrency` 2, 3, 4; thử ngắt tiến trình rồi chạy tiếp | Báo cáo K0 có đủ số đo, ghi dưới khoá máy; chạy tiếp sau khi ngắt không dựng lại phân đoạn đã xong |

Ba câu hỏi kỹ thuật mà K0 phải trả lời bằng phép thử, vì hội đồng chưa kiểm chứng được:

1. Khung B và edit list của MP4 có làm lệch thời điểm khi nối không? Nếu có, tắt khung B trong `EncodeProfile`.
2. Các API Remotion định dùng có chạy được trên Chrome đã ghim và cho khung tất định không? API nào hỏng thì dùng đường lùi `spring()` và `interpolate()`.
3. Hash khung dựng trong container của Builder có trùng với máy mục tiêu không? Nếu không, mọi phép so hash phải xếp hàng qua máy mục tiêu.

Điểm chờ người cuối K0: chủ dự án đọc `docs/k0-report.md` và xác nhận đi tiếp. Nếu số đo cho thấy máy không đủ (ví dụ RAM đỉnh vượt 16 GB ở `concurrency` 2), đây là lúc quyết định đổi máy hoặc giảm độ phức tạp cảnh.

## Gói việc K1: Đoạn chuẩn

K1 có tám gói và ba điểm chờ người; nó trả lời câu hỏi quan trọng nhất của dự án: đội tác nhân có viết được 40 giây animation mà chủ dự án chấp nhận không.

| Gói | Làn | Phụ thuộc | Sở hữu | Việc | Xong khi (máy kiểm) |
| --- | --- | --- | --- | --- | --- |
| WP-K1-01 Bảng chấm và số đo | A | K0 | `packages/verify/metrics/`, `docs/rubric.md` | Mỗi dòng máy của bảng chấm thành một lệnh; khuôn so cặp cho dòng người; clip neo từ bảng tham chiếu | Mỗi dòng máy có lệnh trả mã thoát; mỗi dòng người có clip neo tồn tại trong repo |
| WP-K1-02 Lời và bảng phác | B | K0 | `projects/v1/script.json`, `projects/v1/board/` | Lời 40 giây mở đầu video một, chứa năm ý đồ và ba mức năng lượng; bảng phác với `visual.idea`, `tableau`, `stages` | Schema đạt; mỗi beat có ý tưởng hình và đúng một `focus`; chữ thiết kế không trùng lời đọc |
| WP-K1-03 Giọng đoạn chuẩn | B | 02 và điểm chờ 1 | `projects/v1/audio/` | Đọc lời đã duyệt, sinh timeline | Mọi mốc `at` của bảng phác phân giải được thành khung; độ khớp chữ trên ngưỡng |
| WP-K1-04 Minh hoạ | C | 02 và điểm chờ 1 | `projects/v1/art/` | SVG cho đoạn chuẩn, bộ phận có tên để chuyển động, không chứa chữ | Qua kiểm SVG; mọi bộ phận bảng phác nhắc tới đều có trong file |
| WP-K1-05 Đoạn chuẩn bằng mã | A | 01, 03, 04 | `projects/v1/scenes/s01/` | TSX cho 40 giây theo bảng phác, trên kit | Mọi dòng máy sạch; không mốc nào muộn; hai lần dựng trùng hash |
| WP-K1-06 Hai cảnh vàng | C | 01 | `goldens/qua-trinh/`, `goldens/so-sanh/` | Hai cảnh mẫu độc lập với đề tài: quá trình và so sánh | Mọi dòng máy sạch; qua "phép thử slide" bản máy (khung cuối không chứa mọi thông tin của cảnh) |
| WP-K1-07 Bộ lỗi phát triển | B | 05 | `fixtures/faults-dev/` | Cài tám lỗi vào đoạn chuẩn làm neo "hỏng" và làm ca thử cho số đo | Số đo bắt đủ tám lỗi; không báo sai trên bản sạch |
| WP-K1-08 Bộ lỗi giữ kín | Reviewer | 05 | ngoài tầm đọc của Builder | Reviewer cài một bộ lỗi khác, lưu ở nơi không gói nào được đọc | Tồn tại và chạy được; chỉ dùng từ K4 |

Ba điểm chờ người của K1:

| Điểm | Sau gói | Chủ dự án nhận | Câu hỏi | Trong lúc chờ |
| --- | --- | --- | --- | --- |
| 1 Duyệt lời và bảng phác | 02 | Lời 40 giây và bảng phác mức xám | Đạt, hoặc ghi chú cụ thể | Gói 01 và 06 vẫn chạy |
| 2 Nghe giọng | 03 | File giọng 40 giây | Giọng này dùng được cho cả kênh không | Gói 04 vẫn chạy |
| 3 So cặp đoạn chuẩn | 05, 07 | Đoạn chuẩn cạnh clip neo, bảng bốn dòng người chấm | Thắng, hoà hay thua ở từng dòng | Không gói nào; đây là cuối mốc |

Điểm chờ 3 có trần vòng do chủ dự án đặt. Mỗi vòng thua, ghi chú của chủ dự án thành một gói sửa. Hết trần mà vẫn thua ở một dòng, dự án dừng để chủ dự án quyết: hạ kỳ vọng, đổi cách làm, hoặc dừng hẳn. Đây là điểm dừng có chủ ý: mọi mốc sau đều xây trên giả định rằng K1 đạt.

## Gói việc K2: Video một

K2 có chín loại gói và ba điểm chờ người; nó kết thúc bằng video okol đầu tiên, dài khoảng 3 phút, dựng song song theo phân đoạn. Kịch bản của video này do đội xây dựng soạn và chủ dự án duyệt trực tiếp; các pha nghiên cứu và viết kịch bản bằng tác nhân tới K4 mới có.

| Gói | Làn | Phụ thuộc | Sở hữu | Việc | Xong khi (máy kiểm) |
| --- | --- | --- | --- | --- | --- |
| WP-K2-01 Kịch bản và bảng phác cả video | tuần tự | K1 | `projects/v1/script.json`, `projects/v1/board/` | Kịch bản 3 phút, dữ kiện kèm nguồn; chia phân đoạn ở chỗ đổi ý; bảng phác và tư thế `handoff` cho mọi ranh giới; một Builder viết tuần tự | Schema đạt; mỗi beat thuộc đúng một phân đoạn; mỗi ranh giới có `handoff` khai ở cả hai phía |
| WP-K2-02 Giọng cả video | B | 01 và điểm chờ 1 | `projects/v1/audio/` | Đọc toàn bộ, timeline theo khung | Mọi mốc phân giải được; tổng mẫu khớp tổng khung |
| WP-K2-03 Hàng đợi, cổng, lệnh | C | K0 | `packages/cli/`, `packages/queue/` | Hàng đợi tuần tự có trạng thái và khoá máy; cổng là tập vân tay; `okol run`, `status`, `approve`, `note`, `check`, `ledger` | Ngắt tiến trình ở nhiều điểm ngẫu nhiên vẫn chạy tiếp đúng; đổi tạo tác đã duyệt thì cổng mở lại; `note` đánh dấu đúng một phân đoạn |
| WP-K2-04 Minh hoạ cả video | C | 01 và điểm chờ 1 | `projects/v1/art/` | SVG còn lại, theo quy tắc vẽ rút từ đoạn chuẩn | Qua kiểm SVG; đủ bộ phận bảng phác cần |
| WP-K2-05… Phân đoạn (mỗi phân đoạn một gói) | A, B, C | 02, 04 | `projects/v1/scenes/<phân đoạn>/` | TSX cho một phân đoạn theo bảng phác; bốn cảnh vàng còn lại (bộ phận và toàn thể, biến hình, tích luỹ, phóng vào chi tiết) được gán vào các phân đoạn phù hợp | Dòng máy sạch; khung đầu và khung cuối khớp `handoff` trong dung sai `data-box`; hai lần dựng trùng hash |
| WP-K2-N1 Nâng vào kit | tuần tự, khi cần | hai phân đoạn dùng chung một thành phần | `packages/kit/` | Chuyển thành phần dùng ở hai phân đoạn vào kit | Các phân đoạn liên quan dựng lại cho cùng số đo `data-box` |
| WP-K2-N2 Nhạc và phối | B | 02 | `packages/render/mix/`, `projects/v1/music/` | Một bản nhạc bằng mã theo thời lượng video; hạ nhạc theo đường bao từ timeline; chuẩn hoá hai lượt | LUFS, đỉnh thật và khoảng cách giọng với nhạc trong ngưỡng; độ dài đúng số khung |
| WP-K2-N3 Kiểm tra video | C | 03 | `packages/verify/checks/` | Kiểm bố cục ở mọi mốc, tương phản, số trên màn hình khớp dữ kiện, `handoff`, âm lượng; gộp vào `okol check` | CI đỏ khi cài một lỗi bất kỳ trong bộ ca hỏng |
| WP-K2-N4 Tích hợp video một | tích hợp, máy mục tiêu | tất cả | `projects/v1/out/`, `docs/k2-report.md` | Dựng trọn video; ba bài thử: sửa một beat, tắt máy, ghi chú cổng 3 | Đúng một phân đoạn dựng lại và một nhóm giọng đọc lại; phần còn lại trúng đệm; `okol check` sạch; sổ có dòng cho mọi lời gọi và mọi việc máy |

Số gói phân đoạn phụ thuộc vào cách chia của bảng phác; với phân đoạn 20–60 giây, video 3 phút sẽ có khoảng 4–8 phân đoạn ngoài đoạn chuẩn. Đây là chỗ hai tới ba Builder chạy song song thật sự, và cũng là phép thử cho quy tắc `owns`: mỗi Builder chỉ ghi trong thư mục phân đoạn của mình.

Ba điểm chờ người của K2:

| Điểm | Sau gói | Chủ dự án nhận | Câu hỏi |
| --- | --- | --- | --- |
| 1 Duyệt kịch bản và bảng phác | 01 | Kịch bản kèm nguồn; bảng phác mức xám cả video | Đạt, hoặc ghi chú theo beat. Đây là cổng 2 của video một |
| 2 Nghe nhạc | N2 | Một phút video có giọng và nhạc | Nhạc này nghe được suốt 3 phút không |
| 3 Cổng 3 | N4 | Video hoàn chỉnh, báo cáo K2, sổ chi phí | Ghi chú theo mốc thời gian bằng `okol note`; chỉ phân đoạn bị ghi chú làm lại |

Sau K2, Orchestrator có số đo thật của ba mốc (thời gian mỗi gói, số vòng trả lại, độ trễ ở điểm chờ người, thời gian máy mỗi phút video) và dùng chúng để lập ước lượng cho K3–K6.

## K3–K6: gói ở mức tên

Bốn mốc sau chỉ được chia tới tên gói; Orchestrator viết file gói chi tiết khi mở từng mốc, dựa trên mã và số đo đã có.

| Mốc | Gói mở đầu (tuần tự) | Làn A | Làn B | Làn C | Gói tích hợp |
| --- | --- | --- | --- | --- | --- |
| K3 Ngữ pháp | Hợp đồng đồ thị cảnh, phẳng, rút từ mã K1–K2 | Thư viện động từ với mức năng lượng | Trình dịch đồ thị sang Remotion; bộ kiểm cấu trúc | Số đo đầy đủ: tiêu điểm, tỷ lệ quan hệ và biến đổi, vật mang sang | Viết lại đoạn chuẩn và sáu cảnh vàng bằng ngữ pháp; so số đo với bản mã |
| K4 Tác nhân hình | Hợp đồng bible, bảng phác, nghiệm thu phân đoạn; bộ đề tối thiểu | Pha chữ: Chiến lược, Nghiên cứu, Biên tập trưởng, Biên kịch; lưu bản chụp nguồn | Đạo diễn: bible, khung phong cách, bảng phác; animatic từ bảng phác | Thiết kế cảnh song song; vòng trả lại và thang hạ cấp | Video hai từ từ khoá tới cổng 3; dựng đoạn lời giữ kín; chạy bộ lỗi giữ kín |
| K5 Tự chủ | Chia nghiên cứu và thiết kế theo chương; hợp đồng quyết định | Công cụ có kiểm quyền, cầu dao, tác nhân Sản xuất, chế độ bóng | Provider thứ hai, Rà soát độc lập, tự chuyển đường | Gói cổng, dịch ghi chú thành việc | Bốn tình huống cài lỗi; video 6–8 phút chạy tự chủ |
| K6 Long-form | Bộ đề đầy đủ để đo mỗi lần đổi prompt | Nhịp phim: móc đầu chương, đường cong năng lượng, kiểm lặp cả phim | Nhạc theo chương; lớp nền AI; kiểm giọng ổn định | Tác nhân Animator viết cảnh bằng mã | Video 15 phút |

Ba quy tắc cho Orchestrator khi mở một mốc:

1. Đọc báo cáo mốc trước và sổ; ghi ước lượng của mốc mới vào `build/state.md` trước khi giao gói đầu tiên.
2. Mỗi gói của mốc mới phải có điều kiện xong máy kiểm được; gói nào không viết được như vậy thì tách thành một gói máy kiểm và một điểm chờ người.
3. Nếu điều kiện thoát của một mốc không đạt sau khi đã dùng hết trần vòng, mốc sau không mở; Orchestrator viết báo cáo nêu tiền đề nào đã không đứng và chờ chủ dự án.

## Ngưỡng đã viết lại

Bảy ngưỡng của bản thảo bất khả hoặc không đo được; hội đồng viết lại như sau. Giá trị cụ thể nằm trong `okol.thresholds.json` do chủ dự án giữ.

| Ngưỡng trong bản thảo | Vấn đề | Viết lại |
| --- | --- | --- |
| Sửa một beat tốn dưới 15% một lần dựng đầy đủ | Video 3 phút có khoảng 5 phân đoạn; một phân đoạn đã là khoảng 20% | Đếm: đúng một phân đoạn dựng lại, một nhóm giọng đọc lại, phần còn lại trúng đệm |
| Không quá 15% phân đoạn hạ cấp, trùng với ngưỡng cầu dao | Cầu dao ngắt đúng lúc mốc vừa đủ điều kiện qua | Ngưỡng cầu dao do mã tính và luôn chặt hơn ngưỡng qua mốc; con số chốt sau video hai |
| Sai số mốc từ trung vị 40 ms | Nhỏ hơn nhiễu của việc đánh mốc tay | Hình trong 2 khung quanh mốc ở 95% mốc; được sớm, không được muộn |
| Lệch hình và tiếng không quá 1 khung khi nối | Nối đúng thì không lệch | Lệch 0 khung, kiểm bằng `framemd5` |
| Đoạn chuẩn đạt khi mọi dòng từ 4 điểm | Không có mức neo cho thang điểm | Thắng hoặc hoà clip neo ở từng dòng người chấm; dòng máy đạt hoặc hỏng |
| Sản xuất trùng quyết định của người từ 80% | Không có cỡ mẫu | So với bộ tình huống chủ dự án gán nhãn trước; báo danh sách bất đồng; cỡ mẫu và ngưỡng do chủ dự án chốt |
| Bắt từ 6 trong 8 lỗi cài sẵn | Cùng bộ lỗi dùng để xây và để chấm | Bắt đủ bộ phát triển; chấm bằng bộ giữ kín |

Ngưỡng của các số đo chuyển động (thời gian đứng yên dài nhất, số vật động cùng lúc, tỷ lệ vật mang sang) chưa có giá trị: chúng được đo trên đoạn chuẩn sau khi chủ dự án nhận nó ở cuối K1, rồi ghi vào file ngưỡng.
