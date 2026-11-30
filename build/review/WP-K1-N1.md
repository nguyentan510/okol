# Báo cáo Reviewer WP-K1-N1 (lượt 1)

## verdict

pass, commit đã duyệt `e570891`.

## verify_rerun

| Lệnh | Mã thoát |
| --- | --- |
| `pnpm install --frozen-lockfile` | 0 |
| `pnpm test` | 0 |
| `pnpm typecheck` | 0 |
| `pnpm check:owns -- --package WP-K1-N1 --base origin/main` | 0 (37 file đều trong owns) |
| `pnpm --filter @okol/contracts test` | 0 |
| `bash fixtures/demo/generate.sh` rồi `git status` | 0; không file nào đổi (sinh lại cho đúng cùng byte) |

## ci

green, trên commit `e570891`: sáu job (hai Kit API spike, Static checks and non-Chrome tests, Test @okol/verify, Smoke render and kit determinism, Test @okol/render) đều `success`.

## done_check

- Hợp đồng `board.segment` 1.0 có tableau, stage theo beat, handoff, chữ thiết kế, `cueBindings`; ca đạt và ca hỏng: `packages/contracts/src/board.ts`, `board.test.ts`.
- Kiểm máy một `focus` mỗi stage và chữ thiết kế không trùng lời đọc: có ca hỏng cho cả hai (`CONTRACTS_BOARD_FOCUS`, `CONTRACTS_BOARD_TEXT_ECHO`).
- `segment.spec` 2.0 có `frames`, `migrateSegmentSpec1To2` và `SegmentSpecV1Schema` kèm ca thử.
- `fixtures/demo`: bốn file `scenes/*/sc*.tsx` có `export const Scene`; không còn cảnh mẫu; `timeline.json` và WAV sinh qua `generate.sh`, chạy lại không đổi byte.
- Kiểm hợp đồng cho fixtures: `fixtures.test.ts` và `checkProject` đạt.
- ADR 0013 có đủ mục trường mới, `segment.spec` 2.0, quy ước `export const Scene`.
- Glossary có `cueBindings` và vai trong stage; conventions có `export const Scene`, `zone`, `role`.
- Không file nào ngoài owns bị đổi (`check:owns` đạt).

## scope_check

37 file đổi, đều trong `owns` (đã mở rộng). Ba file ca thử ngoài `contracts`:
- `store/src/test-project.ts`: ghi lại `c1.s02` thành cảnh mẫu để giữ ma trận cũ; không đổi ca thử.
- `render/src/audio.test.ts`: 45 thành 53 khung theo WAV mới; phép so giữ nguyên.
- `render/src/segment.test.ts`: dựng đặc tả cảnh mẫu tại chỗ cho ca `RENDER_SCENE_KIND`; ca vẫn còn.
- `contracts/lint.test.ts` (trong `contracts`): phiên bản cho phép `segment.spec` 2.0, các hợp đồng khác vẫn 1.0.
Không ca nào bị bỏ, không ngưỡng nào bị nới. `ZoneSchema` trùng `ZONES` của kit, có ca thử so.

## blocking

-

## non_blocking

- `resolveScenes` vẫn đọc `sceneFrames` ngoài đặc tả; `bench/src/workspace.ts` dựng đặc tả không có `frames` (việc của WP-K1-N2).
- `voice` nên dùng `normalizeWord`/`splitWords` từ `@okol/contracts` (WP-K1-N4); nếu đổi đầu ra `buildVoice` phải chạy lại `generate.sh`.
- Khoá đệm clip theo `frames` chưa có ca thử trong `store` (ngoài phạm vi).

## unchecked

- Hình dựng và nội dung bảng phác của fixtures: cần xem, là điểm chờ người, không chấm.
- Chưa chạy lại phép dựng `renderSegment` ba phân đoạn như handoff; CI "Smoke render" xanh.
