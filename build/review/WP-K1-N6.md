# Báo cáo Reviewer WP-K1-N6 r1

## verdict

pass, commit đã duyệt 24f3571.

## verify_rerun

| Lệnh | Mã thoát |
| --- | --- |
| `pnpm install --frozen-lockfile` | 0 |
| `pnpm test` (28 ca, 0 lỗi) | 0 |
| `pnpm typecheck` | 0 |
| `pnpm check:owns -- --package WP-K1-N6 --base origin/main` | 0 |
| `node goldens/qua-trinh/build.ts` (concurrency 4 so 1: "boxes.jsonl của hai lần dựng trùng từng byte") | 0 |
| `node goldens/so-sanh/build.ts` (như trên) | 0 |
| `pnpm --filter @okol/kit run test:determinism` | 0 |

## ci

green, trên commit 24f3571 (sáu job: Smoke render and kit determinism, Test @okol/render, hai Kit API spike, Test @okol/verify, Static checks).

## done_check

- ADR 0019 ghi phép thử trước sửa, kèm số khung lệch cho từng cảnh và phân đoạn: đạt (đọc ADR; số trước sửa chưa dựng lại vì mã đã sửa).
- Sau sửa, hai cảnh vàng giống hệt ở concurrency 4 và 1: đạt (tự chạy). Ba phân đoạn fixtures: dựa vào ghi chú bàn giao, chưa tự chạy lại.
- Ca thử font nạp chậm: đạt. `packages/verify/src/fonts.test.ts` chạy trong `pnpm test`, có ca đối chứng và so concurrency 1 với nhiều.
- Hash khung không đổi: đạt cho hai cảnh vàng (build.ts so hash hai lần dựng và so với hash đã ghi trong repo); số trước/sau của fixtures theo ghi chú bàn giao.
- Không file nào ngoài owns bị đổi: đạt (check:owns, 7 file).
- Không đổi API kit, không đổi định dạng boxes.jsonl: đạt (diff chỉ có `probe.tsx` và file thử).

## scope_check

7 file đổi, đều trong `owns` hoặc là ghi chú bàn giao và ADR 0019. Không đổi ca thử cũ, ngưỡng, goldens hay projects/v1. `fonts-harness/Scene.tsx` nhập kit bằng đường tương đối trong `src` của verify: chấp nhận được vì không ghi ngoài owns.

## blocking

-

## non_blocking

- `probe.tsx` phụ thuộc `window.remotion_delayRenderHandles` của Remotion 4.0.547; đổi phiên bản Remotion thì chạy lại `fonts.test.ts`.
- `build.ts` của hai cảnh vàng còn dòng giải thích cũ về boxes.jsonl và chỉ cảnh báo khi lệch; nên siết thành lỗi ở gói sau.
- ADR 0019 mục "Kết quả sau khi sửa" có "`so-sanh`." cụt ở dòng thời gian dựng; sửa văn bản khi có dịp.

## unchecked

- Ba phân đoạn fixtures/demo ở concurrency 4 và 1: script nằm ngoài repo, không có trong handoff để chạy lại.
- Thời gian dựng không chậm quá 10%: chỉ có một lần đo của Builder (34,9 s → 32,0 s); Reviewer không đo lại vì không phải máy mục tiêu.
- Bản Chrome khác và máy mục tiêu.
