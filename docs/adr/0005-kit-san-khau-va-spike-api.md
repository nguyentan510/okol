# 0005 — Kit sân khấu, tập vùng, font và spike API Remotion

Cả hai API Remotion định dùng chạy được trên Chrome Headless Shell 158.0.8127.2 và cho hash PNG từng khung trùng ở `concurrency` 1 và 3: `useGsapTimeline` (`@remotion/gsap`) và `HtmlInCanvasMotionBlur` (`@remotion/motion-blur`). Nhoè chạy bằng WebGL phần mềm vì Chrome không tạo được WebGPU ở máy thử; trên máy mục tiêu chưa thử. Cảnh thường dựng bằng kit cũng trùng hash mọi khung.

## Bối cảnh

`WP-K0-03` trả lời câu hỏi 2 của K0 (`docs/adr/README.md`): các API Remotion định dùng có chạy được trên Chrome đã ghim và cho khung tất định không. Gói này cũng chốt ba thứ mà `docs/conventions.md` giao cho kit: tập vùng đóng (mục 2), font cục bộ (`docs/design.md`, mục "Âm thanh", dòng cuối) và lint mã cảnh (mục 5.2).

## Phép thử đã chạy và kết quả

Chạy ngày 30/11/2026 trong container của Builder (Linux, Node 22.23.5, Remotion 4.0.547, Chrome Headless Shell 158.0.8127.2 do Remotion tự tải, không có GPU). Mỗi cảnh dài 60 khung (2 giây, 1920×1080, 30 khung/giây), dựng bằng `renderFrames` ra PNG, băm SHA-256 từng file.

| Cảnh | Lệnh | Dựng | Lệch hash: cùng mã, `concurrency` 1 hai lần | Lệch hash: `concurrency` 1 so với 3 |
| --- | --- | --- | --- | --- |
| `plain` (cảnh thường dùng kit, không 3D, không nhoè) | `pnpm --filter @okol/kit test:determinism` | chạy | không dựng lần hai | 0 trên 60 khung |
| `spike-gsap` (`useGsapTimeline`) | `pnpm --filter @okol/kit spike` | chạy | 0 trên 60 khung | 0 trên 60 khung |
| `spike-motion-blur` (`HtmlInCanvasMotionBlur`, 8 mẫu, góc cửa trập 180°) | `pnpm --filter @okol/kit spike` | chạy | 0 trên 60 khung | 0 trên 60 khung |

Kiểm rằng hai API thật sự có tác dụng, không chỉ dựng ra khung trùng:

| API | Kiểm | Kết quả |
| --- | --- | --- |
| `useGsapTimeline` | Đo hộp bao điểm ảnh khác nền ở các khung 0, 15, 30, 31, 59 | Hộp chạy từ x≈336 (khung 0, tỉ lệ 0,5) tới x≈1284–1480 (khung 30, tỉ lệ 1), rồi quay 180° (hộp bao đổi kích thước ở khung 31 và trở lại ở khung 59): timeline tua đúng theo số khung, không theo đồng hồ |
| `HtmlInCanvasMotionBlur` | Đo một hàng điểm ảnh qua hộp ở các khung 10, 20, 30 | 9 màu, hộp rộng 210–211 điểm ảnh (hộp gốc 200, tốc độ khoảng 22 điểm ảnh/khung, nửa khung cửa trập ≈ 11 điểm ảnh): nhoè thật |
| `isHtmlInCanvasSupported()` trong trang dựng | Ghi `console.log` từ cảnh | `true` trên `HeadlessChrome/158.0.8127.2` |

Ba điều rút ra khi thử, cần cho người viết cảnh sau:

