# 0008 — Provider Claude, `okol doctor`, phong bì và sổ

`@okol/agents` ở K0 nối một provider là Claude qua hai đường (subscription chính, API phụ); trên đường subscription, Claude đọc được ảnh và không đọc được video lẫn âm thanh.

## Bối cảnh

Gói `WP-K0-07` cần một bộ chuyển provider để phần còn lại của okol chỉ gọi `ask(phong bì)`, một lệnh `okol doctor` để dò đường và năng lực, và một sổ ghi đường đã dùng. Thiết kế (`docs/design.md`, mục "Provider") để mở câu hỏi "Claude có đọc video, âm thanh không" và yêu cầu `okol doctor` xác nhận. Điểm chờ 0: provider đầu tiên là Claude, đường subscription, chủ dự án đã xác nhận điều khoản (30/11/2026). Tự chuyển đường hoãn tới K5: gói này chỉ trả `status: quota`.

## Phép thử đã chạy và kết quả

Chạy ngày 30/11/2026 bằng `pnpm --filter @okol/agents run doctor` trên container cloud (Linux x64, Node 22), model `claude-sonnet-5-5`, CLI Claude 2.1.332. (`pnpm doctor` trần là lệnh có sẵn của pnpm, không chạy script của package.)

**Đường có mặt.** Đường subscription có mặt: `claude auth status` báo `loggedIn=true`, `authMethod=oauth_token`. Đường API không có mặt: biến `ANTHROPIC_API_KEY` không đặt trong môi trường này, nên đường API chưa được thử ở lần chạy thật nào.

**Đường lời gọi thử thật sự đi.** Tiến trình con chạy với `ANTHROPIC_API_KEY` và `ANTHROPIC_AUTH_TOKEN` bị bỏ khỏi môi trường. Luồng `stream-json` của CLI mở đầu bằng sự kiện `system/init` có trường `apiKeySource`; giá trị `none` nghĩa là CLI dùng đăng nhập, không dùng khoá. Cả sáu lời gọi thử báo `none`, nên `usedRoute = subscription` và `routeConfirmed = true`. Lệch giữa đường phong bì đòi và đường đã đi bị coi là lỗi (`AGENTS_ROUTE_MISMATCH`).

**Năng lực trên đường subscription** (mỗi phép thử một lần; tệp thử không mang đáp án trong tên):

| Năng lực | Kết quả | Độ trễ | Phép thử |
| --- | --- | --- | --- |
| `text` | `ok` | 2–5 giây | Trả lời đúng "pong" |
| `schema` | `ok` | 2 giây | `--json-schema`, đối tượng `{name, age}` đúng giá trị |
| `image` | `ok` | 3 giây | PNG hai nửa xanh dương và vàng, qua công cụ Read; trả đúng "left=blue, right=yellow" |
| `video` | `fail` | 4–7 giây | MP4 hai nửa xanh dương và vàng (ffmpeg). Model báo công cụ Read không đọc được tệp video |
| `audio` | `fail` | 6–12 giây | WAV âm thuần 1.337 Hz. Model báo không đọc được tệp âm thanh |
| `web` | `ok` | 6–9 giây | Công cụ WebFetch lấy `https://example.com`, trả đúng tiêu đề "Example Domain" |

Lần chạy đầu cho `audio: ok` vì tên tệp thử là `tone-1337.wav`, tức là đáp án nằm trong tên tệp. Đã đổi tên thành `tone.wav` và chạy lại: `audio` thành `fail`. Kết quả `ok` của lần đầu bị loại. Bài học ghi lại: tên tệp thử không được chứa đáp án.

**Lời gọi thật theo hợp đồng mẫu `script.beat`.** Lệnh riêng `pnpm --filter @okol/agents run smoke:contract` (không nằm trong `pnpm test`) gửi một phong bì `envelope.request` qua `ask` tới Claude bằng đường subscription, với schema `script.beat` gửi qua `--json-schema`, rồi chạy bốn bước kiểm.

- Lần chạy đầu: `status: error`, mã `AGENTS_CLI_NO_RESULT`. CLI từ chối schema vì `$schema` draft 2020-12 do `toJsonSchema` sinh ra ("no schema with key or ref"). Đã sửa: `providerSchema` bỏ `$schema` trước khi gửi.
- Lần chạy sau (30/11/2026, `claude-sonnet-5-5`): `status: ok`, `route: subscription`, đầu ra qua Zod đạt `script.beat`.
- Dòng sổ tương ứng (không có gì nhạy cảm): `{"ticket":"v0:script.beat:c1.b01:1","project":"v0","runId":"run-2026-11-30-smk1","contract":{"name":"script.beat","version":"1.0"},"route":"subscription","provider":"anthropic","model":"claude-sonnet-5-5","status":"ok","attempts":1,"inputTokens":4346,"outputTokens":366,"startedAt":"2026-11-30T07:38:08.166Z","finishedAt":"2026-11-30T07:38:12.421Z"}`

**Giới hạn của kết luận.** `video` và `audio` hỏng là kết quả của đường *CLI Claude qua công cụ Read*, không phải của mọi cách gửi. Đường API chưa thử (không có khoá), và gói này chưa có bước gửi video hoặc âm thanh qua API; doctor ghi các năng lực đó là `unknown` kèm lý do, không ghi `ok`.

## Quyết định

