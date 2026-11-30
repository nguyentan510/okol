# Báo cáo K0: lát cắt dọc trên máy mục tiêu

Gói việc `WP-K0-09`, đo ngày 30/11/2026. Lát cắt dọc chạy trọn: giọng → dựng phân đoạn → nối không nén lại → ghép tiếng, bằng các package hiện có, không sửa module nào. Kết quả ngắn: lát cắt 265 khung (8,83 giây) chạy xong ở cả `concurrency` 3 và 4 với số khung cuối đúng bằng số khung timeline; ngắt tiến trình bằng SIGKILL rồi chạy tiếp không dựng lại phân đoạn đã xong; hash khung trùng ở mọi `concurrency` từ 1 tới 4. Khung/giây tăng theo `concurrency` (17,8 → 22,9 → 28,3), nhưng **chi phí cố định mỗi phân đoạn (gói webpack, 9–14 giây) chiếm 59–70% tổng thời gian**, nên đổi `concurrency` ít đổi tổng thời gian. Việc đáng làm nhất tiếp theo là gói sửa bundle dùng chung (mục "Lỗi và đề xuất gói sửa").

## Máy và cách đo

Máy mục tiêu theo HG-0 (`build/HUMAN.md`, lời giao việc): container cloud của môi trường này, 4 lõi, không GPU. Đầu ra thật của các lệnh, lấy trước khi đo:

```
$ lscpu
Architecture:                            x86_64
CPU op-mode(s):                          32-bit, 64-bit
Address sizes:                           52 bits physical, 57 bits virtual
Byte Order:                              Little Endian
CPU(s):                                  4
On-line CPU(s) list:                     0-3
Vendor ID:                               GenuineIntel
Model name:                              Intel(R) Xeon(R) Processor @ 2.30GHz
CPU family:                              6
Model:                                   173
Thread(s) per core:                      1
Core(s) per socket:                      4
Socket(s):                               1
Stepping:                                1
BogoMIPS:                                4600.00
Hypervisor vendor:                       KVM
Virtualization type:                     full
L1d cache:                               192 KiB (4 instances)
L1i cache:                               256 KiB (4 instances)
L2 cache:                                8 MiB (4 instances)
L3 cache:                                504 MiB (1 instance)
NUMA node(s):                            1
NUMA node0 CPU(s):                       0-3

$ nproc
4

$ free -m
               total        used        free      shared  buff/cache   available
Mem:           16087         666       11978          12        3749       15420
Swap:              0           0           0

$ df -h
Filesystem               Size  Used Avail Use% Mounted on
/dev/vda                 252G   12G   57G  18% /
/dev/vdc                 418M  382M   28M  94% /opt/claude-code
/dev/vdd                  49M   32M   16M  68% /opt/env-runner
model_tools_unavailable  4.0K     0  4.0K   0% /mnt/sandboxing/model_tools_env/v1/python

$ uname -a
Linux vm 6.18.44-fc-v880 #1 SMP PREEMPT_DYNAMIC @0 x86_64 x86_64 x86_64 GNU/Linux
```

