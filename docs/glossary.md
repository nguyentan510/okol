# GLOSSARY: thuật ngữ okol

Mỗi khái niệm có đúng một tên tiếng Việt chuẩn và một định danh dùng trong mã. Tài liệu, ghi chú bàn giao, prompt và báo cáo chỉ dùng tên chuẩn; cột "Không dùng" liệt kê các từ đã xuất hiện trong bản thảo và nay bị loại. Quy tắc viết và đặt tên nằm ở `docs/conventions.md`.

Khi `docs/design.md` hoặc `docs/plan.md` dùng một từ khác với bảng này, bảng này đúng.

## Bảy cặp dễ nhầm

| Cặp | Phân biệt |
| --- | --- |
| **mốc** và **mốc lời** | "Mốc" chỉ là mốc dự án K0–K6. Thời điểm trong lời đọc luôn viết đủ "mốc lời" (mã: `cue`). Không viết "mốc" trơn cho nghĩa thứ hai. |
| **gói việc** và **package** | "Gói việc" là đơn vị giao việc của đội xây dựng (`WP-K0-05`). "Package" là module mã dưới `packages/`. |
| **cổng** và **điểm chờ người** | "Cổng" chỉ là ba cổng của một video (góc kể, kịch bản, video). Mọi chỗ khác đội dừng chờ chủ dự án là "điểm chờ người". |
| **Reviewer** và **Rà soát** | Reviewer là vai của đội xây dựng, duyệt gói việc. Rà soát (mã: `auditor`) là vai trong sản phẩm, đọc cả phim. |
| **Orchestrator** và **Sản xuất** | Orchestrator điều phối đội xây dựng. Sản xuất (mã: `producer`) điều phối pipeline làm video, từ K5. |
| **cảnh** và **phân đoạn** | Phân đoạn là đơn vị dựng và lưu đệm, nằm giữa hai lần cắt cứng. Cảnh là một phần bên trong phân đoạn. |
| **mốc K** và **cảnh `sc`**, **dữ kiện `f`** | Chữ K hoa chỉ dành cho mốc dự án. Cảnh mang hậu tố `sc`, dữ kiện mang tiền tố `f`. |

## Cấu trúc nội dung

| Thuật ngữ | Định danh | Định nghĩa | Không dùng |
| --- | --- | --- | --- |
| dự án video | `project` | Một video và mọi tạo tác của nó, dưới `projects/<id>/` | video project, job |
| chương | `chapter` | Phần lớn của kịch bản, gồm nhiều beat | phần, chapter |
| beat | `beat` | Đơn vị nhỏ nhất của kịch bản: một ý, một câu hoặc vài câu. Mọi thứ khác trỏ vào mã beat | nhịp, câu, đoạn |
| nhóm giọng | `voiceGroup` | Các beat liền nhau được đọc và đệm khung cùng nhau; ranh giới phân đoạn luôn trùng ranh giới nhóm giọng | nhóm beat, cụm lời |
| take | `take` | Một lần đọc của một câu, ra một file âm thanh | bản thu, lượt đọc |
| phân đoạn | `segment` | Chuỗi cảnh giữa hai lần cắt cứng, 20–60 giây; đơn vị dựng, lưu đệm và nghiệm thu | đoạn, segment, khúc |
| cảnh | `scene` | Một phần của phân đoạn có một bố cục chính | scene, màn |
| lời đọc | `say` | Chữ được giọng đọc | lời thoại |
| phụ đề | `text` | Chữ hiện ở vùng phụ đề, có thể khác lời đọc (ví dụ "1913") | caption, sub |
| chữ thiết kế | `onScreenText` | Chữ là một phần của hình, không phải phụ đề | chữ màn hình, title |
| dữ kiện | `claim` | Một khẳng định có nguồn, có phán quyết của Biên tập trưởng | fact, luận điểm |
| nguồn | `source` | Trang hoặc tài liệu chứa dữ kiện, có bản chụp nội dung và hash | link, tham khảo |
| ý đồ | `intent` | Loại ý mà beat diễn đạt; tập đóng, xem `docs/conventions.md` | mục đích, loại beat |
| năng lượng | `energy` | Mức 1–5 của beat, quyết định độ mạnh của chuyển động | cường độ, tempo |

## Hình và chuyển động

