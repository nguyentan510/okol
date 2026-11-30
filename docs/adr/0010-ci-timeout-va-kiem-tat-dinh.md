# 0010 — CI: timeout, kiểm tất định của kit, đếm lõi và `check:owns` bắt buộc `--base`

Job CI có `timeout-minutes: 20`, chạy thêm `test:determinism` và `spike` của kit, `packages/verify` đếm lõi bằng `os.availableParallelism()`, `check:owns` thoát 2 khi thiếu `--base` trừ khi có `--local`, và lint của kit bắt thêm ba cách gọi vòng qua mẫu cũ.

## Bối cảnh

Các review K0 (`build/review/WP-K0-01.md`, `WP-K0-N1.md`, `WP-K0-03.md`, `WP-K0-04.md`, `WP-K0-04.r2.md`) để lại: một lần treo không thành đỏ; hai lệnh dựng của kit chưa nằm trong CI; ca dựng của verify đỏ dưới `taskset -c 0,1`; `check:owns` thoát 0 khi chỉ có `--files`, tức đọc owns từ chính nhánh đang kiểm; lint bỏ lọt `Math["random"]()`, `globalThis.fetch(...)`, `const f = fetch`.

## Phép đo

Ngày 30/11/2026, container của Builder (4 lõi, Node 22, Chrome Headless Shell của Remotion):

| Lệnh | Thời gian | Thoát |
| --- | --- | --- |
| `pnpm --filter @okol/kit run test:determinism` | 26 s | 0 |
| `pnpm --filter @okol/kit run spike` | 120 s | 0 |
| `taskset -c 0,1 pnpm --filter @okol/verify test` (33 ca) | 36 s | 0 |

Chưa đo trên runner GitHub 2 lõi thật; ước tính thô là gấp đôi, khoảng 5 phút cho hai lệnh mới. Đó là ước tính, không phải số đo.

## Quyết định

| Thứ | Quyết định | Lý do |
| --- | --- | --- |
| Timeout | `timeout-minutes: 20` cho job `ci` (đã có trong `ci.yml`) | Một lần treo thành đỏ thay vì chờ 6 giờ mặc định |
| Kiểm tất định và spike trong CI | Chạy cả hai, sau `Smoke render` | Tổng thêm dưới 3 phút trên 4 lõi, ước tính dưới 6 phút trên 2 lõi, nằm trong 20 phút. Lưu ý: `spike` chỉ thoát khác 0 khi chính lệnh hỏng, còn kết quả lệch vẫn là dữ liệu hợp lệ, nên trong CI nó chỉ bắt lỗi dựng, không bắt lệch tất định; việc bắt lệch là của `test:determinism` |
| Đếm lõi | `maxConcurrency()` dùng `os.availableParallelism()` | `os.cpus().length` đếm cả lõi bị `taskset` hoặc cgroup chặn, Remotion từ chối concurrency đó |
| `check:owns` | Thiếu `--base` thì thoát 2 (`OWNS_BAD_ARGS`); chế độ thử tại máy phải nói rõ `--local --files a,b,c`; `--local` đi cùng `--base` cũng bị từ chối | Thoát 0 mà không có base là lỗ hổng: owns đọc từ nhánh đang kiểm. CI vẫn truyền `--base` |
| Lint | Thêm mẫu cho `fetch` đứng một mình (không phải khoá đối tượng), `globalThis`/`window`/`self`.`fetch`, và truy cập ngoặc vuông chuỗi hằng của `Math`, `Date`, `performance`, `crypto`, `globalThis`, `window`, `self` | Đóng ba cách vòng qua mẫu cũ |

CI so concurrency 1 với N theo số lõi (N = min(3, `os.availableParallelism()`); dưới 2 lõi thì thoát 2 với `KIT_CONCURRENCY_TOO_LOW`); phép so 1 và 3 đầy đủ chạy trên máy mục tiêu ở WP-K0-09. Phép so vẫn là hash PNG từng khung, trùng tuyệt đối. Đo trên runner 2 lõi thật sẽ là lần chạy CI của PR này.

## Giới hạn đã biết

Lint dựa trên mẫu chữ, không phải cây cú pháp: khoá tính động (`Math[name]`), `const g = globalThis; g.fetch(...)` hay `Reflect.get(globalThis, "fetch")` vẫn lọt (riêng `g.fetch(` bị bắt hụt vì có dấu chấm đứng trước). Chốt chặn thật cho tài nguyên ngoài là phép dựng kiểm tất định, không phải lint.
