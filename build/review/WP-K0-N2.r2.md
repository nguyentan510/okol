# Duyệt lần 2 — WP-K0-N2

Kết luận: **đạt**. Nhánh `wp/k0-n2`, commit duyệt `5e58ce5`. Lần 1: `build/review/WP-K0-N2.md` (commit 85751ae).

## Việc kiểm

| Hạng mục | Kết quả |
| --- | --- |
| Concurrency so sánh = `min(3, os.availableParallelism())` (`frames.ts`), dùng ở `determinism.ts` và `spike.ts` | Đạt. Dưới `taskset -c 0,1` in "1 và 2"; 4 lõi in "1 và 3" |
| Dưới 2 lõi thoát 2 có mã lỗi | Đạt. `KIT_CONCURRENCY_TOO_LOW`, thoát 2 (`taskset -c 0`) |
| Phép so không nới | Đạt. Vẫn hash PNG từng khung, `differingFrames` trùng tuyệt đối; giữ kiểm "mọi khung giống nhau" và thoát 1 khi lệch. Lệch 0 khung ở cả hai chế độ |
| ADR 0010 ghi phép so 1 và 3 đầy đủ chạy ở WP-K0-09 | Đạt (đoạn "CI so concurrency 1 với N…") |
| File đổi nằm trong owns (owns mở rộng trên `origin/main`) | Đạt. 14 file so với `origin/main`, `check:owns` thoát 0 |
| Điều kiện `done` còn lại của gói (timeout 20 phút, bước CI, `availableParallelism`, `--base` bắt buộc, lint ba cách) | Đạt, mã đọc lại khớp lần 1 |

## Mã thoát thật (tự chạy lại, máy 4 lõi)

| Lệnh | Thoát |
| --- | --- |
| `pnpm install --frozen-lockfile` | 0 |
| `pnpm test` | 0 |
| `pnpm typecheck` | 0 |
| `pnpm check:owns -- --package WP-K0-N2 --base origin/main` | 0 |
| `pnpm check:owns -- --package WP-K0-N2` (đối chứng) | 2 (`OWNS_BAD_ARGS`) |
| `pnpm --filter @okol/kit run test:determinism` (N=3) | 0 |
| `taskset -c 0,1 pnpm --filter @okol/kit run test:determinism` (N=2) | 0 |
| `taskset -c 0 pnpm --filter @okol/kit run test:determinism` | 2 (`KIT_CONCURRENCY_TOO_LOW`) |
| `taskset -c 0,1 pnpm --filter @okol/verify test` (28,7 s) | 0 |
| `pnpm --filter @okol/kit test` | 0 |

Chưa chạy lại `spike` (Builder báo 0 ở cả hai chế độ; diff của nó cùng mẫu với `determinism.ts`). Chưa kiểm trên runner GitHub 2 lõi thật; lần chạy CI của PR này là phép thử đó.

## Ghi chú

- Concurrency so thành N=2 trên runner 2 lõi: phép so 1 với 3 chưa chạy ở CI, đã ghi vào ADR và để WP-K0-09 làm.
- Đổi tên trường spike `concurrency1Vs3` thành `concurrency1VsN`: không có nơi đọc trường cũ ngoài owns (không phát hiện).
- Không sửa mã.