| Thuật ngữ | Định danh | Định nghĩa | Không dùng |
| --- | --- | --- | --- |
| bảng phác | `board` | Bản thiết kế hình ở mức xám cho từng phân đoạn, viết trước mọi mã cảnh | storyboard, phác thảo |
| ý tưởng hình | `visual.idea` | Câu trả lời cho "hình nào thay cho ý này" của một beat | visual concept |
| motif | `motif` | Hình lặp lại có chủ ý trong phim, khai trong bible | mô-típ, hoạ tiết |
| hệ hình | `tableau` | Một bộ vật thể duy nhất tiến hoá suốt một phân đoạn | tableau (trong văn xuôi) |
| stage | `stage` | Trạng thái bố cục ứng với một beat: tiêu điểm, vật lùi, vật ở vùng nào | bước, pha hình |
| tiêu điểm | `focus` | Vật duy nhất mắt phải nhìn trong một beat | trọng tâm |
| vai trong stage | `role` | Vai của một diễn viên trong một stage: `focus` (tiêu điểm), `normal` (bình thường), `dim` (lùi xuống). Mỗi stage có đúng một `focus` | vai (trơn), mức nổi |
| bảng gắn diễn viên với mốc lời | `cueBindings` | Danh sách trong bảng phác: diễn viên nào đổi trạng thái tại mốc lời nào, viết bằng cụm chữ hiện trong phụ đề (và `occurrence` khi cụm lặp), không bằng chỉ số từ đọc | bảng cue, timing table |
| vùng | `zone` | Ô có tên trên lưới sân khấu; tác nhân chọn vùng, mã tính toạ độ. Tập đóng mười một vùng, xem `docs/conventions.md` §2 | vị trí, slot |
| diễn viên | `actor` | Vật thể trong cảnh: hình, chữ hoặc số | đối tượng, element, layer |
| tư thế | `pose` | Trạng thái tĩnh có tên của một diễn viên | dáng, state (trong văn xuôi) |
| handoff | `handoff` | Tư thế tĩnh chung giữa khung cuối một phân đoạn và khung đầu phân đoạn kế | match cut, nối cảnh |
| mang sang | `carry` | Diễn viên ở lại và biến đổi sang cảnh sau, trong cùng phân đoạn | giữ lại, persist |
| động từ | `verb` | Một kiểu chuyển động có tên và tham số; tập đóng | hiệu ứng, animation, effect |
| mốc lời | `cue` | Thời điểm một cụm từ được đọc, tính bằng khung từ đầu phân đoạn | mốc, timing, at (trong văn xuôi) |
| cắt cứng | `hardCut` | Chuyển giữa hai phân đoạn không hoà trộn | cut |
| chuyển cảnh | `transition` | Chuyển có hoà trộn giữa hai cảnh trong cùng phân đoạn | transition (trong văn xuôi) |
| cảnh bằng mã | `kind: code` | Cảnh viết bằng TSX trên kit | cảnh L3, cảnh viết tay, dựng tay |
| cảnh ngữ pháp | `kind: graph` | Cảnh mô tả bằng đồ thị cảnh, mã dịch sang Remotion | cảnh L2 |
| cảnh mẫu | `kind: template` | Cảnh chọn từ danh mục, điền `props` | cảnh L1 |
| đồ thị cảnh | `sceneGraph` | Mô tả cảnh bằng dữ liệu: diễn viên, quan hệ, hành động, stage | scene spec |
| ngữ pháp cảnh | — | Tập cấu trúc mà đồ thị cảnh được phép dùng | DSL |
| bible | `bible` | Diện mạo, ngôn ngữ chuyển động, motif và tiêu chí của một video | style guide, định hướng |
| khung phong cách | `styleFrame` | Ảnh tĩnh dựng bằng kit từ bible, để duyệt diện mạo | style frame, moodboard |
| animatic | `animatic` | Bảng phác mức xám chạy cùng giọng nháp; duyệt ở cổng 2 | bản xem thử |
| cảnh an toàn | `fallbackScene` | Cảnh mẫu của bible dùng khi phân đoạn bị hạ cấp | cảnh dự phòng |
| hạ cấp | `downgrade` | Đưa một phân đoạn về mức tự do thấp hơn hoặc về cảnh an toàn | fallback (động từ), giáng cấp |
| kit | `kit` | Thư viện sân khấu, hook mốc lời, phụ đề, `data-box`; cảnh chỉ import từ đây | framework, core |
| sân khấu | `stage` (component `Stage`) | Khung 1920×1080 và lưới vùng. Trong văn xuôi luôn viết "sân khấu", không viết "stage" | canvas |

## Dữ liệu và hạ tầng

