# R1 — Kỹ sư Remotion và media

## A. Phát hiện

**A1 (nghiêm trọng). Điều kiện nối không nén lại nêu sai; vân tay thiếu bộ dựng.**
Bằng chứng: "ranh giới luôn là cắt cứng, nên nối… không cần nén lại"; vân tay "năm thứ" không có Remotion, Chrome, FFmpeg, font, tham số nén. Điều kiện thật: mọi phân đoạn chung một `EncodeProfile` (codec, profile/level, pix_fmt, CRF/preset, colorSpace, fps, timescale, không audio track), mở bằng IDR, số khung nguyên. B-frame và edit list MP4 có thể làm lệch PTS khi nối (cần kiểm chứng; đường lùi: trung gian `.ts`/`.mkv` hoặc tắt B-frame). Sửa: `EncodeProfile` có phiên bản, vào vân tay cùng digest ảnh Docker. E4 đòi lệch 0 khung thay vì "≤1": `framemd5` bản nối bằng nối `framemd5` các phân đoạn.

**A2 (nghiêm trọng). Chưa có quy tắc đổi thời gian sang khung.**
Bằng chứng: `timeline.json` không nêu đơn vị. Làm tròn từng phân đoạn cộng dồn sai số; `TransitionSeries` rút tổng thời lượng đúng bằng thời lượng transition. Sửa: timeline ghi khung nguyên, làm tròn trên mốc tuyệt đối toàn phim; audio 48 kHz (1600 mẫu/khung), pad đúng N khung; test tổng khung.

**A3 (cao). Thiếu ánh xạ `say`↔`text`; giấy phép và ngưỡng căn chỉnh.**
Bằng chứng: beat có `text` và `say`; `at: "một chín một ba"`. Căn chỉnh chạy trên `say` theo âm tiết, phụ đề hiện `text` ("1913"): cần bảng ánh xạ token do mã sinh. Model căn chỉnh tiếng Việt (wav2vec2-vi, MMS) có thể phi thương mại: cần kiểm chứng trước E6. Ngưỡng 40 ms nhỏ hơn nhiễu đánh mốc tay; đổi thành ≤2 khung ở 95% mốc cue, hình không tới muộn. Ranh giới take là mốc chính xác miễn phí: đọc theo câu là đường lùi tốt hơn mốc Whisper.

**A4 (cao). Clip 480p rồi 1080p là dựng hai lần, chưa chắc rẻ.**
Bằng chứng: "ít điểm ảnh hơn khoảng 5 lần, nửa số khung". Chi phí DOM/SVG nằm ở JS, layout, chụp khung, không tỉ lệ theo điểm ảnh; 15 fps giấu đúng lỗi "giật một khung" và "nhấp nháy" của E7. Sửa: duyệt bằng dải khung (`renderStill`) và số đo; clip duyệt là bản 1080p hạ cỡ bằng FFmpeg. Chỉ dựng `scale` thấp nếu M0 đo rẻ hơn ≥3 lần.

**A5 (cao). SSIM trung bình 0,99 trên khung mẫu che lỗi cục bộ.**
Một chữ mất chiếm <1% khung vẫn qua. Sửa hai lớp: cảnh không 3D/nhoè vẫn so hash PNG; cảnh "nới" dùng SSIM nhỏ nhất theo ô lưới cộng sai khác điểm ảnh tối đa, trên PNG trước nén, mọi khung. `ssim.js` ở 1080p có thể chậm (cần kiểm chứng); thay bằng filter `ssim` của FFmpeg.

**A6 (trung bình). Phối âm, TTS, nhạc lạc quan.**
Bằng chứng: "`sidechaincompress`, `loudnorm`"; "kết hợp model sinh nhạc". `loudnorm` một lượt gây bơm; cần hai lượt `linear=true`, `-ar 48000`, đích LUFS và true-peak ghi rõ. Mốc lời đã biết, nên ducking bằng đường bao tính từ timeline tất định hơn sidechain. Nối take cần seed, chuẩn hoá mức, cắt lặng, khoảng nghỉ có thiết kế. Nhạc AI không bảo đảm tempo/tông nên khó chồng lên chủ đề MIDI; sinh trên CPU rất chậm (cần kiểm chứng). Sửa: nhạc AI làm lớp nền không nhịp, qua API; giữ stem riêng.

