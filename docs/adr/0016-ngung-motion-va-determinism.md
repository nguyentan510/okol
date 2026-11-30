# 0016 — Ngưỡng motion.* và determinism.* đề xuất từ số đo trên fixtures

Gói `WP-K1-01` đề xuất ngưỡng cho `motion.*` và `determinism.*` từ số đo trên `fixtures/demo`; đây là đề xuất tạm, chủ dự án chưa chốt (`okol.thresholds.json` không bị sửa) và phải đo lại trên đoạn chuẩn đã được nhận. Mẫu đo chỉ có ba phân đoạn demo nên chỉ một khoá (`motion.maxIdleSeconds`) có số đo làm nền; các khoá còn lại ghi rõ là ước lượng.

## Bối cảnh

`docs/design.md` ("Chấm chất lượng") ghi ngưỡng số đo "lấy từ đoạn chuẩn đã được nhận, chưa có sẵn con số nào". Đoạn chuẩn chưa tồn tại (`WP-K1-05`). Gói này dựng tám dòng máy thành lệnh có mã thoát (`docs/rubric.md`), nên cần một bộ giá trị để lệnh chạy được; lệnh dừng với mã 2 khi ngưỡng còn `null`, không tự đặt.

## Phép thử đã chạy

Máy: container cloud, 4 lõi, 15 GB RAM, không GPU (máy mục tiêu hiện hành, `build/human.md`). Phép đo không phải phép đo hiệu năng nên không cần khoá máy. Ngày 30/11/2026.

1. Dựng ba phân đoạn của `fixtures/demo` bằng `renderSegment` (`@okol/render`), lưu `boxes.jsonl` vào `packages/verify/metrics/fixtures/demo/`: `c1.s01` (92 khung), `c1.s02` (43 khung), `c2.s01` (130 khung).
2. Chạy các hàm đo trên từng `boxes.jsonl`.
3. Dựng mỗi phân đoạn hai lần ở `concurrency` 1 và 4, so hash PNG và SSIM theo ô lưới 16×9.

### Số đo trên fixtures

| Số đo | c1.s01 | c1.s02 | c2.s01 |
| --- | --- | --- | --- |
| Thời gian đứng yên dài nhất (khung / giây) | 48 / 1,60 | 16 / 0,53 | 49 / 1,63 |
| Số vật chuyển động cùng lúc, lớn nhất | 5 | 1 | 4 |
| Đoạn chuyển động liên tục ≥ 4 khung | 0 | 0 | 2 (độ biến thiên tốc độ nhỏ nhất 0,384) |
| Ranh giới cảnh có vật mang sang | 0 / 1 | không có ranh | không có ranh |
| Chữ thiết kế: khung hiện / khung cần | `200°C`: 18 / 23 | không có | `7 g`: 15 / 31 |
| Khớp lời, lệch lớn nhất (khung; âm là tới sớm) | +53 | không có mốc gắn | −2 |
| Dẫn mắt: beat có tiêu điểm chuyển động | 2 / 2 | 1 / 1 | 3 / 3 |
| Tất định, dựng ở 1 và 4 lõi: khung khác hash | 0 / 92 | 0 / 43 | 0 / 130 |

Với tất định: SSIM nhỏ nhất theo ô và sai khác điểm ảnh lớn nhất ở cả ba phân đoạn là 1 và 0.

Hai phát hiện về fixtures (không sửa, `fixtures/` thuộc gói tuần tự):

- `c1.s01`: bảng phác gắn `ly-ca-phe` với mốc đầu beat `c1.b01` (tư thế `ly-nho-giua-khung`), nhưng mã cảnh chỉ vẽ `ly-ca-phe` từ cảnh 2 (khung 53). Dòng Khớp lời đo muộn 53 khung và hỏng. Đúng là lệch giữa bảng phác và mã cảnh mà dòng này sinh ra để bắt; gói chủ fixtures nên sửa bảng phác hoặc mã cảnh.
- `c1.s01` có một ranh giới cảnh mà không diễn viên nào của bảng phác hiện ở cả hai bên: `hat-ca-phe` rời đi, `ly-ca-phe` vào. Dòng Liên tục đo 0 / 1.

## Quyết định (đề xuất cho chủ dự án)

