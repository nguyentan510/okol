# Bàn giao WP-K1-N1: Hợp đồng bảng phác, số khung mỗi cảnh, fixtures dựng được bằng K0

## Đã làm

1. `board.segment` 1.0 (`packages/contracts/src/board.ts`): hệ hình, diễn viên, tư thế, stage theo beat (`placements` có `zone` và `role` `focus`/`normal`/`dim`), chữ thiết kế, handoff vào và ra, bảng gắn diễn viên với mốc lời (`cueBindings`). Đăng ký trong `CONTRACTS`; JSON Schema phẳng.
2. Kiểm máy: mỗi stage đúng một `focus` (`CONTRACTS_BOARD_FOCUS`, ca hỏng cho không có và cho hai); chữ thiết kế không trùng nguyên câu lời đọc hay phụ đề của beat (`CONTRACTS_BOARD_TEXT_ECHO`, ca hỏng cho cả hai). Kiểm chéo với đặc tả và kịch bản trong `checkProject` (phân đoạn, stage so với beat, hệ hình, handoff, mốc gắn phân giải được, tổng `frames` bằng timeline). `ProjectArtifacts` có thêm trường bắt buộc `boards`.
3. `segment.spec` 2.0: mỗi cảnh có `frames` (số nguyên từ 1 hoặc null; null chỉ khi phân đoạn một cảnh). `migrateSegmentSpec1To2` và `SegmentSpecV1Schema` kèm ca thử.
4. `ZoneSchema`, `StageRoleSchema` (tập đóng mới), `text.ts` (chuẩn hoá chữ, cùng quy tắc với `voice`), `boardCueRefs(board)` đổi mốc gắn thành `CueRef` cho `buildVoice`.
5. `fixtures/demo`: `board/*.json` (3 bảng), `scenes/<phân đoạn>/sc<N>.tsx` (4 file, mỗi file `export const Scene`), `c1.s02` đổi từ cảnh mẫu sang cảnh bằng mã, `segments/*.json` lên 2.0. `generate.sh` gọi `buildVoice` (`FakeToneProvider`) để sinh `timeline.json` và `audio/*.wav`, lấy mốc lời từ `cueBindings`, rồi sinh lại file khoá (20 tạo tác).
6. `docs/adr/0013-board-segment-so-khung-canh-va-export-scene.md`: lý do từng trường, quy ước `export const Scene`.

## Quyết định đã chọn

| Quyết định | Lý do |
| --- | --- |
| `focus`/`dim` viết thành `role` trong `placements` | Một phép đếm kiểm "đúng một tiêu điểm", bắt được cả không có lẫn hai |
| Chữ thiết kế cấm trùng cả lời đọc lẫn phụ đề | Design nói chữ thiết kế "khác với phụ đề"; khi `say` null hai câu là một |
| Mốc gắn viết theo `CueRef` của `voice` (cụm chữ hiện + `occurrence`), không dùng `wordIndex` | Người viết bảng phác chỉ thấy chữ hiện; `voice` phân giải qua `tokens`. Không cần thông tin mới từ `script.beat` hay `timeline`, nên không phải hỏi |
| `frames` nullable, null chỉ khi một cảnh | Phân đoạn một cảnh không phải sửa đặc tả khi giọng đổi thời lượng |
| `ZoneSchema` là bản sao `ZONES` của kit | Kit phụ thuộc contracts; ca thử đọc `zones.ts` của kit để giữ hai bên trùng |
| Ranh giới cảnh của `c1.s01` đặt ở ranh giới take (53 + 39 khung) | Đơn giản, khớp cách bench chia cảnh |

## Chưa chắc

1. **`pnpm test` đỏ, nguyên nhân nằm ngoài `owns`.** Đổi `c1.s02` sang cảnh bằng mã và thay timeline/WAV bằng đầu ra `buildVoice` (đúng yêu cầu `done`) làm vỡ ca thử ở hai package không thuộc gói này. Chưa sửa vì ghi ngoài `owns` là việc phải hỏi:
   - `packages/store/src/test-project.ts`: `SOURCES` chưa có `scenes/c1.s02/sc1.tsx` (trước đây là cảnh mẫu, không cần file). 2 suite đỏ: "vân tay phân đoạn", "file khoá" (`STORE_MISSING_INPUT`).
   - `packages/render/src/audio.test.ts`: giả định take `c1.g01.t01` dài 45 khung; nay 53.
   - `packages/render/src/segment.test.ts` (`resolveScenes`): lấy `c1.s02` làm ví dụ cảnh mẫu (`RENDER_SCENE_KIND`) và đòi `c1.s01` thiếu file cảnh; nay `c1.s02` là cảnh bằng mã và `resolveScenes` chưa đọc `frames`.
   - Ngoài ra `bench/src/workspace.ts` dựng đặc tả không có `frames`, nên `bench` sẽ hỏng khi chạy thật; `render` (`resolveScenes`, `sceneFrames`) vẫn đọc `sceneFrames` ngoài đặc tả. Đây là việc của `WP-K1-N2`.
   Cần Orchestrator quyết: mở rộng `owns` của gói này tới các file trên, hoặc gộp phần sửa vào `WP-K1-N2` và chấp nhận `main` đỏ giữa hai gói (không nên), hoặc giao gói sửa nối tiếp.
2. Khoá đệm clip: `frames` đã nằm trong đặc tả nên vào vân tay phân đoạn; chưa kiểm bằng ca thử của `store` vì `store` ngoài phạm vi.
3. Glossary chưa có hàng cho "bảng gắn diễn viên với mốc lời" (`cueBindings`) và `docs/conventions.md` chưa có mục `export const Scene` (hai file ngoài `owns`); ADR 0013 giữ nội dung. Cần Orchestrator giao hoặc cho phép ghi.
4. `voice` nên import `normalizeWord`/`splitWords` từ `@okol/contracts` thay vì giữ bản sao (việc của `WP-K1-N4`). Nếu `WP-K1-N4` đổi đầu ra của `buildVoice`, phải chạy lại `fixtures/demo/generate.sh`.
5. Nội dung bảng phác và mã cảnh của fixtures do Builder tự viết cho đủ hợp đồng; chưa ai xem hình dựng (cần xem là điểm chờ người, không tự phán).

## Số đo

- `pnpm --filter @okol/contracts test`: 66 ca đạt, 0 hỏng.
- `fixtures/demo`: tổng 265 khung (92, 43, 130), khớp con số `docs/k0-report.md` đo bằng đường K0; số 270 cũ là số viết tay.
- Dựng thử cả ba phân đoạn bằng `renderSegment` của K0 từ `fixtures/demo`: 92, 43, 130 khung, đúng bằng timeline (chạy một lần, container 4 lõi; không phải phép đo hiệu năng).

## Cách kiểm lại

| Lệnh | Mã thoát | Kết quả |
| --- | --- | --- |
| `pnpm install --frozen-lockfile` | 0 | |
| `pnpm typecheck` | 0 | |
| `pnpm --filter @okol/contracts test` | 0 | 66 ca |
| `pnpm test` | khác 0 | đỏ ở `@okol/store` (2 suite) và `@okol/render` (2 ca), xem "Chưa chắc" 1; `contracts`, `voice`, `verify`, `agents`, `kit` đạt |
| `pnpm check:owns -- --package WP-K1-N1 --base origin/main` | xem báo cáo | |

Sinh lại fixtures: `bash fixtures/demo/generate.sh` (cần `ffmpeg`), sau đó `git diff --stat fixtures/demo` phải rỗng.
