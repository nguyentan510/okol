# Bàn giao WP-K1-N2: Số khung mỗi cảnh vào vân tay phân đoạn và bộ dựng

## Đã làm

1. `packages/render/src/segment.ts`: `resolveScenes(projectDir, spec, durationFrames)` lấy số khung từ `scene.frames` của `segment.spec` 2.0. Bỏ tham số `sceneFrames` và trường `sceneFrames` của `RenderSegmentOptions`; bỏ trường cùng tên ở `BuildClipOptions` (`build.ts`). `frames: null` chỉ nhận khi phân đoạn một cảnh; nhiều cảnh mà thiếu `frames`, hoặc tổng lệch timeline, ném `RENDER_SCENE_SPLIT`.
2. `packages/store`: không đổi mã. Thành phần `spec` của vân tay băm nguyên `SegmentSpec` nên đã chứa `frames`; `clipCacheKey` chứa vân tay. Thêm hàng ma trận cũ ("frames của một cảnh: chỉ c1.s01") và ca trong `fingerprint.test.ts` (chỉ thành phần `spec` đổi; chỉ khoá đệm của c1.s01 đổi).
3. `packages/render/src/segment.test.ts`: ca `resolveScenes` đọc `frames`, từ chối tổng lệch, `frames: null` trong phân đoạn nhiều cảnh.
4. `bench/src/workspace.ts`, `phases.ts`, `slice.ts`: bỏ `sceneFrames`; `prepareProject` giữ đặc tả của `fixtures/demo` (có `frames`), chỉ ghi đè file mã cảnh bằng mã của bench, kiểm tổng `frames` bằng timeline vừa sinh.
5. `docs/adr/0015-so-khung-canh-vao-van-tay-va-bo-dung.md`.

## Quyết định đã chọn

| Quyết định | Lý do |
| --- | --- |
| Không tăng `FINGERPRINT_VERSION`, không đổi `clipCacheKey` | `frames` đã vào vân tay qua `spec`; không clip cũ nào cần làm cũ thêm vì 1.0 không còn hợp lệ |
| Bench giữ mã cảnh riêng, dùng `frames` của fixtures | Hash khung chuẩn K0 gắn với mã cảnh của bench; dùng mã của fixtures sẽ buộc sinh lại hash chuẩn (điểm `ask_before`) mà không cần |
| Hàng ma trận mới dời ranh giới 53/39 thành 52/40 | Tổng không đổi nên timeline vẫn hợp lệ; chỉ `frames` là đầu vào đổi |

## Chưa chắc

1. Mã cảnh của bench và của `fixtures/demo` là hai bản khác nhau; bench đo mã của mình. Nếu muốn bench đo đúng mã fixtures thì phải sinh lại hash chuẩn (quyết định của chủ dự án).
2. `bench/results/{hashes,resume,slice-c4}.json` đổi vì lệnh đo ghi đè; chỉ là số đo lần chạy này, không phải chuẩn.
3. Chưa xem hình dựng (cần xem là điểm chờ người).

## Số đo

- `bench hashes`: concurrency 1 so với `bench/reference/frame-hashes.json`: `vsReference=0` cả ba phân đoạn; không sinh lại hash chuẩn, `bench/reference/` không đổi.
- `bench slice 4`: nguội dựng 3 phân đoạn, 265/265 khung, 30696 ms; đệm trúng 2 lần: 0 dựng lại, 3 trúng, 2136 ms và 2018 ms. Container 4 lõi, một lần chạy; không phải phép đo hiệu năng chuẩn.
- `bench resume`: kill@2 dựng lại [c1.s02, c2.s01], trúng [c1.s01]; kill@3 dựng lại [c2.s01], trúng [c1.s01, c1.s02]; thoát 0.
- Cả ba phân đoạn dựng bằng `renderSegment` từ đặc tả, số khung bằng timeline (92, 43, 130; tổng 265).

## Cách kiểm lại

| Lệnh | Mã thoát |
| --- | --- |
| `pnpm install --frozen-lockfile` | 0 |
| `pnpm test` | 0 |
| `pnpm typecheck` | 0 |
| `pnpm --filter @okol/store test` | 0 (62 ca) |
| `pnpm --filter @okol/render test` | 0 (28 ca) |
| `node bench/src/cli.ts hashes` | 0 |
| `node bench/src/cli.ts slice 4` | 0 |
| `node bench/src/cli.ts resume` | 0 |
| `pnpm check:owns -- --package WP-K1-N2 --base origin/main` | xem báo cáo (chạy sau commit) |
