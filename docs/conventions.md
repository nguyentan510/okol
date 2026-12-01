# Chuẩn ngữ và quy tắc đặt tên

File này quy định cách viết tài liệu và cách đặt tên mọi thứ trong repo okol. Thuật ngữ nằm ở `docs/glossary.md`. Hai file này được đọc trước `WP-K0-01`; từ `WP-K0-02`, lint kiểm các quy tắc máy kiểm được (đánh dấu **[lint]**).

## 1. Chuẩn ngữ

### 1.1 Ngôn ngữ theo nơi viết

| Nơi | Ngôn ngữ |
| --- | --- |
| Tài liệu trong `docs/`, ghi chú bàn giao, báo cáo Reviewer, `build/human.md`, `build/state.md` | Tiếng Việt |
| Prompt của vai sản phẩm | Tiếng Việt, vì sản phẩm là lời tiếng Việt |
| Mã, tên file, tên thư mục, định danh, khoá JSON và YAML, giá trị enum | Tiếng Anh |
| Định danh nội dung (tư thế, motif, tài sản, slug dự án) | Tiếng Việt không dấu, kebab-case |
| Chú thích trong mã | Tiếng Việt; chỉ viết khi nêu lý do mà mã không tự nói được |
| Thông điệp commit, tên nhánh, tiêu đề pull request | Tiếng Anh |
| Thông báo lỗi của CLI và của lệnh kiểm | Tiếng Việt, kèm mã lỗi tiếng Anh |

### 1.2 Thuật ngữ

1. Mỗi khái niệm một tên, lấy từ `docs/glossary.md`. Không đổi từ cho đỡ lặp.
2. Lần đầu một thuật ngữ xuất hiện trong một tài liệu, viết tên chuẩn; nếu cần, kèm định danh mã trong ngoặc: "mốc lời (`cue`)".
3. Thuật ngữ mới phải được thêm vào `docs/glossary.md` trong cùng gói việc sinh ra nó.
4. Không dùng nhãn nội bộ của bản thảo: L1, L2, L3, M0–M4, E1–E10, H1–H7, P1–P11, T1–T8. Viết tên của thứ được nói tới.

### 1.3 Mức ràng buộc

| Từ | Nghĩa |
| --- | --- |
| **phải**, **không được** | Bắt buộc. Vi phạm thì gói việc bị trả lại |
| **nên**, **không nên** | Mặc định. Làm khác thì nêu lý do trong ghi chú bàn giao |
| **có thể** | Tuỳ chọn |
| **cần kiểm chứng** | Nhận định chưa được thử. Phải có một phép thử và một ADR trước khi dựa vào nó |
| **mốc đề xuất** | Con số chưa đo; giá trị thật nằm trong file ngưỡng sau khi đo |

### 1.4 Số, đơn vị, ngày giờ

- Trong văn xuôi: dấu phẩy thập phân, dấu chấm phân nhóm nghìn ("0,99", "18.000 khung"). Trong mã và dữ liệu: dấu chấm thập phân, không phân nhóm.
- Thời gian trong dữ liệu luôn là **số khung nguyên** ở 30 khung/giây. Không lưu giây hay mili giây trong tạo tác. **[lint]**
- Âm thanh: 48 kHz; một khung bằng 1.600 mẫu.
- Đơn vị viết đủ: "khung/giây", "khung", "mẫu", "LUFS", "dBTP", "GB". Không viết "fps", "f" trong văn xuôi.
- Ngày trong văn xuôi: `30/11/2026`. Ngày trong dữ liệu và tên file: ISO `2026-11-30`. Giờ trong dữ liệu: ISO 8601 có múi giờ.
- Khoảng: dùng gạch nối ngắn "20–60 giây".

### 1.5 Cách viết

