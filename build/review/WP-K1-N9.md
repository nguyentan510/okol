# Review WP-K1-N9 (lượt 1)

## verdict

**pass.** Commit đã duyệt: `55a54d4c0f4a3f0b4a0a7a955ab6004d21145bd4` (nhánh `wp/k1-n9`, tách từ `dot/k1-d1`). Không có lỗi chặn. Có ba ghi chú không chặn ở mục `notes`, trong đó một ghi chú nên thành gói sau.

## verify_rerun

Chạy lại trong worktree Reviewer, từng lệnh đơn, tại commit trên.

| Lệnh | Mã thoát |
| --- | --- |
| `pnpm install --frozen-lockfile` | 0 |
| `pnpm check:owns -- --package WP-K1-N9 --base dot/k1-d1` | 0 (10 file đổi, đều trong owns) |
| `pnpm typecheck` | 0 |
| `pnpm test` | 0 (28 pass, 0 fail) |
| `node --test packages/verify/metrics/faults.test.ts` | 0 (12 pass, 0 fail, khoảng 2,8 giây) |
| `node goldens/qua-trinh/build.ts --skip-second-render` | 0 (`GOLDEN_OK`; dòng curve thoát 0, 15 đoạn, độ biến thiên nhỏ nhất 2,063) |
| `node goldens/so-sanh/build.ts --skip-second-render` | 0 (`GOLDEN_OK`; dòng curve thoát 0, 13 đoạn, độ biến thiên nhỏ nhất 1,965) |

## done_check

1. `checkCurve` không tính khung hiện ra (độ mờ dưới 0,5), có ca thử: **đạt.** `checks.ts` bỏ khung có `cur.opacity < visibleOpacity` hoặc thiếu khung trước/hiện tại, rồi bỏ đoạn còn dưới `curveMinRunFrames` khung tính được. Hai ca mới trong `checks.test.ts` (hiện ra tuyến tính hỏng, hiện ra giảm tốc đạt; khung mờ bị bỏ, đoạn quá ít khung không xét) đều qua.
2. Lỗi 09 có trong `fixtures/faults-dev/`, dòng curve thoát 1: **đạt.** `faults.test.ts` kiểm lỗi 09 đọc từ `boxes.jsonl` đã lưu với ngưỡng đóng băng, `CURVE_CONSTANT` đúng mã. Chưa dựng lại bằng `reproduce.ts` (cần Chrome, khoảng 24 giây theo Builder; không nằm trong lệnh kiểm gói).
3. Bản sạch đạt cả tám dòng, tám lỗi cũ bị bắt đúng dòng: **đạt** (ca thử bộ lỗi qua; không ca nào bị sửa để nới).
4. Hai cảnh vàng qua mọi dòng máy: **đạt** (hai lệnh dựng thoát 0 `GOLDEN_OK`).
5. `docs/rubric.md` dòng 4 và ADR 0021 ghi thay đổi: **đạt** (xem notes về một chi tiết cũ trong tiêu đề ADR).
6. Không file nào ngoài owns bị đổi: **đạt** (`check:owns` thoát 0).

## scope_check

- 10 file đổi: `checks.ts`, `checks.test.ts`, `faults.test.ts`, ba file mới trong `fixtures/faults-dev/09-curve-linear-appear/`, `fixtures/faults-dev/README.md`, `docs/rubric.md`, ADR 0021, và `build/handoff/WP-K1-N9.md`. Tất cả nằm trong owns hoặc là ghi chú bàn giao theo `docs/agents.md`.
- `okol.thresholds.json`, `fixtures/faults-dev/thresholds.json`, `curveMinRunFrames`, `curveMinSpeedVariation` không đổi. `projects/v1` không đổi (tham số `slide` chỉ nằm trong `scene.patch`).
- Ca thử không bị nới. Thay đổi duy nhất ở ca thử có sẵn là `faults.test.ts` đổi khẳng định "tám thư mục" thành "chín thư mục, lỗi 09 thuộc dòng curve"; thay đổi này đúng với việc gói được giao, không làm yếu kiểm tra nào.
- Gói loại A (đụng `fixtures/` và số đo): đã đúng cần Reviewer.

## notes

Ba câu hỏi của Orchestrator, mỗi câu một kết luận riêng.

**(a) Sửa `checkCurve` có đúng và đủ cho mục done đầu tiên không: đúng và đủ.**

- Nguyên nhân gốc đã được xử lý đúng chỗ: khung đầu của vật hiện ra không có khung trước nên tốc độ 0 giả, kéo độ biến thiên lên khoảng 1. Bản sửa bỏ khung đó và khung mờ khỏi mẫu tốc độ.
- Tôi tự thử bằng mã thăm dò ngoài repo (chỉ gọi `checkCurve` với ngưỡng thật 0,1/4): hiện ra tuyến tính 14 khung, trượt 240 điểm ảnh, độ mờ làm tròn hai chữ số thì thoát hỏng (độ biến thiên 0,019); cùng chuyển động nhưng giảm tốc (easeOut) thì đạt (1,737). Hai ca khớp với ca thử của Builder.
- Rủi ro báo sai: hai cảnh vàng giữ độ biến thiên nhỏ nhất 2,063 và 1,965, bản sạch 0,951. Việc bỏ khung mờ không kéo vật chuyển động hợp lệ xuống dưới 0,1.
- Hệ quả phụ cần biết: điều kiện `opacity < 0,5` cũng bỏ khung của vật đang mờ đi để biến mất, không chỉ khung hiện ra. Hành vi này đối xứng, hợp lý, nhưng chú thích mã và ADR chỉ nói "hiện ra". Không chặn.

