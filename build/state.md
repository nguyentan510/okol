# Trạng thái

Chỉ Orchestrator ghi file này.

- **Mốc hiện tại:** K0 đã qua (HG-K0-2, 30/11/2026) và các gói sửa sau K0 đã gộp. K1 chưa mở. `concurrency` dựng khung mặc định: 4.
- **Gói đang chạy:** không có.
- **Gói đã gộp:** `WP-K0-01` (#2), `WP-K0-N1` (#3), `WP-K0-02` (#4, hợp đồng đóng băng ở v1.0), `WP-K0-05` (#6), `WP-K0-06` (#5, sau một lần trả lại), `WP-K0-03` (#7), `WP-K0-07` (#11), `WP-K0-04` (#9, sau một lần sửa CI treo), `WP-K0-08` (#13, EncodeProfile bFrames 0, ADR 0007), `WP-K0-N2` (#12, sau một lần CI đỏ do cứng concurrency 3), `WP-K0-09` (#15, lát cắt dọc và báo cáo K0, ADR 0009; một lần CI đỏ do file duyệt trùng sai tên), `WP-K0-N4` (#19, CI 6 job song song, khoảng 2 phút, ADR 0012), `WP-K0-N3` (#20, gói webpack chung theo nội dung và `onPhase`, lát cắt lạnh 49–52 s xuống 23 s, ADR 0011); đều Reviewer đạt, CI xanh, 30/11/2026.
- **Việc kế tiếp:** mở K1: lập ước lượng K1 từ `build/ledger.jsonl`, chi tiết hoá gói K1, mở đầu bằng gói tuần tự đưa `sceneFrames` vào `segment.spec` và mã cảnh vào `fixtures/demo`. Chạy `hashes` và `kit-hashes` trên máy local trước video phát hành đầu tiên. Gói tích hợp K1 đo lại `concurrency` với hai cảnh vàng.

## Quyền và cách thực thi

- **Giao thức tác nhân:** `docs/agents.md` (chủ dự án duyệt 30/11/2026). Áp dụng từ gói đầu tiên giao sau `WP-K0-09`. Từ 30/11/2026, phiên Orchestrator chính là phiên "Agent protocol analysis"; phiên Orchestrator cũ đã lưu trữ.
- **Gộp:** chủ dự án cho phép Orchestrator tự gộp pull request của gói việc vào `main` khi Reviewer cho đạt và CI xanh (30/11/2026). Thiếu một trong hai điều kiện thì không gộp.
- **Thực thi song song:** phiên chính là Orchestrator. Builder và Reviewer chạy trong phiên con riêng trên môi trường "okol", mỗi gói một nhánh `wp/k<mốc>-<nn>` và một pull request; Reviewer là phiên con mới cho mỗi pull request. Gói tuần tự có thể chạy trong phiên chính.
- **Model:** Orchestrator dùng Claude Opus 5.5, effort medium; phiên con Builder và Reviewer dùng Claude Sonnet 5.5, effort medium (chủ dự án quyết 30/11/2026; bảng ở `CLAUDE.md`). Các phiên con tạo trước quyết định này chạy Opus 5.5 và được để chạy tới hết gói.
- **Vòng đời phiên con:** tối đa 3 phiên Builder và 1 phiên Reviewer mỗi gói chạy cùng lúc. Lưu trữ (archive) phiên Reviewer ngay khi gói gộp; phiên Builder khi gói gộp và làn của nó không còn gói kế tiếp ngay. Chi phí của mỗi phiên ghi vào `build/ledger.jsonl` lúc lưu trữ. (Chủ dự án đồng ý 30/11/2026.)
- **Máy mục tiêu:** container cloud (4 lõi, 15 GB RAM, không GPU, Docker có nhưng phải tự chạy `dockerd`), theo chọn của chủ dự án; máy local của chủ dự án (4 lõi, 16 GB) là dự phòng. Mỗi lần đo ghi `lscpu` và `free`; hai lần đo lệch đáng kể thì chuyển sang máy local.

## K0: thứ tự giao

1. `WP-K0-01` (đã gộp) rồi `WP-K0-02` (tuần tự). `WP-K0-N1` (gói phát sinh từ review của `WP-K0-01`) chạy song song với `WP-K0-02`.
2. Song song: làn A `WP-K0-03`, `WP-K0-04`; làn B `WP-K0-06`; làn C `WP-K0-05`, `WP-K0-07`.
3. `WP-K0-08` (làn A, sau 03, 04, 05).
4. `WP-K0-09` (tích hợp, máy mục tiêu, sau 06, 07, 08).
5. Điểm chờ người: chủ dự án duyệt `docs/k0-report.md`.

## Quy tắc Orchestrator rút ra

- Mỗi gói đúng một phiên Reviewer mỗi lượt. Trước khi tạo Reviewer, liệt kê phiên có tag của gói để tránh trùng.
- File thêm vào nhánh gói phải đúng mẫu tên (`build/review/<id>[.r<n>].md`); chạy `check:owns` trước khi quyết giữ file lạ.
- Không thu hẹp `owns` của một gói khi nhánh của nó đang mở: `check:owns` đọc `owns` từ `main`, nên nhánh đó sẽ bị báo vi phạm. Chỉ sửa file gói khi gói chưa giao hoặc đã gộp.

## Việc hoãn từ review

- `check:owns` nên bắt buộc hoặc cảnh báo khi thiếu `--base` (review `WP-K0-N1`).
- Bộ quét import của `@okol/store` đọc bằng văn bản; digest Docker mặc định là hash `Dockerfile`, `WP-K0-08` truyền digest thật (review `WP-K0-05`).
- Cách viết mốc `at` do `@okol/voice` tự đặt; gói định nghĩa đặc tả phân đoạn phải khớp (review `WP-K0-06`). Giọng tiếng Việt thật, Whisper: cần kiểm chứng.
- Lint của kit chưa bắt `Math["random"]()`, `globalThis.fetch(...)`, `const f = fetch` (review `WP-K0-03`). `test:determinism` của kit chưa vào CI. Giấy phép GSAP: HG-K0-1.
- Bảng gắn diễn viên với mốc lời chưa có hợp đồng; vào hợp đồng bảng phác ở K1. Ngưỡng `determinism.*`, `motion.*` còn null; ca thử của `@okol/verify` dùng giá trị riêng (review `WP-K0-04`).
- Kết quả dò Claude qua gói subscription (ADR 0008): văn bản, schema, ảnh, web đạt; video, âm thanh không. Đường API chưa chạy thật. Số lần chạm giới hạn chưa có trong hợp đồng `ledger.entry` (review `WP-K0-07`).
- `ROOT_OWNED_DIRS` cài cứng `tools/`; CI chưa chạy trong ảnh Docker; ADR 0001 ghi sai số ca thử (review `WP-K0-01`).

- Segment spec v0 không ghi số khung mỗi cảnh: bộ dựng đòi `sceneFrames` cho phân đoạn nhiều cảnh, và `sceneFrames` chưa vào khoá đệm `clipKey`. Phải đưa vào hợp đồng và vân tay bằng gói tuần tự trước khi dựng phân đoạn thật đầu tiên (review `WP-K0-08`).
- Quy ước `export const Scene` cho file cảnh do `WP-K0-08` đặt; ghi vào `docs/conventions.md` trước khi viết cảnh thật. Digest Docker trong khoá đệm là ảnh nền, chốt ở `WP-K0-09` (review `WP-K0-08`).
- Spike của kit thoát 0 cả khi lệch; lint dựa mẫu chữ, lọt `const g = globalThis; g.fetch()` (review `WP-K0-N2`).

- `docs/k0-report.md` ghi "giảm" ở chuỗi 49,0 → 51,4 → 43,6 s, đúng là tăng rồi giảm (Reviewer thứ hai, `WP-K0-09`).

- Hash gói webpack không nằm trong `clipCacheKey`; Orchestrator chấp nhận vì kit, Remotion và mã cảnh đã nằm trong vân tay phân đoạn. `resume` chưa có ca ngắt giữa lúc gói (review `WP-K0-N3`).

## Ước lượng

Chưa có. Thời gian thực của từng gói K0 được ghi vào `build/ledger.jsonl`; Orchestrator lập ước lượng cho K1 trở đi sau khi K0 xong.