| Điều kiện | Giá trị |
| --- | --- |
| Hệ điều hành | Ubuntu 24.04.5 LTS |
| Node, Remotion, Chrome | Node 22.23.5, Remotion 4.0.547, Chrome Headless Shell 158.0.8127.2 (`docs/adr/0001-toolchain-versions.md`) |
| Đĩa trống | 57 GB trên `/` (plan đòi ít nhất 50 GB) |
| RAM | 16.087 MB tổng (khoảng 15,7 GiB; plan ghi 16 GB) |
| Khoá máy | Mọi số đo lấy dưới khoá `bench/.lock` (tạo kiểu `O_EXCL`, gitignore trong `bench/.gitignore`, thu hồi khi tiến trình giữ khoá đã chết). Các phép đo chạy lần lượt, không song song. Orchestrator bảo đảm không phiên con nào khác chạy trong lúc đo; bench không tự kiểm được điều đó |
| Cảnh | Cảnh bằng mã do bench viết (`bench/src/workspace.ts`): ba hình tròn có gradient và bóng đổ, phụ đề, bám mốc lời. Đây là cảnh **đơn giản**; số khung/giây của cảnh thật có thể thấp hơn |
| Đo RAM | Cứ 500 ms đọc `/proc/<pid>/status` (`VmRSS`) của tiến trình bench và mọi con cháu (Chrome, FFmpeg), cộng lại. Tổng RSS đếm trùng trang dùng chung giữa các tiến trình Chrome nên cao hơn RAM thật; PSS (`smaps_rollup`) được ghi thêm nhưng nhiều mẫu không đọc được (tiến trình vừa chết), nên chỉ báo PSS khi cả lần đo đều đọc được. RSS đã gồm khoảng 1,0–1,5 GB của chính tiến trình bench (webpack giữ heap sau khi gói) |
| Thư mục sinh ra | `out/bench/` (không commit). Kết quả đã commit: `bench/results/*.json`, `bench/reference/*.json` |

Lệnh: `node bench/src/cli.ts matrix | slice N | resume | hashes | kit-hashes | locked -- <lệnh>`; hoặc `cd bench && pnpm run bench:matrix` v.v. (`pnpm-workspace.yaml` nằm ngoài `owns` nên `bench/` không phải workspace; chạy bằng `node` trực tiếp, kiểm kiểu bằng `pnpm run typecheck` trong `bench/`).

### Dự án đo

`fixtures/demo` được sao vào `out/bench/` và sửa ba chỗ, vì fixtures không đủ để dựng thật:

1. Fixtures không có mã cảnh (`scenes/…`): bench sinh mã cảnh cho ba phân đoạn.
2. Phân đoạn `c1.s02` có cảnh loại `template`; renderer K0 từ chối loại này (`RENDER_SCENE_KIND`, việc của K3). Bản sao đổi nó sang cảnh bằng mã.
3. Bước giọng chạy thật bằng `buildVoice` với `FakeToneProvider`, sinh lại take WAV và `timeline.json`. Timeline này **không** bằng `fixtures/demo/timeline.json` (265 khung, phân đoạn 92, 43, 130; fixtures ghi 270 khung, phân đoạn 90, 60, 120), vì WAV trong fixtures là sóng sin do `generate.sh` sinh chứ không phải đầu ra của package `voice`.

## Bảng số đo

Mỗi dòng là một lần chạy cả ba phân đoạn lần lượt (265 khung), `concurrency` được truyền cho `renderFrames`. Thứ tự chạy xen kẽ 2, 3, 4, 2, 3, 4 để độ trôi theo thời gian không dồn vào một mức; trước đó có một lần chạy khởi động bị bỏ khỏi số đo (`c2.s01`, `concurrency` 3: 16,3 giây, gói 10,2 giây, 27,45 khung/giây; ghi ở `bench/results/matrix.json`, mục `warmup`).

Khung/giây = số khung ÷ thời gian dựng khung (từ `onStart` của `renderFrames` tới khung PNG cuối), không tính gói, mở Chrome và mã hoá.

| Lần | `concurrency` | Tổng thời gian ba phân đoạn | Khung/giây | RSS đỉnh cả cây tiến trình | Số tiến trình tối đa |
| --- | --- | --- | --- | --- | --- |
| 1 | 2 | 45,7 s | 17,76 | 1.911 MB (giây 25,1) | 8 |
| 2 | 2 | 52,2 s | 17,84 | 2.175 MB (giây 44,1); PSS đỉnh 1.872 MB | 8 |
| 1 | 3 | 49,9 s | 24,01 | 2.285 MB (giây 30,7) | 10 |
| 2 | 3 | 52,9 s | 21,78 | 2.320 MB (giây 15,2); PSS đỉnh 2.023 MB | 9 |
| 1 | 4 | 44,8 s | 27,71 | 2.443 MB (giây 26,4) | 11 |
| 2 | 4 | 42,4 s | 28,90 | 2.459 MB (giây 12,3) | 10 |

Trung bình hai lần:

