# Báo cáo Reviewer WP-K1-N2 r1

## verdict

pass, commit đã duyệt `0b2bed1c90382038b233e8d5dd8956c1289f152a`.

## verify_rerun

| Lệnh | Mã thoát |
| --- | --- |
| `pnpm install --frozen-lockfile` | 0 |
| `pnpm test` | 0 |
| `pnpm typecheck` | 0 |
| `pnpm check:owns -- --package WP-K1-N2 --base origin/main` | 0 (13 file, đều trong owns) |
| `pnpm --filter @okol/store test` | 0 (62 ca) |
| `pnpm --filter @okol/render test` | 0 (28 ca) |
| `node bench/src/cli.ts slice 4` | 0 (nguội 265/265 khung, đệm trúng 3/3) |
| `node bench/src/cli.ts resume` | 0 |
| `node bench/src/cli.ts hashes` | 0 (`vsReference=0` cả ba phân đoạn) |

Các lệnh bench ghi đè `bench/results/*`; Reviewer đã hoàn tác (`git checkout`) trước khi commit.

## ci

green, trên commit `0b2bed1`: sáu check (Static checks and non-Chrome tests, Test @okol/render, Test @okol/verify, Smoke render and kit determinism, hai Kit API spike) đều `success`.

## done_check

| Mục | Bằng chứng |
| --- | --- |
| `renderSegment` lấy số khung từ spec 2.0, không còn `sceneFrames` truyền tay | `packages/render/src/segment.ts`: `resolveScenes` đọc `scene.frames`; tham số và trường `sceneFrames` gỡ khỏi `RenderSegmentOptions`, `BuildClipOptions`, bench. `grep sceneFrames` chỉ còn tên kết quả nội bộ `SceneFiles` và inputProps |
| Đổi `frames` một cảnh: đúng phân đoạn bị cũ | Hàng mới trong `stale-matrix.test.ts` (chỉ c1.s01) và ca mới `fingerprint.test.ts` (chỉ thành phần `spec`; chỉ khoá đệm c1.s01 đổi); store test 62 ca xanh |
| Ba phân đoạn demo dựng bằng `renderSegment`, số khung bằng timeline | `bench slice 4`: 3 phân đoạn, 265/265 khung; `prepareProject` kiểm tổng `frames` bằng timeline |
| bench slice 4 và resume thoát 0 | 0 và 0 |
| ADR 0015 ghi thay đổi vân tay và khoá đệm | `docs/adr/0015-so-khung-canh-vao-van-tay-va-bo-dung.md`: ghi rõ không đổi cách tính vân tay, `FINGERPRINT_VERSION` giữ 1, `clipCacheKey` không đổi, kèm lý do và phép thử |
| Không file nào ngoài owns bị đổi | `check:owns` đạt |

## scope_check

13 file đổi, đều trong `packages/store/`, `packages/render/`, `bench/`, `build/handoff/WP-K1-N2.md`, ADR 0015. `bench/reference/` không đổi. Không nới ca thử hay ngưỡng: ca `resolveScenes` cũ được viết lại theo hợp đồng mới (nhận `frames` thay vì tham số) và thêm ca từ chối tổng lệch và `frames: null` trong phân đoạn nhiều cảnh, không bỏ ca nào. `packages/contracts`, `fixtures/`, `EncodeProfile` không đổi.

## blocking

-

## non_blocking

1. Bench vẫn dùng mã cảnh riêng, không phải mã của `fixtures/demo`; bench không đo đúng mã fixtures. Builder đã nêu ở mục "Chưa chắc"; muốn đổi phải sinh lại hash chuẩn (điểm `ask_before`, quyết định chủ dự án).
2. `bench/results/{hashes,resume,slice-c4}.json` đổi theo lần chạy của Builder; chỉ là số đo một lần, không phải chuẩn.
3. `packages/contracts/src/segment.ts` còn `migrateSegmentSpec1To2` nhận `sceneFrames`; ngoài owns, là đường di trú có chủ đích, không cần đổi.

## unchecked

- Hình dựng chưa xem (cần xem là điểm chờ người; phiếu cấm chấm hình dựng).
- Số đo thời gian bench chạy một lần trên container, chưa phải phép đo hiệu năng chuẩn dưới khoá máy.
