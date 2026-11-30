# 0020 — `filter` CSS trên lớp lớn làm hai lần dựng khác hash; dùng lớp phủ trong SVG

Cảnh bằng mã của đoạn chuẩn không dùng `filter` CSS trên lớp phủ gần toàn khung: làm mờ hoặc tối nền bằng lớp phủ màu trong SVG. `filter` trên vật nhỏ vẫn cho hash khung trùng. Kit và phép đo không đổi.

## Bối cảnh

Khi viết `projects/v1/scenes/c1.s01/sc1.tsx` (`WP-K1-05`), nền `bai-bien` (2304×1296 điểm ảnh, chịu thu phóng của máy quay) lùi xuống ở beat 1 bằng `filter: saturate() brightness()`. `determinism --mode exact` trên hai lần dựng cùng đầu vào báo khung khác hash, trong khi hai phân đoạn còn lại (chỉ có `filter` trên vật nhỏ) trùng hash. Câu hỏi "cần kiểm chứng": `filter` nào gây lệch.

## Phép thử

Container 4 lõi, Node 22, Remotion 4.0.547, `concurrency` 4, mỗi biến thể dựng hai lần bằng `renderSegment` và so bằng `node packages/verify/metrics/cli.ts determinism --mode exact`.

| Biến thể của `c1.s01` (231 khung) | Khung khác hash |
| --- | --- |
| `filter` trên nền `bai-bien` lớn và trên điện thoại khi trượt (bản đầu, ngày 30/11/2026) | 43 |
| Chỉ `filter` trên nền `bai-bien` (bản dựng lại để xác nhận ngày 30/11/2026) | 20 |
| Không `filter` trên lớp lớn; nền tối bằng `<rect>` phủ màu `#7f8a99` trong SVG, điện thoại tối bằng `<rect>` đen | 0 |
| `c1.s02` (`filter` trên hạt cát, chip, nền nhà máy sạch) | 0 |
| `c1.s03` (`filter` trên chip, trung tâm dữ liệu toàn khung thu nhỏ, điện thoại) | 0 |

Các khung lệch nằm rải trong các đoạn nền hoặc máy quay đang chuyển động, không có quy luật theo số khung. Chưa tách được `saturate` hay `brightness` là nguyên nhân riêng, và chưa biết vì sao trung tâm dữ liệu toàn khung có `brightness` mà vẫn trùng.

## Quyết định

| Thứ | Quyết định |
| --- | --- |
| Quy ước cho cảnh bằng mã | Không đặt `filter` trên lớp lớn đang được máy quay thu phóng; làm tối hoặc nhạt màu bằng lớp phủ màu trong SVG |
| Chưa thành luật lint | Lint cảnh không cấm `filter`; đây là khuyến nghị tới khi có phép thử rộng hơn |
| Phép đo | Không đổi |

## Đường lùi

Nếu về sau `filter` trên lớp lớn cần thiết: đặt phân đoạn đó ở `determinism: relaxed` (kiểm SSIM theo ô) thay vì `exact`, sau khi chủ dự án chấp nhận.

## Chưa kiểm

- Nguyên nhân gốc (raster của Chrome với lớp có bộ lọc lớn và biến đổi tỷ lệ), máy mục tiêu và Chrome khác bản đã ghim.
- Cùng bài thử ở `concurrency` 1.
