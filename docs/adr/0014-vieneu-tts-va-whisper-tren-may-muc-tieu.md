# 0014 — VieNeu-TTS v3 Turbo và Whisper trên máy mục tiêu

VieNeu-TTS v3 Turbo đọc được 10 câu tiếng Việt cố định trên máy mục tiêu (4 lõi, không GPU), mỗi take 48 kHz, tất định theo seed; Whisper `medium` chép lại với lỗi ký tự trung bình 3,66%. Kết luận kỹ thuật: đạt. Giọng nghe có chấp nhận được hay không là điểm chờ người HG-K1-0, chưa trả lời.

## Bối cảnh

`docs/adr/0004-voice-provider-and-aligner.md` để provider thật và Whisper ở trạng thái "cần kiểm chứng". Chủ dự án chọn thử VieNeu-TTS trước (30/11/2026). Gói `WP-K1-N4` thử bằng phép đo, không đổi giao diện `TtsProvider` hay `Aligner`.

## Giấy phép

| Thành phần | Giấy phép | Nguồn |
| --- | --- | --- |
| VieNeu-TTS v3 Turbo (trọng số, ONNX, giọng có sẵn) | Apache-2.0 | https://huggingface.co/pnnbao-ump/VieNeu-TTS-v3-Turbo |
| SDK `vieneu` 3.8.5 | Apache-2.0 | https://github.com/pnnbao97/VieNeu-TTS |
| MOSS-Audio-Tokenizer-Nano (codec 48 kHz) | Apache-2.0 | https://huggingface.co/OpenMOSS-Team/MOSS-Audio-Tokenizer-Nano |
| Whisper qua `faster-whisper` 1.2.1 và model `Systran/faster-whisper-medium` | MIT | https://huggingface.co/Systran/faster-whisper-medium |

Điều khoản liên quan, trích từ mục "Usage Rights & Licensing FAQ" của model card VieNeu-TTS v3 Turbo:

- Giọng có sẵn và âm thanh sinh ra "may be used in commercial and monetized content (voice-over, videos, products, services)", không phí thêm.
- Người đọc mẫu giọng có sẵn đã đồng ý cho dùng dữ liệu giọng vào huấn luyện và sinh giọng tổng hợp.
- Nhân bản giọng là trách nhiệm của người dùng. Okol chỉ dùng giọng có sẵn.
- Phải giữ thông báo giấy phép và ghi nguồn khi phân phối lại; okol không phân phối model.
- Dữ liệu huấn luyện không công bố (bộ `VieNeu-TTS-10k-ENVI` bị khoá). Giấy phép của model không nêu hạn chế nào từ đó.
- Không có điều khoản cấm video công khai, cấm thương mại hay cấm chạy tự động. Không mục `ask_before` về giấy phép bị chạm.
- Watermark: SDK chỉ gắn khi cài thêm `resemble-perth`; spike không cài, nên take không có watermark.

**Lưu ý, trước khi dùng thật:** có nhiều bản VieNeu khác giấy phép. Bản `VieNeu-TTS-0.3B` bản lượng tử (gguf q4, q8) ghi CC-BY-NC-4.0 (không thương mại). Gói này chỉ thử bản v3 Turbo; không dùng nhầm các bản kia. Chủ dự án vẫn phải xác nhận giấy phép ở HG-K1-0.

## Phép thử đã chạy và kết quả

Lệnh: `pnpm --filter @okol/voice spike` (chạy dưới khoá máy `bench/.lock`, ngày 30/11/2026). Model: `pnnbao-ump/VieNeu-TTS-v3-Turbo` (revision `61b85e3d`, chưa ghim trong mã), giọng `Minh Quân`, `fp32`, ONNX Runtime, 4 luồng. Seed của câu i là `20261130 + i`. Máy: Intel Xeon 2,1 GHz, 4 lõi, 15 GB RAM (`free -m`: tổng 16.087 MB), không GPU; `lscpu` và `free` đầy đủ trong `report.json`.

