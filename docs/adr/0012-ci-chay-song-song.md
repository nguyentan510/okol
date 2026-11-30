# 0012 — CI chạy song song theo nhiều job

CI tách thành năm job chạy song song (`static`, `test-render`, `test-verify`, `smoke-determinism`, `spike` chia matrix theo hai cảnh). Không bỏ, hoãn hay lọc theo đường dẫn lệnh kiểm nào; mỗi lệnh vẫn chạy trên cả `pull_request` và `push` lên `main`.

## Bối cảnh

Job `ci` duy nhất chạy mọi bước nối nhau, 4–5,5 phút (số đo bên dưới). Spike là bước dài nhất (145 s ở lần chạy mẫu). Runner `ubuntu-24.04` của repo public: phút chạy song song không tính phí.

## Quyết định

| Thứ | Quyết định | Lý do |
| --- | --- | --- |
| Chia job | `static` (check:owns trên nhánh `wp/`, typecheck, test các package không dựng qua Chrome), `test-render`, `test-verify`, `smoke-determinism` (smoke render rồi `test:determinism`), `spike` (matrix `spike-gsap`, `spike-motion-blur`) | Thời gian chạy tiệm cận job dài nhất thay vì tổng |
| Mỗi test một lần | `static` chạy `pnpm --recursive --filter '!@okol/render' --filter '!@okol/verify' run test`; hai package còn lại có job riêng | Không lệnh nào chạy hai lần, không lệnh nào rơi |
| apt | Chỉ bốn job dựng qua Chrome cài thư viện hệ thống; `static` không cài | Job tĩnh không dùng Chrome |
| Timeout | Mỗi job có `timeout-minutes` (10–15) | Một lần treo thành đỏ sớm; vẫn giữ tinh thần ADR 0010 |
| Concurrency | `group` theo `github.ref` cho pull request, theo `github.sha` cho push; `cancel-in-progress` chỉ đúng với pull request | Push lên `main` không huỷ, không bị thay thế: mỗi commit có kết quả CI |
| `spike.ts` | Tham số `--scene <id>` hoặc `--scene=<id>`; không truyền thì chạy cả hai cảnh, đầu ra giữ nguyên; cảnh lạ thoát 2 với `KIT_SPIKE_UNKNOWN_SCENE`, tham số lạ thoát 2 với `KIT_SPIKE_BAD_ARGS`, cả hai trước khi dựng | `pnpm run spike -- --scene x` chuyển cả dấu `--` vào script nên script bỏ dấu đó |
| Giữ nguyên | `test:determinism` và spike vẫn nằm trong CI (ADR 0010); lần dựng c1 thứ hai và phép so của spike không đổi | Gói không đổi quyết định kiểm |

Hệ quả: khi matrix chia cảnh, `spike-results.json` mỗi job chỉ chứa cảnh của job đó; CI không tải nó lên, nên không mất gì.

## Số đo (đọc từ GitHub, `gh api .../actions/runs/<id>/jobs`)

Trước gói (một job `ci`):

| Lần chạy | Loại | Tổng (run_started_at → updated_at) | Thời gian job |
| --- | --- | --- | --- |
| 46389871489 | pull_request | 255 s | 252 s |
| 46389465573 | push main | 257 s | 251 s |
| 46388570739 | pull_request | 325 s | 320 s |

Chi tiết bước của 46388570739: Test 98 s (render 63 s, verify 28 s), Smoke 23 s, Determinism 23 s, Spike 145 s, apt 11 s.

Sau gói (PR #19):

| Lần chạy | Tổng | static | test-render | test-verify | smoke-determinism | spike gsap | spike motion-blur | Tổng phút job |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 46391327311 (459ffea) | 131 s | 26 s | 85 s | 66 s | 94 s | 80 s | 128 s | 479 s |
| 46391762279 (ADR commit) | 139 s | 21 s | 55 s | 45 s | 54 s | 54 s | 135 s | 364 s |

Tổng phút chạy tăng so với trước (364–479 s so với 251–320 s) vì mỗi job dựng lại môi trường và cài phụ thuộc; chấp nhận được vì phút song song không tính phí ở repo public.
