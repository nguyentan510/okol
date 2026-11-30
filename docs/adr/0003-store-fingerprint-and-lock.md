# 0003. Vân tay phân đoạn, khoá bộ nhớ đệm và file khoá trong `@okol/store`

Số 0003 là số kế tiếp chưa dùng khi viết; Orchestrator đổi nếu trùng khi gộp.

## Bối cảnh

`docs/design.md` (mục "Vân tay phân đoạn") liệt kê sáu thành phần của vân tay và nói khoá bộ nhớ đệm của clip là vân tay cộng `EncodeProfile` cộng digest ảnh Docker. Hợp đồng `lock` v1.0 chỉ có `path`, `contract`, `fingerprint` cho mỗi tạo tác và không có chỗ ghi thành phần. Gói `WP-K0-05` phải biến hai điều đó thành mã và chứng minh bằng phép thử rằng đổi từng loại đầu vào chỉ làm cũ đúng các phân đoạn phụ thuộc vào nó.

## Phép thử đã chạy và kết quả

`pnpm --filter @okol/store test:stale-matrix` đổi lần lượt từng loại đầu vào trên bản sao của `fixtures/demo` rồi so tập phân đoạn cũ và tập tạo tác cũ với kỳ vọng. Cả 16 hàng đạt:

| Đổi | Phân đoạn cũ |
| --- | --- |
| lời beat `c2.b02` (giữa phân đoạn, take dài thêm) | `c2.s01` |
| lời beat `c1.b02` (phân đoạn có phân đoạn sau, take dài thêm) | `c1.s01` |
| chữ beat `c1.b01`, thời lượng giữ nguyên | `c1.s01` |
| tài sản dùng chung `art/ly-ca-phe.svg` | `c1.s01`, `c1.s02`, `c2.s01` |
| tài sản riêng `art/hat.svg` | `c2.s01` |
| mã cảnh dùng chung `scenes/shared/theme.tsx` | `c1.s01`, `c2.s01` |
| mã kéo vào gián tiếp `scenes/shared/deep.ts` | `c1.s01` |
| mã chỉ một phân đoạn dùng `scenes/c2.s01/local.ts` | `c2.s01` |
| mã không ai import `scenes/unused.tsx` | không phân đoạn nào |
| props cảnh mẫu của `c1.s02` | `c1.s02` |
| tư thế handoff `c1.s02`→`c2.s01`, đổi ở cả hai đặc tả | `c1.s02`, `c2.s01` |
| tư thế handoff chỉ đổi ở `c2.s01` | `c1.s02`, `c2.s01` |
| phiên bản `EncodeProfile` | cả ba |
| digest ảnh Docker | cả ba |
| token bible của `c2.s01` | `c2.s01` |
| digest gói ngoài `@okol/kit` | `c1.s01` (phân đoạn duy nhất import kit) |

`crash.test.ts` giết (SIGKILL) tiến trình con ở sáu điểm của một lần ghi, mỗi điểm với đích chưa có và đích đã có bản cũ, cộng sáu thời điểm trong một vòng ghi liên tục. Đích luôn là bản cũ nguyên vẹn, bản mới đầy đủ hoặc chưa có; không có trạng thái giữa.

## Quyết định

1. **Dạng chuẩn hoá**: khoá sắp theo điểm mã, chuỗi và khoá về NFC, thụt hai dấu cách, kết thúc bằng một `\n`. Hai khoá trùng nhau sau NFC bị từ chối. Hash vân tay là SHA-256 của dạng này.
2. **Ghi nguyên tử**: file tạm cùng thư mục (`.<tên>.okol-tmp-<pid>-<ngẫu nhiên>`), `fsync`, đổi tên, `fsync` thư mục. File tạm bị bỏ lại không nằm ở đường dẫn đích; `removeStaleTempFiles` dọn chúng.
3. **Sáu thành phần**, mỗi thành phần một hash riêng, vân tay là hash của sáu hash cộng `FINGERPRINT_VERSION`:
   1. đặc tả phân đoạn cộng lời hiện, lời đọc, bảng `tokens` và chữ thiết kế của các beat thuộc phân đoạn (phần "đã phân giải" từ kịch bản);
   2. tài sản: đường dẫn và hash byte thô của từng file;
   3. thời lượng phân đoạn, các take (`startFrame` trong phân đoạn, thời lượng, số mẫu) và mốc lời, tất cả tính từ đầu phân đoạn. `startFrame` của phân đoạn trong phim không vào vân tay; nhờ vậy sửa một beat không làm cũ phân đoạn sau;
   4. bao đóng import: mọi file mà các `entry` của phân đoạn kéo vào qua import tĩnh, re-export, `import()` và `require()` tương đối (đường dẫn và hash byte thô), cộng tên gói ngoài và digest của chúng nếu người gọi cung cấp;
   5. token bible đã phân giải, sắp theo `id`; chưa có token thì là tập rỗng kèm ghi chú cố định "v0: chưa có bible; tập token rỗng";
   6. tư thế handoff: phía của phân đoạn và phía phân đoạn kề khai (`handoffOut` của phân đoạn trước, `handoffIn` của phân đoạn sau).
4. **Khoá bộ nhớ đệm clip** = hash của vân tay phân đoạn, `EncodeProfile` (`id`, `profileVersion` và hash cả nội dung hồ sơ) và digest Docker. Đưa cả nội dung hồ sơ vào để một lần sửa `crf` mà quên tăng phiên bản vẫn làm cũ clip.
5. **Digest Docker** mặc định là hash toàn bộ `Dockerfile` ở gốc repo (`dockerCacheDigest`), không chỉ digest sau `FROM`, vì đổi phiên bản Node hay gói hệ thống cũng đổi môi trường dựng mà digest ảnh nền giữ nguyên. Người gọi có thể truyền digest ảnh đã dựng thay thế.
6. **File khoá**: hợp đồng `lock` không đổi. Tạo tác dữ liệu ghi hash byte thô (khớp `fixtures/demo/project.lock.json`). Clip của phân đoạn ghi ở đường dẫn `clips/<phân đoạn>.mp4` với vân tay là khoá bộ nhớ đệm, nên đổi hồ sơ dựng hay ảnh Docker làm cũ mọi clip mà không cần chỗ ghi mới trong hợp đồng.
7. **Tập cũ** (`computeStale`) so vân tay hiện tại với file khoá và trả `changed`, `missing`, `unreadable` (import không giải được) hoặc `removed`; `unlocked` là tạo tác dự án có mà file khoá chưa có. Phần chênh của cổng (`gateDelta`) là tạo tác đã duyệt mà vân tay hiện tại khác vân tay đã duyệt.

## Đường lùi

Đổi cách tính vân tay thì tăng `FINGERPRINT_VERSION`; mọi clip cũ một lần, bộ nhớ đệm xoá được. Nếu thành phần 1 nên chỉ gồm đặc tả (không kèm kịch bản), bỏ trường `beats` khỏi `specPart` trong `fingerprint.ts` và sửa ba hàng ma trận về chữ beat.
