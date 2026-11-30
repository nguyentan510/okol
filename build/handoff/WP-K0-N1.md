# Ghi chú bàn giao WP-K0-N1

## Đã làm

- `tools/check-owns/src/git.ts`: thêm `readFileAtRef(repoRoot, ref, file)`. Hàm giải `ref` thành commit (`git rev-parse --verify <ref>^{commit}`), rồi đọc blob `<sha>:<file>` bằng `git cat-file`. Không đọc cây làm việc hay HEAD. Ref không có thì ném `OWNS_GIT_FAILED`; ref có nhưng file không có (hoặc là thư mục) thì trả `null`.
- `tools/check-owns/src/check.ts` (mới): lõi của lệnh, chuyển từ `cli.ts` sang và nhận `repoRoot` làm tham số để ca thử chạy được trên repo git tạm. Khi có `--base`, `owns` đọc từ `<base>:build/packages/<id>.yaml`. Gói chưa có trên base thì thoát 2 với `OWNS_PACKAGE_NOT_ON_BASE: không thấy build/packages/<id>.yaml trên "<base>"; ...`. YAML hỏng thì `OWNS_BAD_PACKAGE_FILE`. Dòng báo đạt và dòng báo vi phạm ghi rõ `owns` được đọc từ đâu.
- `tools/check-owns/src/cli.ts`: chỉ còn lớp vỏ, gọi `runCheck` rồi in và đặt mã thoát. Mã thoát giữ nguyên 0/1/2.
- `tools/check-owns/src/check.test.ts` (mới, 6 ca, đều dựng repo git tạm):
  - nhánh tự nới `owns` trong file gói của chính nó (thêm `packages/kit/`, `build/`) vẫn thoát 1. Báo cả file `packages/kit/...` lẫn chính `build/packages/WP-K0-05.yaml`. Sửa thêm cây làm việc chưa commit cũng không đổi được kết quả;
  - Orchestrator nới `owns` trên base sau điểm rẽ nhánh thì kết quả theo base (thoát 0);
  - gói chưa có trên base thì thoát 2, `OWNS_PACKAGE_NOT_ON_BASE`, stdout rỗng;
  - ref base không có thì thoát 2, `OWNS_GIT_FAILED`; `--base --output=x` thì thoát 2;
  - file gói trên base có `owns` rỗng hoặc YAML hỏng thì thoát 2, `OWNS_BAD_PACKAGE_FILE`;
  - `readFileAtRef` đọc blob đã commit, không đọc bản sửa trong cây làm việc.
- Phép thử đột biến (chạy tay, không commit): đổi `readFileAtRef(repoRoot, base, ...)` thành `readFileAtRef(repoRoot, "HEAD", ...)` thì 3 ca đầu hỏng (`node --test src/check.test.ts`: 3 đạt, 3 hỏng). Đã trả lại mã đúng.

## Quyết định đã chọn

- Chỉ có `--files`, không có `--base` (cách gọi để thử nhanh tại máy): vẫn đọc file gói từ cây làm việc, như trước. Lý do: không có base để đối chiếu. Giữ cách này thì các ca thử cũ dùng `--files` vẫn đạt. CI và `verify` đều dùng `--base`. Có cả hai cờ thì đọc từ base.
- Gói chưa có trên base là lỗi gọi (thoát 2), không phải vi phạm (thoát 1). Mã thoát 2 đã có nghĩa "gọi sai hoặc lỗi môi trường". Gói chưa được gộp vào base là lỗi quy trình, không phải diff sai phạm vi.
- Giải ref thành SHA trước khi đọc blob. Nhờ vậy ref không có (`OWNS_GIT_FAILED`) tách khỏi file không có (`OWNS_PACKAGE_NOT_ON_BASE`) mà không phải đoán qua thông báo lỗi của git.
- Không thử `origin/<base>` khi `<base>` không có (góp ý 1 của `build/review/WP-K0-01.md`). Gói này không yêu cầu việc đó. Đoán ref có thể đọc nhầm một nhánh cũ.
- Không viết ADR: gói không có mục "cần kiểm chứng".

## Chưa chắc

- `build/packages/WP-K0-01.yaml` trên `main` vẫn ghi `--base main` trong `verify` (góp ý 1 của Reviewer). Nằm ngoài phạm vi ghi của gói này.
- `ROOT_OWNED_DIRS = ["tools/"]` (góp ý 5) và trạng thái `unknown` với `--files` (góp ý 8) chưa đổi. Gói này không yêu cầu, và chạm vào quy tắc `owns` khác (thuộc `out_of_scope`).
- Đọc từ base nghĩa là gói nào cần nới `owns` phải được Orchestrator sửa và gộp vào `main` trước. Builder phải rebase hoặc gộp `main` thì mới thấy diff đúng; còn `owns` thì luôn theo đầu `main` hiện tại, không theo điểm rẽ nhánh. Đây là chủ ý (ca thử thứ hai), nhưng Orchestrator cần biết.

## Cách kiểm lại

Chạy ngày 30/11/2026 trên nhánh `wp/k0-n1`, Linux, Node 22.23.5, pnpm 10.28.0, sau khi xoá `node_modules`. `origin/main` ở `e6286b5`.

| Lệnh | Mã thoát |
| --- | --- |
| `pnpm install --frozen-lockfile` | 0 |
| `pnpm test` | 0 (22 ca đạt, 0 hỏng; 16 ca cũ + 6 ca mới) |
| `pnpm typecheck` | 0 |
| `pnpm check:owns -- --package WP-K0-N1 --base origin/main` | 0 (lần chạy cuối, sau commit ghi chú này: 5 file đổi, đều trong `owns`, đọc từ `origin/main`) |

| Tự cài vi phạm trong worktree tách rời (đã xoá): commit thêm `packages/` vào `owns` của `build/packages/WP-K0-N1.yaml` cùng file `packages/x/a.ts`, rồi `node tools/check-owns/src/cli.ts --package WP-K0-N1 --base origin/main` | 1, liệt kê `build/packages/WP-K0-N1.yaml` và `packages/x/a.ts`; `owns` đọc từ `origin/main` chỉ có `tools/check-owns/` |
