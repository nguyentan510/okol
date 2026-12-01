# Giao thức tác nhân (bản lite)

File này là nguồn duy nhất của **cách làm** cho đội xây dựng okol: Orchestrator, Builder, Reviewer. File gói việc `build/packages/<id>.yaml` là nguồn duy nhất của **việc được giao**. Lời giao việc không chứa quy tắc; nó chỉ trỏ về hai nguồn này.

Quy ước ngôn ngữ: tên file, khoá, giá trị enum và mã lỗi viết tiếng Anh. Thuật ngữ dùng tên chuẩn tiếng Việt trong `docs/glossary.md`. Mô tả viết tiếng Việt. Model, effort và quy tắc cứng nằm ở `CLAUDE.md`; quy tắc đặt tên nằm ở `docs/conventions.md`.

Bốn nguyên tắc của bản lite (chủ dự án quyết ngày 01/12/2026):

1. **Git trên máy trước, GitHub sau.** Mọi gói được làm, kiểm và tích hợp trên git của máy chạy phiên Orchestrator. GitHub chỉ nhận một nhánh đợt đã qua lệnh kiểm đợt.
2. **Một phiên, nhiều tác nhân con.** Builder và Reviewer là tác nhân con chạy trong cùng máy với Orchestrator, mỗi gói một worktree. Không tạo phiên cloud riêng cho từng gói.
3. **Reviewer chỉ cho gói loại A.** Gói loại B do Orchestrator đọc diff.
4. **Một đợt, một pull request, một lần CI.** Không có pull request chỉ sửa `build/`.

---

## 1. Vai

| Vai (`role`) | Việc | Được ghi | Không được |
| --- | --- | --- | --- |
| `orchestrator` | Mở và đóng đợt; soạn gói, cấp số ADR; giao gói; đọc diff gói loại B; tích hợp gói vào nhánh đợt; chạy lệnh kiểm đợt; đẩy nhánh đợt và gộp pull request đợt; mở điểm chờ người | `build/`; nhánh đợt (qua merge) | Viết mã sản phẩm; tích hợp gói khi lệnh kiểm gói chưa đạt; đẩy nhánh đợt khi lệnh kiểm đợt chưa đạt |
| `builder` | Làm một gói trong worktree riêng; chạy lệnh kiểm gói; commit lên nhánh gói; viết ghi chú bàn giao | Đường dẫn trong `owns`, `build/handoff/<id>.md`, ADR được cấp | Ghi ngoài `owns`; nới ca thử hay ngưỡng; tự chọn số ADR; đẩy lên GitHub; merge vào nhánh đợt |
| `reviewer` | Chỉ cho gói loại A: đọc file gói, diff và ghi chú bàn giao bằng ngữ cảnh mới, chạy lại lệnh kiểm gói, kết luận | `build/review/<id>[.r<n>].md` | Sửa mã; tích hợp; đọc lập luận của Builder ngoài ghi chú bàn giao |

Builder và Reviewer được tạo bằng công cụ tác nhân con, có worktree riêng, đúng model và effort trong `CLAUDE.md`. Reviewer là tác nhân con mới cho mỗi lượt duyệt và không nhận gì từ Builder ngoài các tạo tác đã commit.

---

## 2. Đợt và định danh

- **Đợt** là nhóm gói được giao, tích hợp và đẩy lên GitHub cùng nhau. Mã đợt: `K<mốc>-d<n>`, ví dụ `K1-d1`. Một đợt nên có tối đa 4 gói hoặc khoảng 3 giờ làm việc (ước lượng), để việc chưa đẩy không lớn.
- Nhánh đợt: `dot/k<mốc>-d<n>`, tách từ `origin/main` mới nhất. Đây là nhánh duy nhất được đẩy lên GitHub.
- Nhánh gói: `wp/<id viết thường>`, tách từ nhánh đợt, **chỉ nằm trên máy**, không bao giờ đẩy.
- Tác nhân con: mô tả `okol/<role>/<id>[/r<n>]`, ví dụ `okol/reviewer/WP-K1-07/r2`.
- Phiên Orchestrator: `okol/orchestrator/<mã đợt>` khi mở phiên mới cho đợt; một phiên có thể chạy tiếp nhiều đợt nếu ngữ cảnh còn gọn.
- Commit ghi đúng tác nhân đã làm. Dòng sổ `build/ledger.jsonl` ghi tên tác nhân ở trường `session`.