| Thuật ngữ | Định danh | Định nghĩa | Không dùng |
| --- | --- | --- | --- |
| tạo tác | `artifact` | File dữ liệu do pipeline sinh ra và đóng băng | sản phẩm, output |
| hợp đồng | `contract` | Schema Zod có tên và phiên bản cho một loại tạo tác hoặc lời gọi | schema (khi nói về hợp đồng cụ thể), spec |
| vân tay | `fingerprint` | Hash của đúng các đầu vào quyết định một tạo tác; mã tính, ghi vào file khoá | hash (khi nói về vân tay), checksum |
| file khoá | `lock` | `project.lock.json`: vân tay mọi tạo tác và tập vân tay đã duyệt ở từng cổng | lockfile |
| đóng băng | `frozen` | Tạo tác đã sinh và có vân tay trong file khoá; chỉ đổi qua lệnh làm lại | khoá (động từ), chốt |
| cũ | `stale` | Tạo tác có đầu vào đã đổi so với vân tay | lỗi thời, hết hạn |
| bộ nhớ đệm | `cache` | Kho clip và take theo nội dung; xoá được bất cứ lúc nào | cache (trong văn xuôi), đệm (trơn) |
| hồ sơ dựng | `EncodeProfile` | Bộ tham số nén chung cho mọi clip, có phiên bản | encode config |
| timeline | `timeline` | `timeline.json`: mốc lời và thời lượng, tính bằng khung nguyên | dòng thời gian |
| phong bì | `envelope` | Cấu trúc bọc mọi lời gọi model và phản hồi | wrapper, message |
| phiếu | `ticket` | Định danh một lời gọi model | request id |
| đường | `route` | Cách tới model: `subscription` hoặc `api` | kênh, lối |
| provider | `provider` | Nhà cung cấp model | nhà cung cấp, vendor |
| năng lực | `capability` | Thứ một đường làm được: văn bản, schema, ảnh, video, âm thanh, web | tính năng |
| sổ | `ledger` | JSONL chỉ ghi thêm: token, thời gian, số vòng, đường đã dùng | log chi phí, sổ chi phí |
| nhật ký quyết định | `decisionLog` | JSONL các quyết định của Sản xuất, kèm lý do | log |
| file ngưỡng | `thresholds` | `okol.thresholds.json`, chủ dự án giữ | config ngưỡng, tolerance |
| cầu dao | `breaker` | Điều kiện làm một lần chạy tạm dừng và hỏi chủ dự án | circuit breaker, hạn mức |
| khoá máy | `machineLock` | Khoá bảo đảm chỉ một việc nặng chạy trên máy mục tiêu | mutex |
| máy mục tiêu | `targetMachine` | Máy 4 lõi 16 GB dùng để đo và dựng nghiệm thu | máy chuẩn, server |
| fixtures | `fixtures` | Dự án giả và dữ liệu thử dưới `fixtures/` | dữ liệu mẫu, mock |

## Kiểm và chấm

| Thuật ngữ | Định danh | Định nghĩa | Không dùng |
| --- | --- | --- | --- |
| dải khung | `frameStrip` | Ảnh ghép các khung lấy ở mốc lời và giữa các mốc lời | contact sheet, filmstrip |
| hộp | `box` | Hình chữ nhật bao một phần tử có `data-box`, đo theo khung | bounding box |
| số đo | `metric` | Giá trị máy tính từ `boxes.jsonl`, timeline hoặc âm thanh | chỉ số, metric (trong văn xuôi) |
| bảng chấm | `rubric` | Mười hai dòng chấm chất lượng, tách dòng máy và dòng người | tiêu chí (khi nói về cả bảng), checklist |
| dòng máy | `machineRow` | Dòng của bảng chấm có lệnh trả mã thoát | tiêu chí tự động |
| dòng người | `humanRow` | Dòng của bảng chấm cần chủ dự án so cặp | tiêu chí chủ quan |
| so cặp | `pairwise` | Chấm bằng cách xem clip mới cạnh clip neo: thắng, hoà, thua | chấm điểm, A/B |
| clip neo | `anchor` | Clip làm mốc so sánh: neo đạt và neo hỏng | reference clip, baseline |
| đoạn chuẩn | `referenceSegment` | 40 giây mở đầu video một, định nghĩa "đạt chất lượng" | đoạn mẫu, golden, pilot |
| đoạn giữ kín | `heldOutSegment` | Đoạn lời chủ dự án giữ ngoài repo tới K4 | đoạn chuẩn thứ hai, test set |
| cảnh vàng | `golden` | Sáu cảnh mẫu bằng mã làm vốn cho ngữ pháp, dưới `goldens/` | cảnh mẫu (trùng `template`), golden scene |
| bộ lỗi | `faults` | Lỗi cài có chủ ý vào đoạn chuẩn: bộ phát triển và bộ giữ kín | lỗi cài sẵn, bug set |
| tất định chặt | `determinism: exact` | Hai lần dựng cho hash PNG trùng | bit-identical |
| tất định nới | `determinism: relaxed` | Hai lần dựng đạt ngưỡng SSIM theo ô lưới | gần đúng |
| nghiệm thu | `acceptance` | Bước người giao xác nhận sản phẩm đạt | review (trong sản phẩm), QA |