| `concurrency` | Khung/giây | So với `concurrency` 2 | Tổng thời gian | RSS đỉnh (lần cao hơn trong hai lần) |
| --- | --- | --- | --- | --- |
| 2 | 17,8 | 1,00× | 49,0 s | 2.175 MB |
| 3 | 22,9 | 1,29× | 51,4 s | 2.320 MB |
| 4 | 28,3 | 1,59× | 43,6 s | 2.459 MB |

Hai lần ở `concurrency` 3 lệch nhau 10% (24,01 và 21,78); hai lần ở 2 và 4 lệch dưới 5%. Hai lần chỉ đủ cho thứ tự lớn, không đủ để nói chênh vài phần trăm là thật.

### RAM theo thời gian

Toàn bộ mẫu 500 ms (46–58 mẫu mỗi lần) dùng để tính đỉnh; file kết quả giữ một mẫu mỗi 5 giây (`samplesThinned` trong `bench/results/matrix.json`). RSS cả cây (MB) theo giây kể từ đầu lần chạy:

| Lần | `concurrency` | Giây: RSS (MB) |
| --- | --- | --- |
| 1 | 2 | 0: 1.068 · 8: 1.244 · 13: 1.727 · 23: 1.245 · 28: 1.124 · 35: 1.274 · 40: 1.779 · 45: 1.651 |
| 2 | 2 | 0: 1.356 · 10: 1.499 · 15: 1.990 · 20: 1.372 · 27: 1.509 · 33: 1.514 · 42: 1.526 · 47: 1.977 · 52: 1.407 |
| 1 | 3 | 0: 1.144 · 12: 1.284 · 17: 2.068 · 28: 1.524 · 34: 1.350 · 42: 1.499 · 47: 2.132 |
| 2 | 3 | 0: 1.355 · 10: 1.513 · 15: 2.320 · 26: 1.533 · 32: 1.363 · 43: 1.512 · 48: 2.312 |
| 1 | 4 | 0: 1.355 · 9: 1.509 · 14: 1.851 · 24: 1.500 · 29: 1.369 · 37: 1.501 · 43: 2.301 |
| 2 | 4 | 0: 1.515 · 10: 1.511 · 15: 1.881 · 23: 1.503 · 29: 1.370 · 35: 1.509 · 40: 2.279 |

Đường RAM có ba nhịp, mỗi nhịp ứng với một phân đoạn: thấp lúc gói webpack, vọt lên khi Chrome dựng khung (đỉnh), rồi xuống khi mã hoá và dọn. Đỉnh cao nhất của mỗi mức tăng khoảng 140 MB cho mỗi bậc `concurrency` (2.175 → 2.320 → 2.459 MB); mức cao nhất đo được (2.459 MB) là 15% RAM máy.

### Chi phí cố định mỗi phân đoạn

Các pha đo bằng bản sao có đồng hồ của các bước trong `renderSegment` (`bench/src/phases.ts`, dùng lại cùng harness, cùng tham số `renderFrames`, cùng lệnh FFmpeg). Cố định = gói + mở Chrome + khởi động; tỉ lệ thuận với số khung = dựng khung + mã hoá.

| Pha (trung bình ba phân đoạn, hai lần) | `concurrency` 2 | `concurrency` 3 | `concurrency` 4 |
| --- | --- | --- | --- |
| Gói webpack (`bundle`) | 10,0 s | 11,8 s | 10,1 s |
| Mở Chrome (`selectComposition`) | 0,25 s | 0,28 s | 0,25 s |
| Khởi động dựng (mở tab tới `onStart`) | 0,08 s | 0,08 s | 0,08 s |
| **Cố định mỗi phân đoạn** | **10,3 s** | **12,2 s** | **10,4 s** |
| Dựng khung (cả ba phân đoạn, 265 khung) | 14,9 s | 11,6 s | 9,4 s |
| Mã hoá PNG → mp4 (cả ba phân đoạn) | 2,7 s | 2,7 s | 2,5 s |
| Gói webpack ÷ tổng thời gian | 59–63% | 68–70% | 69% |

