# 0001 — Phiên bản bộ công cụ

Repo ghim chính xác Node 22.23.5, pnpm 10.28.0, Remotion 4.0.547, TypeScript 7.0.2 và ảnh nền `ubuntu:24.04` theo digest. Việc dựng một composition trống bằng các phiên bản này đã chạy đạt trên máy của Builder; ảnh Docker và GitHub Actions chưa được chạy.

## Bối cảnh

`WP-K0-01` phải chốt bộ công cụ cho mọi gói việc sau. Digest của ảnh Docker và phiên bản Remotion (kéo theo phiên bản Chrome Headless Shell) nằm trong khoá bộ nhớ đệm của clip (`docs/design.md`, mục "Vân tay phân đoạn"), nên mỗi thứ phải là một giá trị chính xác, không phải một khoảng.

## Quyết định

| Thứ | Phiên bản | Ghim ở đâu | Lý do |
| --- | --- | --- | --- |
| Node | 22.23.5 | `.nvmrc`, `Dockerfile` (kèm SHA-256 của file tải), `engines` trong `package.json` | Bản 22 LTS mới nhất ngày 30/11/2026 và là bản có trên máy của Builder. Từ 22.18 Node chạy thẳng file `.ts` (bỏ kiểu), nên script không cần bước biên dịch hay `tsx` |
| pnpm | 10.28.0 | `packageManager` và `engines.pnpm` trong `package.json`, `Dockerfile` | Bản có trên máy của Builder, tức bản đã sinh và kiểm `pnpm-lock.yaml`. Bản mới nhất trên npm là 12.23.0; chưa thử |
| Remotion | 4.0.547 | `tools/smoke/package.json`, `pnpm-lock.yaml` | Bản mới nhất trên npm (`latest`, phát hành 24/11/2026), lớn hơn mốc 4.0.517 mà gói việc yêu cầu. Bốn package `remotion`, `@remotion/bundler`, `@remotion/renderer`, `@remotion/cli` cùng một phiên bản |
| Chrome Headless Shell | 158.0.8127.2 (`remotion-v3`) | Gián tiếp, qua phiên bản Remotion | Remotion 4.0.547 tự tải bản này; repo không ghim riêng |
| ffmpeg và ffprobe | n7.1, bản đi kèm Remotion | Gián tiếp, qua phiên bản Remotion | Lệnh kiểm gọi `remotion ffprobe`, nên không phụ thuộc ffmpeg của máy |
| React, React DOM | 19.3.1 | `tools/smoke/package.json` | Bản mới nhất; Remotion yêu cầu `>=16.8.0` |
| TypeScript | 7.0.2 | `package.json` của từng workspace | Bản mới nhất; chỉ dùng để kiểm kiểu (`noEmit`) |
| `yaml` | 2.9.1 | `tools/check-owns/package.json` | Đọc file gói việc |
| Ảnh nền | `ubuntu:24.04@sha256:562111b88caa79c71391c0c4d3c2114a7d5c35915c20561fd893cb1e07929e6b` | `Dockerfile` | Ubuntu LTS; Remotion có danh sách thư viện hệ thống cho đúng bản này. Digest là của chỉ mục đa kiến trúc |
| GitHub Actions | `actions/checkout` v7.0.1, `pnpm/action-setup` v6.1.1, `actions/setup-node` v7.1.0 | `.github/workflows/ci.yml`, ghim theo SHA commit | Ghim SHA để một tag bị dời không đổi được CI |

Mọi phụ thuộc trong `package.json` viết phiên bản chính xác, không có `^` hay `~`; `.npmrc` đặt `save-exact=true`.

## Phép thử đã chạy và kết quả

Chạy ngày 30/11/2026 trên máy của Builder (Linux, 4 lõi, Node 22.23.5, pnpm 10.28.0), không trong container.

| Phép thử | Kết quả |
| --- | --- |
| `pnpm install --frozen-lockfile` sau khi xoá `node_modules` | Mã thoát 0 |
| `pnpm test` (12 ca của lệnh kiểm `owns`) | Mã thoát 0 |
| `pnpm typecheck` với TypeScript 7.0.2 | Mã thoát 0 |
| `pnpm smoke:render`: dựng `Empty` 1920×1080, 30 khung/giây, không tiếng, rồi `ffprobe -count_frames` | Mã thoát 0: một luồng hình, 90 khung, `r_frame_rate` và `avg_frame_rate` đều `30/1`, không có luồng tiếng |
| Sửa tạm composition còn 89 khung rồi chạy `pnpm smoke:render` | Mã thoát 1 (`SMOKE_RENDER_MISMATCH`); đã hoàn lại |
| Lấy digest `ubuntu:24.04` | Đầu `docker-content-digest` của `registry-1.docker.io/v2/library/ubuntu/manifests/24.04` |
| Lấy SHA-256 của Node | `https://nodejs.org/dist/v22.23.5/SHASUMS256.txt` |
| Lấy SHA của ba action | `git ls-remote --tags` trên từng repo |

Remotion tải được Chrome Headless Shell của chính nó qua proxy của máy Builder, nên phép thử không dùng Chromium cài sẵn ở `/opt/pw-browsers`.

## Chưa kiểm

- `Dockerfile` chưa được build: máy của Builder không có Docker daemon. Chưa biết danh sách gói `apt` có đủ cho Chrome Headless Shell 158 trong ảnh hay không.
- `.github/workflows/ci.yml` chưa chạy lần nào trên GitHub Actions.
- Gói `apt` trong `Dockerfile` không ghim phiên bản, nên hai lần build cách nhau có thể cho hai ảnh khác nhau. Thứ cần ghim cho bộ nhớ đệm là digest của ảnh đã build, chưa có.
- Kiến trúc `arm64` chưa thử.
- Câu hỏi 3 của K0 (hash khung trong container có trùng máy mục tiêu không) không thuộc ADR này.

## Đường lùi

- TypeScript 7 gây lỗi với một công cụ ở gói sau: lùi về 5.9.3 (bản 5 cuối trên npm). Mã chỉ dùng cú pháp xoá được (`erasableSyntaxOnly`), nên việc lùi không đòi sửa mã.
- Remotion 4.0.547 có lỗi: lùi về `4.0.539` (npm có tag `remotion-release-4-0-539`). Việc này đổi Chrome và làm cũ mọi clip, nên phải qua gói tuần tự.
- Ảnh Docker không build được với danh sách gói hiện tại: sửa `Dockerfile` qua gói tuần tự, theo trang "Linux dependencies" của Remotion.
