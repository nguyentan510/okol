# Bàn giao WP-K0-N3

## Đã làm

- `packages/render/src/bundle.ts` (mới): `ensureSceneBundle` và `sceneBundleHash`. Một gói webpack chung cho mọi cảnh mã của dự án, đặt ở `<bundleDir>/<hash>`; hash phủ harness, kit, verify, phiên bản remotion/react/react-dom/bundler và mã cảnh. Gói một lần cho mỗi hash, kể cả khi gọi đồng thời.
- `packages/render/src/digest.ts` (mới): `hashDirectory`, `packageDigests` chuyển từ `build.ts` (vẫn xuất từ `build.ts` và `index.ts`, tránh vòng import).
- `segment.ts`: `renderSegment` nhận `sceneBundle`, `bundleDir`, `onPhase(tên, ms)` (`bundle`, `render`, `encode`) và `onFrames(framesDir)`. Không truyền thì tự lấy gói của các cảnh của phân đoạn qua cùng bộ đệm. `build.ts`: `buildSegmentClip` lấy gói chung lười (chỉ khi thật sự dựng) cho cả dự án; `clipCacheKey` không đổi.
- `harness/Root.tsx`, `assets.d.ts`: `SCENES` thành bảng khoá → cảnh; cảnh chọn qua `inputProps.scenes`.
- Ca thử: `bundle.test.ts` (gói một lần cho mỗi hash kể cả đồng thời; đổi mã cảnh, kit, phiên bản Remotion thì hash đổi và gói lại; một ca gói webpack thật); `segment.test.ts` kiểm thứ tự pha của `onPhase`.
- Bench: `phases.ts` viết lại để gọi `renderSegment` với `onPhase` và `onFrames`; `slice.ts` giữ gói cạnh đệm clip; `cli.ts` xoá cả hai khi chạy lạnh, và `hashes` nay so với `bench/reference/frame-hashes.json`, lệch thì thoát 1, chỉ `--write` mới ghi chuẩn.
- ADR `docs/adr/0011-goi-webpack-chung-va-onphase.md` ghi số đo trước và sau.
- Kết quả `bench/results/{slice-c4,hashes,resume}.json` đã đo lại trên nhánh này.

## Quyết định đã chọn

- Một gói cho cả dự án (không một gói mỗi phân đoạn): đổi một cảnh thì gói lại một lần, clip các phân đoạn khác vẫn trúng đệm theo vân tay riêng.
- Không thêm hash gói vào `clipCacheKey`: vân tay phân đoạn đã chứa digest kit, Remotion, react và mã cảnh, nên thêm là thừa.
- `bench hashes` trước đây tự ghi đè file chuẩn rồi thoát 0; đổi thành so với chuẩn và thoát 1 khi lệch, thêm `--write` cho chủ dự án.

## Chưa chắc

- Pha mở Chrome, khởi động, dựng khung không còn tách được trong bench (nằm trong `renderProbed` của verify, ngoài phạm vi). Pha `render` gộp cả ba; `fps` mới thấp hơn `matrix.json` cũ vì mẫu số lớn hơn. `matrix` chưa chạy lại trên mã mới.
- Số đo lạnh chỉ có hai mẫu mỗi bên (trước 49,3 s và 51,9 s; sau 23,1 s và 23,3 s). Trung bình giảm 54%; một đợt đo trước khi đổi khoá cảnh cho 30,2 s và 23,2 s.
- Lần ngắt thứ nhất của `resume` nay rơi vào `c2.s01` đang dựng (phân đoạn nhanh hơn); chưa có ca ngắt giữa lúc gói.
- CI chưa xem (chưa có PR lúc viết).

## Cách kiểm lại

`pnpm install --frozen-lockfile`, `pnpm test`, `pnpm typecheck`, `pnpm check:owns -- --package WP-K0-N3 --base origin/main`, `pnpm --filter @okol/render test`, `node bench/src/cli.ts slice 4`, `node bench/src/cli.ts hashes`, `node bench/src/cli.ts resume`.