| Khoá | Đề xuất | Căn cứ |
| --- | --- | --- |
| `motion.maxIdleSeconds` | 2 | Số đo lớn nhất 1,63 giây trên mẫu; làm tròn lên có biên 0,37 giây. Mẫu nhỏ và là cảnh demo, không phải đoạn chuẩn |
| `motion.maxSimultaneousMovers` | 5 | Số đo lớn nhất 5 (cảnh đổi cảnh ở `c1.s01`, tính cả phụ đề). Ước lượng: chưa có căn cứ thẩm mỹ cho mức trần |
| `motion.minCarryRatio` | 0,75 | Ước lượng. Mẫu có một ranh giới, 0 mang sang, nên không suy được từ số đo. Giá trị nghĩa là cứ bốn ranh giới có ít nhất ba mang sang hoặc khai handoff |
| `determinism.relaxedMinGridSsim` | 0,98 | Kế thừa từ ca thử `WP-K0-04` (`render.test.ts`). Mọi cảnh demo dựng ra giống hệt ở 1 và 4 lõi (SSIM 1, sai khác 0), nên không có số đo nào nằm giữa 1 và ngưỡng |
| `determinism.relaxedMaxPixelDiff` | 16 | Cũng kế thừa từ `WP-K0-04`; cùng lý do |

Hai khoá `determinism.*` chỉ hiệu chỉnh được khi có cảnh `determinism: relaxed` thật (nhoè, gradient) ở `WP-K1-06`; tới lúc đó số đo chỉ chứng minh cảnh demo tất định chặt.

### Tham số chưa có khoá

Các tham số dưới đây nằm trong `Params` (`packages/verify/metrics/lib.ts`) vì `okol.thresholds.json` không có khoá cho chúng. Thêm khoá là đổi hợp đồng `thresholds` (gói tuần tự, chủ dự án quyết). Giá trị là ước lượng, chưa đo trên video đạt:

| Tham số | Giá trị | Dòng | Ghi chú |
| --- | --- | --- | --- |
| `staggerMinSpreadFrames` | 1 | So le | Một khung lệch ở đầu hoặc cuối là đủ để "không cùng bắt đầu và cùng dừng" |
| `curveMinRunFrames` | 4 | Đường cong | Đoạn ngắn hơn không đủ khung để phân biệt đường cong với đường thẳng |
| `curveMinSpeedVariation` | 0,1 | Đường cong | (tốc độ lớn nhất − nhỏ nhất) / tốc độ trung bình; `c2.s01` đo 0,384 |
| `textBaseFrames`, `textFramesPerWord` | 15, 8 | Chữ | Khoảng 0,5 giây cộng 0,27 giây mỗi từ (≈ 3,75 từ/giây). Cả hai chữ thiết kế trong demo đều dưới mức này; đó là phát hiện của dòng, không phải lỗi dòng |
| `visibleOpacity` | 0,5 | Khớp lời, liên tục, chữ | Cùng giá trị `cueTimings` đã dùng ở `WP-K0-04` |

## Hệ quả

- `okol.thresholds.json` không đổi; lệnh `rhythm`, `carry`, `determinism --mode relaxed` thoát 2 cho tới khi chủ dự án chốt (`HG` của gói: chọn giá trị `motion.*` và `determinism.*`).
- Khớp lời đo khung tới là khung bắt đầu chuyển động gần mốc nhất, không phải khung hiện đầu tiên như `cueTimings` của `src/metrics.ts`: vật có sẵn từ đầu rồi mới được mốc gọi (ly phóng to) thì cách cũ đo sai −82 khung ở `c2.s01`.
- Dòng Dẫn mắt coi diễn viên đã hiện ở khung đầu phân đoạn là đã vào sân khấu, vì `BoxProbe` không thấy khung trước đó. Hệ quả: tiêu điểm đứng yên suốt một beat mở đầu phân đoạn vẫn đạt nếu đã hiện từ khung 0.
- Lệnh chưa nằm trong `pnpm test`: script `test` và `tsconfig.json` của `@okol/verify` chỉ quét `src/` và `harness/`, nằm ngoài `owns` của gói này (xem ghi chú bàn giao).

## Đường lùi

Bỏ file `thresholds.candidate.json` và các lệnh trong `packages/verify/metrics/`; `docs/rubric.md` còn nguyên như tài liệu. Không có thay đổi hợp đồng cần hoàn tác.
