# R1 — Đạo diễn animation / motion design

**Kết luận:** chẩn đúng bệnh, nhưng ngữ pháp L2 hiện tại vẫn cho ra "slide có chuyển động tốt hơn". Mọi nhận định là phán đoán nghề, chưa có số đo.

## (A) Phát hiện, theo mức nghiêm trọng

**A1. Ngữ pháp chỉ có "một diễn viên – một động từ – một mốc"; thiếu quan hệ, trạng thái, biến đổi.**
- Bằng chứng: `actions[]` chỉ gồm `verb/actor/at/energy`; `carry` không nói vật biến thành gì; năm trong tám động từ V1 là xuất hiện hoặc nhấn.
- Sửa:
  - `actor.states[]: {id, props}` + hành động `doi-trang-thai {actor, to, at}`.
  - `relations[]: {id, kind: noi|chua|so-sanh|dong-chay|nhan-qua, from, to}`, tự nó động được.
  - `groups[]: {id, members, arrange, stagger}`.
  - `action.to` (đích) và `action.after` (nối tiếp hành động khác).
  - `carry: {to, as: giu|bien-thanh|thu-thanh-nhan}`.

**A2. Không có tầng ý tưởng hình; `intent` tra bảng ra động từ.**
- Bằng chứng: beat chỉ có `intent` + `energy`. Chất lượng quyết ở "hình nào thay cho ý này".
- Sửa: beat thêm `visual: {idea, motif, onScreenText}`; phân đoạn thêm `tableau` (một hệ hình tiến hoá suốt phân đoạn).

**A3. Bố cục tĩnh, không có tiêu điểm theo thời gian.**
- Bằng chứng: `zone` gán một lần; tiêu chí 5 không có dữ liệu đối chiếu.
- Sửa: `stages[]: {beat, focus, dim[], layout: {actorId: zone}}`; mã nội suy giữa các stage; `camera` thành mảng. Máy kiểm: mỗi beat đúng một `focus`.

**A4. Chữ trên màn hình chưa được thiết kế.**
- Bằng chứng: `beat.text` là phụ đề; diễn viên chữ không có vai. Bẫy: màn hình lặp nguyên lời đọc.
- Sửa: `kind: text` thêm `role: nhan|tu-khoa|trich|so`, `reveal: khoi|tu|ky-tu`; máy cấm chữ thiết kế trùng nguyên câu lời đọc.

**A5. Ranh giới phân đoạn luôn cắt cứng; luật chống lặp phạt cả motif.**
- Bằng chứng: `carry` không vượt phân đoạn; máy cấm hai phân đoạn liền nhau trùng tổ hợp vùng–động từ.
- Sửa: `segment.handoff: {actor, state}`: khung cuối A trùng tư thế khung đầu B (match cut). Miễn trừ `motif` của bible.

**A6. Bảng chín tiêu chí trộn thứ đo được với thứ cần phán đoán; thiếu tiêu chí "hiểu".**
- Bằng chứng: chủ dự án chấm 1–5 cả chín dòng, không mức neo.
- Sửa:
  - Máy đo, đạt/hỏng: 2, 4, 7 trực tiếp; 3 từ đặc tả; 5 qua `focus`; 6 qua tỷ lệ ranh giới có `carry/handoff`; 9 qua tiếng động trùng mốc.
  - Cần người: 1, chất của 6 và 8, cộng hai dòng mới: **Hiểu** (tắt tiếng vẫn nắm ý) và **Phép thử slide** (chỉ xem khung cuối mỗi cảnh mà không mất thông tin là hỏng).
  - Người chấm bằng so cặp với clip neo. Thêm số đo "tỷ lệ hành động quan hệ/biến đổi", ngưỡng từ đoạn chuẩn.

**A7. Thiếu bảng phác giữa kịch bản và animatic; một đoạn chuẩn dễ quá khớp.**
- Bằng chứng: pha 7 cần "khung phác mỗi beat" nhưng thiết kế cảnh ở pha 9; động từ, prompt, điểm chấm đều rút từ cùng 40 giây.
- Sửa: pha 6b "Bảng phác": Đạo diễn viết `tableau` + stages mức xám, tuần tự cả chương; pha 9 chỉ chi tiết hoá. Thêm đoạn chuẩn thứ hai giữ kín (60 giây trầm, một hệ hình), chỉ để chấm.
- Tác nhân dễ hỏng nhất: Biên kịch viết cho tai; Thiết kế cảnh song song mặc định "vào–giữ–ra"; Đạo diễn AI chấm rộng tay.

## (B) Giữ nguyên

- Hành động gắn mốc lời; `zone` thay toạ độ; động từ rút từ đoạn chuẩn.
- Số đo đi trước ý kiến; E7.
- Animatic ở cổng 2; khung phong cách từ kit.
- Dừng M2 nếu dựng lại không đạt; cầu dao Hạ cấp.

## (C) Gói việc cho Builder

| Gói | Đầu vào | Đầu ra | Nghiệm thu |
| --- | --- | --- | --- |
| D1 Ngữ pháp cảnh v2 | Đồ thị cảnh, A1–A5 | Hợp đồng Zod + 6 cảnh vàng viết tay: quá trình, so sánh, bộ phận–toàn thể, biến hình, tích luỹ, phóng chi tiết | Đoạn chuẩn viết lại không cần ngoại lệ; qua `okol-strict`; cảnh vàng qua phép thử slide |
| D2 Số đo từ đặc tả | D1, `data-box` | Bộ kiểm: focus, tỷ lệ quan hệ/biến đổi, carry/handoff, so le, chữ trùng lời | Bắt đúng ca hỏng cài sẵn; không báo sai trên cảnh vàng |
| D3 Bảng chấm v2 | Chín tiêu chí, bảng tham chiếu | Tách máy/người; cặp clip neo đạt–hỏng; quy trình so cặp và tắt tiếng | Hai lượt chấm độc lập cho cùng kết luận |
| D4 Bảng phác | `script.json`, bible | Hợp đồng `beat.visual`, `segment.tableau`, pha 6b, prompt | Máy trả lại beat thiếu `visual.idea`; animatic dựng thẳng từ bảng phác |

Thứ tự: D1; rồi D2, D3, D4 song song.

## (D) Câu hỏi cho cố vấn khác

1. **Kỹ sư Remotion:** nội suy bố cục giữa `stages` và `handoff` qua ranh giới có giữ được nối không nén lại và ngưỡng SSIM không?
2. **Kỹ sư tác nhân:** đồ thị cảnh v2 có còn vừa `okol-strict` (4 mức, không đệ quy)? Bảng phác nên một tác nhân viết tuần tự hay nhiều tác nhân chia sẻ motif?
3. **Quản lý dự án:** thêm D1–D4 vào M2 thì cắt gì? Tôi đề nghị cắt tác nhân Hoạ sĩ trước.
