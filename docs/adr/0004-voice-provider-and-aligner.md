# 0004 — Provider TTS giả, bộ căn chỉnh theo âm tiết, bộ nhớ đệm take

`@okol/voice` ở K0 dùng một provider TTS giả tất định và một `Aligner` chia đều theo âm tiết; provider thật và Whisper chưa được thử, ghi là "cần kiểm chứng".

## Bối cảnh

Gói `WP-K0-06` cần chứng minh ba điều: mọi mốc là số khung nguyên, tổng mẫu bằng tổng khung nhân 1.600, sửa một beat chỉ đổi một take. Cả ba kiểm được mà không cần giọng thật, và CI không có mạng hay model. Phần thiết kế "Âm thanh" yêu cầu mốc từ trong câu đi qua giao diện `Aligner` để thay sau.

## Phép thử đã chạy và kết quả

Chạy ngày 30/11/2026 bằng `pnpm --filter @okol/voice test` (18 ca, 18 đạt) trên `fixtures/demo`.

| Phép thử | Kết quả |
| --- | --- |
| Provider giả: cùng lời và seed cho cùng mẫu, khác seed cho khác mẫu | Đạt |
| Cắt lặng, chuẩn hoá RMS về −20 dBFS (sai lệch dưới 0,5 dB), đệm tối đa một khung | Đạt ở năm seed |
| Timeline dựng từ `fixtures/demo` qua `TimelineSchema`; mọi thời gian là số nguyên | Đạt |
| Tổng mẫu của take bằng tổng khung nhân 1.600, cả trong timeline lẫn trong file WAV ghi ra | Đạt |
| Chạy lại không đổi gì: 6 trúng đệm, 0 lần gọi provider | Đạt |
| Sửa lời một beat: 1 lần gọi provider, 5 trúng đệm, đúng một hash file đổi | Đạt |
| Bộ căn chỉnh mặc định so với mốc thật của provider giả | Lệch tối đa một khung trên câu thử (chỉ có nghĩa trên giọng giả, đều nhịp) |

Chưa chạy: provider thật (VieNeu-TTS hoặc khác), Whisper. Lý do: cần model và, với model tiếng Việt, cần kiểm giấy phép trước (xem `docs/design.md`, mục "Âm thanh"). Cả hai **cần kiểm chứng** trước khi dựa vào chúng.

## Quyết định

| Thứ | Giá trị |
| --- | --- |
| Giao diện provider | `TtsProvider`: `synthesize({text, seed})` trả PCM 48 kHz mono `Float32Array`; `id` và `version` nằm trong khoá bộ nhớ đệm |
| Provider ở K0 | `FakeToneProvider`: đoạn sin có đường bao theo âm tiết, 160 ms mỗi âm tiết, lặng đầu cuối và biên độ theo seed |
| Provider thật | Chưa làm. Sẽ vào sau cùng giao diện, kèm ADR riêng |
| Xử lý take | Cắt lặng (ngưỡng 0,002), chuẩn hoá RMS −20 dBFS có trần đỉnh 0,9, đệm lặng cuối tới bội của 1.600 mẫu. Đích LUFS thật nằm ở file ngưỡng (đang `null`) và ở bước phối của gói render |
| Đơn vị `wordIndex` | Từ đọc: từ ngăn bởi khoảng trắng trong `say ?? text`. Bảng `tokens` nối chữ hiện với từ đọc ("200" thành "hai", "trăm" là hai từ đọc) |
| Phân giải mốc lời | `{beatId, wordIndex}` hoặc `{beatId, text, occurrence}`; không phân giải được thì ném `VOICE_CUE_UNRESOLVED`, `VOICE_CUE_AMBIGUOUS` hoặc `VOICE_CUE_OUT_OF_RANGE`. Bảng `tokens` lệch lời đọc: `VOICE_TOKENS_MISMATCH`, `VOICE_TOKEN_UNUSED` |
| `Aligner` | `align(input)` trả một `{wordIndex, startSample, approximate}` mỗi từ đọc. Bản mặc định `SyllableAligner`: từ đầu ở mẫu 0 của take (chính xác), từ sau chia đều theo số âm tiết trên đoạn có tiếng, đánh dấu `approximate: true` |
| Mốc lời trong timeline | Khung = khung bắt đầu take + phần nguyên của (mẫu bắt đầu từ chia 1.600). Mốc luôn có từ đầu mỗi beat; các mốc khác chỉ xuất khi được yêu cầu |
| Cờ xấp xỉ | Hợp đồng `timeline` không có trường cho nó (`strictObject`), nên cờ đi theo `approximateCues` trong kết quả `buildVoice`, không vào `timeline.json` |
| Mã take | `<nhóm giọng>.t<NN>`, đánh số theo thứ tự beat trong nhóm; khớp mã trong `fixtures/demo/timeline.json` |
| Seed của take | Hash của seed gốc và mã beat |
| Bộ nhớ đệm | Thư mục theo nội dung; khoá = hash(lời đọc, seed take, `id` và `version` provider, `PROCESSING_VERSION`); khoá không chứa mã beat. Chuyển sang `@okol/store` sau `WP-K0-05` |

## Đường lùi

- Bản `SyllableAligner` lệch quá ngưỡng `cue.maxFramesFromCue` (hiện 2 khung) trên giọng thật: thay bằng Whisper qua giao diện `Aligner`; không đổi hợp đồng.
- Whisper hoặc model tiếng Việt vướng giấy phép: giữ `SyllableAligner` cho mốc trong câu và dùng ranh giới take làm mốc chính, tức là chỉ cho phép `at` ở đầu beat.
- Đổi hằng xử lý âm thanh: tăng `PROCESSING_VERSION` để làm cũ đệm.

## Chưa kiểm

- Độ lệch của `SyllableAligner` trên giọng người thật.
- Khoảng nghỉ có thiết kế giữa các câu: hiện không có (đệm chỉ tới khung kế). Cần quyết định số khung nghỉ.
- Đích LUFS và đỉnh thật (chờ `okol.thresholds.json`).
