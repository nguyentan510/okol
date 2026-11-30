# Báo cáo Reviewer WP-K1-N4 r1

## verdict
pass, commit 5bdff30a437b182c19190bfff1552c5d8227ef78

## verify_rerun
| Lệnh | Mã thoát |
| --- | --- |
| `pnpm install --frozen-lockfile` | 0 |
| `pnpm test` (0 ca lỗi) | 0 |
| `pnpm typecheck` | 0 |
| `pnpm check:owns -- --package WP-K1-N4 --base origin/main` | 0 (14 file đều trong owns) |
| `pnpm --filter @okol/voice spike` (venv mới, tải model lại) | 0 |

Spike chạy lại: CER trung bình 3,66% (khớp ADR), tối đa 17,5%, tổng 31,999 giây tiếng, `allFrameAligned=true`, `allDeterministic=true`.

## ci
green, trên commit 5bdff30 (6 check đều success).

## done_check
- Provider cài `TtsProvider`, test chạy bằng worker giả: đạt (`pnpm test` không cần model/Python).
- 10 câu: 48 kHz, bội của 1.600, cùng seed cùng mẫu: đạt (`allFrameAligned`, `allDeterministic` khi chạy lại).
- Whisper chép 10 take, ADR ghi CER từng câu và trung bình: đạt, số chạy lại khớp.
- ADR 0014 ghi giấy phép, thời gian đọc, RAM đỉnh, kích thước, kết luận và đường lùi: đạt (đủ các mục).
- Không file nào ngoài owns bị đổi: đạt.

## scope_check
14 file đổi, tất cả trong owns (check:owns đạt, đọc từ origin/main). Không có ngưỡng hay ca thử bị nới; không đụng `okol.thresholds.json`. `VOICE_PROVIDER_FAILED` khai ở provider theo quyết định của Orchestrator.

## blocking
-

## non_blocking
- Số đo chạy lại lệch nhẹ so với ADR: thời gian đọc bỏ take 1 khoảng 0,83 (ADR 0,78); gồm take 1 là 1,51 vì lần này phải tải model (23,3 giây). RAM đỉnh VieNeu-TTS 1.531 MB (ADR 1.457); Whisper 2.812 MB (ADR 2.107). Kết luận không đổi, đều dưới 8 GB; nên ghi là dao động giữa các lần chạy.
- Chưa có file khoá môi trường Python và revision model chưa ghim (đã ghi ở ADR và bàn giao): cần gói tuần tự trước khi WP-K1-03 dùng.
- Mã `VOICE_PROVIDER_FAILED` chuyển vào `src/errors.ts` ở gói voice sau.

## unchecked
- Nghe giọng và xác nhận giấy phép: điểm chờ người HG-K1-0.
- Tất định giữa tiến trình/máy: chỉ kiểm hai lần đọc trong một tiến trình (hai lần spike cho cùng thời lượng từng take, chưa so hash).
- Giấy phép: Reviewer không đọc lại model card ngoài ADR.
