# R2 — Kiến trúc sư hệ thống

## (1) Trả lời câu hỏi gửi cho tôi

**Kỹ sư Remotion: đổi ảnh Docker hay `EncodeProfile` có làm cũ mọi phân đoạn không?** Có. Digest ảnh Docker và phiên bản `EncodeProfile` nằm trong khoá đệm của mọi clip; bước nối từ chối clip lệch profile. Vì vậy chỉ Orchestrator được đổi hai thứ này, qua gói tuần tự. Dải khung và số đo dùng khoá riêng, không cũ theo `EncodeProfile`.

Không câu nào khác gửi thẳng vai tôi.

## (2) Lập trường

- **T1 — hợp nhất.** Giữ phân đoạn cắt cứng làm đơn vị dựng và đệm. Nhận `handoff` của đạo diễn như hợp đồng dữ liệu: `{actor, state}` khai một lần, vào vân tay của cả hai phân đoạn kề nhau; không hoà trộn qua ranh giới. Phản đối dựng theo chương: mất lợi ích "sửa một beat, dựng lại một phân đoạn".
- **T2 — đồng ý với phản biện.** TSX trước, ngữ pháp sau; ngữ pháp v2 của đạo diễn là đích của K3 và phải diễn đạt được các cảnh mã đã có.
- **T3 — đồng ý K0–K6**, với điều kiện hợp đồng lõi và fixtures đóng băng trong K0, trước khi mở làn song song.
- **T4 — giữ:** Zod + một provider; tạo tác và file khoá là nguồn sự thật; `idempotencyKey` của kỹ sư tác nhân; sổ JSONL ghi nối; hàng đợi tuần tự có trạng thái và một khoá "việc nặng". **Hoãn:** tập con bốn provider, tự chuyển đường, năm loại tài nguyên, căn chỉnh cưỡng bức. Đường file chỉ giữ nếu provider đầu là CLI subscription; tôi không chắc, cần chủ dự án xác nhận.
- **T5 — hợp nhất, ba phép cho ba câu hỏi.** Cùng mã, cảnh thường: hash PNG. Cùng mã, cảnh nới: SSIM theo ô lưới. Hai bản mã khác nhau: số đo `data-box`. Cảnh khai `determinism: exact | relaxed` trong hợp đồng.
- **T6 — nhường về tiêu chí.** Về kiến trúc: clip neo là fixture có phiên bản; đoạn chuẩn giữ kín nằm ngoài `reads` của mọi Builder.
- **T7 — đồng ý mô hình của kỹ sư tác nhân.** Bổ sung: thử chức năng chạy trong container từng Builder trên fixtures; chỉ phép đo hiệu năng xếp hàng qua máy mục tiêu có khoá. Reviewer nhận dải khung và báo cáo `data-box` do `verify` sinh ra.
- **T8 — đồng ý sửa cả bốn.** 15% thay bằng đếm (1 phân đoạn, 1 nhóm giọng); ngưỡng cầu dao dưới ngưỡng qua mốc, nằm trong cấu hình chủ dự án giữ, không trong `brief.json`; 40 ms thành ≤ 2 khung tại mốc cue; 80% phải kèm cỡ mẫu hoặc thay bằng bộ tình huống gán nhãn.

## (3) Rút lại và sửa

- Rút "chỉ hiện thực `template`": `scene.kind` vẫn có từ đầu, nhưng `code` đi trước.
- Quy tắc khung: làm tròn trên mốc tuyệt đối toàn phim (theo kỹ sư Remotion), lưu trong phân đoạn dạng khung tương đối.
- "Đổi prompt không làm cũ đầu ra": sửa thành `promptHash` nằm trong khoá của lời gọi mới; đầu ra đã khoá chỉ cũ khi đầu vào đổi.
- Rút "lệch ≤ 1 khung": dùng 0 khung, kiểm bằng `framemd5`.
- Hạ G2 xuống hàng đợi tuần tự; bỏ thứ tự G0–G5, xếp lại theo K0.

## (4) Năm gói việc đầu tiên

1. **P0 Nền repo.** Docker ghim digest, CI một job, thư mục `build/`. Xong: composition trống dựng đúng số khung trong CI.
2. **P1 Hợp đồng v0 + fixtures.** Beat, phân đoạn (`scene.kind`, `handoff`), timeline theo khung, `EncodeProfile`, phong bì, bản ghi sổ. Xong: mỗi schema có ca đạt và ca hỏng; `fixtures/demo` qua kiểm.
3. **P2 `store`.** Chuẩn hoá, vân tay, đệm, file khoá. Xong: đổi từng loại đầu vào thì đúng tập phân đoạn bị cũ.
4. **P3 `render-segment` + `frame-verify`.** Xong: `ffprobe` đúng số khung và profile; lần chạy hai trúng đệm 100%; concurrency 1 và 3 trùng hash PNG; sinh dải khung và báo cáo `data-box`.
5. **P4 `voice-timeline`.** Xong: tổng mẫu = tổng khung × 1.600; sửa một beat thì đúng một take đổi.

P0 rồi P1 tuần tự; P2, P3, P4 song song trên fixtures.
