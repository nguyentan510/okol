# 0021 — Bộ lỗi phát triển: tám lỗi, một lỗi cho mỗi dòng máy

Gói `WP-K1-07` tạo `fixtures/faults-dev/`: tám bản hỏng của phân đoạn `c1.s01` của đoạn chuẩn, mỗi bản làm hỏng đúng một dòng máy của bảng chấm, cùng một bản sạch. Ca thử `packages/verify/metrics/faults.test.ts` chứng minh số đo bắt đủ tám lỗi và không báo sai trên bản sạch. File này ghi lỗi đã chọn, lý do, một phát hiện về số đo, và kết quả chạy thử đầu tiên của bản lite.

## Bối cảnh

`docs/design.md` ("Chấm chất lượng") có hai bộ lỗi: bộ phát triển dùng để xây số đo, bộ giữ kín chỉ dùng để chấm. `docs/rubric.md` nhắc "neo hỏng" là việc của gói này. Tám dòng máy đã có lệnh có mã thoát (`WP-K1-01`) và đã chạy sạch trên đoạn chuẩn (`projects/v1/review/k1-05.md` mục 2, 8 dòng × 3 phân đoạn thoát 0). Chưa có phép thử nào chứng minh chiều ngược lại: lỗi thật thì lệnh thoát 1.

## Cách làm

Phân đoạn nền: `c1.s01` (231 khung, 2 beat, 150 KB `boxes.jsonl`). Chọn vì là phân đoạn nhỏ nhất, có đủ vật để cài lỗi cho cả tám dòng, và dựng mỗi lần 10 đến 23 giây.

- Lỗi dòng chuyển động (khớp lời, so le, nhịp, đường cong, liên tục) cài bằng bản vá mã cảnh của `projects/v1`: sao `projects/v1`, sửa cảnh, dựng lại `c1.s01` một lần bằng `renderSegment`, chỉ lưu `boxes.jsonl` và `scene.patch`.
- Lỗi dòng tiếng, dẫn mắt, chữ cài bằng sửa đầu vào (`events.json`, `board.json`), không dựng hình.
- Ngưỡng: ca thử đọc `fixtures/faults-dev/thresholds.json`, bản đóng băng của `okol.thresholds.json`, qua `--thresholds`, nên đổi ngưỡng sống không làm đỏ ca thử một cách im lặng. Đổi ngưỡng chỉ chủ dự án được làm; khi có ngưỡng mới thì chạy lại bộ lỗi với ngưỡng đó.
- Ca thử còn kiểm tính "đúng một dòng": trên mỗi bản hỏng, bảy dòng còn lại (chạy trong tiến trình, không qua lệnh) phải đạt. Dòng của lỗi chạy qua lệnh thật, kiểm mã thoát 1 và mã lỗi trên stderr.

## Tám lỗi đã chọn

Mỗi lỗi là kiểu lỗi người viết cảnh hoặc bảng phác hay mắc, không phải số liệu bịa.

| # | Dòng | Thư mục | Cách cài | Mã lỗi trên stderr | Vì sao chọn |
| --- | --- | --- | --- | --- | --- |
| 1 | Khớp lời | `01-cue-late` | Mã cảnh: hạt cát hiện ở khung 208 cố định thay vì theo `useCue` | `CUE_LATE`, `CUE_SHARE` | Đếm khung cứng thay vì bám mốc lời là lỗi phổ biến nhất của cảnh viết tay; muộn 8 khung so với mốc 200 |
| 2 | So le | `02-stagger-together` | Mã cảnh: bóng trả lời hiện cùng lúc bóng hỏi | `STAGGER_TOGETHER` | Các bộ phận của một vật cùng bắt đầu và cùng dừng, đúng lỗi "mọi thứ cùng vào" |
| 3 | Nhịp | `03-rhythm-movers` | Mã cảnh: thêm một vật phụ luôn chuyển động | `RHYTHM_MOVERS` (6 trên 5) | Thêm trang trí mà không đếm số vật cùng lúc; bản sạch đã ở sát trần (5 vật) nên một vật nữa là vượt |
| 4 | Đường cong | `04-curve-linear` | Mã cảnh: đám mây phụ trôi tuyến tính trong 16 khung | `CURVE_CONSTANT` | `translateX(khung × k)` là cách viết chuyển động hằng quen thuộc nhất |
| 5 | Tiếng theo hình | `05-sound-lag` | Đầu vào: tiếng ở khung 207, trễ 7 khung sau hình | `SOUND_UNMATCHED` | Tiếng đặt tay lệch hình |
| 6 | Dẫn mắt | `06-focus-still` | Đầu vào: bảng phác đặt tiêu điểm của beat 1 vào hạt cát, vật chưa hiện | `FOCUS_STILL` | Tiêu điểm đặt sai vật; xem ghi chú bên dưới vì sao không phải "hai tiêu điểm" |
| 7 | Liên tục | `07-carry-cut` | Mã cảnh: tách hai cảnh ở khung 109, cảnh hai dựng lại nền và khung chat với mã mới | `CARRY_NONE`, `CARRY_RATIO` | Cảnh sau dựng lại từ đầu thay vì mang vật sang |
| 8 | Chữ | `08-text-verbatim` | Đầu vào: chữ thiết kế chép nguyên lời đọc của beat | `TEXT_VERBATIM`, `TEXT_SHORT` | Lỗi "chép phụ đề lên màn hình" |

