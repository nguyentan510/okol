# Báo cáo Reviewer WP-K1-N5 (lượt 1)

## verdict

returned, commit đã duyệt `2cd763a`.

## verify_rerun

| Lệnh | Mã thoát |
| --- | --- |
| `pnpm install --frozen-lockfile` | 0 |
| `pnpm test` (trên nhánh, chưa gộp `main`) | 0 |
| `pnpm typecheck` | 0 |
| `pnpm check:owns -- --package WP-K1-N5 --base origin/main` | 0 (20 file, đều trong owns) |
| `pnpm okol:project-check -- --project projects/v1` | 0 (nhánh: in `chưa có: timeline.json`, `project.lock.json`, `segments/`) |
| `pnpm okol:project-check -- --project fixtures/demo` | 0 |
| `node packages/verify/metrics/cli.ts anchors --strict true` | 0 |
| `node --test src/project-check-cli.test.ts` trên nhánh đã gộp `origin/main` (`fa11136`), worktree tạm | 1 (6 đạt, 1 hỏng: ca `projects/v1 thoát 0`) |

## ci

red, commit `2cd763a` (pull_request, run 46431236145). Job `Static checks and non-Chrome tests` đỏ ở `@okol/contracts` ca 69 `projects/v1 thoát 0...`. Các job còn lại xanh.

## done_check

- Năm khoá ngưỡng trong hợp đồng; `okol.thresholds.json` đúng 1 / 4 / 0,1 / 15 / 8; `paramsFrom` đọc từ file ngưỡng, `DEFAULT_PARAMS` và `--params` đã bỏ: đạt (đọc diff `thresholds.ts`, `lib.ts`, `cli.ts`; `contracts.test.ts` kiểm giá trị).
- Lệnh kiểm cả dự án, thoát 0 trên `fixtures/demo` và `projects/v1`, có ca hỏng: lệnh đạt; ca thử của nó hỏng trên `main` hiện tại (xem `blocking`). Chưa đạt trên CI.
- Bảng phác `c1.s01` khớp mã cảnh; Khớp lời thoát 0: đạt (`checks.test.ts` ca đạt và ca hỏng +53; `lock` chỉ đổi vân tay hai file).
- `pairs.json` năm neo 900–2100, `anchors --strict true` thoát 0 không đòi hash: đạt.
- `cli.test.ts` có ca hỏng mức lệnh cho `curve` (CURVE_CONSTANT) và `focus` (FOCUS_STILL): đạt.
- ADR 0017 và `docs/rubric.md` khớp HG-K1-4: đạt.
- Không file nào ngoài owns bị đổi: đạt (`check:owns` thoát 0).

## scope_check

- 20 file đổi, đều trong owns (cộng `build/handoff/WP-K1-N5.md`, ADR 0017).
- `okol.thresholds.json`: chỉ thêm năm khoá trong `motion`; giá trị đã có không đổi.
- `metrics`: không còn hằng số ngưỡng riêng. `VISIBLE_OPACITY` 0,5 là hằng của phép đo, ADR 0017 đã nêu lý do.
- Ca thử không bị nới: ca `c1.s01` đổi từ "hỏng +53" sang "đạt", và giữ ca hỏng +53 bằng cách gắn lại mốc `c1.b01`. Không ngưỡng nào đổi.

## blocking

- `packages/contracts/src/project-check-cli.test.ts:33-39`: ca `projects/v1 thoát 0` khẳng định `projects/v1` chưa có `timeline.json`. `main` (`fa11136`, WP-K1-03) đã có `projects/v1/timeline.json`; CI chạy trên kết quả gộp với `main` nên đỏ (in ra chỉ còn `project.lock.json` và `segments/`). Tái hiện: gộp `origin/main` vào `2cd763a`, chạy `node --test src/project-check-cli.test.ts` thoát 1. Sửa ca thử cho không phụ thuộc trạng thái đang đổi của `projects/v1`: giữ `assert.equal(r.code, 0)` và `project-check: OK`, kiểm phần thiếu bằng thư mục tạm (bản sao `projects/v1` bỏ `timeline.json`), hoặc chỉ khẳng định các mục chắc chắn còn thiếu. Không nới điều kiện thoát. Nhánh cũng cần gộp `main` để CI chạy lại đúng.

## non_blocking

- Lệnh `project-check` đạt đúng trên `projects/v1` đã gộp (`OK`, thoát 0).
- Liên tục `c1.s01` 0 / 1 còn mở, theo quyết định Orchestrator, không thuộc gói này.
- Năm khoá mới vẫn là ước lượng, chờ hiệu chỉnh ở `WP-K1-05`.

## unchecked

- Phép đo trên máy mục tiêu: không cần theo `env`.
- `fixtures/demo/generate.sh` chạy lại: chưa chạy; chỉ đọc diff `project.lock.json` (hai vân tay, khớp lời ghi chú bàn giao).
