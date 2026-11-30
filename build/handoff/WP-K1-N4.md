# Bàn giao WP-K1-N4

## Đã làm
- `packages/voice/providers/vieneu-provider.ts`: `VieneuProvider` cài đặt `TtsProvider` hiện có; worker Python `providers/vieneu/worker.py`; `fake-worker.ts` và `vieneu-provider.test.ts` thử bằng worker giả, không cần model.
- `packages/voice/spike/`: `run.ts` (lệnh spike), `transcribe.py` (Whisper), `cer.ts` và `cer.test.ts`, `sentences.ts` (10 câu cố định, seed gốc 20261130), `lock.ts` (dùng chung `bench/.lock`).
- `packages/voice/package.json`: `test` thêm `providers/` và `spike/`; `typecheck` thêm `providers/tsconfig.json`; thêm script `spike`.
- `docs/adr/0014-vieneu-tts-va-whisper-tren-may-muc-tieu.md`: giấy phép, CER từng câu, số đo, kết luận, đường lùi.
- Đã chạy spike thật: 10 take, 48 kHz, bội của 1.600, tất định theo seed, CER trung bình 3,66%.

## Quyết định đã chọn
- Chọn VieNeu-TTS v3 Turbo (Apache-2.0, 48 kHz gốc, ONNX CPU) thay vì các bản 0.3B vì bản 0.3B lượng tử ghi CC-BY-NC-4.0.
- Provider chạy worker Python lâu dài; giao diện `TtsProvider` không đổi.
- Mã lỗi `VOICE_PROVIDER_FAILED` khai ở provider, không sửa `VoiceErrorCode` (ngoài `owns`). Đề nghị gói sau chuyển vào `src/errors.ts`.
- Khoá máy dùng chung file `bench/.lock` với bench, mã chép lại vì không phụ thuộc chéo gói.
- Không đổi phép chấm CER dù câu 10 mất điểm vì Whisper viết "3" thay "ba".

## Chưa chắc
- Giọng nghe có đạt không: điểm chờ người HG-K1-0. 10 take ở `/home/user/okol/.cache/voice-spike/out/takes/take-01.wav` đến `take-10.wav` (ngoài git, mất khi container thu hồi; Orchestrator chuẩn bị cho chủ dự án nghe trong phiên này hoặc chạy lại `pnpm --filter @okol/voice spike`).
- Tất định giữa các tiến trình và giữa máy: chưa so hash.
- Chưa có file khoá cho môi trường Python (venv ngoài repo, phải ghim `av>=16,<17`). Cần gói tuần tự nếu muốn đưa vào Dockerfile.
- Whisper mốc từ cho `Aligner`: chưa thử.

## Số đo
Máy: Intel Xeon 2,1 GHz, 4 lõi, 15 GB RAM, không GPU (`lscpu`/`free` ở `report.json`).
- Thời gian đọc: 0,91 giây trên mỗi giây âm thanh gồm take đầu nguội; 0,78 bỏ take đầu. Tổng 32,0 giây tiếng.
- RAM đỉnh: VieNeu-TTS 1.457 MB; Whisper `medium` int8 2.107 MB.
- Tải về: 2.139 MB (Whisper 1.531 MB; phần còn lại ước lượng 609 MB).
- CER: trung bình 3,66%, cao nhất 17,5% (câu 10); từng câu ở ADR.
- Whisper chép: 1,84 giây trên mỗi giây âm thanh.

## Cách kiểm lại
- `pnpm install --frozen-lockfile`, `pnpm test` (25 ca), `pnpm typecheck`, `pnpm check:owns -- --package WP-K1-N4 --base origin/main`: mã thoát ghi ở báo cáo gửi Orchestrator.
- Spike: `pnpm --filter @okol/voice spike`=0 (cần venv ở `.cache/voice-spike/venv` có `vieneu==3.8.5`, `faster-whisper==1.2.1`, `av>=16,<17`, mạng, khoảng 2 GB đĩa, khoảng 2 phút).
