# 0006 — Kiểm khung: đo hộp bằng probe, SSIM theo ô tự tính, bộ lỗi cài sẵn

`@okol/verify` xuất `boxes.jsonl` bằng một thành phần probe chạy cùng cảnh trong trang dựng (kit không đổi), so hai thư mục khung bằng hash PNG và SSIM nhỏ nhất theo ô lưới cộng sai khác điểm ảnh tối đa, và bắt đủ ba lỗi cài sẵn (một ô nhỏ bị đổi, chữ biến mất, diễn viên tới muộn 5 khung) mà không báo sai trên bộ sạch. Mọi con số ngưỡng của ca thử là của riêng ca thử: `okol.thresholds.json` chưa chốt `determinism.*`.

## Bối cảnh

`docs/design.md` (mục "Ba phép kiểm tất định" và "Chấm chất lượng") yêu cầu ba thứ từ gói này: hash PNG cho cảnh `exact`; SSIM nhỏ nhất theo ô lưới cộng sai khác điểm ảnh tối đa cho cảnh `relaxed` (SSIM trung bình cả khung bị bỏ); và số đo từ `boxes.jsonl` cho dòng máy "Khớp lời" và "Nhịp". Lõi kit chỉ đổi qua gói tuần tự (`docs/plan.md`), nên gói này không thêm hook xuất hộp vào kit.

## Phép thử đã chạy và kết quả

Chạy ngày 30/11/2026 trong container của Builder (Linux, Node 22.23.5, Remotion 4.0.547, Chrome Headless Shell 158.0.8127.2). Cảnh thử `packages/verify/harness/Scene.tsx`: 640×360, 30 khung, ba diễn viên (`tieu-de` chữ, `hinh-tron` hình, `duong-ke` trang trí), `fault` chọn lỗi cài sẵn. Lệnh: `pnpm --filter @okol/verify test` (33 ca; 25 ca không dựng, 8 ca dựng thật).

| Bộ | Cài lỗi | Phát hiện | Kết quả |
| --- | --- | --- | --- |
| Sạch, `concurrency` 1 và 3 | không | hash PNG, `boxes.jsonl` byte-đối-byte, SSIM theo ô, số đo khớp lời | 0 khung lệch, 0 chênh hộp, 0 khung vượt ngưỡng, khớp lời đạt |
| `patch` | hình vuông 24×24 điểm ảnh ở khung 15, không có `data-box` | hash PNG, SSIM theo ô | cả hai chỉ ra đúng khung 15; `boxes.jsonl` không thấy (đúng: nó không đo thứ không mang `data-box`) |
| `text-missing` | chữ biến mất từ khung 12 | `diffBoxes`, hash PNG, SSIM theo ô | 18 dòng `missing` từ khung 12; hash lệch khung 12–29; SSIM theo ô vượt ngưỡng đầu tiên ở khung 12 |
| `late-actor` | hình tới muộn 5 khung so với mốc lời | `cueTimings` và `checkCueTimings` | `lateBy` = 5 (bộ sạch: −1), phán quyết không đạt, `late` = `hinh-tron` |

Một ca đơn vị (`compare.test.ts`) chứng minh vì sao dùng ô lưới thay cho SSIM trung bình: một ô 24×24 điểm ảnh đổi trong khung 640×360 cho SSIM cả khung 0,984, qua cùng ngưỡng 0,98 mà ô lưới (16×9) không qua (dưới 0,9).

Thời gian: `diffFrames` ở 1920×1080, lưới 16×9, mất khoảng 63 ms mỗi cặp khung (không tính giải mã PNG), đo một lần trên một máy; chưa đo trên máy mục tiêu.

## Quyết định