1. `HtmlInCanvasMotionBlur` đóng băng từng mẫu con ở một khung phân số; `useCurrentFrame` phải được gọi **bên trong** phần tử con. Gọi ở component cha thì mọi mẫu nhận cùng vị trí và khung dựng ra không nhoè mà vẫn "thành công". Lần thử đầu của gói này dính đúng lỗi đó (hộp rộng đúng 200 điểm ảnh, 2 màu), nên phép kiểm nhoè phải đo điểm ảnh, không chỉ tin mã thoát.
2. Chrome ghi `Failed to create WebGPU Context Provider`; bộ nhoè rơi về WebGL2 (phần mềm). Trên máy có GPU thật, đường WebGPU có thể cho điểm ảnh khác. Cảnh nhoè đã khai `determinism: relaxed` trong thiết kế nên không mâu thuẫn, nhưng hash trùng ở đây không bảo đảm hash trùng trên máy mục tiêu.
3. `useGsapTimeline` đòi `gsap` làm peer dependency (`>=3.12.0 <4`); kit ghim `gsap` 3.15.1 (trường `license` trên npm ghi "Standard 'no charge' license"; chưa có ai đọc điều khoản đó cho dự án này, xem "Chưa kiểm"). `@remotion/motion-blur` không có peer nào ngoài React.

## Quyết định

| Thứ | Giá trị |
| --- | --- |
| Phiên bản | `@remotion/gsap` 4.0.547, `@remotion/motion-blur` 4.0.547, `gsap` 3.15.1, ghim chính xác trong `packages/kit/package.json` |
| Trạng thái hai API | `useGsapTimeline`: **đạt**. `HtmlInCanvasMotionBlur`: **đạt** trên WebGL phần mềm, kèm hai điều kiện ở trên |
| Sân khấu | Component `Stage`: 1920×1080, 30 khung/giây (`FPS` và `SAMPLES_PER_FRAME` lấy lại từ `@okol/contracts`, không khai hai lần) |
| Font | Be Vietnam Pro 500 và 700, hai tập con `latin` và `vietnamese` (4 file woff2), nạp bằng `FontFace` từ file trong package, giữ khung bằng `delayRender` tới khi nạp xong. Giấy phép SIL Open Font License 1.1, file `packages/kit/fonts/OFL.txt`. Nguồn: gói npm `@fontsource/be-vietnam-pro` 5.3.0. Đã xem một khung dựng: đủ dấu tiếng Việt ("Ủ lạnh chiết xuất chậm, ít chua hơn."). Lint chặn `url(http…)` nên không nạp font qua mạng |

### Tập vùng đóng

`ZONES` gồm 11 giá trị, kebab-case tiếng Anh: chín ô lưới 3×3 `top-left`, `top`, `top-right`, `left`, `center`, `right`, `bottom-left`, `bottom`, `bottom-right`; cộng `full` (cả vùng nội dung) và `caption` (dải phụ đề).

| Thông số | Giá trị |
| --- | --- |
| Lề an toàn | 96 điểm ảnh mỗi cạnh |
| Dải phụ đề | 180 điểm ảnh ở đáy, trong lề |
| Vùng nội dung | 1728×708 điểm ảnh, từ (96, 96) |
| Mỗi ô lưới | 576×236 điểm ảnh, lát kín vùng nội dung, không chồng nhau |

Lý do:

1. Năm vùng ví dụ trong `docs/conventions.md` (`left`, `center`, `right`, `top`, `bottom`) đều là giá trị hợp lệ; thêm bốn góc để một ô lưới 3×3 đầy đủ đặt được hình ở mọi chỗ mà một bảng phác có thể gọi tên.
2. `caption` tách khỏi lưới để diễn viên không bao giờ chồng lên phụ đề; vùng phụ đề là chỗ duy nhất `Caption` ghi vào.
3. `full` cho vật chiếm cả khung (nền, đồ thị lớn); không có `full` thì tác nhân sẽ tự ghép chín ô.
4. Tập nhỏ giữ cho tác nhân chọn vùng, còn mã tính toạ độ (`zoneRect`, `zoneCenter`); không cho toạ độ tự do vì toạ độ tự do làm hộp `data-box` khó kiểm và dễ tràn lề.
5. Đã bác lưới 12 cột (quá nhiều lựa chọn cho tác nhân), và tên ghép kiểu `center-left` (đã có `left`).
6. Thêm hoặc bớt một vùng là đổi tập đóng: chỉ qua gói tuần tự.

Chữ trong một ô 576 điểm ảnh sẽ ngắt dòng nếu dài; cảnh nào cần chữ rộng hơn một ô đặt chữ ở `full`, hoặc tắt ngắt dòng.

