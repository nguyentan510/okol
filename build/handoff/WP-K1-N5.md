# Bàn giao WP-K1-N5 (lượt 1)

## 1. Đã làm

- `packages/contracts/src/thresholds.ts`, `okol.thresholds.json`: năm khoá mới trong `motion` (`staggerMinSpreadFrames` 1, `curveMinRunFrames` 4, `curveMinSpeedVariation` 0,1, `textBaseFrames` 15, `textFramesPerWord` 8), đúng giá trị ADR 0016. Chỉ thêm khoá, giá trị đã có không đổi.
- `packages/verify/metrics/`: `Params` đọc từ file ngưỡng qua `paramsFrom`; bỏ `DEFAULT_PARAMS`, `loadParams`, cờ `--params`. `visibleOpacity` thành hằng `VISIBLE_OPACITY`. `thresholds.candidate.json` thêm năm khoá.
- Lệnh kiểm cả dự án `pnpm okol:project-check -- --project <thư mục>` (`packages/contracts/src/project-check-cli.ts`, script ở `package.json`). `checkProject` nhận `PartialProjectArtifacts` (`timeline`, `lock` có thể `null`).
- `fixtures/demo/board/c1.s01.json`: `ly-ca-phe` gắn mốc đầu beat `c1.b02`, tư thế `ly-giua-khung`; bỏ tư thế `ly-nho-giua-khung`. Chạy lại `generate.sh`: chỉ `project.lock.json` đổi. Chú thích ở `scenes/c1.s01/sc1.tsx` sửa cho đúng.
- `pairs.json`: năm neo `startFrame` 900, `endFrame` 2100; bỏ `contentHash`; `anchors.ts` bỏ kiểm hash.
- Ca thử: `cli.test.ts` có ca hỏng mức lệnh cho `focus` (FOCUS_STILL) và `curve` (CURVE_CONSTANT, và thoát 2 khi khoá null), ca `cue` c1.s01 thoát 0, ca `anchors` mới; `checks.test.ts` đổi ca c1.s01 (đạt, và hỏng +53 khi gắn lại mốc beat `c1.b01`); `project-check-cli.test.ts` (7 ca); `contracts.test.ts` kiểm năm khoá.
- ADR 0017: `docs/adr/0017-khoa-nguong-so-do-va-lenh-kiem-du-an.md`.

## 2. Quyết định đã chọn

- Năm khoá nằm trong nhóm `motion`, nullable như khoá khác. Tách nhóm `text` cho hai khoá chữ là đổi tên khoá, để chủ dự án quyết.
- Khoá `null` chỉ dừng (thoát 2) dòng dùng nó: `paramsFrom` đọc từng khoá khi dùng.
- Sửa bảng phác, không sửa cảnh, để khớp: cảnh 1 chỉ có hạt, ly vào ở cảnh 2.
- `project-check`: không có `segments/` thì dựng đặc tả từ bảng phác; thiếu `timeline.json`, `project.lock.json`, `segments/` in `chưa có`, không phải lỗi. Lệnh không kiểm ý đồ, năng lượng, thời lượng ước lượng của script tạm ở `WP-K1-02` (điều kiện của gói đó, không phải hợp đồng dự án).
- Bỏ `contentHash` khỏi `pairs.json` hẳn, không để `null`.

## 3. Chưa chắc

- `docs/rubric.md` (ngoài `owns`) còn nói `--strict` đòi hash và bảng trường `contentHash` (dòng 43, 71–77). Cần Orchestrator sửa ở gói có quyền.
- `docs/adr/0016-*` còn nói bảng phác `c1.s01` lệch; ADR 0017 ghi đã khớp (0016 là lịch sử, không sửa).
- Dòng Liên tục trên `c1.s01` vẫn 0 / 1 (không vật mang sang qua ranh cảnh); gói không xử lý, vẫn là phát hiện mở của ADR 0016.
- Khoá mới vẫn là ước lượng, chưa đo trên đoạn chuẩn; hiệu chỉnh lại khi `WP-K1-05` xong.
- Chưa kiểm: CI trên GitHub (chưa chạy tại thời điểm viết).

## 4. Số đo

| Số đo | Trước | Sau |
| --- | --- | --- |
| Khớp lời `c1.s01`, lệch lớn nhất | +53 khung, thoát 1 | 0 khung, thoát 0 |
| `anchors --strict true` | thoát 1 | thoát 0 |
| Neo có mốc 900–2100 | 0 / 5 | 5 / 5 |
| `project-check` trên `fixtures/demo`, `projects/v1` | không có lệnh | thoát 0, thoát 0 (`v1`: chưa có `timeline.json`, `project.lock.json`, `segments/`) |

## 5. Cách kiểm lại

```
pnpm install --frozen-lockfile                                   # 0
pnpm test                                                        # 0
pnpm typecheck                                                   # 0
pnpm check:owns -- --package WP-K1-N5 --base origin/main         # 0
pnpm okol:project-check -- --project fixtures/demo               # 0
pnpm okol:project-check -- --project projects/v1                 # 0, in "chưa có: ..."
node packages/verify/metrics/cli.ts anchors --strict true        # 0
bash fixtures/demo/generate.sh                                   # chạy lại; git diff chỉ thấy project.lock.json nếu đã commit đủ
```
