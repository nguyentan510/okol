# 0009 — Hash khung dựng giữa container của Builder và máy mục tiêu

Trong container này, hash PNG từng khung trùng hoàn toàn giữa mọi `concurrency` từ 1 tới 4 và giữa các lần chạy độc lập, trên cả cảnh `plain` của kit lẫn ba phân đoạn của lát cắt. Nhưng theo HG-0 máy mục tiêu **là** container này, nên phép thử chỉ chứng minh tính lặp lại trong một loại container; nó không so được hai máy khác nhau. Câu hỏi 3 của K0 được trả lời cho phạm vi đó và để lại một bộ hash chuẩn (`bench/reference/`) cho lần đầu có máy thứ hai.

## Bối cảnh

Câu hỏi 3 trong `docs/adr/README.md`: hash khung dựng trong container của Builder có trùng với máy mục tiêu không. `docs/plan.md` (mục "Đầu vào của chủ dự án", HG-0) ghi máy mục tiêu là Linux 4 lõi, 16 GB, không GPU; trong phiên này HG-0 được hiểu là chính container cloud của môi trường, nên Builder và máy mục tiêu cùng loại, và theo lời giao việc có thể là cùng một máy. Câu 1 đã có `docs/adr/0007-render-encode-profile-and-concat.md`, câu 2 đã có `docs/adr/0005-kit-san-khau-va-spike-api.md`; ADR này không viết lại hai câu đó.

## Phép thử đã chạy và kết quả

Chạy ngày 30/11/2026, dưới khoá máy `bench/.lock`, các phép đo lần lượt, không song song. Máy: Ubuntu 24.04.5, Linux 6.18.44, 4 lõi Intel Xeon 2,3 GHz (KVM), 16.087 MB RAM, không GPU, Node 22.23.5, Remotion 4.0.547 với Chrome Headless Shell 158.0.8127.2 (`docs/adr/0001-toolchain-versions.md`). Thông số đầy đủ ở `docs/k0-report.md`.

| Phép thử | Lệnh | Kết quả |
| --- | --- | --- |
| Cảnh `plain` của kit, `concurrency` 1 và 3, đủ 60 khung | `pnpm --filter @okol/kit test:determinism`, hai lần độc lập | Cả hai lần: lệch 0 trên 60 khung, thoát 0 |
| Cùng cảnh, hai tiến trình khác nhau so với nhau | `node bench/src/cli.ts kit-hashes`, hai lần | Hai lần ra cùng một chuỗi 60 hash; digest SHA-256 của chuỗi là `30d14dfb720bd8d1161d4902c24932550db394e38254845b4acbbdd1fa17d872`; Chrome không ghi dòng console nào |
| Ba phân đoạn của lát cắt (92, 43 và 130 khung, cảnh bằng mã của bench, dựng bằng cùng bước `renderFrames` của `renderSegment`) | `node bench/src/cli.ts matrix` rồi `hashes` | Sáu lần dựng (`concurrency` 2, 3, 4, mỗi mức hai lần) so với một lần ở `concurrency` 1: lệch 0 khung ở cả ba phân đoạn, cả sáu lần |
| Lát cắt qua bộ nhớ đệm, hai bản nối độc lập | `node bench/src/compare.ts` | MD5 từng khung giải mã của bản nối chạy liền và bản chạy tiếp sau SIGKILL: lệch 0 trên 265 khung (hai lần ngắt) |

Về việc so với số đã ghi trong ADR 0005 và 0007: hai ADR đó chỉ ghi **số khung lệch** (ví dụ "0 trên 60 khung"), không ghi giá trị hash nào, nên không có số hash để so từng giá trị. Điều so được là kết luận: `plain` 60 khung, lệch 0 giữa `concurrency` 1 và 3, đúng như ADR 0005 ghi từ container của gói `WP-K0-03`. Gói này là lần đầu hash thật được ghi ra file (`bench/reference/`).

## Quyết định

| Thứ | Quyết định | Lý do |
| --- | --- | --- |
| Trả lời câu 3 | Trùng trong phạm vi một loại container (cùng ảnh nền, cùng Chrome, cùng 4 lõi, không GPU): đạt. Hai máy khác nhau: chưa kiểm | Phép thử không có máy thứ hai |
| Hash chuẩn | `bench/reference/kit-plain-hashes.json` (60 hash cảnh `plain`) và `bench/reference/frame-hashes.json` (hash từng khung ba phân đoạn ở `concurrency` 1), kèm thông số máy đã sinh ra chúng | Có số để so khi một máy khác chạy `node bench/src/cli.ts kit-hashes` hoặc `hashes` |
| Khoá bộ nhớ đệm | Giữ nguyên (digest ảnh nền trong `Dockerfile`, `docs/adr/0007`) | Chưa có bằng chứng hash khác nhau giữa các máy, nên chưa có lý do thêm thứ gì vào khoá |
| Tất định chặt | Giữ nguyên yêu cầu của `docs/design.md`: cảnh thường phải trùng hash ở `concurrency` 1 và 3; bằng chứng ở `concurrency` 4 là phần thưởng thêm, không thành điều kiện | Không đổi ngưỡng |

## Đường lùi

- Một máy khác cho hash khác ở cảnh `exact`: dừng và hỏi chủ dự án (số đo trái giả định của thiết kế, `CLAUDE.md`). Hướng xử lý có sẵn trong `docs/design.md` là hạ cảnh đó xuống `determinism: relaxed` (so bằng SSIM theo ô lưới) hoặc đưa digest ảnh đã dựng, kèm phiên bản Chrome, vào khoá bộ nhớ đệm (`docs/adr/0007`, mục "Đường lùi").
- Hash chuẩn lỗi thời khi đổi Remotion, Chrome, font hoặc mã kit: chạy lại `hashes` và `kit-hashes` rồi commit file mới trong một gói có quyền ghi `bench/`.

## Chưa kiểm

- **Hai máy khác nhau.** Builder và máy mục tiêu cùng loại container; không có phép thử nào chạy trên phần cứng hay máy ảo thứ hai. Hai lần chạy độc lập chứng minh tính lặp lại, không chứng minh tính di động giữa máy.
- Container của Builder và máy mục tiêu có dùng cùng digest ảnh Docker không: `Dockerfile` chưa được dựng thành ảnh trong gói này, và digest ảnh đã dựng không được so.
- CPU khác (AMD, ARM) và có GPU: nhoè (`HtmlInCanvasMotionBlur`) chạy WebGL phần mềm ở đây; trên GPU thật, đường WebGPU có thể cho điểm ảnh khác (`docs/adr/0005`). Cảnh nhoè không nằm trong phép thử này.
- Cảnh của bench là cảnh đơn giản (hình tròn có gradient và bóng, phụ đề); cảnh nặng hơn (3D, bộ lọc, ảnh lớn) có thể nhạy hơn với khác biệt giữa các máy.
- Hash của clip mp4 (x264 nhiều luồng): không so byte, chỉ so khung giải mã.