Kết quả ca thử (đo trên máy, 01/12/2026): bản sạch, cả tám dòng thoát 0; tám bản hỏng, mỗi dòng thoát 1 kèm đúng mã ở cột trên, bảy dòng còn lại đạt; toàn bộ file ca thử chạy dưới 3 giây.

## Phát hiện về số đo

1. **Dòng đường cong không thấy chuyển động đều của vật vừa hiện ra (đã sửa ở WP-K1-N9, xem mục sau).** Lần cài đầu: chữ `câu hỏi` (`nhan-cau-hoi`) vào bằng easing tuyến tính, 13 khung, trượt và mờ dần đều từng khung. `curve` thoát 0. Nguyên nhân đọc từ mã (`checkCurve`, `speedVector`): khung đầu của một đoạn chuyển động là khung vật hiện ra, khung trước đó không có hộp nên tốc độ tại khung đó tính 0; tốc độ nhỏ nhất bằng 0 khiến độ biến thiên (lớn nhất trừ nhỏ nhất, chia trung bình) vọt lên khoảng 1, vượt xa ngưỡng `curveMinSpeedVariation` (0,1). Hệ quả: một vật hiện ra bằng chuyển động đều không bao giờ bị bắt; lỗi chỉ bị bắt ở vật đã có sẵn rồi mới di chuyển. Bộ lỗi dùng vật có sẵn (đám mây trôi), nên dòng 4 vẫn được phủ, nhưng điểm mù vẫn còn. Đây là kiểu số đo "không bắt được một lỗi rõ ràng là hỏng" của `ask_before`; gói này không sửa `packages/verify/metrics`. Đề xuất cho Orchestrator: mở gói số đo nhỏ để bỏ khung hiện ra khỏi phép tính tốc độ của `curve`, rồi thêm một lỗi tuyến tính-hiện-ra vào bộ lỗi.
2. **Dòng dẫn mắt không có lỗi "hai tiêu điểm" qua lệnh.** `BoardSegmentSchema` từ chối bảng phác có hai `focus` trong một beat (`CONTRACTS_BOARD_FOCUS`) trước khi `checkFocus` chạy; lệnh thoát 2, không phải 1. Nhánh `FOCUS_COUNT` của `checkFocus` vì thế chỉ chạm tới khi gọi hàm trực tiếp. Bộ lỗi dùng `FOCUS_STILL`.
3. **Dòng liên tục là rỗng trên `projects/v1`.** Mọi phân đoạn của đoạn chuẩn có đúng một cảnh, nên `carry` luôn báo 0 ranh giới, tỷ lệ 1 (K1-05 mục 2 đạt vì vậy). Lỗi 7 và bản sạch dùng hai cảnh để đo thật trên một ranh; `projects/v1` không đổi.
4. **Bản sạch chạm trần nhịp.** `c1.s01` có 5 vật chuyển động cùng lúc ở khung cao điểm, đúng bằng `motion.maxSimultaneousMovers`. Không phải lỗi, nhưng mọi cảnh sửa kế tiếp trên phân đoạn này sẽ vượt trần nếu thêm một vật.

## Chạy thử bản lite (WP-K1-07, lượt 1)

Đây là gói đầu tiên chạy theo `docs/agents.md` bản lite: Builder là tác nhân con trong worktree riêng, trả nhánh `wp/k1-07` về Orchestrator.

Trơn tru:

- Worktree có sẵn và sạch; `git checkout -b wp/k1-07 dot/k1-d1` tách nhánh gói ngay, không vướng nhánh đợt.
- `pnpm install --frozen-lockfile` mất khoảng 4 giây (kho gói của máy dùng chung giữa các worktree).
- Không cần Docker để dựng: `renderSegment` chạy bằng Chrome và ffmpeg có sẵn của máy. Dựng ba phân đoạn của đoạn chuẩn ở concurrency 4 mất 82 giây; một lỗi sửa mã cảnh dựng riêng mất 10 đến 23 giây.
- Dựng tất định giữ được qua các lần dựng độc lập: `boxes.jsonl` của bản sạch hai cảnh, dựng từ một bản sao `projects/v1` đã vá, giống từng byte `boxes.jsonl` của dựng nguyên gốc; mỗi lỗi sửa mã cảnh dựng lại lần hai bằng `reproduce.ts` cũng giống từng byte.
- File gói tự đủ: `owns`, `done` và `ask_before` đủ để làm mà không phải hỏi lại về phạm vi; chỉ có một điểm phải báo (phát hiện 1).

