// Mô-đun ảo do bộ dựng sinh cho từng phân đoạn (webpack alias): danh sách thành phần `Scene` của các cảnh, theo thứ tự trong đặc tả.
declare module "okol-scenes" {
  import type { ComponentType } from "react";
  export const SCENES: readonly ComponentType[];
}
