# 0013 — Hợp đồng `board.segment`, số khung mỗi cảnh và quy ước `export const Scene`

`board.segment` 1.0 ra đời; `segment.spec` tăng lên 2.0 vì mỗi cảnh ghi số khung; mỗi file mã cảnh export `Scene`; `fixtures/demo` dựng được bằng bộ dựng K0 và có timeline, WAV sinh từ `buildVoice`.

## Bối cảnh

- `docs/design.md` (mục "Bảng phác"): bảng phác ghi hệ hình, stage theo beat, tư thế handoff, chữ thiết kế; máy kiểm đúng một tiêu điểm mỗi beat và cấm chữ thiết kế trùng nguyên câu lời đọc.
- `build/state.md` (việc hoãn): bảng gắn diễn viên với mốc lời chưa có hợp đồng; `segment.spec` v0 không ghi số khung mỗi cảnh; cách viết mốc `at` do `@okol/voice` đặt.
- `build/handoff/WP-K0-08.md` (chưa chắc 1 và 2): bộ dựng đòi `sceneFrames` cho phân đoạn nhiều cảnh; quy ước `export const Scene` do bộ dựng tự đặt.
- `docs/k0-report.md` (đề xuất 4): `fixtures/demo` không dựng được bằng K0 (không có mã cảnh, `c1.s02` là cảnh mẫu), và timeline của fixtures lệch đầu ra của `voice` (270 so với 265 khung).

## Quyết định

### `board.segment` 1.0 (một file mỗi phân đoạn: `board/<phân đoạn>.json`)

| Trường | Kiểu | Lý do |
| --- | --- | --- |
| `segment` | mã phân đoạn | Khoá nối với `segment.spec`; kiểm chéo bắt bảng phác thiếu hoặc thừa phân đoạn |
| `tableau` | chuỗi không rỗng | Hệ hình của phân đoạn. Phải bằng `tableau` của đặc tả (`CONTRACTS_BOARD_TABLEAU`) để hai nơi không lệch |
| `actors[]` (`id`, `label`) | mảng | Danh sách diễn viên có tên, để stage, tư thế, chữ và mốc gắn tham chiếu bằng id (không khoá động) |
| `poses[]` (`id`, `actor`, `description`) | mảng | Tư thế tĩnh có tên; design: "định nghĩa tư thế nằm trong bảng phác". Mã tư thế dùng chung giữa hai bảng kề nhau qua handoff |
| `stages[]` (`beatId`, `placements[]`) | mảng, một stage mỗi beat | `placements[]` = `actor`, `zone`, `role`. Khoá `focus` và `dim` của design được viết thành `role` để một phép đếm duy nhất kiểm "đúng một tiêu điểm" (`CONTRACTS_BOARD_FOCUS`, hỏng cả khi không có lẫn khi có hai) |
| `designText[]` (`id`, `actor`, `beatId`, `text`) | mảng | Chữ thiết kế, khác phụ đề. Kiểm chéo (`CONTRACTS_BOARD_TEXT_ECHO`): chuẩn hoá (NFC, chữ thường, bỏ dấu câu hai đầu) rồi không được bằng nguyên câu lời đọc (`say ?? text`) **và** không bằng nguyên câu phụ đề (`text`). Cấm cả phụ đề vì design nói chữ thiết kế "khác với phụ đề"; khi `say` null hai câu là một |
| `handoffIn`, `handoffOut` | `{pose}` hoặc null | Cùng dạng và cùng quy tắc null với `segment.spec`; kiểm chéo bắt lệch với đặc tả (`CONTRACTS_HANDOFF`) |
| `cueBindings[]` (`id`, `actor`, `beatId`, `text`, `occurrence`, `pose`) | mảng | Bảng gắn diễn viên với mốc lời, xem dưới |

Hai tập đóng mới, cả hai do `board.segment` cần:

- `ZoneSchema`: mười một vùng của `docs/conventions.md` §2, bản sao của `ZONES` trong `@okol/kit`. `@okol/kit` phụ thuộc `@okol/contracts` nên hợp đồng không import ngược được; `board.test.ts` đọc `packages/kit/src/zones.ts` và so hai danh sách. Đường lùi: nếu kit đổi vùng, ca thử đỏ và gói tuần tự cập nhật cả hai nơi.
- `StageRoleSchema`: `focus`, `normal`, `dim`. Giá trị `normal` cho vật không phải tiêu điểm cũng không lùi.

### Bảng gắn diễn viên với mốc lời

Không cần thông tin mà `script.beat` hay `timeline` chưa có. Mốc được viết theo đúng `CueRef` của `@okol/voice`: `beatId` và cụm chữ hiện trong phụ đề (`text`), kèm `occurrence` (từ 1) khi cụm lặp. `text: null` là từ đầu tiên của beat, mốc mà `buildVoice` luôn xuất. `wordIndex` không nằm trong hợp đồng vì nó là chỉ số từ **đọc** (sau khi `tokens` mở "200" thành "hai trăm"): người viết bảng phác chỉ thấy chữ hiện, còn `voice` phân giải qua `tokens`. Mã gọi `boardCueRefs(board)` để lấy danh sách `CueRef` đưa cho `buildVoice`.