### Lint

`@okol/kit/lint` (`lintSource`, `lintFiles`) và lệnh `pnpm --filter @okol/kit lint:scenes`. Bộ tách từ tối thiểu bỏ chú thích, chuỗi và regex trước khi khớp, nên chữ trong chuỗi hay chú thích không bị bắt nhầm. Lint không dùng trình biên dịch TypeScript làm bộ phân tích; chưa thử xem TypeScript 7.0.2 (`docs/adr/0001-toolchain-versions.md`) có API nhúng được hay không.

| Mã lỗi | Chặn | Áp cho |
| --- | --- | --- |
| `LINT_CLOCK` | `Date.now`, `new Date()` không tham số, `performance.now` | mã kit và mã cảnh |
| `LINT_RANDOM` | `Math.random`, `crypto.randomUUID`, `crypto.getRandomValues` (mọi dùng thiếu seed; dùng `random(seed)` của Remotion) | mã kit và mã cảnh |
| `LINT_NETWORK` | `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon`, import hoặc `import()` từ URL, `url(http…)` trong chuỗi | mã kit và mã cảnh |
| `LINT_IMPORT` | Mọi import ngoài `@okol/kit`, `react`, `remotion`; import hoặc `require` động không phải chuỗi hằng | chỉ mã cảnh |

Cảnh spike cần `@remotion/gsap` và `@remotion/motion-blur`, nên chỉ chịu luật "mã kit" (tên file `scenes/spike-*.tsx`). Cảnh thường `scenes/determinism-plain.tsx` chịu luật mã cảnh đầy đủ và qua lint.

Giới hạn đã biết: lint là khớp mẫu trên văn bản, không phân tích kiểu. `const f = fetch; f(x)`, `globalThis["Date"].now()` hay `new Date(undefined)` qua được. Ca thử chứng minh lint bắt các vi phạm cài sẵn (`packages/kit/src/lint/lint.test.ts`); chưa có ca cho các cách né này.

## Đường lùi

- `useGsapTimeline` hỏng ở một phiên bản Remotion hoặc GSAP sau này: dùng `spring()` và `interpolate()` của `remotion`, vốn đã là cách `scenes/determinism-plain.tsx` hoạt động và cho hash trùng. Mất: các tiện ích timeline của GSAP (xếp chồng, `stagger`, easing có tên). Kit không export gì từ GSAP nên không cảnh nào vỡ khi lùi.
- Nhoè hỏng, lệch hash đòi hỏi tất định chặt, hoặc máy mục tiêu cho điểm ảnh khác: bỏ `HtmlInCanvasMotionBlur`, dùng `interpolate()` thuần; nếu cần cảm giác nhoè thì thêm vệt giả bằng nhiều bản mờ dần (`Trail` của `@remotion/motion-blur`, chưa thử) hoặc để `determinism: relaxed` và so bằng SSIM theo ô lưới như `docs/design.md` đã định.
- Font Be Vietnam Pro hiển thị sai ở một dấu hiếm: thêm tập con `latin-ext` của cùng gói, hoặc đổi sang Noto Sans (cũng SIL OFL, đủ dấu tiếng Việt), qua gói tuần tự vì font nằm trong lõi kit.

## Chưa kiểm

- Điều khoản giấy phép GSAP "no charge" áp vào dự án okol. Đây là việc cần giấy phép nên thuộc chủ dự án; kit chỉ dùng GSAP ở cảnh spike, không export gì từ GSAP.
- Hash trùng giữa container của Builder và máy mục tiêu (câu hỏi 3 của K0). Mọi số ở trên là của một máy.
- Nhoè trên GPU thật và đường WebGPU.
- Dựng qua `renderMedia` ra MP4: phép thử dùng `renderFrames` ra PNG, đúng phép kiểm tất định chặt trong `docs/design.md`, nhưng không đi qua bước nén.
- `Trail` và `CameraMotionBlur` của `@remotion/motion-blur`: không thuộc phạm vi spike.
- Remotion Studio: chưa mở kit trong Studio.