Chi tiết từng phân đoạn và từng lần ở `bench/results/matrix.json`. Phân đoạn ngắn nhất (`c1.s02`, 43 khung) tốn 8,9–11,0 s gói để dựng 1,7–2,5 s khung: gói đắt gấp 4–6 lần dựng khung. Gói không thay đổi theo `concurrency` (nó chạy trước, một luồng chính), nên mọi lợi ích của `concurrency` cao nằm ở mẫu số khung/giây, không ở chi phí cố định.

## Lát cắt dọc

`node bench/src/cli.ts slice N`: mỗi `concurrency` hai lần nguội (bộ nhớ đệm trống) rồi hai lần nóng (đệm trúng), đi qua `buildSegmentClip` thật (vân tay, khoá đệm, `ClipCache`), `concatClips` (`-c copy`) và `muxAudio` (hình `-c:v copy`, tiếng AAC). Track tiếng ghép từ sáu take theo timeline (kiểm take liền nhau và đủ mẫu).

| `concurrency` | Lần | Tổng | Giọng | Dựng ba phân đoạn | Nối | Ghép tiếng | RSS đỉnh | Khung cuối / timeline |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 3 | nguội 1 | 47,5 s | 18 ms | 16,0 + 13,1 + 16,7 s | 0,75 s | 0,53 s | 1.940 MB | 265 / 265 |
| 3 | nguội 2 | 46,3 s | 10 ms | 15,6 + 13,0 + 16,0 s | 0,74 s | 0,54 s | 2.038 MB | 265 / 265 |
| 3 | nóng 1 | 1,5 s | 11 ms | 3 phân đoạn trúng đệm, 1–2 ms mỗi phân đoạn | 0,69 s | 0,52 s | 1.131 MB | 265 / 265 |
| 3 | nóng 2 | 1,7 s | 6 ms | trúng đệm | 0,74 s | 0,54 s | 1.131 MB | 265 / 265 |
| 4 | nguội 1 | 56,5 s | 23 ms | 21,9 + 14,7 + 18,0 s | 0,84 s | 0,55 s | 2.137 MB | 265 / 265 |
| 4 | nguội 2 | 50,2 s | 11 ms | 16,4 + 14,2 + 17,8 s | 0,78 s | 0,51 s | 2.156 MB | 265 / 265 |
| 4 | nóng 1 | 1,8 s | 14 ms | trúng đệm | 0,88 s | 0,52 s | 1.132 MB | 265 / 265 |
| 4 | nóng 2 | 1,7 s | 7 ms | trúng đệm | 0,81 s | 0,51 s | 1.133 MB | 265 / 265 |

- Số khung cuối khớp tổng khung timeline ở cả tám lần (265 = 265), bản nối và bản cuối cùng số khung. Thời lượng tiếng và hình đều 8,833 s, lệch dưới 1 ms theo ffprobe (làm tròn ba chữ số; bench từ chối nếu lệch quá 2 khung).
- Lần nguội ở `concurrency` 4 chậm hơn ở 3 (56,5 và 50,2 s so với 47,5 và 46,3 s), trái với bảng khung/giây ở trên, trong đó `concurrency` 4 nhanh hơn. Hai bảng khác nhau ở chỗ này: lát cắt chạy qua `renderSegment`/`buildSegmentClip` thật, bảng khung/giây chạy bản sao có đồng hồ; và lát cắt ghi cả thời gian ghi đệm, tạo thư mục tạm, kiểm hồ sơ. Lần nguội đầu của `concurrency` 4 (21,9 s cho `c1.s01`, so với 16,4 s lần sau) cho thấy độ nhiễu của một lần đo; **chưa kiểm** nguyên nhân. Vì vậy kết luận về `concurrency` dựa trên bảng khung/giây (có tách pha, hai lần, lệch dưới 5% ở mức 4), còn lát cắt chỉ cho thấy khác biệt giữa 3 và 4 nằm trong độ nhiễu về tổng thời gian.
- Bước giọng dùng provider giả tất định và bộ nhớ đệm take (sáu take), nên chỉ tốn 6–23 ms; số này không đại diện cho TTS thật.
- Lần nóng: 1,5–1,8 s, gồm nối (0,7–0,9 s) và ghép tiếng (0,5 s); dựng 0 lần, 3/3 trúng đệm.

