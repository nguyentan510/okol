# Điểm chờ người

Orchestrator soạn; chủ dự án trả lời bằng cách đánh dấu hoặc viết ngay dưới mỗi mục.

## Điểm chờ 0: đầu vào trước khi bắt đầu

Chặn: mọi gói việc. Không gói nào được giao trước khi đủ sáu mục đầu.

- [x] **Máy mục tiêu.** Linux, 4 lõi, 16 GB, ít nhất 50 GB đĩa trống. Có GPU không: không có GPU. Chủ dự án chọn chạy trên container cloud (30/11/2026); cấu hình đo được: Linux, 4 lõi Intel Xeon 2,1 GHz, 15 GB RAM, khoảng 60 GB đĩa trống, không GPU, có Docker 29.9.3 (daemon phải tự khởi động bằng `dockerd`). Máy dự phòng: máy local của chủ dự án, Linux, 4 lõi, 16 GB RAM, 500 GB đĩa.
  - *Ghi chú của phiên hỗ trợ, Orchestrator cần cân nhắc:* RAM cloud 15 GB, thấp hơn mức 16 GB của thiết kế. Container cloud bị thu hồi sau mỗi phiên và phần cứng có thể khác giữa các phiên, nên số đo hiệu năng có thể không lặp lại được. Đề xuất: ghi `lscpu` và `free` vào mỗi lần đo; nếu hai lần đo cùng phép lệch nhau đáng kể thì chuyển phép đo sang máy local.
- [x] **Tài khoản model.** Gói subscription đã đăng nhập trên máy, hoặc khoá API. Dùng đường nào: gói subscription. Provider đầu tiên: Claude. Có thêm ChatGPT Codex (gói subscription); theo thiết kế, provider thứ hai hoãn tới K5 (Rà soát trên model khác).
- [x] **Xác nhận điều khoản.** Tôi đã đọc điều khoản của provider về chạy tự động bằng gói subscription. Kết luận (được phép / dùng API thay thế): đã đọc, được phép chạy bằng gói subscription (chủ dự án, 30/11/2026).
- [x] **Bảng tham chiếu.** 3–5 video animation coi là đạt, mỗi video một câu nói rõ thích điều gì:
  1. https://www.youtube.com/watch?v=En0cxooTY_E (On Hand BI, "Skill, CLI, MCP server, Plugin: khác nhau ở đâu?")
  2. https://www.youtube.com/watch?v=nP32w13OE4Y (Mọt Công Nghệ, "Nếu ngay bây giờ Nvidia 'sập' thì ai được hưởng lợi nhiều nhất?")
  3. https://www.youtube.com/watch?v=L17E8J8yreQ (Mọt Công Nghệ, "Google, OpenAI hay Anthropic: cuộc đua AI nghìn tỷ đô...")
  4. https://www.youtube.com/watch?v=q7fKeP6S6Ds (Đất, "Sức Mạnh Của Claude?")
  5. https://www.youtube.com/watch?v=_muzyIA0594 (Đất, "ElevenLabs: Giọng Đọc AI Tốt Nhất Hiện Nay?")

  Điều thích, chung cho cả năm video (chủ dự án viết):
  - Minh hoạ động; cảnh đổi theo bối cảnh nội dung; chuyển cảnh mượt.
  - Tương tác ngay trên video: highlight, focus zoom.
  - Chuyển cảnh kiểu hành trình bằng thu phóng, ví dụ: quả trứng rớt vào rổ trứng, rổ trứng tới tay người mua, quả trứng tới bếp người nấu.
  - Chuyển động theo keyframe và đường cong (curve editor): glow, transition, góc máy quay.
  - Cảnh nền sống: mây trôi, chim bay, cây đung đưa, ánh nắng chiếu, người đi qua lại.
  - Focus vào một bài báo rồi quệt highlight lên chữ.

  *Ghi chú của phiên hỗ trợ:* chủ dự án yêu cầu cài `yt-dlp` để lấy các video này làm clip neo. Từ IP của container cloud, YouTube chặn tải ("Sign in to confirm you're not a bot"); tên video ở trên lấy qua oEmbed. Để tải được cần cookies YouTube của chủ dự án, hoặc tải trên máy local. Video tải về là tài liệu tham chiếu riêng, giữ ngoài repo. Thêm `yt-dlp` vào Dockerfile chỉ làm được qua gói tuần tự.
