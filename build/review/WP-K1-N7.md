## verdict
pass, commit cf3f0d6

## verify_rerun
| Lệnh | Mã thoát |
| --- | --- |
| pnpm install --frozen-lockfile | 0 |
| pnpm test | 0 |
| pnpm typecheck | 0 |
| pnpm check:owns -- --package WP-K1-N7 --base origin/main | 0 |
| pnpm --filter @okol/verify test | chưa đọc mã thoát (chạy nền; `pnpm test` đã gồm gói verify và CI job "Test @okol/verify" xanh) |

## ci
green, commit cf3f0d6 (6 job đều success)

## done_check
- Vật đã hiện ở khung đầu được tính đã tới: `arrivalTimings` trả `lateBy` 0 khi mốc đúng ở khung đầu phân đoạn và `isVisible` đúng ở khung đó; ca đạt mới có vật giữ yên 4 khung, `worstLateFrames` = 0.
- Ca hỏng cũ vẫn thoát 1: `checks.test.ts` và `cli.test.ts` cũ (CUE_LATE ly-ca-phe) không đổi, đều đạt. Ca hỏng mới: vật mờ 0 ở khung 0 báo `CUE_LATE: a`; vật không có hộp ở khung 0 cũng hỏng.
- `docs/rubric.md` có đoạn mô tả quy tắc mốc ở khung 0.
- Không file nào ngoài owns bị đổi.

## scope_check
4 file đổi (checks.ts, checks.test.ts, docs/rubric.md, build/handoff/WP-K1-N7.md), đều nằm trong owns. Không đổi ngưỡng; không xoá hay nới ca thử cũ. Quy tắc chỉ áp khi `cue.frame` bằng khung đầu của phân đoạn và vật có hộp đủ độ mờ ở khung đó, nên không nới dòng cue cho mốc ở khung khác hay vật chưa hiện.

## blocking
-

## non_blocking
- Chưa chạy lại `cue` trên boxes.jsonl thật của c1.s01 và c1.s02 (thuộc WP-K1-05); nên chạy khi WP-K1-05 gộp.
- `segmentFirst` lấy theo mọi diễn viên; hợp với "khung đầu phân đoạn".

## unchecked
- `pnpm --filter @okol/verify test` chạy riêng: chưa đọc mã thoát.
- Hành vi trên dữ liệu projects/v1 thật.
