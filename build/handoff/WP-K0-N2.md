# Bàn giao WP-K0-N2

## Đã làm

- CI: `timeout-minutes: 20` đã có sẵn trên `main`, giữ nguyên. Thêm hai bước sau `Smoke render`: `pnpm --filter @okol/kit run test:determinism` và `pnpm --filter @okol/kit run spike`.
- `packages/verify/src/render.ts`: `maxConcurrency()` dùng `os.availableParallelism()`. `render.test.ts` không cần đổi.
- `tools/check-owns`: thiếu `--base` thì thoát 2 với `OWNS_BAD_ARGS`; chế độ thử tại máy là `--local --files a,b,c`; `--local` cùng `--base` bị từ chối. Ca thử mới trong `check.test.ts`; hai ca cũ trong `owns.test.ts` đổi sang `--local` và thêm một khẳng định "thiếu `--base` không `--local` thì thoát 2". Không ca nào bị nới. CI vẫn truyền `--base`.
- Lint của kit: bắt `Math["random"]()` (cả nháy đơn, kép, backtick), `Date["now"]`, `globalThis.fetch(...)`, `globalThis["fetch"](...)`, `const f = fetch`, `const { fetch } = globalThis`. Thêm ca thử cho từng cách và một ca chứng minh `{ fetch: 1 }` và `Math["floor"]` không bị bắt nhầm. Mọi ca cũ vẫn đạt.
- ADR `docs/adr/0010-ci-timeout-va-kiem-tat-dinh.md`.

- Vòng sửa sau CI đỏ (Orchestrator yêu cầu): đã merge `origin/main` vào nhánh (không rebase). `determinism.ts` và `spike.ts` so concurrency 1 với N, N = `min(3, os.availableParallelism())`, in N thực dùng; dưới 2 lõi thoát 2 với `KIT_CONCURRENCY_TOO_LOW`. Phép so vẫn là hash PNG từng khung, trùng tuyệt đối. Trường kết quả spike đổi `concurrency1Vs3` thành `concurrency1VsN` và thêm `concurrencyCompared`. ADR 0010 thêm câu về phép so 1 và 3 đầy đủ ở WP-K0-09.

## Quyết định đã chọn

- Đưa cả `test:determinism` và `spike` vào CI thay vì ghi lý do bỏ: đo 26 s và 120 s trên 4 lõi.
- Cờ chế độ thử tại máy tên `--local` (một cờ rõ ràng, bắt buộc đi với `--files`).
- Lint vẫn là mẫu chữ trên mã đã bỏ chú thích và chuỗi, không dựng cây cú pháp.
- `fetch` đứng một mình bị bắt trừ khi là khoá đối tượng (`fetch:`). Một biến cục bộ tên `fetch` cũng bị bắt; chủ ý.

## Chưa chắc

- Thời gian CI sau khi thêm: chưa đo trên runner 2 lõi thật. Ước tính gấp đôi số đo, tức thêm khoảng 5 phút; không biết tổng thời gian job hiện tại, nên chưa kiểm được còn trong 20 phút. PR đầu tiên sẽ cho số thật.
- `spike` luôn thoát 0 kể cả khi kết quả lệch, nên trong CI nó chỉ bắt lỗi dựng.
- Lint vẫn lọt `const g = globalThis; g.fetch(...)`, `Math[name]`, `Reflect.get(...)` (ghi trong ADR).
- Spike chạy trong container này không để lại file nào trong cây git (đã kiểm `git status`).

## Cách kiểm lại

Mã thoát thật đã chạy trên nhánh `wp/k0-n2`:

| Lệnh | Thoát |
| --- | --- |
| `pnpm install --frozen-lockfile` | 0 |
| `pnpm test` | 0 |
| `pnpm typecheck` | 0 |
| `pnpm check:owns -- --package WP-K0-N2 --base origin/main` | 0 |
| `taskset -c 0,1 pnpm --filter @okol/verify test` (33 ca, 28–36 s) | 0 |
| `pnpm --filter @okol/kit test` (42 ca) | 0 |
| `pnpm --filter @okol/tool-check-owns test` (23 ca) | 0 |
| `pnpm --filter @okol/kit run test:determinism` (26 s, N=3, 4 lõi) | 0 |
| `taskset -c 0,1 pnpm --filter @okol/kit run test:determinism` (35 s, so 1 và 2, 0 khung lệch) | 0 |
| `taskset -c 0 pnpm --filter @okol/kit run test:determinism` (1 lõi) | 2 (`KIT_CONCURRENCY_TOO_LOW`) |
| `taskset -c 0,1 pnpm --filter @okol/kit run spike` (138 s, so 1 và 2, 0 khung lệch) | 0 |
| `pnpm --filter @okol/kit run spike` (120 s, 4 lõi) | 0 |
| `pnpm check:owns -- --package WP-K0-N2` | 2 (`OWNS_BAD_ARGS`) |
