# Ghi chú bàn giao WP-K1-N6

## 1. Đã làm

- Xác nhận nguyên nhân bằng phép thử trước khi sửa (ADR 0019): `BoxProbe` đo sau hai `requestAnimationFrame` mà không chờ font của kit; khung đầu mỗi tab dựng đo bằng font thay thế.
- Sửa `packages/verify/src/probe.tsx`: probe chờ tới khi handle của nó là handle `delayRender` duy nhất còn giữ rồi mới đo.
- Ca thử `packages/verify/src/fonts.test.ts` (và `fonts-harness/`): font nạp chậm 1,5 giây vẫn cho hộp đo bằng font Be Vietnam Pro, ở `concurrency` 1 và `min(4, số lõi)`.
- ADR `docs/adr/0019-probe-cho-delayrender-khac-xong.md`.

## 2. Quyết định đã chọn

- Sửa ở verify, không đụng kit: không đổi API cảnh, không đổi định dạng `boxes.jsonl`.
- Chờ theo `window.remotion_delayRenderHandles` (generic, không biết font) thay vì thêm tín hiệu riêng giữa kit và verify, để khỏi đặt quy ước mới.
- `fonts-harness/Scene.tsx` nhập `Stage` của kit bằng đường tương đối (`../../../kit/src/index.ts`) vì `@okol/verify` không phụ thuộc `@okol/kit` và lockfile nằm ngoài `owns`.

## 3. Chưa chắc

- Phụ thuộc vào `window.remotion_delayRenderHandles` của Remotion 4.0.547 (có trong `.d.ts` công khai); đổi phiên bản Remotion cần chạy lại `fonts.test.ts`.
- Chrome khác bản 158.0.8127.2 và máy mục tiêu: chưa thử.
- `build.ts` của hai cảnh vàng (ngoài `owns`) còn dòng giải thích cũ "boxes.jsonl không nằm trong điều kiện xong"; vẫn chạy đúng, chỉ in cảnh báo khi lệch. Có thể siết thành lỗi ở một gói sau.

## 4. Số đo

Container Builder 4 lõi, không phải máy mục tiêu.

| | Trước sửa | Sau sửa |
| --- | --- | --- |
| `qua-trinh`: khung `boxes.jsonl` lệch (`concurrency` 4 so với 1) | 1, 3 | không |
| `so-sanh` | 1, 2, 3 | không |
| `fixtures/demo` `c1.s01`, `c1.s02` | 1, 2, 3 | không |
| `fixtures/demo` `c2.s01` | 0, 1, 2, 3 | không |
| Hash khung 4 so với 1 | trùng | trùng |
| Hash khung trước và sau sửa (`qua-trinh`, `so-sanh`, 3 phân đoạn) | - | không đổi |
| Dựng `qua-trinh` `concurrency` 4 | 34,9 s | 32,0 s |
| Ca thử font chậm, khung 0 | rộng 399,5 (font thay thế) | 414,48 |

Thời gian là một lần đo mỗi bên (`qua-trinh`; `so-sanh` không đo trước sửa); không có chậm đáng kể (ngưỡng 10%).

## 5. Cách kiểm lại

| Lệnh | Mã thoát |
| --- | --- |
| `pnpm install --frozen-lockfile` | 0 |
| `pnpm test` | 0 |
| `pnpm typecheck` | 0 |
| `pnpm check:owns -- --package WP-K1-N6 --base origin/main` | 0 |
| `pnpm --filter @okol/kit run test:determinism` | 0 |
| `node goldens/qua-trinh/build.ts` (in "boxes.jsonl của hai lần dựng trùng từng byte") | 0 |
| `node goldens/so-sanh/build.ts` (như trên) | 0 |
| `pnpm --filter @okol/verify test` (gồm `fonts.test.ts`) | 0 |

Ba phân đoạn fixtures: script dựng `fixtures/demo/{c1.s01,c1.s02,c2.s01}` ở `concurrency` 4 và 1 bằng `renderSegment` (`onFrames` giữ khung), so `boxes.jsonl` từng dòng và hash SHA-256 của khung; đặt ở thư mục tạm, không commit (ngoài `owns`). Kết quả sau sửa: cả ba 0 dòng lệch, hash khung 4 và 1 trùng.