## Ngắt tiến trình rồi chạy tiếp

`node bench/src/cli.ts resume`: bench chạy lát cắt ở `concurrency` 3 trong một tiến trình con tách nhóm; chờ tới khi phân đoạn thứ k bắt đầu dựng và thêm 3 giây (đang dựng khung), rồi gửi SIGKILL tới cả nhóm tiến trình (Chrome và FFmpeg đi cùng). Sau đó chạy lại cùng lệnh. Số đếm lấy từ nhật ký JSONL do chính hàm `renderClip` thay thế ghi (`render-begin` mỗi lần dựng thật).

| Lần | Ngắt khi | Phân đoạn đã vào đệm lúc ngắt | Chrome còn sống sau ngắt | File lạ trong đệm | Lần chạy lại: dựng | Lần chạy lại: trúng đệm | Thoát | Khung cuối |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `c1.s02` đang dựng | 1 (`c1.s01`) | 0 | không | `c1.s02`, `c2.s01` | `c1.s01` | 0 | 265 / 265 |
| 2 | `c2.s01` đang dựng | 2 (`c1.s01`, `c1.s02`) | 0 | không | `c2.s01` | `c1.s01`, `c1.s02` | 0 | 265 / 265 |

Phân đoạn đã xong không bị dựng lại ở cả hai lần; chỉ phân đoạn đang dựng dở và các phân đoạn sau nó được dựng. Bản nối của hai lần chạy tiếp so với bản nối của lần chạy liền một mạch (MD5 từng khung giải mã qua `frameHashes`, `bench/src/compare.ts`): lệch 0 trên 265 khung, số khung bằng nhau (`bench/results/resume-compare-2.json`, `resume-compare-3.json`).

Giới hạn: SIGKILL rơi vào lúc dựng khung, không vào lúc `cache.put` đang ghi; tính nguyên tử của ghi đệm do ca thử của `packages/store` (`crash.test.ts`) bảo đảm và không được lặp lại ở đây. Trước khi sửa bench, lần chạy tiếp đầu tiên thoát 1 vì chính bench xoá thư mục dự án của nó (lỗi của bench, đã sửa, không phải của package); các số trong bảng là của lần chạy sau khi sửa.

## Tất định

Dẫn chiếu `docs/adr/0009-hash-khung-giua-container-va-may-muc-tieu.md` (câu hỏi 3). Tóm tắt: lệch 0 khung giữa `concurrency` 1 và 4 trên ba phân đoạn lát cắt (sáu lần dựng ở 2, 3, 4 so với một lần ở 1), `test:determinism` của kit (1 so với 3, 60 khung) đạt hai lần độc lập, thoát 0. **Giới hạn quan trọng:** máy mục tiêu cùng loại (và theo lời giao việc có thể là cùng) container với Builder, nên đây là tính lặp lại, không phải so giữa hai máy. Câu 1 xem `docs/adr/0007-render-encode-profile-and-concat.md`; câu 2 xem `docs/adr/0005-kit-san-khau-va-spike-api.md`. Không viết lại ở đây.

## Kết luận `concurrency` đề xuất

**Đề xuất `concurrency` 4 (bằng số lõi) khi dựng khung trên máy mục tiêu, với điều kiện không có việc nào khác chạy cùng lúc.** Lý do bằng số:

