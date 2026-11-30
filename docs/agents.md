# Giao thức tác nhân

File này là nguồn duy nhất của **cách làm** cho đội xây dựng okol: Orchestrator, Builder, Reviewer.

Hai nguồn sự thật:

- File gói việc `build/packages/<id>.yaml` là nguồn duy nhất của **việc được giao**.
- File này là nguồn duy nhất của **cách làm**.
- Phiếu giao việc không chứa quy tắc; nó chỉ trỏ về hai nguồn trên.

Quy ước ngôn ngữ: tên file, khoá, giá trị enum và mã lỗi viết tiếng Anh. Thuật ngữ dùng tên chuẩn tiếng Việt trong `docs/glossary.md`. Mô tả và diễn giải viết tiếng Việt. Model, effort và quy tắc cứng nằm ở `CLAUDE.md`; quy tắc đặt tên nằm ở `docs/conventions.md`.

---

## 1. Vai

| Vai (`role`) | Việc | Được ghi | Không được |
| --- | --- | --- | --- |
| `orchestrator` | Chia mốc thành gói việc, cấp số ADR, giao gói, gộp khi Reviewer `pass` và CI xanh, mở điểm chờ người | `build/state.md`, `build/packages/`, `build/log/`, `build/ledger.jsonl`, `build/human.md` | Viết mã sản phẩm; gộp khi thiếu một trong hai điều kiện |
| `builder` | Làm một gói việc, tự chạy `verify`, viết ghi chú bàn giao | Đường dẫn trong `owns`, `build/handoff/<id>.md`, ADR được cấp | Ghi ngoài `owns`; nới ca thử hay ngưỡng; tự chọn số ADR |
| `reviewer` | Đọc file gói, diff và ghi chú bàn giao bằng ngữ cảnh mới, tự chạy lại `verify`, kết luận | `build/review/<id>[.r<n>].md` | Sửa mã; gộp; đọc lập luận của Builder ngoài ghi chú bàn giao |

Reviewer được đọc ghi chú bàn giao vì đó là tạo tác đã commit; Reviewer không đọc hội thoại hay tin nhắn của phiên Builder.

---

## 2. Định danh

- Tên phiên: `okol/<role>/<id>[/r<n>]`, ví dụ `okol/reviewer/WP-K0-N2/r2`.
- Tag phiên: `okol`, `<role>`, `<id>`, và `lane-<x>` nếu gói có làn.
- Mỗi gói việc một phiên Builder; lượt sửa của cùng gói dùng lại phiên đó.
- Mỗi lượt duyệt một phiên Reviewer mới (`r1`, `r2`…).
- Nhánh: `wp/<id viết thường>`, ví dụ `wp/k0-09`, `wp/k0-n2`.
- Commit ghi đúng phiên đã làm commit đó.
- Dòng sổ trong `build/ledger.jsonl` dùng tên phiên ở trường `session`.

---

## 3. Vòng đời gói việc

```
pending → assigned → submitted → in-review → (returned → submitted)* → passed → merged
                         ↘ blocked | needs-decision ↗
```

- `assigned`: Orchestrator tạo phiên Builder, đặt `status: assigned`.
- `submitted`: Builder mở pull request và báo `submitted`.
- `in-review`: Orchestrator tạo phiên Reviewer.
- `returned`: tăng `round`. Vượt `max_returns` thì dừng; Orchestrator chia lại gói hoặc mở điểm chờ người.
- `passed`: Reviewer `pass` và CI xanh trên đúng commit đã duyệt.
- `merged`: gộp khi Reviewer `pass` **và** CI xanh trên đúng head đang gộp. Nếu `main` đã đổi phần mã sau lần CI xanh thì merge `main` vào nhánh, chờ CI chạy lại, rồi mới gộp.
- Sau khi gộp:
  1. cập nhật file gói, `build/state.md`, `build/log/`, `build/ledger.jsonl`;
  2. lưu trữ phiên Reviewer;
  3. lưu trữ phiên Builder nếu làn không có gói kế ngay.

