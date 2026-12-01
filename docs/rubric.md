# Bảng chấm

Bảng chấm có mười hai dòng: tám dòng máy, mỗi dòng một lệnh có mã thoát; bốn dòng người, mỗi dòng một khuôn so cặp kèm clip neo. Nguồn thiết kế là mục "Chấm chất lượng" của `docs/design.md`; file này là bản thực thi. Mã nằm ở `packages/verify/metrics/`; lý do chọn tham số và số đo ở `docs/adr/0016-ngung-motion-va-determinism.md`.

## 1. Cách chạy

Mọi lệnh có dạng:

```
node packages/verify/metrics/cli.ts <dòng> [--cờ giá-trị ...]
```

| Mã thoát | Nghĩa |
| --- | --- |
| 0 | Đạt |
| 1 | Đo xong và hỏng; mỗi lỗi một dòng trên stderr, số đo ở JSON trên stdout |
| 2 | Gọi sai, hoặc ngưỡng cần dùng còn `null` trong file ngưỡng (`METRICS_THRESHOLD_UNSET`), hoặc dòng người chưa được chấm (`PAIR_PENDING`) |

Ngưỡng đọc từ `okol.thresholds.json`. Cờ `--thresholds <file>` trỏ tới file ngưỡng khác để thử giá trị đề xuất; `packages/verify/metrics/fixtures/thresholds.candidate.json` là đề xuất của ADR 0016. Lệnh không bao giờ tự đặt ngưỡng thay cho giá trị `null`.

Tham số của số đo chưa có khoá trong `okol.thresholds.json` (đứng ở `Params` trong `packages/verify/metrics/lib.ts`, ghi đè bằng `--params <file>`) là giá trị đề xuất, chưa chốt; ADR 0016 liệt kê chúng và đề nghị khoá.

Mốc lời ở khung 0 của phân đoạn (dòng 1): vật đã hiện ở khung 0 (có hộp, độ mờ từ 0,5, kích thước dương) được tính là đã tới ở khung 0, `lateBy` bằng 0, kể cả khi vật giữ yên vài khung cho handoff. Lý do: phép đo chuyển động chỉ xét từ khung 1 nên không thấy vật đã có sẵn. Vật chưa hiện ở khung 0 thì vẫn tính theo khung bắt đầu chuyển động và báo muộn như cũ.

Dữ liệu vào là `boxes.jsonl` của một phân đoạn (khung tính từ đầu phân đoạn, như `renderSegment` ghi), kèm timeline, bảng phác và đặc tả phân đoạn của chính phân đoạn đó.

## 2. Dòng máy

| # | Dòng | Ai chấm | Lệnh | Đạt khi | Ngưỡng | Ca thử |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Khớp lời | Máy | `cue --boxes B --timeline T --segment S --board BP [--actor-cues F]` | Hình tới trong `cue.maxFramesFromCue` khung quanh mốc ở `cue.shareOfCuesWithin` mốc; không mốc nào muộn nếu `cue.lateAllowed` là false | `cue.*` | `cue`, `checks.test.ts` |
| 2 | So le | Máy | `stagger --boxes B --groups G` | Mỗi vật có nhiều bộ phận: các bộ phận không đồng thời bắt đầu và đồng thời dừng (lệch ít nhất `staggerMinSpreadFrames` khung ở đầu hoặc cuối) | tham số đề xuất | `stagger` |
| 3 | Nhịp | Máy | `rhythm --boxes B` | Thời gian đứng yên dài nhất không quá `motion.maxIdleSeconds`; số vật chuyển động cùng lúc không quá `motion.maxSimultaneousMovers` | `motion.maxIdleSeconds`, `motion.maxSimultaneousMovers` | `rhythm` |
| 4 | Đường cong | Máy, một phần | `curve --boxes B` | Không đoạn chuyển động liên tục từ `curveMinRunFrames` khung nào có vận tốc gần hằng (độ biến thiên tốc độ nhỏ hơn `curveMinSpeedVariation`); khung vật đang hiện ra (độ mờ dưới 0,5) không tính vào tốc độ, nên vật hiện ra bằng chuyển động tuyến tính cũng bị bắt | tham số đề xuất | `curve` |
| 5 | Tiếng theo hình | Máy, một phần | `sound --boxes B --events E` | Tiếng động trùng một mốc bắt đầu chuyển động trong `cue.maxFramesFromCue` khung ở `cue.shareOfCuesWithin` tiếng; chưa kiểm tiếng có đúng loại | `cue.*` | `sound` |
| 6 | Dẫn mắt | Máy, khi có khai báo | `focus --boxes B --timeline T --segment S --board BP` | Mỗi beat đúng một `focus`; vật tiêu điểm chuyển động trong beat (cửa sổ mở sớm `cue.maxFramesFromCue` khung vì `useCue` cho hình tới sớm) | `cue.maxFramesFromCue` | `focus` |
| 7 | Liên tục (lượng) | Máy, khi có khai báo | `carry --boxes B --timeline T --segment S --board BP --spec SP [--handoffs 0,2]` | Tỷ lệ ranh giới cảnh có vật của bảng phác hiện rõ ở hai khung kề ranh (hoặc có `handoff` khai) không dưới `motion.minCarryRatio` | `motion.minCarryRatio` | `carry` |
| 8 | Chữ | Máy | `text --boxes B --board BP --script SC` | Chữ thiết kế hiện đủ `textBaseFrames + textFramesPerWord × số từ` khung và không trùng nguyên lời đọc của beat | tham số đề xuất | `text` |

