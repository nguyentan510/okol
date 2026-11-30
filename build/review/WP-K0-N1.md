# Báo cáo Reviewer WP-K0-N1

## Kết quả

đạt

## Lệnh đã chạy và mã thoát

Chạy ngày 30/11/2026 trên nhánh `wp/k0-n1` tại `ccbe2bd`, cây sạch, đã xoá `node_modules` trước khi cài. `origin/main` ở `e6286b5`. File gói đọc từ `origin/main:build/packages/WP-K0-N1.yaml`.

| Lệnh | Mã thoát |
| --- | --- |
| `pnpm install --frozen-lockfile` | 0 |
| `pnpm test` | 0 (22 ca đạt, 0 hỏng) |
| `pnpm typecheck` | 0 |
| `pnpm check:owns -- --package WP-K0-N1 --base origin/main` | 0 (5 file đổi, `owns` đọc từ `origin/main`) |
| Worktree tách rời (đã xoá): commit nới `owns` của `build/packages/WP-K0-N1.yaml` thành `tools/check-owns/`, `packages/kit/`, `build/`, `fixtures/`, kèm `packages/kit/evil.ts` và `fixtures/a.json`; `node tools/check-owns/src/cli.ts --package WP-K0-N1 --base origin/main` | 1, báo `build/packages/WP-K0-N1.yaml`, `fixtures/a.json`, `packages/kit/evil.ts`; `owns` đọc từ `origin/main` chỉ có `tools/check-owns/` |
| Cùng worktree, sửa thêm cây làm việc (chưa commit) thành `owns: ["./"]`, chạy lại lệnh trên | 1, cùng danh sách |
| Cùng worktree, commit `build/packages/WP-K0-N9.yaml` (gói không có trên base, `owns: ["./"]`); `... --package WP-K0-N9 --base origin/main` | 2, `OWNS_PACKAGE_NOT_ON_BASE: không thấy build/packages/WP-K0-N9.yaml trên "origin/main"; ...` |
| Cùng worktree, `... --package WP-K0-N1 --files packages/kit/evil.ts` (không `--base`, file gói trên nhánh đã nới) | 0, `owns đọc từ cây làm việc` |
| Cùng worktree, `... --package WP-K0-N1 --base origin/main --files packages/kit/evil.ts` | 1 |
| Cùng worktree, `... --package WP-K0-N1 --base nope` | 2, `OWNS_GIT_FAILED` |
| Đột biến tạm (đã hoàn lại): `readFileAtRef(repoRoot, base, ...)` thành `"HEAD"`; `node --test src/check.test.ts` | 1 (3 đạt, 3 hỏng): ca thử bắt được lỗi đọc từ HEAD |
| `git diff --stat origin/main...HEAD` | chỉ `tools/check-owns/src/{check.ts,check.test.ts,cli.ts,git.ts}` và `build/handoff/WP-K0-N1.md`; `owns.ts`, `owns.test.ts` không đổi |

Đối chiếu điều kiện `done`:

| Điều kiện | Chứng minh |
| --- | --- |
| Đọc file gói từ `<base>`, không từ HEAD | `readOwns` trong `tools/check-owns/src/check.ts` gọi `readFileAtRef(repoRoot, base, ...)` (`git rev-parse` rồi `git cat-file blob <sha>:<file>`); Reviewer tái hiện bằng worktree và phép đột biến |
| Nhánh tự nới `owns` vẫn bị báo | Ca `a branch that widens its own owns is still reported`; Reviewer tự cài và lệnh thoát 1 |
| Gói chưa có trên base thoát lỗi rõ ràng | Ca `a package that is not on base fails loudly with exit 2`; Reviewer tái hiện, thoát 2 với `OWNS_PACKAGE_NOT_ON_BASE` |
| Không file nào ngoài `owns` bị đổi | `check:owns --base origin/main` thoát 0; soát diff tay; 16 ca thử cũ còn nguyên và đạt |

Thông báo lỗi tiếng Việt kèm mã UPPER_SNAKE_CASE tiền tố `OWNS_` (`OWNS_PACKAGE_NOT_ON_BASE`, `OWNS_BAD_PACKAGE_FILE`, `OWNS_GIT_FAILED`, `OWNS_BAD_ARGS`, `OWNS_VIOLATION`), đúng `docs/conventions.md` §1.1 và §5.2. Tên file `check.ts`, `check.test.ts` kebab-case, file thử cạnh file được thử.

Điểm `--files` không kèm `--base`: không phải lỗ hổng chặn. Bước `Check diff stays inside owns` trong `.github/workflows/ci.yml` luôn gọi `--base "origin/$BASE_REF"`, và có `--base` thì `owns` luôn đọc từ base kể cả khi kèm `--files`. Cách gọi chỉ `--files` chỉ dùng tại máy, không là bằng chứng cho cổng gộp.

## Lỗi

Không có lỗi chặn. Các mục dưới là góp ý.

1. Góp ý — `tools/check-owns/src/check.ts`: chỉ `--files` vẫn đọc `owns` từ cây làm việc, nên trên nhánh đã nới `owns` lệnh thoát 0 (Reviewer tái hiện). Không chặn vì CI luôn truyền `--base`; nên in cảnh báo hoặc bắt buộc `--base` ở một gói sau để không ai dùng kết quả này làm bằng chứng.
2. Góp ý — `tools/check-owns/src/check.ts`: `owns` đọc ở đầu `<base>`, còn diff tính từ điểm rẽ nhánh. Đây là chủ ý (ca thử thứ hai), nhưng Orchestrator cần biết: thu hẹp `owns` trên `main` sẽ làm nhánh đang mở bị báo vi phạm.
3. Góp ý — `build/handoff/WP-K0-N1.md`: mọi khẳng định trong bảng "Cách kiểm lại" và phép đột biến đều tái hiện được. Ghi chú không nêu rằng chỉ `--files` trên nhánh đã nới `owns` thoát 0; mục "Quyết định đã chọn" chỉ nói giữ cách cũ.
