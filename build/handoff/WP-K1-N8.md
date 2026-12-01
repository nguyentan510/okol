# Bàn giao WP-K1-N8 (vòng 1): needs-decision

## 1. Đã làm
- Merge `dot/k1-d1` (owns đã mở rộng) vào `wp/k1-n8`.
- Thêm lệnh `matrix-k1` vào `bench/src/cli.ts` và hàm `loadExistingProject` vào `bench/src/workspace.ts`; dùng lại `measureSegment`, `TreeSampler`, khoá máy. Không sửa `packages/render` hay file `bench/src` khác. Không thêm `bench/README.md` (không cần).
- Đo 24 lần (concurrency 1 đến 4, hai vòng xen kẽ, ba nguồn: `projects/v1`, `goldens/qua-trinh`, `goldens/so-sanh`) sau một lần khởi động mỗi phân đoạn bị bỏ. Kết quả: `bench/results/k1-concurrency.json` (có `lscpu`, `free`, từng lần: mức, nguồn, số khung, tổng giây, khung/giây, RSS đỉnh, hash lệch).
- ADR `docs/adr/0022-concurrency-sau-k1.md`: bảng kết quả, so với K0, đề xuất giữ 4.

## 2. Số đo chính
Gộp cả năm nguồn-lượt: mức 1, 2, 3, 4 cho 8,28, 16,21, 23,00, 29,17 khung/giây; RSS đỉnh 741, 987, 1.197, 1.440 MB. Hash khung lệch 0 trên mọi lần.

## 3. Quyết định cần có
`goldens/qua-trinh` ở concurrency 4: hai lần đo 30,75 và 26,78 khung/giây, lệch 14,8% (trên ngưỡng 10% của `ask_before`). Mọi ô khác lệch dưới 8%. Thứ tự không đổi. Chi tiết ở ADR, mục "Độ nhiễu".

## 4. Lưu ý
- Lần chạy `matrix-k1` đầu bị công cụ dừng giữa chừng (hết thời gian chờ lệnh nền); đã chạy lại từ đầu, số đo là của lần chạy lại. Gói webpack trúng đệm lúc đo nên tổng giây không gồm chi phí gói lần đầu.
- Khung/giây ở đây tính trên cả pha `render` (ADR 0011), không so thẳng từng số với K0.
- Đề xuất concurrency giữ 4, không đổi mặc định.

## 5. Chưa kiểm
Nguyên nhân chênh 14,8%; chi phí gói lần đầu; cảnh nặng; dựng song song hai phân đoạn; máy thứ hai.
