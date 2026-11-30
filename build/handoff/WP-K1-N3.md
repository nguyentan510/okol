# Ghi chú bàn giao WP-K1-N3

## 1. Đã làm

- `packages/kit/src/lint/lint.ts`: lint theo dõi bí danh trên văn bản đã bỏ chuỗi, không thêm phụ thuộc.
  - Phép gán `tên = <đối tượng cấm>` (`const g = globalThis`, `const D = Date`, `const M = Math`, `const P = performance`, `const c = crypto`), kể cả chuỗi bí danh (`g2 = g`), ép kiểu `as`, kiểu khai báo, và `g.Date` / `g["Date"]`.
  - Phép tách `const { random } = Math`, `{ now: n } = performance`, `{ fetch: f } = globalThis`, `{ Date: D } = globalThis`.
  - Dùng bí danh: `g.fetch`, `g["fetch"]`, `D.now()`, `D["now"]()`, `new D()` không tham số.
  - `globalThis["Date"].now()` và `globalThis["Math"]["random"]()` (khoá chuỗi trên đối tượng toàn cục).
  - Chuỗi tuỳ chọn `?.`: `Math?.random()`, `Math?.["random"]()`, `globalThis?.fetch(...)`, lọt ở bản cũ.
  - Bỏ trùng vi phạm cùng mã, dòng, thông điệp.
- `packages/kit/src/lint/lint.test.ts`: 24 ca hỏng mới (mỗi cách một ca), một ca bí danh vô hại không bị bắt, một ca số dòng. Đã chạy lại với `lint.ts` cũ: 24 ca mới đều đỏ; với bản mới đều xanh.
- `packages/kit/scripts/spike-verdict.ts` (mới) và `spike.ts`: spike thoát 1 khi một cảnh dựng hỏng hoặc hash lệch ở một trong hai phép so (cùng mã `concurrency` 1 hai lần; 1 so với N); thoát 2 như cũ khi dùng sai. Kết quả vẫn được in và ghi `spike-results.json` trước khi thoát. Thông báo `KIT_SPIKE_MISMATCH: ...` ra stderr.
- `packages/kit/src/lint/spike-verdict.test.ts`: 4 ca thử cho đường đạt, lệch cùng mã, lệch 1 so với N, dựng hỏng hoặc thiếu kết quả. Đặt trong `src/lint/` vì `pnpm test` của kit chỉ quét `src/**/*.test.ts` và `package.json` nằm ngoài `owns`.
- `packages/kit/scripts/lint-scenes.ts`: lệnh không đối số kiểm thêm `harness/` (luật mã kit).

## 2. Quyết định đã chọn

- Giữ cách làm bằng văn bản; không đổi sang cây cú pháp, nên không chạm `ask_before`. Mọi ca nêu trong gói bắt được.
- Dựng lại mã thoát spike: cả "dựng hỏng" cũng thoát 1 (trước đây `runSpike` nuốt lỗi dựng và thoát 0, trái với câu "chỉ bắt lỗi dựng" của ADR 0010). Đây là đổi hành vi so với đầu file cũ; đầu file đã sửa theo.
- Mã thoát 1 cho lệch/hỏng, 2 giữ cho dùng sai và lệnh hỏng, để CI phân biệt được.

## 3. Chưa chắc

- ADR 0005 mục "Lint" và ADR 0010 hàng "Kiểm tất định và spike trong CI" ghi spike thoát 0 khi lệch và lint lọt `const f = fetch`; hai chỗ này giờ lỗi thời. Gói không có số ADR (`adr: -`) và `docs/` ngoài `owns`, nên chưa sửa; đề nghị Orchestrator ghi vào ADR sau.
- Spike thoát 1 khi lệch nên `spike-motion-blur` (khai `determinism: relaxed`, chạy WebGL phần mềm) có thể làm job CI đỏ nếu trên runner nào đó hash lệch. Chưa gặp; trước đây lệch đó bị bỏ qua. Cần chủ dự án biết nếu muốn cảnh nhoè chỉ cảnh báo.
- Vẫn lọt (lint không phân tích kiểu hay luồng): tham số hàm `(g => g.fetch())(globalThis)`, khoá tính toán `Math[k]`, `Reflect.get(Math, "random")`, `eval`, `new Function`, tách lồng nhau `{ Math: { random } } = globalThis`, tên bí danh bị che bởi biến khác cùng tên. Muốn bắt cần cây cú pháp (phụ thuộc mới, hỏi chủ dự án) hoặc một quy ước mới (cấm khoá tính toán trên đối tượng toàn cục); chưa làm.
- Bí danh theo dõi theo tên trong cả file, không theo phạm vi: `const g = globalThis` ở một hàm khiến mọi `g.fetch` trong file bị bắt. Thiên về bắt thừa; không có ca sai trên mã hiện có.

## 4. Số đo

- `pnpm --filter @okol/kit run spike`: 94 s (1 lần chạy), cả hai cảnh `sameCodeTwiceConcurrency1` = 0, `concurrency1VsN` = 0.

## 5. Cách kiểm lại

| Lệnh | Mã thoát |
| --- | --- |
| `pnpm install --frozen-lockfile` | 0 |
| `pnpm test` (kit 60/60 ca; các package khác đạt) | 0 |
| `pnpm typecheck` | 0 |
| `pnpm --filter @okol/kit test` | 0 |
| `pnpm --filter @okol/kit run lint:scenes` | 0 |
| `pnpm --filter @okol/kit run spike` | 0 |
| `pnpm check:owns -- --package WP-K1-N3 --base origin/main` | 0 |