Khi nhánh của gói đang mở, Orchestrator chỉ được đổi `status`, `round`, `prior_review` trong file gói trên `main`, vì `check:owns` đọc `owns` từ `main`. Ngoại lệ duy nhất: khi Builder báo `needs-decision` vì việc trong `done` buộc phải sửa file ngoài `owns`, Orchestrator được **mở rộng** `owns` (không bao giờ thu hẹp) và các mục `done` đi kèm, ghi lý do ngay trong file gói và nhật ký.

---

## 4. File gói việc

Mẫu: `build/packages/_template.yaml`. Orchestrator điền đủ `context`, `env`, `ask_before`, `adr`, rồi commit file gói lên `main` **trước** khi giao.

| Khoá | Nghĩa |
| --- | --- |
| `id`, `goal`, `milestone`, `lane` | Định danh, một câu "gói xong thì hệ có thêm gì", mốc, làn |
| `depends` | Gói phải `merged` trước khi giao |
| `owns`, `reads`, `out_of_scope` | Được ghi, được đọc, không làm |
| `adr` | Số ADR Orchestrator cấp, ví dụ `"0011"`; `null` nếu gói không cần |
| `context` | Mỗi mục một `path` và một dòng `why` |
| `env` | Điều kiện môi trường: số lõi CI, máy mục tiêu, khoá máy |
| `ask_before` | Việc riêng của gói phải hỏi Orchestrator trước khi làm |
| `verify`, `extra_checks` | Lệnh chứng minh điều kiện xong; `extra_checks` là lệnh riêng của gói ngoài bộ chung |
| `done` | Điều kiện đo được bằng lệnh và mã thoát; luôn có "không file nào ngoài owns bị đổi" |
| `human_gate` | Điểm chờ người gắn với gói, hoặc `null` |
| `max_returns`, `round`, `prior_review` | Trần vòng, lượt hiện tại, file review của lượt trước |
| `status` | Một giá trị trong vòng đời ở mục 3 |

---

## 5. Phiếu giao việc

Tám mục, đúng thứ tự; mục rỗng ghi `-`, không bỏ.

```
# <ROLE> <id> r<n>

## 1. identity
role: <builder|reviewer>
package: <id>
round: <n>
branch: wp/<id viết thường>
lane: <x>

## 2. goal
<goal của file gói>

## 3. scope
owns: <...>
reads: <...>
out_of_scope: <...>
adr: <số | ->

## 4. context
- <path>: <why>
- env: <...>

## 5. round_context
<lượt 1: -. Lượt n: lý do trả lại, commit duyệt trước, phần cần xem lại>

## 6. done_when
verify:
- <lệnh>
extra_checks:
- <lệnh>
done:
- <mục>

## 7. ask_before
- <mục riêng của gói>
- (luôn có) đặt quy ước mới; đổi hợp đồng; ghi ngoài owns;
  số đo trái giả định thiết kế; câu cần xem hoặc nghe

## 8. report
Theo docs/agents.md mục 6.
Trước khi làm, đọc: CLAUDE.md, docs/agents.md, file gói, các mục trong context.
```

---

## 6. Báo cáo về Orchestrator

Dòng đầu cố định:

```
<ROLE> <id> [r<n>]: <status>
```

- Builder: `submitted` | `blocked` | `needs-decision`
- Reviewer: `pass` | `returned`

Các dòng sau đủ mọi khoá, đúng thứ tự; không có nội dung thì ghi `-`:

```
pr: <link | ->
commit: <sha>
verify: <lệnh>=<mã thoát>; ...
ci: green | red | pending | unchecked
blocking: <mỗi lỗi một dòng | ->
decisions: <câu hỏi đóng cho Orchestrator | ->
unchecked: <điều chưa kiểm | ->
detail: <build/handoff/... | build/review/...>
```

Quy tắc:

