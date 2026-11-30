# 0002 — Phiên bản Zod

`@okol/contracts` ghim chính xác Zod 4.6.7, đúng bản mà Remotion 4.0.547 dùng; một schema Zod 4.6.7 truyền vào `schema` của `<Composition>` qua được kiểm kiểu, kể cả việc suy kiểu `defaultProps`.

## Bối cảnh

Hợp đồng là schema Zod (`docs/GLOSSARY.md`, mục "hợp đồng"). Từ K1, `props` của cảnh mẫu và của composition sẽ được kiểm bằng chính các schema này qua prop `schema` của Remotion, nên Zod của `@okol/contracts` phải là bản Remotion nhận. Gói `WP-K0-02` yêu cầu kiểm phụ thuộc thật trong `node_modules`, không dựa vào tài liệu.

## Phép thử đã chạy và kết quả

Chạy ngày 30/11/2026 trên máy của Builder (Linux, Node 22.23.5, pnpm 10.28.0), sau `pnpm install --frozen-lockfile` trên `main` tại `e6286b5`.

| Phép thử | Kết quả |
| --- | --- |
| Đọc `peerDependencies` của `remotion@4.0.547` | Chỉ có `react` và `react-dom` (`>=16.8.0`). Remotion lõi không khai Zod là peer dependency |
| Đọc `devDependencies` của `remotion@4.0.547` | `zod: 4.6.7` (bản Remotion dùng khi build và thử) |
| Đọc kiểu `remotion/dist/cjs/any-zod-type.d.ts` | `AnyZodObject = z3.AnyZodObject \| z4.$ZodObject \| StandaloneZodV3Object`, import kiểu từ `zod/v3` và `zod/v4/core`: Remotion nhận cả Zod 3 và Zod 4 về mặt kiểu |
| Duyệt mọi package `@remotion/*@4.0.547` trong `node_modules/.pnpm` | `@remotion/studio-protocol`, `@remotion/media` khai `dependencies.zod = 4.6.7`; `@remotion/cli`, `@remotion/studio`, `@remotion/zod-types` có `zod 4.6.7` trong `devDependencies`. Không package nào dùng bản Zod khác |
| `pnpm-lock.yaml` sau khi thêm `@okol/contracts` | Chỉ có một bản `zod@4.6.7` trong toàn repo |
| Thử kiểu tạm trong `tools/smoke` (đã xoá, không commit): một `z.strictObject` của Zod 4.6.7 truyền vào `<Composition schema={...} defaultProps={...}>` | `tsc --noEmit` thoát 0. Đổi `defaultProps` sai kiểu (chuỗi cho trường `z.int()`) thì `tsc` báo `TS2322`: Remotion suy kiểu props từ schema đúng |
| `z.toJSONSchema` của Zod 4.6.7 trên mọi hợp đồng v0 | Sinh được, phẳng, `additionalProperties: false` ở mọi object (ca thử `src/json-schema.test.ts`) |

## Quyết định

| Thứ | Giá trị |
| --- | --- |
| Phiên bản | `zod` 4.6.7, ghim chính xác trong `packages/contracts/package.json` |
| Cách import | `import { z } from "zod"` (API Zod 4 ở gốc package) |
| Sinh JSON Schema | `z.toJSONSchema` có sẵn trong Zod 4; không thêm `zod-to-json-schema` |

Zod 4 được chọn thay vì Zod 3 vì Remotion 4.0.547 tự dùng Zod 4.6.7, và vì Zod 4 sinh JSON Schema không cần thư viện ngoài.

## Đường lùi

- Remotion đổi bản Zod khi nâng Remotion: nâng Zod của `@okol/contracts` cùng gói tuần tự nâng Remotion, chạy lại ca thử của package này và phép thử kiểu ở trên.
- Một API dùng Zod của Remotion (ví dụ Studio) đòi đúng instance Zod của nó: vì pnpm chỉ giữ một bản `zod@4.6.7`, hai bên đã chung một bản; nếu sau này lệch, thêm `zod` vào `overrides` của gốc repo qua gói tuần tự.

## Chưa kiểm

- Chưa dựng thật một composition có `schema` (chỉ kiểm kiểu). Việc này thuộc gói dùng cảnh mẫu đầu tiên.
- Chưa thử Remotion Studio đọc schema của `@okol/contracts`.