Ngoài tám dòng, hai lệnh phụ trợ dùng cùng giao thức mã thoát:

| Lệnh | Việc | Ngưỡng |
| --- | --- | --- |
| `determinism --a DIR --b DIR --mode exact\|relaxed` | So hai thư mục khung PNG: `exact` so hash, `relaxed` so SSIM theo ô và sai khác điểm ảnh | `determinism.relaxedMinGridSsim`, `determinism.relaxedMaxPixelDiff` |
| `anchors [--strict true]` | Kiểm khuôn so cặp và clip neo; `--strict` đòi mọi neo đã có mốc bắt đầu và kết thúc | không |

Khai báo đầu vào:

- `G` (nhóm bộ phận): mảng `[{ "object": "ly-ca-phe", "parts": ["than-ly", "quai-ly"] }]`; mã diễn viên trong `boxes.jsonl`.
- `E` (sự kiện tiếng): mảng `[{ "frame": 42, "label": "vut" }]`, khung nguyên.
- `--actor-cues`: mảng `[{ "actor", "beatId", "wordIndex" }]`. Khi bỏ trống, lệnh lấy các mốc gắn có `text: null` của bảng phác (mốc từ đầu beat, `wordIndex` 0).
- Khung "tới" của một diễn viên là khung bắt đầu một đoạn chuyển động (kể cả hiện ra từ độ mờ 0) gần mốc nhất; diễn viên không bao giờ chuyển động là mốc chưa giải được và làm hỏng dòng.

## 3. Dòng người

Mỗi dòng người dùng khuôn so cặp trong `packages/verify/metrics/human/pairs.json`: câu hỏi, cách đặt clip cạnh clip neo, và danh sách clip neo. Chủ dự án chọn thắng, hoà hoặc thua cho từng dòng; đạt khi thắng hoặc hoà ở mọi dòng (`docs/design.md`). Kết quả ghi vào một file theo mẫu `packages/verify/metrics/human/pair-result.template.json`, rồi:

```
node packages/verify/metrics/cli.ts pair --file <file kết quả>
```

Mã thoát: 0 khi mọi dòng thắng hoặc hoà; 1 khi có dòng thua; 2 khi còn dòng chưa chấm.

| # | Dòng | Ai chấm | Câu hỏi | Lệnh kiểm khuôn | Lệnh ghi nhận kết quả |
| --- | --- | --- | --- | --- | --- |
| 9 | Có lý do (`reason`) | Người | Mỗi chuyển động diễn đạt một ý trong lời đọc ở đúng chỗ đó không? | `anchors` | `pair` |
| 10 | Chiều sâu và chất của liên tục (`depth`) | Người | Giữa các cảnh có lớp trước sau, máy quay có chủ đích, biến đổi có nghĩa không? | `anchors` | `pair` |
| 11 | Hiểu (`understand`) | Người | Tắt tiếng, người xem có nắm được ý chính không? | `anchors` | `pair` |
| 12 | Phép thử slide (`slide-test`) | Người | Chỉ xem khung cuối mỗi cảnh thì có mất thông tin không? | `anchors` | `pair` |

### Clip neo

Repo chỉ lưu link và mốc khung; không tải clip, không có hash, không có file video nào trong repo (HG-K1-4, 30/11/2026, `build/human.md`). Mỗi neo trong `pairs.json` có:

| Khoá | Nghĩa |
| --- | --- |
| `link` | Link YouTube của video tham chiếu |
| `startFrame`, `endFrame` | Mốc bắt đầu và kết thúc đoạn neo, số khung nguyên ở 30 khung/giây tính từ đầu video tham chiếu; `null` là chưa đánh dấu |

Năm neo là năm video tham chiếu của chủ dự án (`build/human.md`, điểm chờ 0). Cả năm dùng mốc mặc định 0:30–1:10, tức khung 900–2100 (HG-K1-4, phương án C2); so cặp xem trực tuyến (phương án D1). `anchors --strict true` thoát 0 khi đủ mốc. Neo hỏng là bộ lỗi phát triển của `WP-K1-07`, chưa có ở gói này.

## 4. Điều chưa đo được

- Dòng 4 và 5 chỉ đo một phần: đường cong chỉ bắt vận tốc hằng, không phán đoán dáng đường cong; tiếng chỉ so thời điểm, không biết tiếng có hợp hình.
- Số đo chạy trên `boxes.jsonl`, nên chỉ thấy diễn viên có `data-box`. Vật vẽ không qua `boxProps` không được đo.
- Dòng 2 cần khai nhóm bộ phận; `boxes.jsonl` không ghi vật nào là bộ phận của vật nào.