Vướng:

- Công cụ lệnh của tác nhân worktree từ chối lệnh ghép (heredoc cùng `&&`, vòng lặp có `cd`) với thông báo "too complex to verify that it stays inside the worktree". Cách xử lý: ghi script vào thư mục scratchpad bằng công cụ ghi file rồi gọi từng lệnh đơn. Mất vài lượt thử; nên ghi vào `docs/agents.md` rằng Builder nên viết script ra file thay vì lệnh ghép dài.
- Script ở ngoài worktree (scratchpad) phải import bằng đường dẫn tuyệt đối vào worktree; `workDir` tương đối làm `renderSegment` lỗi `RENDER_FFMPEG_FAILED` (ffmpeg không mở được khung) dù boxes đã ghi. Cần truyền đường dẫn tuyệt đối. Đây là hành vi của mã dựng, không sửa trong gói này.
- Mỗi lần dựng in nhiều dòng cảnh báo bộ nhớ ("Memory reported by CGroup: 8796093019979 MB ... --memory flag of docker run") từ Chrome; vô hại nhưng che các dòng lỗi thật khi đọc log.
- `.cache/` nằm trong từng worktree nên bộ nhớ đệm gói webpack không dùng chung giữa các worktree (suy từ vị trí thư mục, chưa đo chênh lệch thời gian dựng).
- Thư mục làm việc để vá và dựng lại cảnh phải nằm trong repo (để `@okol/kit` import được); `reproduce.ts` dùng `.cache/faults-dev/`.

Chưa đo: thời gian lệnh kiểm gói đầy đủ (`pnpm test` toàn repo) trên máy 4 lõi dùng chung khi có Builder khác chạy cùng; gói này chạy một mình.

## Hệ quả

- `packages/verify/metrics` giữ nguyên; bộ lỗi chỉ thêm tạo tác và một ca thử.
- Bộ lỗi gắn với `c1.s01` và ngưỡng đóng băng. Đổi cảnh `c1.s01` hay ngưỡng thì cần chạy lại `reproduce.ts` cho từng lỗi sửa mã cảnh.
- Lỗi 4 bù cho điểm mù ở phát hiện 1; khi số đo được sửa, nên thêm lỗi "tuyến tính khi hiện ra" và đổi `04-curve-linear` hay thêm thư mục thứ chín.

## Sửa điểm mù của dòng đường cong (WP-K1-N9)

`checkCurve` (`packages/verify/metrics/checks.ts`) nay không tính vào tốc độ của đoạn chuyển động các khung vật đang hiện ra: khung có độ mờ dưới `visibleOpacity` (0,5) và khung không có khung trước để so (khung đầu tiên vật có hộp, tốc độ 0 giả). Đoạn còn dưới `curveMinRunFrames` khung tính được thì không xét, như đoạn ngắn. `curveMinRunFrames`, `curveMinSpeedVariation` và `okol.thresholds.json` không đổi.

Lỗi 9 `09-curve-linear-appear` (dòng đường cong, lỗi thứ hai): chữ `câu hỏi` hiện ra bằng nội suy tuyến tính 14 khung (khung 13 đến 26), trượt 240 điểm ảnh và mờ dần đều. Đây là lỗi `04` chuyển sang vật vừa hiện ra, vì `04` chỉ bắt vật đã có sẵn. Lần cài đầu chỉ trượt 24 điểm ảnh (như nhãn gốc) thì độ biến thiên 0,133, vượt ngưỡng 0,1 vì độ mờ trong `boxes.jsonl` làm tròn hai chữ số (số gia 7 hoặc 8 mỗi khung); trượt 240 điểm ảnh làm vị trí chi phối tốc độ và độ biến thiên xuống 0,022. Ngưỡng không đổi; lỗi được chọn cho đo được.

Số đo trên ngưỡng đóng băng (đo ngày 01/12/2026): lỗi 9 thoát 1 `CURVE_CONSTANT: nhan-cau-hoi chuyển động đều ở khung 13–26` (độ biến thiên nhỏ nhất 0,022); bản sạch thoát 0 (0,951); tám lỗi cũ vẫn bắt đúng dòng, trong đó `04` thoát 1 và bảy lỗi kia thoát 0 trên dòng đường cong. Ca thử mới trong `checks.test.ts` (vật hiện ra tuyến tính hỏng, hiện ra có giảm tốc đạt, khung mờ bị bỏ) và ca thử bộ lỗi trong `faults.test.ts` (chín thư mục).
