# 0017 — Khoá ngưỡng cho số đo, lệnh kiểm cả dự án, mốc clip neo

Gói `WP-K1-N5` dọn đường cho đoạn chuẩn (`WP-K1-05`). Ghi bốn quyết định; không đổi giá trị ngưỡng đã chốt.

## Bối cảnh

ADR 0016 để năm tham số của số đo trong `Params` của `packages/verify/metrics/lib.ts` vì `okol.thresholds.json` chưa có khoá cho chúng, và nêu việc thêm khoá là đổi hợp đồng `thresholds`. Chủ dự án cho thêm khoá mới vào file ngưỡng, không đổi giá trị đã có (`build/human.md`, E1, 30/11/2026). Cùng ngày, HG-K1-4 chốt mốc clip neo và bỏ hash.

## Quyết định

### 1. Khoá ngưỡng mới

Năm khoá nằm trong nhóm `motion` của hợp đồng `thresholds` (`packages/contracts/src/thresholds.ts`), kiểu nullable như các khoá khác. Giá trị trong `okol.thresholds.json` là đúng giá trị đang dùng ở ADR 0016, chưa đo trên video đạt (ước lượng):

| Khoá | Giá trị | Dòng |
| --- | --- | --- |
| `motion.staggerMinSpreadFrames` | 1 | So le |
| `motion.curveMinRunFrames` | 4 | Đường cong |
| `motion.curveMinSpeedVariation` | 0,1 | Đường cong |
| `motion.textBaseFrames` | 15 | Chữ |
| `motion.textFramesPerWord` | 8 | Chữ |

Metrics đọc năm khoá này từ file ngưỡng (`paramsFrom` trong `lib.ts`); hằng số riêng và cờ `--params` đã bỏ. Khoá `null` làm dòng dùng nó thoát 2 (`METRICS_THRESHOLD_UNSET`), dòng khác không bị ảnh hưởng. `visibleOpacity` (0,5) không thành khoá: nó là hằng của phép đo (độ mờ coi là đang hiện), cùng giá trị `cueTimings` dùng ở `WP-K0-04`, nên nằm ở `VISIBLE_OPACITY` trong `lib.ts`. Nhóm `motion` chứa cả khoá của dòng Chữ vì năm khoá cùng là ngưỡng điều chỉnh số đo chuyển động; tách nhóm `text` là đổi tên khoá, thuộc chủ dự án.

### 2. Lệnh kiểm cả dự án

`pnpm okol:project-check -- --project <thư mục>` (`packages/contracts/src/project-check-cli.ts`). Đọc `brief.json`, `script.json`, `board/*.json`; nếu có thì `segments/`, `timeline.json`, `project.lock.json`. Kiểm schema từng file, rồi `checkProject`. `checkProject` nhận `PartialProjectArtifacts`: `timeline` hoặc `lock` có thể `null`, kiểm cần chúng được bỏ qua. Chưa có `segments/` thì đặc tả phân đoạn dựng từ chính bảng phác (beat, hệ hình, handoff), nên các kiểm chéo giữa kịch bản và bảng phác vẫn chạy. Phần thiếu in `chưa có: <file>`, không tính là lỗi. Thoát 0 đạt, 1 có lỗi, 2 gọi sai hoặc thiếu brief, script, board. Lệnh thay script tạm ở `build/handoff/WP-K1-02.md` mục 5 (script tạm còn kiểm ý đồ, năng lượng, thời lượng ước lượng; lệnh này không kiểm các điều đó vì chúng là điều kiện của gói `WP-K1-02`, không phải của hợp đồng dự án).

### 3. Bảng phác `c1.s01` khớp mã cảnh

Sửa bảng phác, không sửa cảnh: `ly-ca-phe` gắn mốc đầu beat `c1.b02` với tư thế `ly-giua-khung` (đúng chỗ mã cảnh vẽ ly, khung 53); bỏ tư thế `ly-nho-giua-khung` không còn ai dùng. Mốc `cueBindings` đổi mã `hat-no-thanh-ly` thành `ly-hien-giua-khung`. `generate.sh` chạy lại: chỉ `project.lock.json` (vân tay bảng phác và `sc1.tsx`) đổi; `timeline.json`, audio, `testsrc.mp4` không đổi. Dòng Khớp lời trên `c1.s01`: lệch lớn nhất 0 khung, thoát 0 (trước: +53, thoát 1). Dòng Liên tục trên `c1.s01` vẫn 0 / 1 (không vật mang sang qua ranh cảnh); gói này không xử lý.

### 4. Clip neo (HG-K1-4)

`pairs.json`: năm neo cùng `startFrame` 900, `endFrame` 2100 (0:30–1:10 ở 30 khung/giây). Không tải clip; so cặp xem trực tuyến. Bỏ trường `contentHash` và yêu cầu hash: `anchors --strict true` chỉ đòi đủ mốc, thoát 0.

## Hệ quả

- `docs/rubric.md` (ngoài `owns` của gói) còn câu cũ về hash ở dòng `anchors` và bảng trường `contentHash`; Orchestrator cần sửa ở gói có quyền ghi.
- `ProjectArtifacts` giữ nguyên; thêm `PartialProjectArtifacts`. Mọi nơi gọi `checkProject` với dữ liệu đủ vẫn chạy.

## Đường lùi

Bỏ năm khoá khỏi `thresholds.ts` và `okol.thresholds.json`, trả `Params` về hằng số trong `lib.ts`; bỏ `project-check-cli.ts` và script `okol:project-check`; trả bảng phác `c1.s01` và `project.lock.json` bằng `git revert`.
