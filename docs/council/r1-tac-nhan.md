# R1 — Kỹ sư hệ thống tác nhân AI

Phán đoán của tôi ghi "(phán đoán)"; còn lại dẫn từ bản thảo.

## A. Phát hiện, nặng trước

**1. Chưa có tầng xây dựng; lịch viết cho một người.**
Bằng chứng: "Lịch tính cho một người làm cùng tác nhân lập trình"; H7 còn chê chính mô hình "1 điều phối + 3 thợ + 1 rà soát".
Sửa: thêm chương "Đội xây dựng" (mục C); thay lịch ngày/tuần bằng đồ thị gói việc theo làn; bỏ merge queue và CI hai nền.

**2. Điểm cần người nằm lẫn trên đường găng.**
Bằng chứng: đoạn chuẩn "dựng bằng tay", chấm từ 4 điểm; E5, E8 phải nghe; E6 đánh mốc tay; máy, tài khoản, giấy phép nhạc; chế độ bóng so với "quyết định của người"; điều khoản subscription để "trước M3" dù đội xây dựng chạy tự động từ ngày 1.
Sửa: mỗi điểm chờ người là một mục trong `build/HUMAN.md`: vật phẩm đã chuẩn bị, câu hỏi đóng, gói bị chặn, gói vẫn chạy. Đoạn chuẩn do Builder dựng, số đo máy lọc trước, chủ dự án chấm, có trần số vòng. Chế độ bóng so với bộ tình huống chủ dự án gán nhãn; "80%" chưa có cỡ mẫu. Đọc điều khoản trước M0.

**3. "Xong khi" nhiều chỗ máy không kiểm được; bộ đề đo tác nhân tới muộn.**
Bằng chứng: V1 "điểm chấm không giảm", L5 "được chấm cao hơn"; bộ đề chuẩn ở M4 dù prompt sửa từ W5 và M2 tuần 4 (chính lỗi H5).
Sửa: tách DoD máy (lệnh, mã thoát) để gộp và nghiệm thu người để qua mốc. Kéo bộ đề tối thiểu về M1 (pha chữ), M2 (8 lỗi, đoạn chuẩn).

**4. Phong bì thiếu idempotency, phiên bản prompt, lưu vết.**
Bằng chứng: chỉ có `ticket`, `contractVersion`, `attempt`; `status` thiếu lỗi hạ tầng (timeout, 5xx).
Sửa: thêm `idempotencyKey` = hash(hợp đồng, phiên bản prompt, vân tay đầu vào), cũng là khoá bộ nhớ đệm; `promptHash` (prompt nằm trong repo); `runId`, `parentTicket`, `outputFingerprint`, `errors[]`; trạng thái `error`. Lưu nguyên văn yêu cầu, phản hồi. Đường file: thư mục cô lập, chỉ nhận file nộp.

**5. Tập con chung bốn provider là xây trước nhu cầu.**
Bằng chứng: ô OpenAI "chưa xác minh"; chỉ nối một provider tới M3 (lỗi H4).
Sửa: chốt `okol-strict` theo provider đầu và đường file; hồ sơ theo provider thêm khi nối thật.

**6. Sản xuất: quyền chưa kín, cầu dao lệch ngưỡng.**
Bằng chứng: `decide` là lời gọi rời; `assign` không chặn cùng model làm và chấm; `request_research` còn dù lời đã khoá; cầu dao Hạ cấp 15% trùng ngưỡng qua M2, lỏng hơn M4 (10%); "Vượt xa" so với video dựng tay; "10 việc" chưa có đơn vị.
Sửa: quyết định là tham số bắt buộc của công cụ có tác động; luật làm khác chấm kiểm trong `assign`; cầu dao do mã tính, ngưỡng dưới ngưỡng qua mốc.

