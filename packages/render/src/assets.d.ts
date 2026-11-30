// Mô-đun ảo do bộ dựng sinh cho mỗi gói chung (webpack alias): bảng thành phần `Scene` của mọi cảnh mã trong dự án, khoá bằng đường dẫn file cảnh so với thư mục dự án.
declare module "okol-scenes" {
  import type { ComponentType } from "react";
  export const SCENES: Readonly<Record<string, ComponentType>>;
}