---

## 3. Loại gói

**Loại A** (bắt buộc Reviewer) khi có ít nhất một điều:

- sửa `packages/contracts`, lõi `packages/kit`, `fixtures/`, Dockerfile hoặc `EncodeProfile`;
- đụng `okol.thresholds.json` hoặc mã đọc ngưỡng;
- tạo hay sửa nội dung sản phẩm (lời, bảng phác, giọng, minh hoạ, cảnh);
- diff trên 150 dòng, không tính lockfile và ảnh golden;
- có ADR mới.

**Loại B** là mọi gói còn lại. Orchestrator ghi loại trong khoá `type` của file gói lúc soạn gói; nghi ngờ thì chọn A.

---

## 4. Vòng đời gói việc

```
pending → assigned → built → [in-review → (returned → built)*] → integrated → merged
                        ↘ blocked | needs-decision ↗
```

- `assigned`: Orchestrator đã giao cho tác nhân con Builder.
- `built`: Builder báo lệnh kiểm gói đạt trên một commit của nhánh gói.
- `in-review`, `returned`: chỉ gói loại A. Bị trả lại thì tăng `round`; vượt `max_returns` thì dừng, Orchestrator chia lại gói hoặc mở điểm chờ người.
- `integrated`: Orchestrator đã merge nhánh gói vào nhánh đợt.
- `merged`: pull request của đợt đã gộp vào `main`.

Trong đợt, file gói nằm trên nhánh đợt, và `check:owns` đọc `owns` từ nhánh đợt. Orchestrator không thu hẹp `owns` của gói đang làm. Ngoại lệ duy nhất: khi Builder báo `needs-decision` vì việc trong `done` buộc phải sửa file ngoài `owns`, Orchestrator được **mở rộng** `owns` cùng các mục `done` đi kèm, ghi lý do trong file gói và nhật ký, rồi Builder merge nhánh đợt vào nhánh gói.

---

## 5. Lệnh kiểm

Mọi lệnh phải thoát 0; mã thoát thật ghi vào báo cáo hoặc nhật ký.

**Lệnh kiểm gói** (`verify`): Builder chạy trong worktree của gói, Reviewer chạy lại.

```
pnpm install --frozen-lockfile
pnpm check:owns -- --package <id> --base dot/k<mốc>-d<n>
pnpm typecheck
pnpm test
<extra_checks của file gói>
```

**Lệnh kiểm đợt** (`verify:wave`): Orchestrator chạy trên nhánh đợt sau khi đã merge `origin/main` mới nhất vào nhánh đợt. Đây là bản trên máy của toàn bộ CI.

```
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test
pnpm smoke:render
pnpm --filter @okol/kit run test:determinism
pnpm --filter @okol/kit run spike -- --scene spike-gsap
pnpm --filter @okol/kit run spike -- --scene spike-motion-blur
```

Máy có 4 lõi dùng chung. Lệnh kiểm đợt, phép đo hiệu năng và bản dựng nghiệm thu chỉ chạy khi không có Builder nào đang chạy. Orchestrator giữ khoá máy.

---

## 6. File gói việc

Mẫu: `build/packages/_template.yaml`. Orchestrator commit file gói vào nhánh đợt **trước** khi giao.

