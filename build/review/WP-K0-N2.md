# Review WP-K0-N2

## Kết quả

đạt

## Lệnh đã chạy và mã thoát

| Lệnh | Thoát |
| --- | --- |
| `pnpm install --frozen-lockfile` | 0 |
| `pnpm test` (24 ca) | 0 |
| `pnpm typecheck` | 0 |
| `pnpm check:owns -- --package WP-K0-N2 --base origin/main` (10 file trong owns) | 0 |
| `pnpm check:owns -- --package WP-K0-N2` (không `--base`) | 2 (`OWNS_BAD_ARGS`) |
| `pnpm check:owns -- --package WP-K0-N2 --local --files .github/x` | 0 (đọc owns từ cây làm việc, thông báo nói rõ) |
| `taskset -c 0,1 pnpm --filter @okol/verify test` (33 ca, 25 s) | 0 |
| `pnpm --filter @okol/kit run test:determinism` (25 s) | 0 |
| `pnpm --filter @okol/kit run spike` (83 s) | 0 |
| `lint-scenes.ts --mode scene` trên file tạm `Math["random"]()` | 1 (`LINT_RANDOM`) |
| `lint-scenes.ts --mode scene` trên file tạm `globalThis.fetch("x")` | 1 (`LINT_NETWORK`) |
| `lint-scenes.ts --mode scene` trên file tạm `const f = fetch; f("x")` | 1 (`LINT_NETWORK`) |

File tạm đặt ngoài repo, đã không commit; `git status` sạch.

Kiểm từng điều kiện xong:

- (a) `ci.yml` có `timeout-minutes: 20` ở job `ci`.
- (b) CI chạy `test:determinism` và `spike` của kit sau `Smoke render`.
- (c) `render.ts` dùng `os.availableParallelism()`; đạt dưới `taskset -c 0,1`.
- (d) Thiếu `--base` thì thoát 2; `--local` chỉ đi với `--files`, bị từ chối khi đi cùng `--base`; CI vẫn truyền `--base "origin/$BASE_REF"`.
- (e) Cả ba cách đều bị bắt.
- Phạm vi: `git diff --name-only origin/main...HEAD` chỉ gồm `owns`, `build/handoff/WP-K0-N2.md`, `docs/adr/0010-*`. Không có `pnpm-lock.yaml` trong diff. Hai ca cũ trong `owns.test.ts` chỉ thêm `--local` (cùng khẳng định), không ca nào bị xoá hay nới.

## Lỗi

- `packages/kit/scripts/spike.ts`: góp ý, không chặn. Bước spike luôn thoát 0 khi kết quả lệch (hành vi có từ trước, đã ghi trong đầu file; gói không sửa) nên trong CI nó chỉ bắt lỗi dựng/hỏng bundle, không bắt lệch tất định. Không phải nới ca thử vì không ca nào bị đổi; việc bắt lệch thuộc `test:determinism`. ADR 0010 đã ghi rõ.
- `.github/workflows/ci.yml`: góp ý, không chặn. Tổng thời gian job trên runner 2 lõi chưa đo; PR này sẽ cho số thật, cần xem có còn dưới 20 phút.
- `packages/kit/src/lint/lint.ts`: góp ý, không chặn. Lint dựa trên mẫu chữ, vẫn lọt `const g = globalThis; g.fetch()` và `Math[name]`; ADR đã nêu giới hạn.
