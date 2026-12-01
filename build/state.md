# Trạng thái

Chỉ Orchestrator ghi file này.

- **Mốc hiện tại:** K1 (Đoạn chuẩn), mở ngày 30/11/2026 theo chủ dự án. K0 đã qua (HG-K0-2). `concurrency` dựng khung mặc định: 4.
- **Gói đang chạy:** không có. Đã gộp K1: N1–N7, 01–06. Đợt `K1-d1` (`WP-K1-07`, `WP-K1-N9`, `WP-K1-N8`) gộp qua pull request của đợt.
- **Gói đã gộp:** `WP-K0-01` (#2), `WP-K0-N1` (#3), `WP-K0-02` (#4, hợp đồng đóng băng ở v1.0), `WP-K0-05` (#6), `WP-K0-06` (#5, sau một lần trả lại), `WP-K0-03` (#7), `WP-K0-07` (#11), `WP-K0-04` (#9, sau một lần sửa CI treo), `WP-K0-08` (#13, EncodeProfile bFrames 0, ADR 0007), `WP-K0-N2` (#12, sau một lần CI đỏ do cứng concurrency 3), `WP-K0-09` (#15, lát cắt dọc và báo cáo K0, ADR 0009; một lần CI đỏ do file duyệt trùng sai tên), `WP-K0-N4` (#19, CI 6 job song song, khoảng 2 phút, ADR 0012), `WP-K0-N3` (#20, gói webpack chung theo nội dung và `onPhase`, lát cắt lạnh 49–52 s xuống 23 s, ADR 0011); đều Reviewer đạt, CI xanh, 30/11/2026.
- **Việc kế tiếp:** HG-K1-3 so cặp đoạn chuẩn (chủ dự án). `WP-K1-08` dời sang đầu K4. `concurrency` mặc định giữ 4 theo ADR 0022 (8,28 / 16,21 / 23,00 / 29,17 khung/giây ở mức 1–4). Báo cáo tiến độ: `build/report/2026-11-30.md`.

## Quyết định đang mở

| Mã | Câu hỏi | Đề xuất | Hậu quả nếu chưa trả lời |
| --- | --- | --- | --- |
| D-K1-3 | Xoá 10 nhánh cũ trên GitHub: chủ dự án tự chạy lệnh (Orchestrator đã gửi lệnh, kiểm cả 10 nhánh trùng head pull request đã gộp) | - | Không ảnh hưởng việc làm |

## Bộ lỗi giữ kín

- `WP-K1-08` dời sang đầu K4 (chủ dự án duyệt 01/12/2026): không nằm trên đường găng K1, chỉ dùng từ K4. Khi làm: một phiên cloud riêng cài lỗi vào repo private `nguyentan510/okol-faults-holdout` (đã tạo, đang trống); repo không bao giờ được clone lên máy của Orchestrator.

## Quyền và cách thực thi

- **Giao thức tác nhân:** `docs/agents.md` bản lite (chủ dự án quyết 01/12/2026), áp dụng từ đợt `K1-d1`. Bản lite thay giao thức 30/11/2026 và bản đề xuất v2 (chưa từng gộp). Phiên Orchestrator đặt tên `okol/orchestrator/<mã đợt>`.
- **Gộp:** chủ dự án cho phép Orchestrator tự gộp pull request của đợt vào `main` khi lệnh kiểm đợt đạt trên máy và CI xanh (30/11/2026, áp cho đợt từ 01/12/2026). Gói chỉ được tích hợp vào nhánh đợt khi lệnh kiểm gói đạt, và Reviewer đạt với gói loại A.
- **Thực thi:** Builder và Reviewer là tác nhân con trong cùng máy với Orchestrator, mỗi gói một worktree và một nhánh `wp/*` chỉ trên máy. Chỉ nhánh đợt `dot/k<mốc>-d<n>` được đẩy lên GitHub, một pull request mỗi đợt.
- **Model:** Orchestrator dùng Claude Opus 5.5, effort medium; tác nhân con Builder và Reviewer dùng Claude Sonnet 5.5, effort medium (chủ dự án quyết 30/11/2026; bảng ở `CLAUDE.md`).
- **Giới hạn đồng thời:** tối đa 2 Builder chạy cùng lúc (chủ dự án quyết 30/11/2026). Lệnh kiểm đợt và phép đo hiệu năng chạy khi không Builder nào chạy.
- **Sao lưu giữa đợt:** bật (chủ dự án duyệt D-K1-1 ngày 01/12/2026). Orchestrator đẩy nhánh `wip/k<mốc>-d<n>` sau mỗi lần tích hợp, không mở pull request; xoá khi đợt gộp.
- **Máy mục tiêu:** container cloud (4 lõi, 15 GB RAM, không GPU, Docker có nhưng phải tự chạy `dockerd`), theo chọn của chủ dự án; máy local của chủ dự án (4 lõi, 16 GB) là dự phòng. Mỗi lần đo ghi `lscpu` và `free`; hai lần đo lệch đáng kể thì chuyển sang máy local.

## K1: thứ tự giao

1. Đợt 1, song song: `WP-K1-N1` (hợp đồng `board.segment`, `sceneFrames`, fixtures), `WP-K1-N3` (lint kit), `WP-K1-N4` (thử VieNeu-TTS và Whisper).
2. Sau N1: `WP-K1-N2` (nối `sceneFrames` vào vân tay và bộ dựng, làn A), `WP-K1-01` (bảng chấm và số đo, làn A), `WP-K1-02` (lời và bảng phác, làn B).
3. HG-K1-1 duyệt lời và bảng phác; trong lúc chờ: `WP-K1-06` (hai cảnh vàng, sau 01 và N3).
4. Sau HG-K1-1 và N4 (cùng xác nhận giấy phép giọng): `WP-K1-03` (giọng), `WP-K1-04` (minh hoạ).
5. HG-K1-2 nghe giọng; trong lúc chờ: 04.
6. `WP-K1-05` (đoạn chuẩn bằng mã, sau 01, 03, 04, N2, N3, HG-K1-2), kèm đo lại `concurrency` với hai cảnh vàng nếu gói không quá lớn.
7. `WP-K1-07` (bộ lỗi phát triển), `WP-K1-08` (bộ lỗi giữ kín, trong repo private riêng chỉ Reviewer được thêm).
8. HG-K1-3 so cặp đoạn chuẩn, tối đa 3 vòng.

## K0: thứ tự giao

1. `WP-K0-01` (đã gộp) rồi `WP-K0-02` (tuần tự). `WP-K0-N1` (gói phát sinh từ review của `WP-K0-01`) chạy song song với `WP-K0-02`.
2. Song song: làn A `WP-K0-03`, `WP-K0-04`; làn B `WP-K0-06`; làn C `WP-K0-05`, `WP-K0-07`.
3. `WP-K0-08` (làn A, sau 03, 04, 05).
4. `WP-K0-09` (tích hợp, máy mục tiêu, sau 06, 07, 08).
5. Điểm chờ người: chủ dự án duyệt `docs/k0-report.md`.

## Quy tắc Orchestrator rút ra

- Mỗi gói đúng một Reviewer mỗi lượt.
- File thêm vào nhánh gói phải đúng mẫu tên (`build/review/<id>[.r<n>].md`); chạy `check:owns` trước khi quyết giữ file lạ.
- Không thu hẹp `owns` của một gói khi nhánh của nó đang mở: `check:owns` đọc `owns` từ nhánh đợt, nên nhánh gói sẽ bị báo vi phạm. Chỉ mở rộng theo ngoại lệ ở `docs/agents.md` mục 4.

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

- ADR 0005 mục Lint và ADR 0010 hàng spike lỗi thời; lint kit còn lọt tham số hàm, `Math[k]`, `Reflect.get`, `eval`, tách lồng nhau; bí danh theo tên cả file có thể bắt thừa (review `WP-K1-N3`). Spike thoát 1 khi lệch, kể cả cảnh nhoè.
- Voice: chưa có file khoá môi trường Python, chưa ghim revision model VieNeu-TTS; chuyển `VOICE_PROVIDER_FAILED` vào `src/errors.ts` ở `WP-K1-03` (review `WP-K1-N4`).
- Repo chưa có lệnh kiểm cả dự án (`project-check`); `WP-K1-02` kiểm bằng script tạm. Làm ở `WP-K1-N5`.
- Ngưỡng so le, đường cong, chữ chưa có khoá trong `okol.thresholds.json`; thêm khoá là đổi hợp đồng `thresholds` (gói tuần tự). Bảng phác `fixtures/demo` c1.s01 lệch mã cảnh (`ly-ca-phe` gắn mốc đầu beat nhưng chỉ vẽ ở cảnh 2), dòng Khớp lời bắt được (review `WP-K1-01`).
- Bảng phác không khai bộ phận của diễn viên; `WP-K1-04` khai ở `packages/verify/art/parts.v1.json`. Đưa bộ phận vào hợp đồng `board.segment` ở gói hợp đồng sau (review `WP-K1-04`).
- Voice: khoá Python chưa có hash; `packages/voice/providers/vieneu/__pycache__/` chưa được `.gitignore` chặn; 12/21 mốc lời là xấp xỉ, độ lệch chưa đo; khoảng nghỉ giữa câu chưa quyết (review `WP-K1-03`).
- `goldens/` chưa nằm trong `pnpm typecheck` (handoff `WP-K1-06`). Liên tục `fixtures/demo` c1.s01 vẫn 0/1 (handoff `WP-K1-N5`).
- Hash gói webpack không nằm trong `clipCacheKey`; Orchestrator chấp nhận vì kit, Remotion và mã cảnh đã nằm trong vân tay phân đoạn. `resume` chưa có ca ngắt giữa lúc gói (review `WP-K0-N3`).

- Dòng `curve` còn điểm mù: vật hiện ra trượt nhỏ (khoảng 24 điểm ảnh) hoặc chỉ mờ dần không bị bắt, vì `boxes.jsonl` làm tròn độ mờ hai chữ số và tốc độ nhân độ mờ với 100. Sửa tận gốc đụng `packages/verify/src` và các `boxes.jsonl` đã lưu; hoãn sang đầu K2, gói loại A tuần tự, kèm lỗi 10 (review `WP-K1-N9`). Dòng 4 của `docs/rubric.md` và tiêu đề ADR 0021 còn chữ "tám lỗi": sửa ở lần chạm kế tiếp.

## Ước lượng

K1 (lập 30/11/2026, từ `build/ledger.jsonl` và thời gian gộp K0; mọi số là ước lượng):

- Cơ sở K0: 13 gói gộp trong khoảng 06:00–09:50 UTC, tối đa 3 làn song song; Builder cộng Reviewer 0,3–5 USD mỗi gói, trung bình khoảng 2,3 USD; từ giao tới gộp 15–40 phút (đo ở `WP-K0-09`, `WP-K0-N3`, `WP-K0-N4`).
- K1: 12 gói, thời gian máy 5–7 giờ, 30–45 USD cho Builder và Reviewer, chưa tính Orchestrator và vòng sửa sau HG-K1-3. Gói lớn nhất: `WP-K1-05`, 90–180 phút, 5–10 USD.
- Đường găng: N1 → 02 → HG-K1-1 → 03 → HG-K1-2 → 05 → 07 → HG-K1-3. Thời gian thực phụ thuộc chủ yếu vào ba điểm chờ người (cam kết 48 giờ mỗi điểm).