**A7 (trung bình). API chưa thử nằm trên đường tới hạn.**
`@remotion/gsap` gánh mọi động từ M2. `HtmlInCanvasMotionBlur` có thể đòi tính năng Chrome thử nghiệm, mâu thuẫn Chrome ghim (cần kiểm chứng). `Interactive.create()`, Rive/Lottie, `@remotion/three` không cần tới M3: bỏ khỏi danh sách cài. `@remotion/google-fonts` tải mạng lúc dựng: chỉ dùng font cục bộ. Giấy phép plugin GSAP: cần kiểm chứng. Sửa: ngày 1 M0 thêm spike, mỗi API một cảnh 2 giây dựng ở concurrency 1 và 3, kèm đường lùi `spring()`.

**A8. Phép đo M0.**
Thiếu: chi phí cố định mỗi phân đoạn (bundle, mở Chrome); RAM theo thời gian trên phân đoạn 60 giây; tỉ lệ chi phí 480p/1080p; tỉ lệ take TTS hỏng và độ lệch hai take cùng lời; RAM đỉnh model cục bộ. Thừa: E1 dựng ảnh hai lần từ đầu (ghim digest là đủ); bản nguyên khối 10 phút của E4. Thiết yếu: E2–E6.

## B. Giữ nguyên
- Dựng không tiếng, phối một lần, mux `-c:v copy`.
- Phân đoạn là composition riêng, đệm theo nội dung, ranh giới trùng nhóm giọng.
- Loại trừ "model cục bộ" với "dựng hình"; concurrency 3 là điểm xuất phát, E2 chốt.
- E3 đổi concurrency để bắt cảnh phụ thuộc trạng thái.
- ASR chỉ để kiểm; sinh một lần, đóng băng.

## C. Gói việc
Orchestrator chốt trước: `timeline.json` theo khung, `EncodeProfile`, manifest phân đoạn; fixture giả (clip `testsrc`, giọng ghi sẵn) để các gói không chờ nhau. Mỗi dòng: đầu vào → đầu ra; nghiệm thu máy.

- **R1 `render-segment`**: đặc tả phân đoạn, timeline → mp4 không tiếng, manifest; ffprobe đúng số khung và profile; trùng vân tay thì không dựng.
- **R2 `concat-mux`**: N clip, master audio → mp4 cuối; tổng khung đúng, framemd5 khớp, clip sai profile bị từ chối.
- **R3 `voice-timeline`**: script, provider TTS → take, `timeline.json`; sửa một beat chỉ đổi một take; mọi cue `at` có khung.
- **R4 `mix`**: stem, timeline → master 48 kHz; LUFS, true-peak, khoảng cách giọng–nhạc trong ngưỡng; dài đúng N khung.
- **R5 `kit-stage`**: hằng số hình, font → sân khấu, hook cue, phụ đề; lint cấm đồng hồ, ngẫu nhiên; concurrency 1 và 3 trùng hash.
- **R6 `frame-verify`**: hai thư mục khung → báo cáo, dải khung; bắt khung lỗi cài sẵn, cảnh sạch không báo sai.

R1, R3, R6 song song; R2, R4 dựa fixture; R5 đi trước R1.

## D. Câu hỏi
1. Đạo diễn animation: `carry` có phải vượt ranh giới phân đoạn không? Nếu có, cần quy ước trạng thái cuối bằng trạng thái đầu.
2. Kiến trúc sư: đổi ảnh Docker hay `EncodeProfile` có làm cũ mọi phân đoạn không? Nối copy an toàn đòi câu trả lời là có.
3. Kỹ sư tác nhân: model duyệt có thật sự đọc được video và âm thanh không? Nếu không, bỏ clip 480p khỏi M2.