- [x] **Đề tài video một.** Đoạn chuẩn 40 giây là phần mở đầu của video này: chủ dự án để phiên hỗ trợ gợi ý; đổi được trước khi bắt đầu K1. Đề xuất: **"Hành trình của một con chip AI: từ hạt cát tới trung tâm dữ liệu"**. Đề tài cùng dòng công nghệ với bảng tham chiếu, và hợp kiểu chuyển cảnh hành trình bằng thu phóng mà chủ dự án thích: hạt cát, tấm wafer, nhà máy, bo mạch, giá máy chủ, trung tâm dữ liệu, câu trả lời trên màn hình người dùng. Hai phương án dự phòng: "Một câu hỏi gửi tới AI đi đâu trong 3 giây?"; "Hành trình quả trứng từ trang trại tới căn bếp".
- [x] **Trần vòng chấm và thời gian phản hồi.** Số vòng tối đa ở mỗi điểm chấm, và thời gian phản hồi tự cam kết: chủ dự án để phiên hỗ trợ đề xuất. Đề xuất: tối đa **3 vòng** ở mỗi điểm chấm; hết 3 vòng mà chưa đạt thì Orchestrator chia lại việc hoặc mở điểm chờ người mới. Thời gian phản hồi: **48 giờ** kể từ lúc Orchestrator mở điểm chờ. Ghi vào `okol.thresholds.json` ở `build.ownerScoringRoundsCap`.
- [x] **Đoạn lời giữ kín** (cấp trước K4, giữ ngoài repo). Khoảng 60 giây, nhịp trầm. Đã chuẩn bị: chủ dự án đồng ý cấp trước K4; chưa chuẩn bị.

## HG-K0-1: giấy phép GSAP

Không chặn gói nào đang chạy; chặn việc dùng GSAP trong video phát hành.

- [x] Kit dùng `gsap` qua `@remotion/gsap` (thử ở `WP-K0-03`, đạt). Giấy phép GSAP ghi là dùng "no charge" theo điều khoản riêng của nhà phát hành. Chủ dự án đọc điều khoản hiện hành và xác nhận được dùng cho video của mình. Kết luận (được dùng / không, thay bằng `spring()` và `interpolate()`): được dùng (chủ dự án, 30/11/2026).

## HG-K0-2: duyệt báo cáo K0

Đã trả lời ngày 30/11/2026: chủ dự án đồng ý cả sáu đề xuất. K0 qua. Mở ngày 30/11/2026; thời gian phản hồi cam kết 48 giờ.

Vật phẩm: `docs/k0-report.md` (số đo đầy đủ), `docs/adr/0009-hash-khung-giua-container-va-may-muc-tieu.md`, `build/review/WP-K0-09.md`. Video lát cắt (265 khung, 8,83 giây, hình tròn và phụ đề) không commit; tái tạo bằng `node bench/src/cli.ts slice 3`.

- [x] **Qua K0?** Đi tiếp sang K1, đổi máy, hay giảm độ phức tạp cảnh: qua K0, đi tiếp sang K1 (chủ dự án, 30/11/2026).
- [x] **`concurrency` mặc định.** Chấp nhận mức 4 (27,7–28,9 khung/giây, RSS đỉnh 2.459 MB) khi máy không chạy việc khác? Đề xuất: chấp nhận. Nếu không, mức 3: chấp nhận mức 4.
- [x] **Hash khung giữa máy.** Chấp nhận "trùng trong một loại container" để qua K0, hay bắt buộc chạy `hashes` và `kit-hashes` trên máy thứ hai (ví dụ máy local) trước? Đề xuất: chấp nhận cho K0, chạy trên máy local trước video phát hành đầu tiên: chấp nhận đề xuất.
- [x] **Gói sửa bundle dùng chung.** Mở trước K1? Gói webpack chiếm 59–70% thời gian mỗi phân đoạn. Đề xuất: mở: mở (`WP-K0-N3`).
- [x] **Đo lại với cảnh vàng.** Đo lại `concurrency` với hai cảnh vàng K1 trước khi chốt chính thức? Đề xuất: có, làm trong gói tích hợp K1: có.
- [x] **Xem video lát cắt.** Cần xem trước khi duyệt không? Cảnh không có thẩm mỹ cần chấm: không cần xem.

## Mở K1: quyết định của chủ dự án (30/11/2026)

Chủ dự án duyệt danh sách gói K1 và ước lượng trong `build/state.md`, và đồng ý bốn đề xuất:

- [x] **Đề tài video một:** giữ "Hành trình của một con chip AI: từ hạt cát tới trung tâm dữ liệu".
- [x] **Provider giọng:** thử VieNeu-TTS trước (`WP-K1-N4`). Dùng thật ở `WP-K1-03` chỉ sau khi chủ dự án xác nhận giấy phép (mục HG-K1-0 dưới đây).
- [x] **Clip neo:** repo chỉ lưu link, mốc thời gian và hash; clip nằm ngoài repo (`.cache/` hoặc máy chủ dự án).
- [x] **Bộ lỗi giữ kín:** để trong một repo private riêng chỉ Reviewer được thêm vào.

## HG-K1-0: giấy phép và nghe thử giọng VieNeu-TTS

Đã trả lời ngày 30/11/2026; không còn chặn `WP-K1-03`. Vật phẩm: ADR 0014 (giấy phép, số đo) và 10 take thử.

