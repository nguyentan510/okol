# Báo cáo Reviewer WP-K0-N3 r1

## verdict

pass, commit duyệt 46876ff455f2de92e5e9f6c4d825822b65fec59f (PR #20).

## verify_rerun

| Lệnh | Thoát |
| --- | --- |
| pnpm install --frozen-lockfile | 0 |
| pnpm test | 0 (5 gói: 49, 23, 42, 60, 33 ca đạt, 0 lỗi) |
| pnpm typecheck | 0 |
| pnpm check:owns -- --package WP-K0-N3 --base origin/main | 0 (17 file trong owns) |
| pnpm --filter @okol/render test | 0 (28 ca đạt) |
| node bench/src/cli.ts slice 4 | 0 (lạnh 22 803 ms, 3 phân đoạn dựng; ấm 1 568 và 1 570 ms, 3 trúng đệm) |
| node bench/src/cli.ts hashes | 0 (vsReference=0, vsMatrix 0 khung lệch ở concurrency 2, 3, 4) |
| node bench/src/cli.ts resume | 0 (kill@2 và kill@3: chỉ dựng lại c2.s01, c1.s01 và c1.s02 trúng đệm) |

Máy: 4 lõi, 16 087 MB RAM, không GPU; các phép đo bench chạy lần lượt dưới khoá `bench/.lock`. Kết quả bench của Reviewer không được commit (đã khôi phục `bench/results/`).

## ci

green, check `ci` hoàn tất `success` trên commit 46876ff (đúng commit đã duyệt).

## done_check

- Gói một lần cho mỗi hash, lần hai không gói lại: đạt. `packages/render/src/bundle.test.ts` ca đầu (đếm bộ gói giả: gọi đồng thời chỉ 1 lần, lần hai `cacheHit`) và ca gói webpack thật.
- Đổi kit, phiên bản Remotion hoặc mã cảnh làm gói cũ: đạt. Ca hai của `bundle.test.ts` đổi từng thứ, hash đổi, gói lại; hash khôi phục khi trả nội dung.
- `onPhase(tên, ms)`, không truyền thì không đổi hành vi: đạt. `segment.ts` chỉ gọi `options.onPhase?.`; `segment.test.ts` kiểm thứ tự bundle, render, encode. `bench/src/phases.ts` gọi `renderSegment` với `onPhase` và `onFrames`, không còn chép bước.
- `hashes` thoát 0, trùng `bench/reference/frame-hashes.json`: đạt (tự chạy lại; file chuẩn không bị đổi).
- `resume` thoát 0, không dựng lại phân đoạn đã xong: đạt (tự chạy lại).
- ADR 0011 ghi số đo trước và sau ở concurrency 4 dưới khoá máy: đạt về nội dung (lạnh trung bình 50 609 ms → 23 175 ms; Reviewer đo lại 22 803 ms, khớp). Có ghi lscpu/free dạng tóm tắt (4 lõi Xeon 2.30GHz, 16 087 MB).
- Không file nào ngoài owns bị đổi: đạt (`check:owns` thoát 0).

## scope_check

17 file đổi, đều trong `packages/render/`, `bench/`, `build/handoff/WP-K0-N3.md`, `docs/adr/0011-...md` (số ADR được cấp). Không file nào trong `packages/verify`, `packages/kit`, `packages/contracts`, `fixtures/`. `clipCacheKey`/`clipKey` giữ nguyên thành phần (không thêm hash gói; Builder ghi lý do, vân tay phân đoạn đã phủ kit, Remotion, react, mã cảnh). Không ca thử hay ngưỡng nào bị nới; `okol.thresholds.json` không đổi. Thay đổi hành vi `bench hashes` (so với chuẩn, `--write` mới ghi) làm chặt hơn, không nới.

## blocking

-

## non_blocking

- Mục "ask_before" riêng nói chỉ được *thêm* hash gói vào `clipCacheKey`; Builder chọn không thêm gì. Không vi phạm (không đổi thành phần), Orchestrator nên biết quyết định này.
- Hash gói phủ cả thư mục `scenes/` nên sửa một cảnh làm gói lại một lần cho cả dự án (clip phân đoạn khác vẫn trúng đệm theo vân tay riêng). Đúng thiết kế đã ghi trong ADR.
- Pha `render` gộp mở Chrome, khởi động, dựng khung vì `renderProbed` thuộc verify; `fps` bench không so thẳng với `matrix.json` cũ. `matrix` chưa chạy lại trên mã mới. Có thể thành đề xuất gói riêng nếu cần tách pha.
- `resume` chưa có ca ngắt giữa lúc đang gói; Builder đã ghi. Gói dựng trong thư mục tạm rồi `rename`, nên SIGKILL chỉ để lại `.build-*`, nhưng chưa có phép thử.
- Số đo lạnh mỗi bên chỉ hai mẫu; giảm khoảng 54% vượt xa độ lệch quan sát.

## unchecked

- Không chạy `slice` ở concurrency khác 4 và không chạy `matrix`; không nằm trong điều kiện xong.
- Không kiểm tay nội dung từng khung hình ngoài hash (không cần xem, hash trùng chuẩn).
- Không kiểm lại số "trước" (mã `main` 2224ed3) bằng cách dựng lại; chỉ tin số trong ADR, có đối chiếu với `docs/k0-report.md`.