- Khung/giây trung bình 17,8 → 22,9 → 28,3 ở 2, 3, 4; mỗi bậc tăng 29% rồi 24%. Mức 4 nhanh hơn mức 3 ở cả hai lần cặp (27,71 so với 24,01 và 28,90 so với 21,78), nên không chỉ do nhiễu.
- RAM không phải ràng buộc: đỉnh 2.459 MB ở mức 4, so với 16.087 MB; mỗi bậc thêm khoảng 140 MB.
- Tất định không đổi: hash khung trùng ở mức 4 (0 lệch trên ba phân đoạn).
- Thời gian dựng khung của cả lát cắt giảm 14,9 → 11,6 → 9,4 s; nhưng tổng thời gian chỉ giảm 49,0 → 51,4 → 43,6 s vì gói webpack chiếm 59–70%. Với phân đoạn dài (nhiều trăm khung) lợi ích của mức 4 sẽ lớn hơn: ước lượng, `thời gian ≈ 10 s × số phân đoạn + số khung ÷ 28`.

Lý do chưa chốt chắc chắn: cảnh đo là cảnh đơn giản; cảnh nặng hơn có thể tốn RAM và lõi hơn, và mức 4 chiếm hết lõi, khiến FFmpeg mã hoá và phần việc của Node tranh lõi với Chrome. Mức 3 là lựa chọn dự phòng nếu K1 đo thấy mức 4 làm chậm việc khác. `resolveConcurrency()` đã tự giới hạn theo số lõi, nên đổi con số này là đổi tham số gọi, không đổi mã package.

Số ước lượng (không phải số đo): video 3 phút là 5.400 khung; ở 28 khung/giây, riêng dựng khung khoảng 193 giây.

## Rủi ro

| Rủi ro | Mức | Bằng chứng / chưa kiểm |
| --- | --- | --- |
| Gói webpack lặp lại mỗi phân đoạn | Cao | 59–70% tổng thời gian; video nhiều phân đoạn tăng tuyến tính theo số phân đoạn |
| Hai máy khác nhau cho hash khác nhau | Chưa biết | Câu 3 mới trả lời trong một loại container; xem ADR 0009 |
| Cảnh nặng (nhoè WebGL, 3D, ảnh lớn) | Chưa kiểm | Mọi số đo dùng cảnh đơn giản; nhoè chạy WebGL phần mềm vì không có GPU (`docs/adr/0005`) |
| Số đo không gồm chi phí ghi hộp | Thấp | `renderFrames` của bench dùng `onBrowserLog` rỗng, không phân tích hộp như `renderProbed`; chi phí ghi hộp trong số đo thật chưa tách |
| Dựng song song nhiều phân đoạn | Chưa kiểm | Bench dựng lần lượt từng phân đoạn; chạy hai phân đoạn cùng lúc chưa thử, và quy tắc 5 của `CLAUDE.md` cấm đo song song |
| Tổng RSS đếm trùng trang dùng chung | Thấp | PSS đọc được ở hai lần chạy: đỉnh 1.872 MB so với RSS đỉnh 2.175 MB (lần 2, mức 2), và 2.023 so với 2.320 MB (lần 2, mức 3) |
| Nhiễu giữa các lần | Trung bình | Hai lần mỗi mức; `concurrency` 3 lệch 10%; lát cắt nguội ở mức 4 lệch giữa hai lần (xem trên) |
| Lỗi của `Dockerfile` chưa dựng thành ảnh | Chưa kiểm | Gói này không dựng ảnh; digest ảnh đã dựng không được so (ADR 0009) |

## Lỗi và đề xuất gói sửa

Không file module nào bị sửa. Các điểm dưới đây là lỗi hoặc thiếu sót thấy khi chạy lát cắt; mỗi điểm là đề xuất một gói việc riêng (số hiệu do Orchestrator cấp).