- Câu đầu của mỗi tài liệu và mỗi mục nêu luôn kết luận.
- Câu ngắn, mỗi câu một ý. Dùng bảng cho thứ có nhiều thuộc tính, danh sách đánh số cho trình tự.
- Tên file, lệnh, khoá, giá trị enum đặt trong dấu mã: `timeline.json`, `okol check`.
- Không dùng "v.v.", "hợp lý", "phù hợp", "tối ưu" khi chưa nêu tiêu chí.
- Ghi chú bàn giao có đúng năm mục: Đã làm, Quyết định đã chọn, Chưa chắc, Số đo, Cách kiểm lại.
- Báo cáo của Reviewer có đúng tám mục: `verdict`, `verify_rerun`, `ci`, `done_check`, `scope_check`, `blocking`, `non_blocking`, `unchecked`.
- Định dạng đầy đủ của hai loại trên, phiếu giao việc và báo cáo về Orchestrator nằm ở `docs/agents.md`. Bàn giao và báo cáo đã gộp trước 30/11/2026 giữ định dạng cũ.

## 2. Định danh nội dung

Mọi định danh nội dung viết thường, không dấu, không khoảng trắng. **[lint]**

| Thứ | Mẫu | Ví dụ | Ghi chú |
| --- | --- | --- | --- |
| Dự án video | `v<N>` | `v1` | Thư mục `projects/v1/`; tên hiển thị nằm trong `brief.json` |
| Chương | `c<N>` | `c2` | Đánh số từ 1 |
| Beat | `c<N>.b<NN>` | `c2.b07` | Hai chữ số; không đánh số lại khi chèn, dùng số kế tiếp chưa dùng |
| Nhóm giọng | `c<N>.g<NN>` | `c2.g03` | |
| Take | `<nhóm giọng>.t<NN>` | `c2.g03.t01` | Một take mỗi câu |
| Phân đoạn | `c<N>.s<NN>` | `c2.s02` | |
| Cảnh | `<phân đoạn>.sc<N>` | `c2.s02.sc1` | Không dùng hậu tố `k`: chữ K dành cho mốc dự án |
| Diễn viên | kebab-case, duy nhất trong phân đoạn | `ly-ca-phe` | |
| Tư thế | kebab-case | `ly-giua-khung` | Định nghĩa trong bảng phác |
| Motif | kebab-case | `ly-ca-phe` | Khai trong bible |
| Vùng | tên tiếng Anh trong tập đóng của kit | `top-left`, `top`, `top-right`, `left`, `center`, `right`, `bottom-left`, `bottom`, `bottom-right`, `full`, `caption` | Mười một vùng, xuất ở `ZONES` của `@okol/kit` (nguồn chuẩn; `ZoneSchema` của `@okol/contracts` là bản sao, `board.test.ts` so hai danh sách); lý do ở `docs/adr/0005-*` |
| Dữ kiện | `f<NNN>` | `f012` | Không dùng tiền tố `k` |
| Nguồn | `src<NN>` | `src04` | |
| Tài sản | `art/<slug>.svg` | `art/ly-ca-phe.svg` | Bộ phận trong SVG có `id` kebab-case |
| Phiếu lời gọi | `<dự án>:<hợp đồng>:<phạm vi>:<lần>` | `v1:research.chapter:c2:1` | |
| Lần chạy | `run-<ISO ngày>-<4 ký tự>` | `run-2026-12-03-a7f2` | |

Định danh đã cấp không bao giờ được dùng lại cho thứ khác, kể cả khi thứ cũ bị xoá.

## 3. Tập đóng (giá trị enum)

Giá trị enum viết tiếng Anh, kebab-case. **[lint]** Tên tiếng Việt chỉ dùng trong văn xuôi.