Kiểm chéo: cụm phải có trong phụ đề của beat (`CONTRACTS_BOARD_CUE_UNRESOLVED`); cụm xuất hiện nhiều lần mà thiếu `occurrence` là mơ hồ (`CONTRACTS_BOARD_CUE_AMBIGUOUS`). Hợp đồng và `voice` dùng cùng quy tắc chuẩn hoá (`text.ts` sao hàm của `words.ts`); gói giữ `voice` nên cho `voice` import từ hợp đồng.

`pose` của mốc gắn là tư thế diễn viên đạt tới tại mốc, phải là tư thế của chính diễn viên; ràng buộc 4 của design ("tên trạng thái trong mã khớp bảng phác") dựa vào đây.

### `segment.spec` 2.0: số khung mỗi cảnh

Mỗi cảnh thêm `frames`: số nguyên từ 1, hoặc null. Null chỉ được khi phân đoạn có đúng một cảnh (cảnh dài bằng cả phân đoạn, nên thời lượng đổi khi giọng đổi không làm đặc tả cũ). Phân đoạn nhiều cảnh phải ghi mọi `frames` (`CONTRACTS_SCENE_FRAMES`); `checkProject` kiểm tổng bằng `durationFrames` của phân đoạn trong timeline. File 1.0 không có trường này nên không còn hợp lệ: tăng số chính 1.0 → 2.0 theo `docs/conventions.md` §4, kèm `migrateSegmentSpec1To2(old, sceneFrames?)`: phân đoạn một cảnh ra `frames: null`; phân đoạn nhiều cảnh phải được đưa số khung, thiếu thì ném `CONTRACTS_MIGRATE_FRAMES` (1.0 không có thông tin này, không đoán). Vì `frames` nằm trong đặc tả nên nó vào vân tay phân đoạn mà không cần đổi `clipKey`.

Hệ quả có chủ ý: một phân đoạn nhiều cảnh cũ đi theo thời lượng giọng. Đổi lời mà thay đổi thời lượng take thì `checkProject` đỏ cho tới khi người viết chỉnh `frames`; đó là điều thiết kế muốn ("ghi số khung mỗi cảnh") và là việc của vòng lặp sửa phân đoạn, không phải của bộ dựng.

### Quy ước `export const Scene`

Mỗi file cảnh bằng mã (`scenes/<phân đoạn>/sc<N>.tsx`) export đúng một thành phần `Scene: FC` không props. Bộ dựng (`packages/render/harness/Root.tsx`) nhận nó qua mô-đun ảo `okol-scenes` và gắn cảnh đang hoạt động trực tiếp, không qua `<Sequence>`, để `useCue` của kit tính mốc từ đầu phân đoạn. Cảnh chỉ import `@okol/kit`, `react`, `remotion`. Ghi ở đây vì `docs/conventions.md` chưa có mục này (xem "Việc phải làm theo sau" trong ghi chú bàn giao).

### `fixtures/demo`

- Mọi phân đoạn có mã cảnh `export const Scene`; `c1.s02` đổi từ cảnh mẫu sang cảnh bằng mã (K0 từ chối cảnh mẫu).
- `timeline.json` và `audio/*.wav` là đầu ra của `buildVoice` (`FakeToneProvider`, seed 0) do `generate.sh` gọi; mốc lời ngoài từ đầu beat lấy từ `cueBindings` của bảng phác. Tổng 265 khung (92, 43, 130), đúng số `docs/k0-report.md` đo bằng đường K0; số 270 cũ là số viết tay.
- `generate.sh` dừng với mã khác 0 nếu tổng `frames` của phân đoạn nhiều cảnh lệch timeline.

## Phép thử

`pnpm --filter @okol/contracts test`: 66 ca đạt. Ca đạt cho ba bảng phác và ba đặc tả của fixtures; ca hỏng cho: stage không có tiêu điểm, stage có hai tiêu điểm, vùng, vai, diễn viên, tư thế lạ; diễn viên đặt hai lần trong stage; chữ thiết kế trùng nguyên lời đọc và trùng nguyên phụ đề; bảng phác lệch đặc tả (stage, hệ hình, handoff, phân đoạn); mốc gắn không phân giải được, mơ hồ, lần thứ quá số lần; `frames` thiếu, 0, không nguyên; tổng `frames` lệch timeline; hàm chuyển (một cảnh, nhiều cảnh, thiếu `sceneFrames`, đưa nhầm file 2.0).

## Đường lùi

- Mốc gắn giữ cụm chữ hiện, không dùng chỉ số từ đọc: đổi `tokens` hay `say` làm chỉ số đó lệch mà người viết không thấy. Nếu sau này cần chỉ số, thêm trường ở `board.segment` 1.1.
- Muốn `frames` suy ra từ ranh giới beat thay vì ghi số: đổi thành `endBeat` ở `segment.spec` 3.0 kèm hàm chuyển; chưa làm vì chưa có số đo cho thấy phải ghi số khung là gánh nặng.
