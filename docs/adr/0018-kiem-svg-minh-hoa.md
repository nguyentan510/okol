# 0018 — Quy tắc kiểm SVG minh hoạ

Lệnh `node packages/verify/art/cli.ts --project v1` kiểm mọi `projects/<dự án>/art/*.svg` và độ phủ so với bảng phác. Thoát 0 khi sạch, 1 khi có lỗi, 2 khi thiếu đầu vào.

## Bối cảnh

- `docs/conventions.md` mục 2 và 5.1: tài sản là `art/<slug>.svg`, bộ phận trong SVG có `id` kebab-case.
- `docs/plan.md` WP-K1-04: SVG không chứa chữ, bộ phận có tên để chuyển động, mọi bộ phận bảng phác nhắc tới đều có trong file.
- Bảng phác `projects/v1/board/*.json` chỉ liệt kê diễn viên (`actors`) và nhãn mô tả; không có danh sách bộ phận.

## Quyết định

| Thứ | Quy tắc | Mã lỗi |
| --- | --- | --- |
| Hợp lệ | XML đúng cú pháp, một phần tử gốc `<svg>`, có `xmlns` SVG và `viewBox` | `VERIFY_ART_INVALID_XML`, `VERIFY_ART_NOT_SVG`, `VERIFY_ART_NO_NAMESPACE`, `VERIFY_ART_NO_VIEWBOX` |
| Không chữ | Cấm `text`, `tspan`, `textPath`, `foreignObject`, `font`, `font-face`, `glyph`. Chữ trong video là chữ thiết kế do `@okol/kit` vẽ, không nằm trong SVG | `VERIFY_ART_TEXT_ELEMENT` |
| Không bitmap, không mã | Cấm `image`, `script`, `iframe`, `audio`, `video`, `object`, `embed`, thuộc tính `on*` | `VERIFY_ART_FORBIDDEN_ELEMENT` |
| Không tham chiếu ngoài | `href` và `xlink:href` chỉ được dạng `#id`; `url()` chỉ trỏ `#id`; cấm địa chỉ http(s), `data:` | `VERIFY_ART_EXTERNAL_REF` |
| Không font ngoài | Cấm `font-family`, `font`, `@font-face`, `@import` ở thuộc tính và khối `<style>` | `VERIFY_ART_FONT` |
| id | kebab-case `^[a-z0-9]+(-[a-z0-9]+)*$`, không lặp trong một file | `VERIFY_ART_BAD_ID`, `VERIFY_ART_DUPLICATE_ID` |
| Độ phủ diễn viên | Diễn viên cần minh hoạ = `actors` của mọi file board trừ diễn viên có mục trong `designText` (đó là chữ thiết kế). Mỗi diễn viên `<id>` cần file `art/<id>.svg` chứa phần tử `id="<id>"` | `VERIFY_ART_MISSING_ACTOR`, `VERIFY_ART_MISSING_PART` |
| Độ phủ bộ phận | Bảng phác không khai bộ phận, nên bộ phận khai trong `packages/verify/art/parts.<dự án>.json` (rút từ nhãn trong bảng phác). Mỗi bộ phận khai phải có `id` tương ứng trong file; diễn viên thiếu trong manifest hoặc manifest có diễn viên lạ đều lỗi | `VERIFY_ART_MISSING_PART`, `VERIFY_ART_NO_MANIFEST`, `VERIFY_ART_UNKNOWN_ACTOR` |

Phạm vi `id`: duy nhất trong từng file, không duy nhất giữa các file (nhiều file cùng có `khung-may`, `den-1`). Mã cảnh nhúng SVG phải chọn bộ phận theo gốc `id="<diễn viên>"`, không theo id trần toàn trang.

## Phép thử

- `node --test packages/verify/art/svg-check.test.ts`: mỗi điều cấm có một ca hỏng, ca hợp lệ, độ phủ thiếu file/id/bộ phận/manifest, và lệnh CLI thoát 0 trên `projects/v1/art/`, thoát 2 khi thiếu đầu vào.

## Đường lùi

Quy tắc là mã thuần trong `packages/verify/art/`; sửa manifest hoặc bỏ một điều cấm không đổi hợp đồng nào. Bộ phận của K2 khai thêm vào manifest cùng gói minh hoạ.