| Trường | Giá trị | Tên trong văn xuôi |
| --- | --- | --- |
| `intent` | `intro`, `process`, `compare`, `data`, `emphasis` | giới thiệu, quá trình, so sánh, số liệu, nhấn mạnh |
| `energy` | `1`…`5` | năng lượng 1 tới 5 |
| `scene.kind` | `code`, `graph`, `template` | cảnh bằng mã, cảnh ngữ pháp, cảnh mẫu |
| `determinism` | `exact`, `relaxed` | tất định chặt, tất định nới |
| `route` | `subscription`, `api` | đường subscription, đường API |
| `status` (phong bì) | `ok`, `invalid`, `truncated`, `refused`, `quota`, `error` | |
| `capability` | `text`, `schema`, `image`, `video`, `audio`, `web` | |
| `verdict` (dữ kiện) | `supported`, `partly`, `unsupported`, `unverified` | |
| `data-box` | `text`, `art`, `decor` | chữ, hình, trang trí |
| `zone` (bảng phác) | `top-left`, `top`, `top-right`, `left`, `center`, `right`, `bottom-left`, `bottom`, `bottom-right`, `full`, `caption` | mười một vùng; trùng `ZONES` của `@okol/kit`, `ZoneSchema` ở `@okol/contracts` là bản sao |
| `role` (stage của bảng phác) | `focus`, `normal`, `dim` | tiêu điểm, bình thường, lùi xuống; `StageRoleSchema`. Mỗi stage đúng một `focus` |
| Động từ (dự kiến, chốt ở K3) | `enter`, `exit`, `emphasize`, `connect`, `travel`, `count`, `morph`, `push-in` | vào, ra, nhấn, nối, chạy theo đường, đếm, biến hình, máy quay đẩy vào |
| `lane` (gói việc) | `A`, `B`, `C`, `sequential`, `integration` | làn A, B, C; gói tuần tự; gói tích hợp |
| Trạng thái gói việc (`status`) | `pending`, `assigned`, `built`, `in-review`, `returned`, `integrated`, `merged`, `blocked`, `needs-decision` | chờ, đã giao, đã làm xong, đang duyệt, bị trả lại, đã tích hợp vào nhánh đợt, đã gộp vào `main`, bị chặn, cần quyết định. File gói gộp trước bản lite còn `submitted`, `passed` |
| Trạng thái trong báo cáo của Builder | `built`, `blocked`, `needs-decision` | |
| Loại gói việc (`type`) | `A`, `B` | A: bắt buộc Reviewer; B: Orchestrator đọc diff (`docs/agents.md`, mục 3) |
| Kết luận của Reviewer | `pass`, `returned` | đạt, trả lại |
| Trạng thái CI trong báo cáo | `green`, `red`, `pending`, `unchecked` | |
| Trạng thái việc trong hàng đợi | `pending`, `running`, `done`, `failed` | |
| Kết quả so cặp | `win`, `tie`, `loss` | thắng, hoà, thua |

Thêm một giá trị vào tập đóng là thay đổi hợp đồng: chỉ qua gói tuần tự.

## 4. Hợp đồng

- Tên hợp đồng: `<miền>.<thứ>`, viết thường, dấu chấm. **[lint]** Ví dụ: `script.beat`, `segment.spec`, `board.segment`, `timeline`, `encode.profile`, `envelope.request`, `envelope.response`, `ledger.entry`, `thresholds`, `bible`, `scene.graph`, `review.segment`, `producer.decision`.
- Phiên bản: `<chính>.<phụ>`. Tăng số chính khi một file cũ không còn hợp lệ; khi đó phải kèm hàm chuyển file cũ.
- Trong mã: schema Zod tên `<PascalCase>Schema`, kiểu suy ra tên `<PascalCase>`: `SegmentSpecSchema`, `SegmentSpec`.
- Khoá JSON: camelCase. **[lint]** Không khoá động: mọi tập hợp là mảng. Phần tử phải có `id` khi được tạo tác khác hoặc vân tay tham chiếu tới (beat, phân đoạn, cảnh, dữ kiện, take); danh sách giá trị có thứ tự chỉ dùng bên trong một phần tử (ví dụ `tokens`, `cues` của một beat) được phép không có `id` và được xác định bằng vị trí.
- Trường tuỳ chọn viết thành kiểu cho phép `null` và vẫn nằm trong `required`.
- Trường vân tay không bao giờ nằm trong tạo tác do tác nhân viết.

