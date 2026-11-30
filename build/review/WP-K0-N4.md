# Báo cáo Reviewer WP-K0-N4 (r1)

## verdict
pass — commit đã duyệt 65dc4708f1aaecbcaf3fcaf9e9e7fb8ebee37e65.

## verify_rerun
| Lệnh | Mã thoát |
| --- | --- |
| `pnpm install --frozen-lockfile` | 0 |
| `pnpm test` | 0 |
| `pnpm typecheck` | 0 |
| `pnpm check:owns -- --package WP-K0-N4 --base origin/main` | 0 |
| `pnpm --filter @okol/kit run spike -- --scene spike-gsap` | 0 |
| `pnpm --filter @okol/kit run spike -- --scene nope` | 2 |
| lệnh test của job `static` (lọc `!@okol/render`, `!@okol/verify`): contracts, check-owns, kit, store, voice, agents | 0 |

## ci
green — run 46392183062, commit 65dc470, pull_request. Cả sáu job `success`. `run_started_at` 09:36:49Z → `updated_at` 09:38:53Z = 124 s (< 180 s). Job dài nhất: spike motion-blur (09:36:52Z → 09:38:52Z).

## done_check
- Job song song gồm static, test-render, test-verify, smoke-determinism, spike (matrix hai cảnh): đạt, `ci.yml`.
- Mọi lệnh cũ còn chạy trên `pull_request` và `push` main, mỗi package test đúng một lần: đạt. Trigger `on:` không đổi; `static` chạy mọi package trừ render và verify (package mới tự được chạy), render và verify mỗi package một job. check:owns giữ điều kiện `pull_request` + `wp/`. Smoke, determinism, spike đều còn.
- Chỉ bốn job Chrome cài apt, mỗi job có `timeout-minutes`: đạt (`static` 10, render/verify 15, smoke 10, spike 10).
- Concurrency: group theo `github.ref` cho PR, `github.sha` cho push; `cancel-in-progress` chỉ đúng với PR: đạt.
- `spike.ts` nhận `--scene`; không truyền chạy cả hai; cảnh lạ thoát 2 với `KIT_SPIKE_UNKNOWN_SCENE`: đạt (chạy thật ở trên). Chưa chạy không tham số riêng; đường mặc định trả về `SPIKES` như cũ, `pnpm test` kit đạt.
- CI xanh, dưới 3 phút trên đúng head: đạt, 124 s.
- ADR 0012 có bảng trước (3 lần: 255, 257, 325 s) và sau (2 lần: 131, 139 s), thời gian từng job, tổng phút job: đạt. Số khớp GitHub cho lần chạy tôi đối chiếu (run 46392183062 thêm 124 s, ADR chưa ghi, không chặn).
- Không file nào ngoài owns bị đổi: đạt, xem dưới.

## scope_check
`git diff origin/main...HEAD`: `.github/workflows/ci.yml`, `packages/kit/scripts/spike.ts` (trong owns); `docs/adr/0012-ci-chay-song-song.md`, `build/handoff/WP-K0-N4.md` (ADR được cấp và ghi chú bàn giao). `check:owns` thoát 0. Không đổi ca thử, ngưỡng hay `package.json`. Action vẫn ghim SHA, không thêm action mới.

## blocking
-

## non_blocking
- `.github/workflows/ci.yml`: khối apt và khối setup lặp bốn lần; cân nhắc composite action nội bộ ở gói sau (không nằm trong owns gói này).
- `docs/adr/0012-ci-chay-song-song.md`: có thể thêm lần chạy 46392183062 (124 s) vào bảng "sau".
- Tổng phút job tăng (364–479 s so với 251–320 s); chấp nhận được ở repo public như ADR ghi.

## unchecked
- Hành vi `push` lên main (group theo sha, không huỷ): chỉ đọc cấu hình, chưa có lần chạy thật vì chưa gộp.
