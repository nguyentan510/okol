# 0022 — Concurrency mặc định sau K1: giữ 4

Đề xuất giữ `concurrency` mặc định là 4 (bằng số lõi). Số đo K1 trên `projects/v1` và hai cảnh vàng cho khung/giây tăng gần tuyến tính từ 1 tới 4, RAM đỉnh 1.440 MB, hash khung trùng ở mọi mức. Trạng thái: đề xuất, chờ chủ dự án xác nhận (có một điểm lệch trên 10% ở mục "Độ nhiễu").

## Bối cảnh

`docs/k0-report.md` đo `concurrency` 2, 3, 4 trên cảnh đơn giản của `fixtures/demo` và đề xuất 4, với lưu ý (chưa kiểm) rằng cảnh nặng hơn có thể tốn RAM và lõi hơn. K0 chưa đo mức 1 và chưa đo cảnh thật. Gói `WP-K1-N8` đo lại trên ba phân đoạn `projects/v1` (1.132 khung) và hai cảnh vàng `goldens/qua-trinh` (315 khung), `goldens/so-sanh` (385 khung).

## Cách đo

- Lệnh: `node bench/src/cli.ts matrix-k1` (lệnh mới của gói này, dùng lại `measureSegment`, `TreeSampler` và khoá máy `bench/.lock`). Kết quả đầy đủ ở `bench/results/k1-concurrency.json`.
- Máy: container Builder, 4 lõi, không GPU; `lscpu` và `free -m` ghi trong file kết quả (`machine.lscpu`, `machine.free`). Một mình trên máy, không Builder nào khác chạy; các nguồn chạy lần lượt.
- Thứ tự: một lần khởi động cho mỗi phân đoạn ở `concurrency` 2 (bỏ khỏi số đo, ghi ở `warmup`), rồi hai vòng; mỗi vòng `concurrency` 1, 2, 3, 4 và mỗi mức chạy đủ ba nguồn. Mỗi (mức, nguồn) có đúng hai lần đo.
- Khung/giây = số khung ÷ thời gian pha `render` của `renderSegment` (mở Chrome, khởi động, dựng khung). Pha này gộp ba việc mà K0 tách riêng, nên số ở đây thấp hơn số khung/giây của K0 và không so thẳng với K0 (xem ADR 0011, dòng "Pha mất"). Tổng giây là thời gian tường của cả nguồn: gói webpack (trúng đệm), dựng và mã hoá.
- RSS đỉnh là đỉnh của cả cây tiến trình, mẫu 500 ms.
- Gói webpack: đã nằm trong đệm lúc đo (lần chạy đầu của lệnh này bị dừng giữa chừng vì hết thời gian chờ của công cụ, rồi chạy lại từ đầu; số đo dưới đây là của lần chạy lại hoàn chỉnh). Vì vậy tổng giây ở đây không gồm chi phí gói lần đầu, và con số "9–14 giây mỗi phân đoạn" của K0 không áp dụng sau ADR 0011.

## Kết quả

Trung bình hai lần (RSS là lần cao hơn trong hai lần):

| Nguồn | Khung | `concurrency` | Khung/giây | Tổng giây | RSS đỉnh |
| --- | --- | --- | --- | --- | --- |
| `projects/v1` | 1.132 | 1 | 8,20 | 151,5 | 741 MB |
| `projects/v1` | 1.132 | 2 | 16,15 | 83,5 | 987 MB |
| `projects/v1` | 1.132 | 3 | 22,70 | 64,3 | 1.197 MB |
| `projects/v1` | 1.132 | 4 | 28,56 | 53,2 | 1.440 MB |
| `goldens/qua-trinh` | 315 | 1 | 8,40 | 40,2 | 699 MB |
| `goldens/qua-trinh` | 315 | 2 | 15,95 | 22,7 | 892 MB |
| `goldens/qua-trinh` | 315 | 3 | 22,57 | 16,9 | 1.077 MB |
| `goldens/qua-trinh` | 315 | 4 | 28,77 | 14,1 | 1.265 MB |
| `goldens/so-sanh` | 385 | 1 | 8,45 | 48,6 | 687 MB |
| `goldens/so-sanh` | 385 | 2 | 16,62 | 26,2 | 864 MB |
| `goldens/so-sanh` | 385 | 3 | 24,40 | 18,9 | 1.051 MB |
| `goldens/so-sanh` | 385 | 4 | 31,77 | 15,4 | 1.230 MB |