| Thứ | Quyết định | Lý do |
| --- | --- | --- |
| Xuất hộp | `BoxProbe` (`@okol/verify/probe`): trong trang dựng, mỗi khung đọc mọi `[data-box]` bằng `getBoundingClientRect` và độ mờ hiệu dụng (tích độ mờ phần tử và tổ tiên; `display:none` hoặc `visibility:hidden` là 0), rồi `console.log` một dòng; Node bắt bằng `onBrowserLog` của `renderFrames` | Kit không đổi; chỉ dùng API công khai của `@remotion/renderer`. `delayRender` mỗi khung giữ khung lại tới khi đo xong, và đo sau hai lần `requestAnimationFrame` để bố cục ổn định |
| Gắn probe | `withBoxProbe(Scene)` bọc một cảnh. Bộ dựng (`WP-K0-08`) hoặc harness của dự án gọi hàm này; mã cảnh không phải gọi | Mã cảnh chỉ được import từ kit, React, Remotion (`docs/conventions.md` mục 5.2), nên probe không thể do mã cảnh tự thêm |
| Dòng `boxes.jsonl` | `{frame, actor, box, x, y, w, h, opacity}`, camelCase, làm tròn hai chữ số thập phân, sắp theo khung rồi theo diễn viên | Hai lần dựng cho cùng chuỗi byte (đã kiểm ở `concurrency` 1 và 3) |
| Hash PNG | SHA-256 từng file, so theo thứ tự tên | Đúng phép kiểm của `docs/design.md` |
| SSIM theo ô | Tự cài: độ chói Rec. 601, chia khung thành lưới ô, mỗi ô tính SSIM bằng thống kê cả ô (một cửa sổ mỗi ô, `k1`=0,01, `k2`=0,03, `L`=255); báo ô nhỏ nhất và ô đó ở đâu; kèm sai khác tuyệt đối lớn nhất của một kênh | Bộ lọc `ssim` của FFmpeg trả một số cho cả khung hoặc mỗi mặt phẳng, không có lưới ô; muốn lưới phải cắt ảnh trước và gọi FFmpeg nhiều lần mỗi khung. Tự cài thì chạy trong tiến trình, không phụ thuộc bản FFmpeg |
| Thư viện PNG | `pngjs` 7.0.0 (MIT, thuần JavaScript) để đọc và ghi PNG | Cần giải mã PNG để so điểm ảnh và ghép ảnh; không cần nhị phân gốc. Đây là phụ thuộc mới duy nhất ngoài Remotion và React |
| Nhãn số khung trên dải khung | Phông chữ số 3×5 tự vẽ | Chỉ cần chữ số; tránh thêm thư viện vẽ chữ |
| Khung lấy cho dải khung | Mọi mốc lời và khung giữa hai mốc liền kề cách nhau từ 2 khung | `docs/design.md`: "dải khung lấy ở mốc và giữa mốc" |
| Số đo tối thiểu | `longestIdleFrames`, `maxSimultaneousMovers`, và `lateBy` của từng diễn viên so với mốc lời (xuất hiện = khung đầu có độ mờ ≥ 0,5 và hộp khác rỗng). Đơn vị là khung, không phải giây (`docs/conventions.md` mục 1.4) | Ba số đo gói yêu cầu. Diễn viên hiện ra hoặc biến mất tính là chuyển động; hộp đổi quá 0,5 điểm ảnh hoặc độ mờ đổi quá 0,02 là chuyển động |
| Ngưỡng | Mọi hàm nhận ngưỡng qua tham số, không có giá trị mặc định lấy từ file ngưỡng | `okol.thresholds.json` chỉ chủ dự án sửa; `determinism.*` và `motion.*` còn `null` |

### Bài học từ CI: runner 2 lõi

Lần chạy CI đầu của gói này treo 19 phút ở bước `pnpm test` rồi bị huỷ. Log cho thấy hai lỗi nối nhau: `renderFrames` ném `Maximum for --concurrency is 2 (number of cores on this system)` vì ca thử truyền `concurrency` 3 trên runner 2 lõi; rồi tiến trình Node không thoát vì Remotion để lại một máy chủ mở khi ném lỗi sớm (tái hiện cục bộ bằng `concurrency` 999: cờ `node --test` cũ treo quá 70 giây, cờ `--test-force-exit` thoát sau 13 giây). Cách chữa: `renderProbed` kiểm `concurrency` trước khi gọi Remotion; ca thử dùng `min(3, số lõi)`; `pnpm test` của package có `--test-timeout` và `--test-force-exit`. Bất cứ gói nào sau này gọi `renderFrames` hoặc `renderMedia` trong ca thử phải tuân cùng hai quy tắc: không đặt `concurrency` cố định lớn hơn số lõi runner, và chạy bằng cờ buộc thoát kèm timeout.

## Đường lùi

- Probe không đủ (cảnh có phần tử trong Shadow DOM, hoặc cần hộp của phần tử không nằm trong cây DOM): thêm hook xuất hộp vào kit qua gói "nâng vào kit". Phía đọc (`boxes.jsonl`, số đo) không đổi.
- Bắt `console.log` quá chậm hoặc bị cắt ở cảnh có rất nhiều diễn viên: chuyển sang `<Artifact>` của Remotion (xuất file theo khung) với cùng định dạng dòng; chưa thử.
- SSIM một cửa sổ mỗi ô quá thô (báo sai hoặc bỏ sót khi có ngưỡng thật): đổi sang SSIM cửa sổ trượt 8×8 trong từng ô, giữ nguyên giao diện `diffFrames`.
- `pngjs` chậm ở 1.200 khung 1080p: giải mã trong tiến trình con hoặc dùng `ffmpeg` đi kèm Remotion để lấy điểm ảnh thô; chưa đo.

## Chưa kiểm

- Ngưỡng thật cho `determinism.relaxedMinGridSsim`, `relaxedMaxPixelDiff` và `motion.*`: chủ dự án chốt sau khi có đoạn chuẩn. Ca thử dùng 0,98 và 16 chỉ để chứng minh bộ phát hiện làm việc.
- Cảnh 1920×1080 thật của kit, cảnh nhoè và cảnh 3D (`relaxed`): phép thử chỉ chạy trên cảnh 640×360 không nhoè.
- Hộp của phần tử bị xoay: `getBoundingClientRect` trả hộp bao song song trục, chưa thử có đủ cho số đo "So le" hay không.
- Hiệu năng của probe (hai `requestAnimationFrame` mỗi khung) so với dựng không probe: chưa đo.
- Khớp mốc lời với `timeline.json` thật của `fixtures/demo`: ca thử dùng mốc lời giả khai tay vì cảnh thử không thuộc fixtures; bảng diễn viên–mốc lời (`ActorCue`) do cảnh khai và chưa có hợp đồng.
- Chrome khác bản 158.0.8127.2, và máy mục tiêu (câu hỏi 3 của K0).
