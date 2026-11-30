# 0015 — Số khung mỗi cảnh đi vào vân tay phân đoạn, khoá đệm và bộ dựng

`frames` của `segment.spec` 2.0 là nguồn duy nhất của số khung mỗi cảnh: `renderSegment` đọc nó từ đặc tả, vân tay phân đoạn và khoá đệm clip đã chứa nó, nên đổi `frames` của một cảnh chỉ làm cũ đúng phân đoạn chứa cảnh đó.

## Bối cảnh

- `docs/adr/0013-board-segment-so-khung-canh-va-export-scene.md`: `segment.spec` 2.0 ghi `frames` mỗi cảnh (số nguyên từ 1, hoặc null khi phân đoạn một cảnh); `checkProject` kiểm tổng bằng `durationFrames` của timeline.
- `docs/adr/0007-render-encode-profile-and-concat.md`: `resolveScenes` đòi người gọi truyền `sceneFrames` cho phân đoạn nhiều cảnh vì đặc tả v0 không ghi số khung.
- `docs/adr/0003-store-fingerprint-and-lock.md`: vân tay phân đoạn gồm sáu thành phần; khoá đệm clip = vân tay + hồ sơ dựng + digest Docker.

## Quyết định

| Thứ | Quyết định | Lý do |
| --- | --- | --- |
| Vân tay phân đoạn | Không đổi cách tính, `FINGERPRINT_VERSION` giữ 1 | Thành phần `spec` băm nguyên `SegmentSpec` nên đã chứa `frames`; cũng không có clip cũ nào để làm cũ vì `segment.spec` 1.0 không còn hợp lệ từ ADR 0013. Ca thử mới chứng minh thay vì giả định |
| Khoá đệm clip (`clipCacheKey`) | Không đổi | Khoá chứa vân tay phân đoạn; `frames` đi vào qua đó, không cần trường riêng |
| Cảnh bị đổi | Dời ranh giới cảnh trong một phân đoạn (tổng không đổi) làm cũ đúng phân đoạn đó, qua thành phần `spec`. Phân đoạn kề không cũ | Cùng quy tắc khung của ADR 0003: mọi đầu vào tính từ đầu phân đoạn |
| `resolveScenes(projectDir, spec, durationFrames)` | Bỏ tham số `sceneFrames`; `RenderSegmentOptions.sceneFrames` và `BuildClipOptions.sceneFrames` bị gỡ | Số khung ngoài đặc tả là đường vào thứ hai, có thể lệch đặc tả mà vân tay không thấy: clip khác nhưng khoá y nguyên |
| Cảnh `frames: null` | Chỉ phân đoạn một cảnh; cảnh dài `durationFrames` của timeline | Khớp ADR 0013 |
| Từ chối | `RENDER_SCENE_SPLIT` khi nhiều cảnh mà có cảnh `frames: null`, hoặc tổng `frames` khác `durationFrames` của timeline | Không đoán; `checkProject` bắt trước, đây là lưới thứ hai cho người gọi bỏ qua `checkProject` |
| bench | `prepareProject` giữ đặc tả của `fixtures/demo` (gồm `frames`), chỉ thay file mã cảnh bằng mã của bench; kiểm tổng `frames` bằng timeline vừa sinh | Hash khung chuẩn của lát cắt K0 gắn với mã cảnh của bench. Bench không còn tự chia khung |

## Phép thử

- `pnpm --filter @okol/store test`: ma trận cũ có hàng mới "frames của một cảnh trong đặc tả: chỉ c1.s01"; `fingerprint.test.ts` có ca mới: đổi `frames` chỉ đổi thành phần `spec` và chỉ đổi khoá đệm của c1.s01.
- `pnpm --filter @okol/render test`: `resolveScenes` đọc `frames`, từ chối tổng lệch và `frames: null` trong phân đoạn nhiều cảnh.
- `node bench/src/cli.ts hashes`: hash khung ở concurrency 1 khớp `bench/reference/frame-hashes.json` cả ba phân đoạn, nên không sinh lại hash chuẩn.
- `node bench/src/cli.ts slice 4`, `resume`: xem ghi chú bàn giao `build/handoff/WP-K1-N2.md`.

## Đường lùi

- Nếu về sau muốn `frames` suy ra từ ranh giới beat (`endBeat`, `segment.spec` 3.0 theo ADR 0013), `resolveScenes` đổi nguồn còn chữ ký giữ nguyên.
- Nếu cần tăng `FINGERPRINT_VERSION` (đổi cách tính vân tay), mọi clip cũ đi theo; chưa cần ở gói này.