## 5. File và thư mục

### 5.1 Trong một dự án video

| Đường dẫn | Nội dung |
| --- | --- |
| `projects/<id>/brief.json` | Ý định, người xem, thời lượng nhắm tới, tên hiển thị |
| `projects/<id>/script.json` | Chương, beat, dữ kiện |
| `projects/<id>/sources/<src>.json` | Bản chụp nội dung nguồn và hash |
| `projects/<id>/bible.json` | Bible |
| `projects/<id>/board/<phân đoạn>.json` | Bảng phác |
| `projects/<id>/segments/<phân đoạn>.json` | Đặc tả phân đoạn (`segment.spec`) |
| `projects/<id>/audio/<take>.wav` | Take giọng |
| `projects/<id>/timeline.json` | Mốc lời theo khung |
| `projects/<id>/art/<slug>.svg` | Minh hoạ |
| `projects/<id>/scenes/<phân đoạn>/<cảnh>.tsx` | Cảnh bằng mã, ví dụ `scenes/c2.s02/sc1.tsx` |
| `projects/<id>/scenes/<phân đoạn>/<cảnh>.graph.json` | Cảnh ngữ pháp (từ K3) |
| `projects/<id>/music/<tên>.wav` | Nhạc và stem |
| `projects/<id>/review/<phân đoạn>.json` | Nghiệm thu phân đoạn |
| `projects/<id>/project.lock.json` | File khoá; chỉ mã ghi |
| `projects/<id>/out/` | Video, phụ đề, báo cáo cổng; không lưu git |
| `.cache/` | Bộ nhớ đệm clip và take; không lưu git |

### 5.2 Mã

| Thứ | Quy tắc | Ví dụ |
| --- | --- | --- |
| Package | `packages/<tên>`, tên npm `@okol/<tên>` | `@okol/store` |
| File TypeScript | kebab-case | `segment-fingerprint.ts` |
| Component React | PascalCase, một component mỗi file | `Stage.tsx`, `Caption.tsx` |
| Hook | camelCase, tiền tố `use` | `useCue.ts` |
| File thử | cạnh file được thử, hậu tố `.test.ts` | `segment-fingerprint.test.ts` |
| Kiểu, interface, schema | PascalCase | `EncodeProfile` |
| Hàm, biến | camelCase | `resolveCue` |
| Hằng số | UPPER_SNAKE_CASE | `FPS`, `SAMPLES_PER_FRAME` |
| Mã lỗi | UPPER_SNAKE_CASE, tiền tố theo package | `STORE_STALE_INPUT`, `RENDER_PROFILE_MISMATCH` |
| Python | snake_case cho file, hàm, biến | `voice_take.py` |
| Biến môi trường | `OKOL_` + UPPER_SNAKE_CASE | `OKOL_PROVIDER_ROUTE` |
| Lệnh CLI | `okol <động từ>`, một từ viết thường | `okol run`, `okol check`, `okol doctor` |
| Cờ CLI | kebab-case đầy đủ | `--project v1`, `--segment c2.s02` |
| Prompt của vai | `packages/agents/prompts/<vai>.<hợp đồng>.md` | `director.bible.md` |
| Thuộc tính đo hộp | `data-box` và `data-actor` | `data-box="art" data-actor="ly-ca-phe"` |

Mã cảnh chỉ import từ `@okol/kit`, `react` và `remotion`. **[lint]**