## Đội xây dựng và tiến độ

| Thuật ngữ | Định danh | Định nghĩa | Không dùng |
| --- | --- | --- | --- |
| mốc | `milestone` | K0–K6 | giai đoạn, phase, M0–M4 |
| gói việc | `WP` | Đơn vị giao việc: một file YAML, một Builder, một nhánh | task, ticket, gói (trơn) |
| làn | `lane` | Nhóm gói việc chạy song song với làn khác: A, B, C | track, luồng |
| đợt | `wave` | Nhóm gói việc giao, tích hợp trên một nhánh đợt và đẩy GitHub cùng một pull request | batch, lô, sprint |
| tích hợp | `integrated` | Gói đã merge vào nhánh đợt trên máy, chưa vào `main` | gộp (dành cho vào `main`) |
| tác nhân con | `subagent` | Builder hoặc Reviewer chạy trong cùng máy với Orchestrator, worktree riêng | phiên con (khi nói về bản lite) |
| gói tuần tự | `lane: sequential` | Gói phải xong trước khi mở các làn; nơi duy nhất được sửa thứ dùng chung | gói nền |
| gói tích hợp | `lane: integration` | Gói cuối mốc, chạy trên máy mục tiêu, ra sản phẩm thật | gói tổng |
| sở hữu | `owns` | Các đường dẫn một gói việc được ghi | phạm vi ghi |
| điều kiện xong | `done` | Danh sách điều kiện máy kiểm được của một gói việc | DoD, tiêu chí hoàn thành |
| lệnh kiểm | `verify` | Lệnh Builder và Reviewer chạy để chứng minh điều kiện xong của một gói | test (khi nói về cả bộ) |
| lệnh kiểm đợt | `verify:wave` | Bản trên máy của toàn bộ CI, chạy trên nhánh đợt trước khi đẩy | CI cục bộ, cổng máy |
| trả lại | `return` | Reviewer không cho đạt, kèm danh sách lỗi | reject, bounce |
| trần vòng | `maxReturns`, `ownerScoringRoundsCap` | Số lần trả lại hoặc số vòng chấm tối đa | giới hạn vòng |
| điểm chờ người | `humanGate` | Chỗ đội dừng chờ chủ dự án, ghi ở `build/human.md` | cổng (ngoài ba cổng video), HG |
| ghi chú bàn giao | `handoff note` | `build/handoff/<id>.md` của Builder. Khác với `handoff` của phân đoạn | báo cáo gói |
| cổng | `gate` | Ba điểm duyệt của một video: cổng 1, cổng 2, cổng 3 | checkpoint |
| chủ dự án | `owner` | Người duyệt ở cổng và ở điểm chờ người | chủ kênh, user, khách |

## Vai

| Tên chuẩn | Định danh | Tầng | Bật từ |
| --- | --- | --- | --- |
| Orchestrator | `orchestrator` | Xây dựng | K0 |
| Builder | `builder` | Xây dựng | K0 |
| Reviewer | `reviewer` | Xây dựng | K0 |
| Chiến lược | `strategist` | Sản phẩm | K4 |
| Nghiên cứu | `researcher` | Sản phẩm | K4 |
| Biên tập trưởng | `chief-editor` | Sản phẩm | K4 |
| Biên kịch | `writer` | Sản phẩm | K4 |
| Đạo diễn | `director` | Sản phẩm | K4 |
| Thiết kế cảnh | `scene-designer` | Sản phẩm | K4 |
| Sản xuất | `producer` | Sản phẩm | K5 |
| Rà soát | `auditor` | Sản phẩm | K5 |
| Âm thanh | `sound` | Sản phẩm | K6 |
| Animator | `animator` | Sản phẩm | K6 |
| Hoạ sĩ | `illustrator` | Sản phẩm | hoãn |

Tên vai viết hoa chữ đầu khi chỉ vai ("Đạo diễn trả lại phân đoạn"), viết thường khi chỉ nghề nói chung.

## Từ giữ nguyên tiếng Anh

Các từ sau không dịch, viết thường trong câu, không in nghiêng: beat, take, bible, kit, handoff, motif, stage, timeline, animatic, provider, token, prompt, fixtures, schema, hash, commit, worktree, diff, lint, clip, API, CLI, JSON, YAML, TSX, SVG.