1. **Gói webpack mỗi phân đoạn** (`packages/render`, `renderSegment`). Mỗi lần dựng gói lại harness và cảnh, 9–14 s, chiếm 59–70% thời gian. Đề xuất: một gói dùng chung cho cả dự án (hoặc theo hash mã cảnh, lưu trong `.cache/`), chọn cảnh bằng `inputProps`; làm cũ gói khi đổi kit, Remotion hay mã cảnh. Cần đo lại sau khi sửa. Ước lượng (chưa kiểm): một gói thay vì ba, lát cắt này còn khoảng 24 s (10 s gói + 1 s mở Chrome + 9,4 s dựng khung + 2,5 s mã hoá + 1,3 s nối và ghép tiếng, ở `concurrency` 4) thay vì 42–53 s.
2. **Không có điểm móc đo pha trong `renderSegment`.** Bench phải sao chép các bước để đặt đồng hồ (`bench/src/phases.ts`), nên có nguy cơ lệch khi `renderSegment` đổi. Đề xuất: `renderSegment` nhận hàm gọi lại `onPhase(tên, ms)` (không đổi hành vi mặc định).
3. **`assertClip` không dùng được cho bản cuối có tiếng.** Hồ sơ mô tả clip không tiếng nên `assertClip(final.mp4)` thoát `RENDER_PROFILE_MISMATCH` ("số luồng tiếng: có 1, cần 0"). Bench đếm khung bằng ffprobe. Đề xuất: thêm kiểm tra bản có tiếng vào `packages/render` (luồng hình theo hồ sơ, một luồng AAC 48 kHz, lệch hình và tiếng không quá 2 khung).
4. **Fixtures không dựng được bằng K0.** `fixtures/demo` không có mã cảnh và `c1.s02` dùng cảnh `template` (K0 từ chối); WAV và `timeline.json` của fixtures không phải đầu ra của package `voice` (270 so với 265 khung). Đề xuất gói tuần tự thêm mã cảnh vào `fixtures/demo` và chốt một nguồn duy nhất cho timeline (hoặc `generate.sh` gọi `buildVoice`).
5. **Dòng cảnh báo bộ nhớ của Remotion lặp lại mỗi lần mở trình duyệt.** "Detected differing memory amounts: Memory reported by CGroup: 8796093019598.56 MB, MemAvailable: 14159.22 MB" xuất hiện nhiều lần trong mỗi lần dựng: cgroup của container không đặt giới hạn bộ nhớ nên Remotion đọc giá trị vô hạn. Vô hại nhưng làm nhiễu nhật ký của `okol`. Đề xuất: lọc hoặc ghi chú trong tài liệu vận hành; chưa kiểm xem Remotion có tuỳ chọn tắt không.
6. **Bench chưa chạy trên máy thứ hai.** Hash chuẩn đã commit (`bench/reference/`); khi có máy khác, chạy `node bench/src/cli.ts hashes` và `kit-hashes` rồi so.

## Cần chủ dự án duyệt

Điểm chờ người của gói: duyệt báo cáo này. Các câu hỏi đóng:

1. Chấp nhận `concurrency` 4 làm mức dựng khung mặc định trên máy mục tiêu (với điều kiện không chạy việc khác cùng lúc)? Đề xuất: chấp nhận; nếu không, mức 3 (22,9 khung/giây, RAM thấp hơn 140 MB).
2. Câu hỏi 3 của K0 ("hash khung có trùng máy mục tiêu không") trả lời được tới mức "trùng trong một loại container". Chấp nhận mức này để qua K0, hay bắt buộc chạy `hashes` và `kit-hashes` trên một máy thứ hai (không phải container này) trước khi qua mốc K0?
3. Mở gói sửa bundle dùng chung (đề xuất 1 ở trên) trước K1? Đề xuất: mở; ước lượng nó cắt gần một nửa thời gian lát cắt (từ khoảng 44 s xuống khoảng 24 s ở `concurrency` 4) và ảnh hưởng mọi gói dựng sau.
4. Có cần xem bản video lát cắt (265 khung, 8,83 giây; cảnh là hình tròn và phụ đề, không có thẩm mỹ cần chấm) trước khi duyệt không? Bản này nằm ở `out/bench/final-3-1/final.mp4` (không commit), tái tạo bằng `node bench/src/cli.ts slice 3`. Bench không tự trả lời câu hỏi cần xem.
5. Số đo ở trên dùng cảnh đơn giản. Có đồng ý đo lại với hai cảnh vàng của K1 trước khi chốt `concurrency` chính thức?

## Lệnh verify và mã thoát

Xem `build/handoff/WP-K0-09.md` (mã thoát thật của từng lệnh).
