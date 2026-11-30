# 0011 — Gói webpack chung theo nội dung và điểm móc `onPhase`

Phân đoạn dựng qua một gói webpack chung cho mọi cảnh mã của dự án, giữ theo hash nội dung; `renderSegment` nhận `onPhase(tên, ms)` và `onFrames`, nên bench không còn sao chép các bước dựng.

## Bối cảnh

`docs/k0-report.md` (đề xuất 1 và 2): gói webpack chiếm 59–70% thời gian dựng mỗi phân đoạn vì `renderSegment` gói lại harness cho từng phân đoạn; `bench/src/phases.ts` chép các bước của `renderSegment` để đặt đồng hồ.

## Quyết định

| Thứ | Quyết định | Lý do |
| --- | --- | --- |
| Phạm vi gói | Một gói cho mọi cảnh mã của dự án (`ensureSceneBundle`). Harness chọn cảnh qua `inputProps.scenes` (khoá = đường dẫn file cảnh so với thư mục dự án, nên cùng nội dung ở thư mục khác vẫn dùng lại gói); `SCENES` thành bảng khoá → thành phần | Một lần gói cho cả lát cắt thay vì mỗi phân đoạn một lần |
| Hash gói | SHA-256 của: mã `harness/`, mã `@okol/kit`, mã `@okol/verify`, phiên bản `remotion`, `react`, `react-dom`, `@remotion/bundler`, thư mục `scenes/` của dự án (hoặc thư mục chứa từng file cảnh) | Đổi bất kỳ thứ nào trong đó thì ra thư mục mới; không bao giờ dùng lại gói của hash khác. Ca thử: mã cảnh, kit, phiên bản Remotion |
| Lưu gói | `<bundleDir>/<hash>/`, gói vào thư mục tạm rồi `rename` nguyên tử; gọi đồng thời cùng hash chỉ gói một lần. Mặc định `<tmp>/okol-bundles` | SIGKILL giữa chừng chỉ để lại thư mục tạm `.build-*`, không để lại gói dở |
| Khoá đệm clip | Không đổi (`clipCacheKey` giữ nguyên thành phần) | Vân tay phân đoạn đã chứa digest kit, Remotion, react và mã cảnh; gói chung là hệ quả của các thứ đó |
| `onPhase` | `renderSegment` và `buildSegmentClip` nhận `onPhase(tên, ms)`; tên: `bundle`, `render`, `encode`. Không truyền thì hành vi không đổi | Bench dùng chính đường dựng thật |
| `onFrames` | `renderSegment` gọi `onFrames(framesDir)` sau pha `render`, trước `encode`; thời gian hàm này không tính vào pha nào | Bench băm khung PNG mà không chép bước dựng |
| Pha mất | Pha `render` gộp mở Chrome + khởi động + dựng khung; trước đây bench tách `openChromeMs`, `startupMs`, `framesMs` | `renderProbed` thuộc `packages/verify`, đổi nó là mục phải hỏi (`ask_before`). Hệ quả: `fps` trong bench nay tính trên cả pha `render` nên thấp hơn số cũ trong `matrix.json` cũ; không so thẳng hai số này |
| `bench hashes` | So hash khung ở concurrency 1 với `bench/reference/frame-hashes.json` và với `matrix.json`; lệch thì thoát 1; `--write` mới ghi lại chuẩn (việc của chủ dự án) | Trước đó lệnh tự ghi đè chuẩn rồi thoát 0, nên không thể "trùng chuẩn" |

## Phép đo

Ngày 30/11/2026, container của Builder: 4 lõi Intel Xeon @ 2.30GHz, 16 087 MB RAM (`free -m`), không GPU, Node 22.23.5. Lệnh `node bench/src/cli.ts slice 4` (concurrency 4), chạy dưới khoá `bench/.lock`, lần lượt, không việc nào khác chạy cùng. Lát cắt có 3 phân đoạn, 265 khung. Hai lần lạnh (xoá đệm clip và đệm gói) rồi hai lần ấm.

| Lần | Trước (ms) | Sau (ms) |
| --- | --- | --- |
| Lạnh 1 | 49 320 | 23 084 |
| Lạnh 2 | 51 898 | 23 266 |
| Lạnh, trung bình | 50 609 | 23 175 |
| Ấm 1 | 1 611 | 1 772 |
| Ấm 2 | 1 652 | 1 616 |

Theo phân đoạn, lạnh (c1.s01, c1.s02, c2.s01): trước 18 748 / 12 350 / 16 511 và 13 452 / 15 070 / 21 657; sau 13 358 / 2 488 / 5 737 và 13 183 / 2 538 / 5 903. Phân đoạn đầu gánh cả lần gói; hai phân đoạn sau không gói lại.

Thời gian lạnh trung bình giảm 54%. Mỗi bên chỉ hai mẫu lạnh (hai lần "trước" lệch nhau 2,6 s, hai lần "sau" lệch 0,2 s); chưa lặp thêm. Một đợt đo "sau" trước khi đổi khoá cảnh sang đường dẫn tương đối cho 30,2 s và 23,2 s; đợt trên đây là số của mã cuối.

Trước và sau đo trên cùng máy, cùng phiên, cùng dự án đo; "trước" là mã `main` ở commit `2224ed3`, "sau" là nhánh này.

## Kiểm tra sau khi sửa

- `node bench/src/cli.ts hashes`: thoát 0, 0 khung lệch so với `bench/reference/frame-hashes.json` ở cả ba phân đoạn, và 0 khung lệch so với sáu lần chạy trong `matrix.json` (concurrency 2, 3, 4).
- `node bench/src/cli.ts resume`: thoát 0; cả hai lần ngắt, lần chạy tiếp chỉ dựng lại `c2.s01`, hai phân đoạn đã xong (`c1.s01`, `c1.s02`) trúng đệm. Lưu ý: vì phân đoạn nay nhanh hơn nên mốc "ngắt sau 3 s" của lần ngắt thứ nhất rơi vào lúc `c2.s01` đang dựng, như lần thứ hai; cả hai lần cùng kiểm điều kiện "không dựng lại phân đoạn đã xong", không kiểm thêm trường hợp ngắt giữa lúc gói.
- `pnpm --filter @okol/render test`: 28 ca đạt, gồm ca mới trong `bundle.test.ts`.

## Đường lùi

Bỏ `sceneBundle` khỏi `buildSegmentClip` và bắt `renderSegment` gói riêng (chỉ cần không truyền `sceneBundle` và `bundleDir`; vẫn đi qua `ensureSceneBundle` với tập cảnh của một phân đoạn). Muốn tách lại các pha mở Chrome, khởi động, dựng khung cần đổi `renderProbed` (gói riêng, đã hỏi chủ dự án).
