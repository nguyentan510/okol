# Bộ lỗi phát triển

Chín bản hỏng của phân đoạn `c1.s01` (đoạn chuẩn `projects/v1`), mỗi bản làm hỏng đúng một dòng máy của bảng chấm (`docs/rubric.md`), cùng một bản sạch. Dùng để xây và giữ số đo: số đo phải bắt đủ chín lỗi mà không báo sai trên bản sạch. Đây là bộ lỗi phát triển của `docs/design.md` ("Chấm chất lượng"); bộ lỗi giữ kín dùng để chấm nằm ngoài repo. Lý do chọn lỗi: `docs/adr/0021-bo-loi-phat-trien.md`.

Ca thử: `packages/verify/metrics/faults.test.ts`. Ca thử chỉ đọc các file ở đây, không dựng lại, không cần Chrome.

```
node --test packages/verify/metrics/faults.test.ts
```

## Cấu trúc

| Đường dẫn | Nội dung |
| --- | --- |
| `thresholds.json` | Bản đóng băng của `okol.thresholds.json` lúc tạo bộ lỗi; ca thử truyền qua `--thresholds`, không đọc file ngưỡng sống |
| `clean/` | Đầu vào của bản sạch: `boxes.jsonl`, `timeline.json`, `board.json`, `spec.json`, `script.json`, `actor-cues.json`, `groups.json`, `events.json`, và `scene.patch` (cách có `spec.json` hai cảnh, xem dưới) |
| `<nn>-<dòng>-<slug>/` | Một lỗi: `fault.json` (dòng, mô tả, cách cài, mã lỗi mong đợi) và đúng các đầu vào mà lệnh của dòng đó cần; lỗi sửa mã cảnh có thêm `scene.patch` |
| `reproduce.ts` | Tái tạo một lỗi hoặc bản sạch từ `projects/v1` và so với file đã lưu |

Đầu vào theo dòng (tên file trong thư mục lỗi):

| Dòng | Lệnh `node packages/verify/metrics/cli.ts` | Đầu vào |
| --- | --- | --- |
| cue | `cue` | `boxes.jsonl`, `timeline.json`, `board.json`, `actor-cues.json` |
| stagger | `stagger` | `boxes.jsonl`, `groups.json` |
| rhythm | `rhythm` | `boxes.jsonl` |
| curve | `curve` | `boxes.jsonl` |
| sound | `sound` | `boxes.jsonl`, `events.json` |
| focus | `focus` | `boxes.jsonl`, `timeline.json`, `board.json` |
| carry | `carry` | `boxes.jsonl`, `timeline.json`, `board.json`, `spec.json` |
| text | `text` | `boxes.jsonl`, `board.json`, `script.json` |

Phân đoạn là `c1.s01`. `timeline.json` và `script.json` là bản của `projects/v1`, `board.json` là `projects/v1/board/c1.s01.json` (lỗi `focus` và `text` sửa file này). `actor-cues.json` và `groups.json` suy từ bảng phác và `packages/verify/art/parts.v1.json` theo cách của `projects/v1/review/k1-05.md` mục 2. `events.json` của bản sạch có hai tiếng, ở khung 94 và 200, đều trùng một chuyển động bắt đầu.

Bản sạch chia `c1.s01` thành hai cảnh ở khung 109 (`spec.json` có `frames` 109 và 122; cảnh hai là bản sao nguyên văn của cảnh một) để dòng `carry` đo thật trên một ranh giới: `projects/v1` không có phân đoạn nào nhiều hơn một cảnh, nên với đặc tả gốc dòng này không có ranh nào để đo. `boxes.jsonl` của bản sạch giống từng byte `boxes.jsonl` dựng từ `projects/v1` nguyên gốc, vì cảnh thấy khung của phân đoạn chứ không thấy khung của cảnh.

## Lệnh tái tạo

Chạy từ gốc repo sau `pnpm install --frozen-lockfile`. Lệnh in `giống hệt bản đã lưu` cho từng file và thoát 0 khi khớp. Lỗi sửa mã cảnh cần Chrome và ffmpeg, mất khoảng 20 giây mỗi lỗi (máy 4 lõi). Đầu ra ở `.cache/faults-dev/<tên>` (đã gitignore).

| Thư mục | Cách cài | Lệnh |
| --- | --- | --- |
| `clean` | `scene.patch`: tách phân đoạn thành hai cảnh, cảnh hai là bản sao | `node fixtures/faults-dev/reproduce.ts clean` |
| `01-cue-late` | Sửa mã cảnh: hạt cát hiện ở khung 208 cố định thay vì theo mốc lời (muộn 8 khung) | `node fixtures/faults-dev/reproduce.ts 01-cue-late` |
| `02-stagger-together` | Sửa mã cảnh: bóng trả lời hiện cùng lúc bóng hỏi | `node fixtures/faults-dev/reproduce.ts 02-stagger-together` |
| `03-rhythm-movers` | Sửa mã cảnh: thêm vật phụ luôn chuyển động, thành sáu vật cùng lúc | `node fixtures/faults-dev/reproduce.ts 03-rhythm-movers` |
| `04-curve-linear` | Sửa mã cảnh: một đám mây phụ trôi tuyến tính 16 khung | `node fixtures/faults-dev/reproduce.ts 04-curve-linear` |
| `09-curve-linear-appear` | Sửa mã cảnh: chữ `câu hỏi` hiện ra bằng nội suy tuyến tính 14 khung, trượt 240 điểm ảnh (WP-K1-N9) | `node fixtures/faults-dev/reproduce.ts 09-curve-linear-appear` |
| `05-sound-lag` | Sửa đầu vào: tiếng thứ hai ở khung 207 thay vì 200 | `node fixtures/faults-dev/reproduce.ts 05-sound-lag` |
| `06-focus-still` | Sửa đầu vào: tiêu điểm của beat `c1.b01` đặt vào `hat-cat`, vật chưa xuất hiện | `node fixtures/faults-dev/reproduce.ts 06-focus-still` |
| `07-carry-cut` | Sửa mã cảnh: tách hai cảnh, cảnh hai dựng nền và khung chat với mã vật mới | `node fixtures/faults-dev/reproduce.ts 07-carry-cut` |
| `08-text-verbatim` | Sửa đầu vào: chữ thiết kế của beat `c1.b02` chép nguyên lời đọc | `node fixtures/faults-dev/reproduce.ts 08-text-verbatim` |

Đổi `okol.thresholds.json` không làm đổi bộ lỗi: ca thử đọc `thresholds.json` đóng băng. Khi chủ dự án chốt ngưỡng mới, chạy lại ca thử với ngưỡng đó (đổi `--thresholds`) và ghi kết quả vào ADR mới.

## Ngoài phạm vi

Bộ lỗi chưa phủ khai báo `handoff` của dòng `carry` và chưa phủ bốn dòng người (`reason`, `depth`, `understand`, `slide-test`). Điểm mù của dòng `curve` (vật vừa hiện ra) đã được WP-K1-N9 sửa và phủ bằng lỗi `09-curve-linear-appear`; xem ADR 0021.