| Thứ | Giá trị |
| --- | --- |
| Giao diện cho phần còn lại của okol | `Agent.ask(request: EnvelopeRequest): Promise<EnvelopeResponse>`. Tên provider và đường chỉ nằm trong `ProviderTransport` |
| Transport | `ClaudeCliTransport` (subscription, đường chính) và `ClaudeApiTransport` (API, đường phụ); `FakeTransport` cho ca thử, không mạng |
| Khoá và token | Không đọc, không in, không ghi. Đường subscription bỏ khoá khỏi môi trường tiến trình con. Đường API chỉ đưa khoá vào header ở mỗi lời gọi. `assertNoSecrets` chặn ghi `providers.json` và dòng sổ nếu nội dung chứa giá trị biến khoá hoặc khớp mẫu token |
| Tiến trình con | Chạy trong thư mục tạm, để CLI không nạp `CLAUDE.md` của repo. `--tools` chỉ liệt kê công cụ cần cho phép thử (`Read`, `WebFetch`) |
| `idempotencyKey` | `hash(tên hợp đồng, phiên bản hợp đồng, vân tay đầu vào)`; vân tay đầu vào là hash dạng chuẩn hoá của `input`. Khoá sai thì ném `AGENTS_IDEMPOTENCY_MISMATCH` trước khi gọi |
| `promptHash` | sha256 của nội dung prompt; nếu truyền `promptText` cho `ask` thì phải khớp |
| Bốn bước sau mỗi lời gọi | (1) kiểm trạng thái của transport, (2) kiểm bằng Zod theo hợp đồng trong đăng ký, (3) tham chiếu chéo: chưa làm ở gói này, (4) ghi dạng chuẩn hoá và `outputFingerprint` |
| Sáu `status` | `ok`; `invalid` (không phải JSON hoặc sai hợp đồng, kèm JSON Pointer); `truncated` (`stop_reason: max_tokens`); `refused` (`stop_reason: refusal`); `quota` (http 429 hoặc thông báo chạm giới hạn); `error` (hết giờ, lỗi CLI hoặc máy chủ, lệch đường) |
| Hạn ngạch | Chỉ trả `quota`; không gọi lại, không chuyển đường |
| Sổ | `<thư mục>/ledger.jsonl`, một dòng `ledger.entry` mỗi lời gọi, ghi `route` là đường đã đi (theo bằng chứng của transport, không phải đường đã xin). `attempts` là số lần gọi cùng phiếu, tính cả lần đầu |
| Token | `inputTokens` gồm token đầu vào, token tạo đệm và token đọc đệm do CLI báo; `outputTokens` là token đầu ra. Không ghi tiền |
| Nguyên văn | `<thư mục>/raw/<phiếu>.<lần>.request.json` (phong bì), `.response.txt` (phản hồi nguyên văn), `.meta.json` (thời gian, số lần chạm giới hạn, đường đã đi, kết quả). Dấu `:` trong phiếu đổi thành `_` |
| Số lần chạm giới hạn | Hợp đồng `ledger.entry` không có trường này (`strictObject`), nên số lần chạm giới hạn nằm trong `.meta.json`. Mỗi lời gọi tối đa một lần chạm (`quota` thì 1, còn lại 0), vì CLI không báo số lần |
| `providers.json` | Ghi ở gốc repo (không lưu git, có trong `.gitignore`), dạng chuẩn hoá. Mảng `providers[].routes[].capabilities[]`, mỗi năng lực có `status` là `ok`, `fail` hoặc `unknown`, độ trễ và lý do |
| Quy ước kết quả dò | `ok` chỉ khi lời gọi hoàn tất và đáp án đúng. Đáp án sai là `fail`. Lỗi hạ tầng, hạn ngạch, bị cắt, bị từ chối, hoặc năng lực transport không thử được: `unknown` kèm lý do |
| Phiếu của doctor | `v0:doctor.probe:<năng lực>:<lần>` với hợp đồng giả `doctor.probe` 1.0; doctor gọi transport trực tiếp, không qua `ask`, nhưng vẫn ghi sổ vào `.cache/agents/doctor/` |
| Lệnh chạy thật | `pnpm --filter @okol/agents run doctor`. Không nằm trong `pnpm test` |

## Đường lùi

- CLI Claude đổi định dạng `stream-json` hoặc bỏ `apiKeySource`: `routeConfirmed` thành `false` và doctor ghi `usedRoute: null`; ca thử `claude.test.ts` kiểm bộ đọc luồng bằng dữ liệu dựng, không bắt được lệch định dạng thật. Đường lùi là xác nhận đường bằng `claude auth status` cộng việc bỏ khoá khỏi môi trường.
- Cần video hoặc âm thanh từ Claude: thử đường API với bước gửi tệp trong một gói sau; nếu vẫn không được thì giữ kết luận thiết kế hiện hành (duyệt chuyển động bằng dải khung và số đo, nghe là việc của người).

## Chưa kiểm

- Đường API: chưa có khoá trong môi trường này, nên `ClaudeApiTransport` mới được thử bằng `fetch` giả. Định dạng `output_config.format` cho schema **cần kiểm chứng** khi có khoá.
- Video và âm thanh qua đường API.
- Hành vi khi chạm hạn ngạch thật của gói subscription: mẫu nhận diện hạn ngạch (`usage limit`, `rate limit`, http 429) mới được thử bằng dữ liệu dựng.
- Tập con schema `okol-strict`: mới chứng minh với `script.beat`; các hợp đồng khác chưa gửi qua CLI thật.
- Tham chiếu chéo (bước 3) và bộ nhớ đệm theo `idempotencyKey`: để gói sau.