- Mã thoát là số thật đã chạy.
- Reviewer chỉ ghi `pass` khi đã đọc CI trên cùng commit. CI chưa xong thì ghi `ci: pending`; Orchestrator chờ CI.
- Chi tiết dài nằm trong ghi chú bàn giao hoặc báo cáo Reviewer; tin nhắn chỉ trỏ tới.

Orchestrator gửi phiên con:

```
ORCH → <id> [r<n>]: <yêu cầu một câu>
reason: <nguyên nhân đã kiểm>
do: <các bước>
constraints: <không rebase, không force-push, không nới ca thử...>
```

---

## 7. Quy tắc làm việc

- Merge `main` vào nhánh khi cần; không rebase, không force-push, không sửa lịch sử nhánh người khác.
- CI đỏ: tìm nguyên nhân gốc; chạy lại tối đa một lần; không tắt hay bỏ qua ca thử.
- Gặp mục `ask_before`: dừng, báo `needs-decision`.
- Không commit secret, đầu ra dựng, bộ nhớ đệm, khoá hay token.
- Phép đo hiệu năng chạy trên máy mục tiêu, lần lượt, dưới khoá máy.

---

## 8. Ghi chú bàn giao và báo cáo Reviewer

Ghi chú bàn giao `build/handoff/<id>.md` có đúng năm mục, theo thứ tự:

1. **Đã làm**
2. **Quyết định đã chọn**
3. **Chưa chắc**
4. **Số đo** (ghi `-` nếu gói không đo gì)
5. **Cách kiểm lại** (lệnh và mã thoát thật)

Báo cáo Reviewer `build/review/<id>.md` cho lượt 1, `build/review/<id>.r<n>.md` cho lượt n ≥ 2. Có đúng tám mục, mỗi mục một tiêu đề cấp hai, theo thứ tự:

| Mục | Nội dung |
| --- | --- |
| `verdict` | `pass` hoặc `returned`, kèm commit đã duyệt |
| `verify_rerun` | Bảng lệnh và mã thoát Reviewer tự chạy |
| `ci` | `green`, `red`, `pending` hoặc `unchecked`, kèm commit CI đã chạy |
| `done_check` | Từng mục `done` kèm bằng chứng |
| `scope_check` | File đổi so với `owns`; ca thử hay ngưỡng có bị nới không |
| `blocking` | Lỗi buộc trả lại, mỗi lỗi một dòng có đường dẫn |
| `non_blocking` | Ghi chú không chặn gộp; Orchestrator chuyển vào "Việc hoãn từ review" |
| `unchecked` | Điều Reviewer chưa kiểm và lý do |

---

## 9. Vòng lặp của Orchestrator

Khi giao gói:

1. Kiểm `depends` đã `merged` và không có điểm chờ người chặn.
2. Điền và commit file gói lên `main`.
3. Sinh phiếu giao việc (mục 5).
4. Tạo phiên con với tên, tag, model và effort đúng `CLAUDE.md`.

Khi nhận báo cáo:

1. Đọc dòng đầu; đối chiếu số liệu với GitHub hoặc file trước khi tin.
2. Xử lý theo trạng thái:
   - `submitted` → tạo phiên Reviewer.
   - `pass` và CI xanh đúng head → gộp.
   - `returned` hoặc CI đỏ → gửi `ORCH →` kèm nguyên nhân gốc.
   - `needs-decision` → tự quyết nếu thuộc quyền Orchestrator; nếu không, ghi `build/human.md` và hỏi chủ dự án.
3. Sau khi gộp: làm các bước ở mục 3.

Trả lời chủ dự án theo đúng ba kiểu quy định trong `CLAUDE.md`.

---

## 10. Áp dụng

Giao thức áp dụng cho mọi gói giao sau ngày 30/11/2026, bắt đầu từ gói đầu tiên sau `WP-K0-09`. `WP-K0-09` đang chạy theo cách cũ và không bị sửa file gói giữa chừng. Ghi chú bàn giao và báo cáo Reviewer đã gộp trước đó giữ nguyên định dạng cũ.