**7. Mười một vai nhiều hơn việc thật (phán đoán).**
Bằng chứng: Animator trước M4 "chỉ chỉnh tham số"; pha 7 ghi "Dựng phim", không có trong bảng vai; Rà soát "không ai" nghiệm thu.
Sửa: vai là hợp đồng cộng prompt có phiên bản. Bật dần: M1 bốn vai chữ; M2 thêm Đạo diễn, Thiết kế cảnh, Hoạ sĩ; M3 Sản xuất, Rà soát; M4 Animator, Âm thanh. Đo Rà soát bằng lỗi cài sẵn.

**8. Một máy mục tiêu, nhiều Builder.**
Bằng chứng: dựng hình và model cục bộ "độc quyền"; E2 đo khung/giây, RAM.
Sửa: khoá máy; phép đo chạy tuần tự.

## B. Giữ nguyên

- Mã làm phần chính xác; quyền kiểm trong mã công cụ.
- M0 đo trước khi xây.
- Vân tay theo phân đoạn; kiểm lại bằng mã sau provider.
- Sản xuất chỉ gọi ở điểm quyết định, không đọc web thô; thang hạ cấp.
- `zone`, `carry`, `at`; lỗi cài sẵn (E7, A5).

## C. Mô hình thực thi

- **Orchestrator.** Không viết mã sản phẩm. Chia gói, giao, gộp khi Reviewer đạt và CI xanh, soạn điểm chờ người. Duy nhất ghi `build/STATE.md`, `build/packages/`.
- **Builder.** Một gói, một worktree, nhánh `wp/<id>`; chỉ ghi trong `owns`. Hợp đồng, `package.json`, Dockerfile, CLI gốc đổi qua gói tuần tự riêng. Tự chạy `verify`, nộp ghi chú bàn giao.
- **Reviewer.** Ngữ cảnh mới: gói, diff, tự chạy lại `verify`; không đọc lập luận Builder. Kiểm DoD, phạm vi, ca thử hay ngưỡng bị nới. Không sửa mã, không gộp. Trả lại tối đa hai lần, rồi chia lại gói hoặc hỏi người.
- **Dừng hỏi người:** cần tài khoản, giấy phép; cần xem, nghe; đổi ngưỡng, phạm vi; thao tác không hoàn tác; số đo trái giả định.
- **Trạng thái:** `build/STATE.md`, `build/packages/*.yaml`, `build/log/` (chỉ ghi thêm), `build/HUMAN.md`, `build/ledger.jsonl`, `docs/adr/`.

```yaml
id: WP-M1-03
goal: Hàng đợi SQLite chạy tiếp sau khi bị ngắt
lane: A
depends: [WP-M1-01]
owns: [src/queue/, test/queue/]
reads: [src/contracts/, docs/adr/0002.md]
out_of_scope: [schema, CLI]
verify: ["pnpm test queue", "pnpm okol:kill-resume"]
done: verify thoát 0; không file ngoài owns
human_gate: null
max_returns: 2
```

Làn theo mốc; mỗi mốc mở bằng gói tuần tự, đóng bằng gói tích hợp làm video thật:

| Mốc | Mở đầu | Làn A | Làn B | Làn C |
| --- | --- | --- | --- | --- |
| M0 | Repo, Docker, CI | Đoạn chuẩn → E2, E3, E4, E7 | E5, E6, E8 | `doctor`, E10, E9 |
| M1 | Hợp đồng beat, phân đoạn, phong bì | W2 → W5 | W3 → phối âm | W4 → nối; W6 |
| M2 | Hợp đồng đồ thị cảnh | V1 → V2 | V5, V3 | V4 → V6 |
| M3 | Hợp đồng quyết định | A1 → A2 → A5 | A3 | A4 |
| M4 | L1 | L2, L3 | L4 | L5, L6 |

## D. Câu hỏi

1. **Kỹ sư Remotion:** dựng và đo SSIM trong container của từng Builder có so được với máy mục tiêu, hay mọi lần dựng phải xếp hàng qua một máy?
2. **Đạo diễn animation:** chín tiêu chí tách thành số đo máy nào để Builder tự lặp trước khi chủ dự án chấm?
3. **Quản lý dự án:** nút cổ chai là độ trễ trả lời của chủ dự án; lịch tính theo điểm chờ người thay 19 tuần thế nào?