Gộp cả năm nguồn-lượt (tổng khung ÷ tổng giây dựng khung):

| `concurrency` | Khung/giây | So với mức 1 | RSS đỉnh | Tổng giây trung bình ba nguồn (cộng lại) |
| --- | --- | --- | --- | --- |
| 1 | 8,28 | 1,00× | 741 MB | 240,3 |
| 2 | 16,21 | 1,96× | 987 MB | 132,5 |
| 3 | 23,00 | 2,78× | 1.197 MB | 100,2 |
| 4 | 29,17 | 3,52× | 1.440 MB | 82,6 |

Tất định: hash PNG từng khung của mọi lần đo ở mức 2, 3, 4 và lần đo thứ hai của mức 1 trùng lần đo đầu của mức 1, trên cả năm nguồn: lệch 0 khung (`hashMismatchesTotal` = 0 trong file kết quả).

## So với K0

- Hướng giống K0: khung/giây tăng theo `concurrency` và mức 4 nhanh nhất. K0: 17,8, 22,9, 28,3 ở mức 2, 3, 4 (số khung chỉ tính pha dựng khung); K1 trên cảnh thật: 16,2, 23,0, 29,2 ở cùng ba mức, tuy định nghĩa khung/giây khác (xem trên), nên chỉ so về hình dạng, không so từng số.
- Mức 1 → 4 tăng 3,52×, tức hiệu suất khoảng 88% trên 4 lõi. Không thấy dấu hiệu tranh lõi với FFmpeg hay Node làm mức 4 chậm hơn mức 3, điều K0 chưa kiểm.
- RAM: 1.440 MB ở mức 4 (9% RAM máy 16.087 MB), thêm khoảng 150–250 MB mỗi bậc. Thấp hơn đỉnh 2.459 MB của K0: số RSS K0 gồm cả giai đoạn gói webpack trong tiến trình, nay gói chung đã trúng đệm (chưa kiểm là nguyên nhân duy nhất).
- Cảnh vàng không nặng hơn cảnh K0 theo số đo này: khung/giây tương đương `projects/v1`. Cảnh có nhoè WebGL hay ảnh lớn vẫn chưa nằm trong số đo.

## Độ nhiễu

Hai lần cùng (mức, nguồn) lệch dưới 10% ở 11 trên 12 ô; mức 1 và 2 lệch dưới 3,1%. Một ô lệch trên 10%: `goldens/qua-trinh` ở `concurrency` 4, 30,75 và 26,78 khung/giây (lệch 14,8%). Hai ô khác ở mức 4 lệch 4,8% và 7,9%, cùng chiều (vòng 2 chậm hơn vòng 1). Nguyên nhân chưa kiểm. Điều này không đổi thứ tự (mức 4 vẫn nhanh nhất, kể cả lần chậm nhất của nó, 26,78, nhanh hơn lần nhanh nhất của mức 3, 25,19), nhưng quy tắc của gói yêu cầu dừng và hỏi.

## Đề xuất

Giữ `concurrency` mặc định 4.

- Lý do: nhanh nhất trên cả năm nguồn-lượt; tăng 27% so với mức 3 (gộp 29,17 so với 23,00 khung/giây); RAM 1.440 MB không phải ràng buộc; hash khung trùng.
- Điều kiện: không có việc nào khác chạy cùng lúc trên máy (khoá máy, `CLAUDE.md` quy tắc 5).
- Đề xuất này không đổi giá trị mặc định hiện hành (4), nên không cần đổi mã.
- Mức 3 vẫn là phương án dự phòng nếu K2 thấy dựng khung tranh lõi với việc khác.

## Chưa kiểm

- Nguyên nhân chênh 14,8% của `goldens/qua-trinh` ở mức 4 (nhiễu máy dùng chung, nhiệt, hay vòng 2 thật sự chậm hơn).
- Chi phí gói webpack lần đầu của `projects/v1` và hai cảnh vàng: đã trúng đệm lúc đo.
- Dựng hai phân đoạn cùng lúc, cảnh nặng (nhoè WebGL, ảnh lớn), và máy thứ hai.