- [x] Giấy phép VieNeu-TTS cho phép dùng cho video của chủ dự án: được (Apache-2.0, chủ dự án xác nhận 30/11/2026).
- [x] Giọng 10 take thử dùng được làm giọng nháp cho đoạn chuẩn: dùng được (chủ dự án, 30/11/2026).

## HG-K1-1: duyệt lời và bảng phác đoạn chuẩn

Đã trả lời ngày 30/11/2026: đạt. Không còn chặn `WP-K1-03`, `WP-K1-04`. Trong lúc chờ: `WP-K1-01`, `WP-K1-N2`, `WP-K1-06` vẫn chạy. Thời gian phản hồi cam kết 48 giờ.

Vật phẩm: `projects/v1/review/hg-k1-1.md` (lời và bảng phác theo từng beat; nguồn: `projects/v1/script.json`, `projects/v1/board/`). Thời lượng ước lượng 38,2 giây theo âm tiết, chưa đo bằng giọng thật. Ba dữ kiện f001–f003 chưa kiểm nguồn; lời không nêu số liệu.

- [x] Lời 40 giây đạt, hoặc ghi chú cụ thể theo beat: đạt nguyên văn (chủ dự án, 30/11/2026; phương án A1).
- [x] Bảng phác đạt, hoặc ghi chú cụ thể theo beat: đạt nguyên, giữ nền sống ở mọi beat như bảng phác (phương án B1).

## HG-K1-4: mốc và hash của năm clip neo

Đã trả lời ngày 30/11/2026. Mốc ghi vào `pairs.json` ở `WP-K1-N5`.

Vật phẩm: `packages/verify/metrics/human/pairs.json` (năm clip neo là năm video tham chiếu). Với mỗi video, chủ dự án chọn đoạn neo:

- [x] Mốc bắt đầu và kết thúc (giờ:phút:giây) của từng clip neo: mặc định 0:30–1:10 cho cả năm video, tức khung 900–2100 ở 30 khung/giây (phương án C2).
- [x] Clip đã tải về ngoài repo (`.cache/` hoặc máy chủ dự án) để tính hash, hoặc cho phép một gói tự tải: không tải; neo là link và mốc, so cặp xem trực tuyến, bỏ yêu cầu hash (phương án D1).

## HG-K1-2: nghe giọng đoạn chuẩn

- [x] Giọng đoạn chuẩn (9 take VieNeu-TTS, 37,73 giây, `WP-K1-03`) dùng được: đạt (chủ dự án, 30/11/2026).

## Ngưỡng motion.* và determinism.* (điểm chờ của `WP-K1-01`)

- [x] Chủ dự án chấp nhận năm giá trị đề xuất ở ADR 0016 làm ngưỡng tạm và cho phép Orchestrator ghi vào `okol.thresholds.json` (30/11/2026, phương án E1): `motion.maxIdleSeconds` 2, `motion.maxSimultaneousMovers` 5, `motion.minCarryRatio` 0,75, `determinism.relaxedMinGridSsim` 0,98, `determinism.relaxedMaxPixelDiff` 16. Hiệu chỉnh lại sau khi đoạn chuẩn được nhận.
- [x] Mở gói tuần tự `WP-K1-N5` trước `WP-K1-05` (phương án F1).

## Các điểm chờ kế tiếp (Orchestrator mở khi tới)

| Điểm | Mốc | Chủ dự án nhận | Câu hỏi |
| --- | --- | --- | --- |
| Duyệt lời và bảng phác | K1 | Lời 40 giây, bảng phác mức xám | Đạt, hoặc ghi chú cụ thể |
| Nghe giọng | K1 | File giọng 40 giây | Giọng này dùng được cho cả kênh không |
| So cặp đoạn chuẩn | cuối K1 | Đoạn chuẩn cạnh clip neo, bốn dòng người chấm | Thắng, hoà hay thua ở từng dòng |
| Duyệt kịch bản và bảng phác | K2 | Kịch bản kèm nguồn, bảng phác cả video | Đạt, hoặc ghi chú theo beat |
| Nghe nhạc | K2 | Một phút video có giọng và nhạc | Nghe được suốt 3 phút không |
| Cổng 3 video một | cuối K2 | Video, báo cáo K2, sổ chi phí | Ghi chú theo mốc thời gian |

## Giao thức lite (01/12/2026)

- [x] Chủ dự án duyệt hai đề xuất của bản v2: Orchestrator ghi thẳng `build/` không qua pull request riêng; gói loại B không cần Reviewer, Orchestrator đọc diff.
- [x] Chủ dự án yêu cầu dựng lại luồng tác nhân ở mức lite: làm và kiểm trên git của máy, chỉ đẩy GitHub khi mọi thứ đã ổn. Orchestrator viết `docs/agents.md` bản lite; bản lite thay bản v2 chưa gộp.
- [x] Chủ dự án duyệt bản lite và cho áp dụng; duyệt D-K1-1: bật sao lưu giữa đợt lên nhánh `wip/*`.
- [ ] D-K1-2, D-K1-3: xem `build/state.md`, mục "Quyết định đang mở".