| Khoá | Nghĩa |
| --- | --- |
| `id`, `goal`, `milestone`, `wave` | Định danh, một câu "gói xong thì hệ có thêm gì", mốc, mã đợt |
| `type` | `A` hoặc `B` theo mục 3 |
| `depends` | Gói phải `integrated` hoặc `merged` trước khi giao |
| `owns`, `reads` | Được ghi, được đọc |
| `adr` | Số ADR Orchestrator cấp, ví dụ `"0021"`; `null` nếu không cần |
| `context` | Mỗi mục một `path` và một dòng `why` |
| `ask_before` | Việc riêng của gói phải hỏi Orchestrator trước khi làm |
| `extra_checks` | Lệnh riêng của gói, chạy thêm sau lệnh kiểm gói |
| `done` | Điều kiện đo được bằng lệnh và mã thoát; luôn có "không file nào ngoài owns bị đổi" |
| `human_gate` | Điểm chờ người gắn với gói, hoặc `null` |
| `max_returns`, `round`, `status` | Trần vòng, lượt hiện tại, trạng thái theo mục 4 |

Khi soạn `owns`:

- Gói sở hữu một thư mục mã thì `owns` gồm luôn test, `package.json`, `tsconfig.json` và README của thư mục đó, cộng file ADR được cấp.
- Tìm test đọc trạng thái sống của repo (ví dụ đọc `okol.thresholds.json` hay `projects/` thật). Thấy thì thêm vào `done` yêu cầu ca thử dùng file tạm.

---

## 7. Giao việc và báo cáo

Lời giao cho tác nhân con Builder:

```
BUILDER <id> r<n>
Worktree: nhánh wp/<id viết thường>, tách từ dot/k<mốc>-d<n>.
Đọc trước: CLAUDE.md, docs/agents.md, build/packages/<id>.yaml và các mục trong context.
Vòng trước: <- | lý do trả lại và build/review/<id>[.r<n>].md>
Báo cáo theo docs/agents.md mục 7.
```

Lời giao cho Reviewer giống vậy, thay dòng đầu bằng `REVIEWER <id> r<n>` và thêm commit cần duyệt.

Báo cáo là tin cuối của tác nhân con. Dòng đầu cố định, các dòng sau đủ khoá, không có nội dung thì ghi `-`:

```
<ROLE> <id> [r<n>]: <status>
commit: <sha trên nhánh gói>
verify: <lệnh>=<mã thoát>; ...
blocking: <mỗi lỗi một dòng | ->
decisions: <câu hỏi đóng cho Orchestrator | ->
unchecked: <điều chưa kiểm | ->
detail: <build/handoff/<id>.md | build/review/<id>[.r<n>].md>
```

- Builder: `built` | `blocked` | `needs-decision`
- Reviewer: `pass` | `returned`

Ghi chú bàn giao `build/handoff/<id>.md` có năm mục: **Đã làm**, **Quyết định đã chọn**, **Chưa chắc**, **Số đo** (`-` nếu không đo), **Cách kiểm lại** (lệnh và mã thoát thật).

Báo cáo Reviewer `build/review/<id>.md` (lượt n ≥ 2: `<id>.r<n>.md`) có năm mục, mỗi mục một tiêu đề cấp hai: `verdict` (kèm commit đã duyệt), `verify_rerun`, `done_check`, `scope_check` (file đổi so với `owns`; ca thử hay ngưỡng có bị nới không), `notes` (lỗi chặn, ghi chú không chặn, điều chưa kiểm).

Orchestrator nhắn tiếp tác nhân con đang chạy:

```
ORCH → <id> [r<n>]: <yêu cầu một câu>
reason: <nguyên nhân đã kiểm>
do: <các bước>
```

---

## 8. Vòng lặp của Orchestrator

**Mở đợt**

1. `git fetch origin main`; tạo nhánh `dot/k<mốc>-d<n>` từ `origin/main`.
2. Đọc `build/state.md`, gồm cả mục "Quyết định đang mở". Đợt đầu của mốc: phân loại "Việc hoãn từ review" thành ba nhóm: vào gói của mốc, hoãn kèm mốc đích, hoặc bỏ. Gạch mục đã xong.
3. Soạn file gói, commit vào nhánh đợt.

