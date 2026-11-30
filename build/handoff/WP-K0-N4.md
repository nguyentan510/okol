# Bàn giao WP-K0-N4

## Đã làm
- `.github/workflows/ci.yml`: năm job song song (`static`, `test-render`, `test-verify`, `smoke-determinism`, `spike` matrix hai cảnh); apt chỉ ở bốn job Chrome; mỗi job có `timeout-minutes`; concurrency huỷ chỉ với pull request, push lên main theo `github.sha`.
- `packages/kit/scripts/spike.ts`: tham số `--scene`; không truyền thì chạy cả hai như cũ.
- `docs/adr/0012-ci-chay-song-song.md`: số đo trước và sau.

## Quyết định đã chọn
- `test` của các package không dựng qua Chrome chạy bằng `--filter '!@okol/render' --filter '!@okol/verify'`, nên package mới có script test tự được chạy.
- Script bỏ dấu `--` mà pnpm chuyển vào.

## Chưa chắc
- Tổng phút job tăng (364–479 s so với 251–320 s) vì mỗi job dựng lại môi trường.
- Job spike motion-blur (128–135 s) là job dài nhất và quyết định thời gian tổng.

## Số đo
Trước: 255, 257, 325 s. Sau: 131 s và 139 s (đọc từ GitHub). Chi tiết ở ADR 0012.

## Cách kiểm lại
- `pnpm install --frozen-lockfile`=0; `pnpm typecheck`=0; `pnpm check:owns -- --package WP-K0-N4 --base origin/main`=0
- `pnpm --filter @okol/kit run spike -- --scene spike-gsap`=0; `--scene nope`=2
