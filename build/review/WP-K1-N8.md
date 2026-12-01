# Duyệt WP-K1-N8 (vòng 1)

## verdict

pass. Commit đã duyệt: 4a136773372db4756dfef44d2e552995546c4c65 (nhánh `wp/k1-n8`, cơ sở `dot/k1-d1`). Không có lỗi chặn.

## verify_rerun

Chạy tại worktree Reviewer, detached HEAD ở commit trên, từng lệnh đơn:

| Lệnh | Mã thoát |
| --- | --- |
| `pnpm install --frozen-lockfile` | 0 |
| `pnpm check:owns -- --package WP-K1-N8 --base dot/k1-d1` | 0 (5 file đổi, đều trong owns) |
| `pnpm typecheck` | 0 |
| `pnpm test` | 0 (28 đạt, 0 lỗi) |
| `node -e "JSON.parse(...k1-concurrency.json...)"` | 0 |

Không chạy lại phép đo đầy đủ (theo chỉ đạo của Orchestrator) và không chạy lần đo tái lập nhỏ; xem mục notes.

## done_check

- Đo một mình, ghi `lscpu` và `free`: file kết quả có `machine.lscpu` (không rỗng), `machine.free` (RAM 16.087 MB), `nproc`, `lockHeld: true`. Mã `matrix-k1` chạy trong `main()` sau `acquireLock`, nên giữ khoá máy. Việc "không Builder nào khác chạy" là lời khai của Builder, Reviewer không kiểm được.
- Bốn mức, hai lần xen kẽ, ba nguồn, bỏ lần khởi động: đạt. Mã lặp `repetition` ngoài, `concurrency` 1 đến 4 giữa, nguồn trong cùng; 24 lần đo, mỗi (mức, nguồn) đúng hai lần. Khởi động: một lần ở concurrency 2 trên mỗi phân đoạn trước vòng đo, ghi riêng ở `warmup` (5 phân đoạn), không lẫn vào `runs`.
- Dùng lại công cụ có sẵn: `measureSegment` (từ `./phases.ts`), `TreeSampler` và `peak` (từ `./sampler.ts`), khoá máy (`acquireLock` ở `main`). Không viết công cụ mới; `workspace.ts` chỉ thêm `loadExistingProject`.
- Trường từng lần: mức (`concurrency`), nguồn (`source`), `frames`, `totalSeconds`, `fps`, `peakRssMb` (kèm `renderSeconds`, `processesMax`, hash lệch). Đủ.
- Hash khung: mã so từng khung với lần đầu của cùng phân đoạn, cộng vào `hashMismatchesTotal`, thoát lỗi nếu khác 0. File kết quả: `hashMismatchesTotal` = 0; `differingFramesVsFirstRun` = 0 ở cả 24 lần.
- ADR 0022 đối chiếu với JSON, tính lại độc lập từ `runs`: trung bình khung/giây, tổng giây, RSS đỉnh của 12 ô khớp bảng (ví dụ `projects/v1` mức 4: 28,55 từ giá trị thô, ADR ghi 28,56, chênh làm tròn; RSS 1.440; `so-sanh` mức 4: 31,77, 1.230). Gộp theo mức (tổng khung chia tổng giây dựng khung): 8,28 / 16,21 / 23,00 / 29,17, RSS 741 / 987 / 1.197 / 1.440 MB; khớp. Tỷ lệ 1,96 / 2,78 / 3,52 khớp.
- Số K0 trong ADR (17,8; 22,9; 28,3; RSS 2.459 MB) khớp `docs/k0-report.md`. ADR nói rõ cách tính khác (pha `render` gồm mở Chrome và khởi động, K0 tách riêng) nên chỉ so hình dạng.
- ADR có bảng, mục so với K0, đề xuất giữ 4 kèm lý do và điều kiện, mục "Độ nhiễu" ghi ô lệch 14,8% (30,75 và 26,78, tính lại khớp), hai ô mức 4 khác lệch 4,8% và 7,9% (khớp), và nêu thứ tự không đổi. Đạt quyết định Orchestrator.
- Không file nào ngoài owns bị đổi: `check:owns` mã 0.

## scope_check

Diff `dot/k1-d1...4a13677` gồm 5 file: `bench/results/k1-concurrency.json`, `bench/src/cli.ts`, `bench/src/workspace.ts`, `docs/adr/0022-concurrency-sau-k1.md`, `build/handoff/WP-K1-N8.md` (bàn giao theo giao thức). Không đụng `packages/render`, `packages/contracts`, `fixtures/`, `okol.thresholds.json`, lõi `packages/kit`. Không sửa ca thử hay ngưỡng. ADR dùng đúng số 0022. Gói loại A, đúng. Reviewer không kiểm remote nên không xác nhận nhánh `wp/*` chưa bị đẩy.

## notes

- Chưa kiểm: không chạy lại phép đo (máy dùng chung, theo chỉ đạo) và không chạy lần tái lập nhỏ; số đo chỉ được kiểm về tính nhất quán nội bộ và khớp giữa ADR và JSON.
- Sự cố lần chạy đầu bị dừng rồi chạy lại từ đầu đã được ADR và bàn giao nêu; JSON là của một lần chạy hoàn chỉnh (24 lần đo, số thứ tự 1 đến 24).
- Nhận xét nhỏ, không chặn: cột RSS trong ADR là lần cao hơn trong hai lần (cực đại), đã khai rõ. Số K1 và K0 ở mức 3, 4 gần nhau dù định nghĩa khác; ADR đã cảnh báo không so từng số.
- Trạng thái ADR là "đề xuất, chờ chủ dự án xác nhận"; đề xuất giữ 4 nên không đổi mã. Chủ dự án cần ghi nhận nhiễu 14,8% theo quyết định đã chốt.