| Câu | Ký tự | Lỗi | CER | Lời Whisper chép (khác lời đọc) |
| --- | --- | --- | --- | --- |
| 1 | 39 | 0 | 0,0% | |
| 2 | 60 | 1 | 1,7% | "Cắt được nấu chảy" (lời đọc: "Cát") |
| 3 | 58 | 2 | 3,4% | "hành silicon" (lời đọc: "Thanh silicon") |
| 4 | 69 | 2 | 2,9% | "trên một tấm" (lời đọc: "Trên mỗi tấm") |
| 5 | 81 | 1 | 1,2% | "phòng mộ" (lời đọc: "phòng mổ") |
| 6 | 69 | 0 | 0,0% | |
| 7 | 57 | 4 | 7,0% | "bão mạch", "ra máy chủ" (lời đọc: "bo mạch", "giá máy chủ") |
| 8 | 76 | 1 | 1,3% | "giám máy chủ" (lời đọc: "giá") |
| 9 | 64 | 1 | 1,6% | "cap quang" (lời đọc: "cáp quang") |
| 10 | 63 | 11 | 17,5% | "Trước 3 giây", "bản hình" (lời đọc: "Chưa đầy ba giây", "màn hình") |
| Trung bình các câu | | | **3,66%** | Gộp theo ký tự: 3,62%. Cao nhất 17,5% (câu 10) |

CER = khoảng cách sửa theo ký tự trên độ dài lời đọc, sau khi chuẩn hoá (NFC, chữ thường, bỏ dấu câu); dấu thanh giữ nguyên. Chữ số không được đổi thành chữ: câu 10 mất một phần điểm vì Whisper viết "3" thay cho "ba". Không sửa phép chấm để đẹp số. Gói không có ngưỡng CER trong `okol.thresholds.json`; kết luận dưới đây không dựa trên ngưỡng.

| Phép đo | Kết quả |
| --- | --- |
| Tần số lấy mẫu mỗi take | 48 kHz (worker từ chối khi khác) |
| Tổng mẫu mỗi take là bội của 1.600 sau đệm | Đạt cả 10 take (59–118 khung) |
| Cùng seed cho cùng mẫu (đọc hai lần trong một tiến trình, so từng mẫu) | Đạt cả 10 câu |
| Tổng thời lượng tiếng | 32,0 giây |
| Thời gian đọc trên mỗi giây âm thanh | 0,91 gồm lần đọc đầu (khởi động nguội, 5,42 giây cho 1,95 giây tiếng); 0,78 nếu bỏ take 1 |
| RAM đỉnh của VieNeu-TTS (RSS, `VmHWM`) | 1.457 MB (1.491.512 KB) |
| RAM đỉnh của Whisper `medium` int8 | 2.107 MB (2.158.004 KB) |
| Nạp model | VieNeu-TTS 3,4 giây; Whisper 3,4 giây (đệm đĩa đã nóng) |
| Whisper chép | 1,84 giây trên mỗi giây âm thanh (tổng 58,8 giây cho 32,0 giây) |
| Kích thước model tải về | 2.139 MB tổng (2,0 GiB) trong `.cache/voice-spike/hf`; trong đó Whisper `medium` 1.531 MB, phần còn lại (VieNeu-TTS và codec) khoảng 609 MB (ước lượng, trừ hai số trên) |
| Ngưỡng `ask_before` | Không chạm: không cần GPU, RAM đỉnh dưới 8 GB, tải dưới 10 GB, mạng tải được |

## Quyết định

