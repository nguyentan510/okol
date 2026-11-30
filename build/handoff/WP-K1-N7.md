# Bàn giao WP-K1-N7

## 1. Đã làm
- `arrivalTimings` (`packages/verify/metrics/checks.ts`): mốc lời ở khung đầu phân đoạn mà vật đã hiện ở khung đó (có hộp, độ mờ từ 0,5, kích thước dương) thì tính đã tới ở khung đó, `lateBy` = 0, kể cả khi vật giữ yên sau đó.
- Ca thử mới trong `checks.test.ts`: ca đạt (vật hiện ở khung 0, giữ yên 4 khung rồi mới chuyển động); ca hỏng (vật mờ 0 ở khung 0, mốc ở khung 0, báo `CUE_LATE`); ca hỏng (vật không có hộp ở khung 0).
- `docs/rubric.md`: thêm đoạn mô tả quy tắc mốc ở khung 0.

## 2. Quyết định đã chọn
- Quy tắc chỉ áp khi mốc đúng ở khung đầu phân đoạn; mốc ở khung khác giữ nguyên cách tính cũ.
- Không đổi `moverFrames` (dùng ở dòng khác) và không đổi `packages/verify/src`.

## 3. Chưa chắc
- Chưa chạy lại `cue` trên boxes.jsonl của c1.s01 và c1.s02 (hat-cat) của `projects/v1`; các file này thuộc WP-K1-05 trên nhánh khác. Chỉ chắc trên fixtures/demo và ca tổng hợp.

## 4. Số đo
-

## 5. Cách kiểm lại
- `pnpm --filter @okol/verify test` = 0 (65 ca đạt, 0 hỏng)
- `pnpm test` = 0
- `pnpm typecheck` = 0
- `pnpm check:owns -- --package WP-K1-N7 --base origin/main` = 0