**(b) Lỗi 09 có còn là lỗi thực tế hay đã bị phóng đại: một phần là thực tế, một phần là phóng đại để qua ca thử. Builder ghi trung thực điều này trong ADR và ghi chú bàn giao.**

- Phần thực tế: vật hiện ra bằng nội suy tuyến tính là lỗi thật (đúng điểm mù của WP-K1-07), và dòng curve nay bắt được nó.
- Phần phóng đại: nhãn gốc trượt 24 điểm ảnh; Builder đổi `slide` thành 240, gấp mười lần so với cảnh thật. Tôi xác nhận bằng mã thăm dò rằng chuyển động thật sự đều vẫn lọt: tuyến tính 14 khung trượt 24 điểm ảnh làm tròn thì độ biến thiên 0,123 (đạt, tức không bắt được); chỉ mờ dần tuyến tính, không trượt, 0,130; tuyến tính 30 khung trượt 24 điểm ảnh 0,273. Cũng cùng dữ liệu nhưng không làm tròn thì 0 (bắt được). Nguyên nhân: `round2` ở `packages/verify/src/boxes.ts` làm tròn độ mờ về hai chữ số, và `speedVector` nhân độ mờ với 100, nên số gia mờ 7 hoặc 8 mỗi khung chi phối tốc độ và nhiễu làm tròn (7 so với 8, tức 0,13) vượt ngưỡng 0,1.
- Kết luận: 240 điểm ảnh không giả tạo lỗi, nhưng chọn một biên độ mà nhiễu làm tròn không che được. Điểm yếu thật là độ nhạy của số đo với độ mờ làm tròn, không nằm ở lỗi 09. Chọn như vậy là cách đúng trong khuôn khổ gói (không nới ngưỡng, ghi rõ lý do), không phải che giấu.

**(c) Điểm mù còn lại có phải lỗi chặn với `done` của gói không: không chặn. Cần gói sau.**

- `done` của gói chỉ đòi một lỗi 09 mà dòng curve thoát 1, không đòi mọi chuyển động tuyến tính khi hiện ra đều bị bắt. Mục done 1 và 2 đạt như viết. Không có tham số hay ngưỡng nào được phép đổi trong gói (`ask_before`), và các cách sửa tận gốc (trọng số độ mờ trong `speedVector`, đo độ mờ không làm tròn, hoặc bỏ kênh độ mờ) đụng tới ngưỡng đóng băng hoặc `packages/verify/src` ngoài owns, nên Builder không có đường sửa trong gói này.
- Điểm mù vẫn là điều chủ dự án nên biết: hiện ra tuyến tính với trượt nhỏ (24 điểm ảnh) hoặc chỉ mờ dần vẫn đạt dòng curve khi độ mờ làm tròn hai chữ số, nên dòng curve chưa phủ biến thể thực tế nhất của lỗi. Ghi chú bàn giao đã nêu điều này (mục "Chưa chắc"); tôi đã đo xác nhận chứ không dừng ở suy đoán.
- Đề xuất cho Orchestrator: mở gói số đo sau (mốc đích do Orchestrator chọn, trước khi `curve` được dùng làm cổng) để làm số đo không phụ thuộc làm tròn độ mờ (ví dụ so sánh theo hình dạng đường cong của độ mờ và vị trí riêng từng kênh, hoặc tăng độ chính xác độ mờ ghi trong `boxes.jsonl`), rồi thêm lỗi 10 với biên độ trượt thật hoặc chỉ-mờ-dần. Đây là việc thay đổi `packages/verify/src` nên là gói loại A, tuần tự.

**Ghi chú không chặn khác**

1. Tiêu đề và đoạn mở của ADR 0021 vẫn ghi "tám lỗi"/"tám bản hỏng" và mục "Kết quả ca thử" còn số cũ; nửa dưới (mục "Sửa điểm mù...") đã nói chín. Sửa ở lần chạm ADR kế tiếp.
2. Phát hiện 1 trong ADR vẫn còn câu "gói này không sửa `packages/verify/metrics`" và "Đề xuất cho Orchestrator" nguyên văn, chỉ thêm dấu "đã sửa ở WP-K1-N9" ở đầu mục. Chấp nhận được vì đó là lịch sử WP-K1-07.
3. Dòng 4 của `docs/rubric.md` nói khung hiện ra "không tính vào tốc độ, nên vật hiện ra bằng chuyển động tuyến tính cũng bị bắt". Câu này đúng với biên độ lớn nhưng hơi rộng so với kết quả thăm dò ở (b); nên thêm "khi độ mờ làm tròn không che được chuyển động" nếu gói sau không sửa số đo.

**Chưa kiểm**

- `node fixtures/faults-dev/reproduce.ts 09-curve-linear-appear` (dựng lại bằng Chrome, khoảng 24 giây) và tính xác định của bản dựng lỗi 09: không thuộc lệnh kiểm gói, Reviewer không chạy.
- Bộ ngưỡng ứng viên `thresholds.candidate.json`: chưa thử (Builder cũng chưa thử).
- Đường cong của các cảnh thật ngoài hai cảnh vàng và `projects/v1`.