| Thứ | Giá trị |
| --- | --- |
| Provider | `VieneuProvider` (`packages/voice/providers/vieneu-provider.ts`) cài đặt `TtsProvider` nguyên vẹn; `id` `vieneu-tts-v3-turbo`, `version` `<SDK>.<giọng>.<độ chính xác>` (nay `3.8.5.minh-quan.fp32`) nằm trong khoá bộ nhớ đệm |
| Cách chạy | Một worker Python lâu dài (`providers/vieneu/worker.py`), JSON từng dòng qua stdin/stdout, âm thanh qua file float32 tạm. Worker đặt `np.random.seed(seed)` trước mỗi lần đọc: bộ lấy mẫu của engine ONNX dùng `np.random` toàn cục |
| Ghim phiên bản | Mã từ chối chạy khi SDK khác 3.8.5 (`VIENEU_SDK_VERSION`); đổi SDK là đổi giọng, phải đo lại |
| Lỗi | `VieneuProviderError` mã `VOICE_PROVIDER_FAILED`. Kiểu `VoiceErrorCode` nằm ở `packages/voice/src` (ngoài `owns`), nên mã khai riêng ở provider |
| Kiểm thử | `pnpm test` dùng `fake-worker.ts` (giao thức giống worker thật), không cần Python hay model. Model không chạy trong CI |
| Whisper | `faster-whisper` `medium`, int8, `beam_size=5`, `temperature=0`, `language=vi`; chỉ dùng để chấm độ khớp chữ |
| Môi trường Python | venv ngoài repo (`.cache/voice-spike/venv`); phải ghim `av>=16,<17` vì `av` 19 làm `faster-whisper` 1.2.1 lỗi. Chưa có file khoá Python trong repo |
| Take để nghe | `.cache/voice-spike/out/takes/take-01.wav` … `take-10.wav` (48 kHz mono 16 bit, đã cắt lặng, chuẩn hoá, đệm); nằm ngoài git và mất khi container bị thu hồi |

## Đường lùi

- Chủ dự án không chấp nhận giọng (HG-K1-0): thử giọng khác trong 23 giọng có sẵn cùng model (không đổi mã, đổi `voice`), rồi `VieNeu-TTS-v2` (Apache-2.0, 0,6 GB) qua cùng giao diện. Không dùng các bản CC-BY-NC.
- Giấy phép bị chủ dự án từ chối: giữ `FakeToneProvider`; `WP-K1-03` chưa có giọng thật và phải chờ provider khác qua cùng giao diện `TtsProvider`.
- Thời gian đọc quá chậm khi video dài: RTF 0,78 nghĩa là 10 phút tiếng cần khoảng 8 phút đọc trên 4 lõi; có thể thử `precision=int8` (SDK nói nhanh khoảng 2 lần, cần CPU có VNNI; máy này có `avx512_vnni`), chưa thử. Bộ nhớ đệm take đã giới hạn việc đọc lại về một câu khi sửa một beat.
- Whisper chép sai nhiều ở một số câu: dùng `large-v3` (nặng hơn, chưa đo) hoặc chấp nhận, vì Whisper chỉ chấm điểm, không chặn dựng.

## Chưa kiểm

- Nghe giọng: điểm chờ người HG-K1-0. Không có phép đo thay được.
- Tất định giữa các tiến trình và giữa các máy: mới kiểm hai lần đọc trong cùng một tiến trình. Hai lần chạy spike cho cùng thời lượng từng take nhưng chưa so hash.
- Whisper chép chữ; chưa thử mốc từ của Whisper làm `Aligner` (`SyllableAligner` còn "chưa kiểm" ở ADR 0004, mốc `cue.maxFramesFromCue` 2 khung).
- Câu có chữ số, từ tiếng Anh, chữ viết tắt: 10 câu cố định không có chúng.
- Số đo trên một container; `docs/adr/0009-*` đã ghi phần cứng cloud có thể khác giữa các phiên. Chưa lặp lại trên máy local.
- Revision model chưa ghim; Hugging Face có thể đổi trọng số `main`.
- Khoảng nghỉ giữa các câu: chưa quyết định (ADR 0004).