Mỗi file cảnh bằng mã (`scenes/<phân đoạn>/sc<N>.tsx`) export đúng một thành phần `export const Scene: FC` không props. Bộ dựng nhận nó qua mô-đun ảo `okol-scenes` và gắn cảnh đang hoạt động trực tiếp, không qua `<Sequence>`, để `useCue` tính mốc lời từ đầu phân đoạn. Lý do ở `docs/adr/0013-*`.

### 5.3 Đội xây dựng

| Thứ | Mẫu | Ví dụ |
| --- | --- | --- |
| Gói việc | `WP-K<mốc>-<NN>` | `WP-K0-05` |
| Gói phát sinh trong mốc | `WP-K<mốc>-N<N>` | `WP-K2-N1` |
| File gói việc | `build/packages/<id>.yaml` | `build/packages/WP-K0-05.yaml` |
| Đợt | `K<mốc>-d<n>` | `K1-d1` |
| Nhánh đợt (nhánh duy nhất được đẩy) | `dot/k<mốc>-d<n>` | `dot/k1-d1` |
| Nhánh sao lưu đợt (chỉ khi chủ dự án bật) | `wip/k<mốc>-d<n>` | `wip/k1-d1` |
| Nhánh gói (chỉ trên máy) | `wp/k<mốc>-<nn>` | `wp/k0-05` |
| Ghi chú bàn giao | `build/handoff/<id>.md` | `build/handoff/WP-K0-05.md` |
| Mẫu file gói việc | `build/packages/_template.yaml` | |
| Báo cáo Reviewer | `build/review/<id>.md` cho lượt duyệt 1; lượt n ≥ 2 thêm `.r<n>` | `build/review/WP-K0-05.r2.md` |
| Tác nhân con | `okol/<role>/<id>[/r<n>]` | `okol/reviewer/WP-K0-N2/r2` |
| Phiên Orchestrator | `okol/orchestrator/<mã đợt>` | `okol/orchestrator/K1-d1` |
| Nhật ký | `build/log/<ISO ngày>.md` | `build/log/2026-12-03.md` |
| File trạng thái và tài liệu | kebab-case chữ thường; ngoại lệ: `README.md`, `CLAUDE.md` (tên do Claude Code đọc), `Dockerfile`, giấy phép font `OFL.txt`, component React và file đặt tên theo định danh viết hoa (`WP-K0-05.yaml`) | `build/state.md`, `docs/glossary.md` |
| ADR | `docs/adr/<NNNN>-<slug>.md`; số do Orchestrator cấp trong trường `adr` của gói việc | `docs/adr/0001-concat-b-frames.md` |
| Báo cáo mốc | `docs/k<mốc>-report.md` | `docs/k0-report.md` |
| Điểm chờ người | `HG-K<mốc>-<N>`; riêng đầu vào ban đầu là `HG-0` | `HG-K1-3` |
| Nhánh không thuộc gói việc | `docs/<slug>`, `fix/<slug>` | `docs/glossary-naming` |

### 5.4 Commit và pull request

- Thông điệp commit: `<id gói việc>: <câu mệnh lệnh tiếng Anh>`, ví dụ `WP-K0-05: add segment fingerprint and stale matrix`. Commit ngoài gói việc dùng tiền tố `docs:`, `build:` hoặc `fix:`.
- Một pull request cho một đợt; tiêu đề `K<mốc>-d<n>: <tóm tắt>`. Pull request gói việc chỉ có ở các gói gộp trước bản lite.
- Không commit `out/`, `.cache/`, `providers.json`, khoá hay token.

## 6. Việc cần làm theo sau

- `docs/design.md` đã được sửa cho khớp các mẫu ở mục 2 và 3 (giá trị `intent`, mã cảnh `sc1`, mã dữ kiện `f012`).
- `docs/plan.md` viết "nhánh `wp/<id>`"; mẫu chính xác là ở mục 5.3.
- `WP-K0-02` hiện thực các kiểm tra **[lint]** cho hợp đồng; `WP-K0-03` hiện thực lint import của mã cảnh.
