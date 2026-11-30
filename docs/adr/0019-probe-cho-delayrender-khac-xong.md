# 0019 — BoxProbe chỉ đo sau khi mọi `delayRender` khác đã xong

`boxes.jsonl` giống hệt nhau ở mọi `concurrency`: `BoxProbe` giờ chờ tới khi handle của chính nó là handle `delayRender` duy nhất còn giữ, rồi mới đo. Kit không đổi; hash khung không đổi.

## Bối cảnh

`build/handoff/WP-K1-06.md` báo `boxes.jsonl` của hai cảnh vàng khác nhau ở các khung đầu giữa `concurrency` 4 và 1, trong khi hash khung trùng. Nghi `BoxProbe` đo trước khi `useKitFonts` nạp xong font (ghi "chưa kiểm").

## Phép thử xác nhận nguyên nhân (trước khi sửa)

Chạy ngày 30/11/2026 trong container 4 lõi, Node 22, Remotion 4.0.547, mã chưa sửa.

1. Dựng lại bằng `build.ts` của từng cảnh (`concurrency` 4 so với 1, mỗi lần dựng hash khung trùng):
   - `goldens/qua-trinh` (315 khung): `boxes.jsonl` lệch ở khung 1 và 3 (lần chạy này; lần ghi trong WP-K1-06 là 0–3).
   - `goldens/so-sanh` (385 khung): lệch ở khung 1, 2, 3.
   - `fixtures/demo`: `c1.s01` lệch ở khung 1, 2, 3; `c1.s02` lệch ở khung 1, 2, 3; `c2.s01` lệch ở khung 0, 1, 2, 3.
   Khung lệch luôn nằm trong 4 khung đầu, đúng số tab dựng (`concurrency` 4): mỗi tab dựng khung đầu tiên của nó trước khi font nạp xong.
2. Ca thử mới `packages/verify/src/fonts.test.ts`: cảnh dùng `Stage` của kit, `FontFace.prototype.load` bị làm chậm 1,5 giây. Chưa sửa, `concurrency` 1: hộp chữ ở khung 0 rộng 399,5 điểm ảnh (font thay thế `sans-serif`); từ khung 1 là 414,48 (Be Vietnam Pro). Nguyên nhân là thứ tự nạp font: `useKitFonts` giữ khung bằng `delayRender` nên PNG đúng, nhưng `BoxProbe` đo sau hai `requestAnimationFrame` không biết font còn nạp, nên hộp lấy theo font thay thế. Ở `concurrency` 1 khung 0 thường kịp vì font nạp nhanh; số tab nhiều làm cuộc đua thua ở khung đầu mỗi tab.

Kết luận: nguyên nhân đúng là thứ tự nạp font, không phải thứ khác.

## Quyết định

| Thứ | Quyết định | Lý do |
| --- | --- | --- |
| Chỗ sửa | `packages/verify/src/probe.tsx` | Sửa ở phía đo; kit và API cảnh không đổi |
| Cách chờ | Mỗi khung, `BoxProbe` lặp `requestAnimationFrame` cho tới khi `window.remotion_delayRenderHandles` không còn handle nào khác handle của nó, rồi đo sau hai `requestAnimationFrame` như cũ | Không biết riêng font nào; bao luôn ảnh hoặc việc khác dùng `delayRender`. Remotion tua khung chỉ sau khi mọi handle xong nên hai probe không chờ lẫn nhau |
| Hết hạn | Do hạn của chính `delayRender` của probe (`delayRender` timeout của Remotion) | Không thêm hằng số mới |
| Ca thử | `fonts.test.ts` với `fonts-harness/` (Stage của kit nhập bằng đường tương đối vì verify không phụ thuộc kit) | Ca thử chạy ở `concurrency` 1 và `min(4, số lõi)` |

## Kết quả sau khi sửa

- `boxes.jsonl` ở `concurrency` 4 và 1 giống hệt từng byte: `goldens/qua-trinh`, `goldens/so-sanh`, `fixtures/demo` ba phân đoạn.
- Hash khung không đổi so với trước khi sửa (cả ba phân đoạn fixtures, và hai cảnh vàng ở `concurrency` 4 và 1).
- Thời gian dựng một lần ở `concurrency` 4: `qua-trinh` 34,9 s trước và 32,0 s sau; `so-sanh`. Một lần đo trong container 4 lõi, không phải máy mục tiêu.

## Chưa kiểm

- Bản Chrome khác 158.0.8127.2 và máy mục tiêu.
- Cảnh có `delayRender` của bên khác không bao giờ xong: probe sẽ chờ tới hạn của Remotion rồi báo lỗi; chưa thử.