**Chạy đợt**

4. Giao tối đa 2 Builder cùng lúc, chạy nền. Gói cần đo hiệu năng chạy một mình.
5. Nhận báo cáo `built`: tự chạy lại `check:owns` trên nhánh gói; đọc ghi chú bàn giao. Loại B: đọc diff rồi quyết. Loại A: giao Reviewer.
6. Đạt: `git merge --no-ff wp/<id>` vào nhánh đợt, đặt `status: integrated`, xoá worktree và nhánh gói. Còn chỗ thì giao gói kế.
7. `needs-decision`: tự quyết nếu thuộc quyền Orchestrator; nếu không, ghi `build/human.md` và hỏi chủ dự án. Câu chặn gói đang chạy thì hỏi ngay; câu không gấp thì gom vào bảng quyết định cuối đợt.

**Đóng đợt**

8. Merge `origin/main` vào nhánh đợt; chạy lệnh kiểm đợt. Đỏ thì sửa trên máy qua gói (hoặc gói N mới) rồi chạy lại.
9. Cập nhật `build/` trên nhánh đợt trong một commit: file gói, `state.md`, `log/`, `ledger.jsonl` (kể cả dòng của chính Orchestrator), `human.md`.
10. Chỉ khi lệnh kiểm đợt đạt hết: đẩy nhánh đợt, mở pull request `K<mốc>-d<n>: <tóm tắt>`. CI xanh thì gộp (chủ dự án cho phép), đặt `status: merged` cho các gói ở đợt sau, xoá nhánh đợt.
11. CI đỏ trên pull request đợt: tìm nguyên nhân gốc trên máy, sửa, chạy lại lệnh kiểm đợt, đẩy commit mới. Không sửa thẳng trên GitHub.
12. Báo chủ dự án theo `CLAUDE.md`. Mục "Cần bạn" là bảng quyết định có mã (`D-K<mốc>-<n>`), mỗi dòng một câu hỏi đóng, đề xuất và hậu quả nếu chưa trả lời.

Thông báo chỉ xác nhận (đăng ký theo dõi, commit cũ, đã gộp) không cần xử lý. Orchestrator chỉ theo dõi pull request của đợt.

---

## 9. Mất máy và sao lưu

Máy của phiên có thể bị thu hồi; việc chưa đẩy sẽ mất. Vì vậy đợt phải ngắn (mục 2) và nhánh đợt được đẩy ngay khi đạt. Mặc định không đẩy gì giữa đợt. Chỉ khi chủ dự án bật sao lưu (ghi trong `build/state.md`), Orchestrator đẩy thêm nhánh đợt lên `wip/k<mốc>-d<n>` sau mỗi lần tích hợp gói. Nhánh `wip/*` không mở pull request nên không chạy CI, và bị xoá khi đợt gộp.

---

## 10. Quy tắc làm việc

- Merge thay vì rebase; không force-push; không sửa lịch sử nhánh người khác.
- Lệnh kiểm đỏ: tìm nguyên nhân gốc; chạy lại tối đa một lần; không tắt hay bỏ qua ca thử.
- Gặp mục `ask_before`: dừng, báo `needs-decision`.
- Không commit secret, đầu ra dựng, bộ nhớ đệm, khoá hay token.
- Phép đo hiệu năng chạy trên máy mục tiêu, lần lượt, dưới khoá máy.

---

## 11. Áp dụng

Bản lite thay bản trước từ đợt `K1-d1`, bắt đầu với `WP-K1-07`. Gói đã gộp, ghi chú bàn giao và báo cáo Reviewer cũ giữ nguyên định dạng. Giá trị `status` cũ (`submitted`, `passed`) chỉ còn trong file gói đã gộp.
