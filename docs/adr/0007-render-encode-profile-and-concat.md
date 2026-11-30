# 0007 — Dựng phân đoạn, hồ sơ dựng và nối không nén lại

`EncodeProfile` thật là H.264 High, 1920×1080, 30 khung/giây, `crf` 23, `preset` `medium`, GOP 30 khung, **`bFrames` 0** (`packages/render/encode-profile.json`). Phép thử nối trên FFmpeg n7.1 đi kèm Remotion cho kết quả giống nhau với khung B 0 và 2: bản nối bằng các clip ghép lại, lệch 0 khung, mốc thời gian đều đúng 1/30 giây. Vì thế khung B bị tắt không phải do đo thấy lệch mà do đo không thấy lợi ích nào để đổi lấy rủi ro chưa thử.

## Bối cảnh

`docs/design.md` (mục "Nối phân đoạn") để mở câu hỏi 1 của K0: khung B và edit list của MP4 có làm lệch thời điểm khi nối không nén lại không; đường lùi là tắt khung B. `WP-K0-08` dựng phân đoạn, nối bằng `-c copy`, ghép tiếng, và phải chọn giá trị `EncodeProfile` thật bằng phép thử. Gói này cũng chốt cách tính khoá bộ nhớ đệm, mà `docs/adr/0003-store-fingerprint-and-lock.md` để lại cho nó (digest ảnh Docker).

## Phép thử đã chạy và kết quả

Chạy ngày 30/11/2026 trong container của Builder (Linux 4 lõi, Node 22.23.5, FFmpeg n7.1 đi kèm Remotion 4.0.547). Lệnh: `pnpm --filter @okol/render experiment:concat`; cùng mã chạy trong `pnpm --filter @okol/render test` (`concat.test.ts`). Nguồn là `fixtures/demo/media/testsrc.mp4` (90 khung chuyển động). Mỗi layout cắt clip từ nguồn, mã hoá theo hồ sơ, nối bằng `-f concat -c copy`, rồi so MD5 từng khung giải mã (yuv420p) và mốc thời gian hiển thị của bản nối với các clip ghép lại.

| `bFrames` | Layout | Khung (thật/cần) | Khung lệch MD5 | Mốc thời gian | Clip (byte) | Bản nối (byte) |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | ba clip 30 khung | 90/90 | 0 | đều, lệch 0,0000 khung | 124.667 | 122.886 |
| 0 | hai clip 45 và 37 khung (37 không chia hết GOP) | 82/82 | 0 | đều, lệch 0,0000 khung | 128.384 | 127.601 |
| 2 | ba clip 30 khung | 90/90 | 0 | đều, lệch 0,0000 khung | 124.696 | 122.884 |
| 2 | hai clip 45 và 37 khung | 82/82 | 0 | đều, lệch 0,0000 khung | 128.345 | 127.549 |

Quan sát thêm trên một lần thử riêng (không nằm trong ca thử): cả clip `bFrames` 0 lẫn 2 đều có `edts/elst`; bản nối có khung B có một mục `elst` với `media_time` 1.024 (đơn vị theo timescale của file), và `dts` của gói tin trong bản nối vẫn tăng dần. Khung B không cho kích thước nhỏ hơn đáng kể trên nguồn này: tổng clip chênh trong khoảng ±0,03% giữa hai giá trị.

### FFmpeg đi kèm Remotion không có `framemd5`

Bản FFmpeg này được biên dịch với `--disable-muxers` (chỉ giữ `webm`, `mp4`, `mov`, `matroska`, `image2`, `image2pipe`, `null`… ), nên không có muxer `framemd5`, `md5` hay `hash`; bộ lọc `testsrc` cũng bị tắt (`--disable-filters`). Gói này làm phép tương đương: giải mã clip ra khung `yuv420p` thô qua `image2pipe` và băm MD5 từng khung trong Node (`frames.ts`). Đây đúng là dữ liệu mà `framemd5` băm (nội dung khung theo định dạng điểm ảnh của luồng), nhưng không phải cùng định dạng dòng với `framemd5`; chưa so với đầu ra của một `ffmpeg` có muxer đó. Lý do dùng bản đi kèm Remotion thay cho `ffmpeg` của máy: `docs/adr/0001-toolchain-versions.md` ghim phiên bản theo lockfile, và CI hay Docker không bảo đảm có `ffmpeg` hệ thống.

## Quyết định

| Thứ | Quyết định | Lý do |
| --- | --- | --- |
| `bFrames` | 0 | Phép thử không thấy lệch ở cả hai giá trị, và khung B không cho lợi ích đo được. Tắt khung B bỏ hẳn nhóm rủi ro chưa thử (edit list và `dts` âm ở trình phát, phần mềm dựng phim, công cụ nối khác ngoài FFmpeg `concat`) với cái giá bằng 0 trên nguồn đã thử |
| Còn lại | `high`, `yuv420p`, `bt709`, dải `tv`, 1920×1080, 30 khung/giây, `crf` 23, `preset` `medium`, GOP 30 và `-keyint_min` 30, `-sc_threshold 0` | Giá trị đã có trong `fixtures/demo/encode-profile.json`; `-sc_threshold 0` bỏ chèn khung I theo cảnh để ranh giới GOP không phụ thuộc nội dung |
| Dựng khung | `renderProbed` của `@okol/verify` ra PNG từng khung kèm `boxes.jsonl`, rồi một lệnh FFmpeg mã hoá PNG thành mp4 theo hồ sơ | Một lần dựng cho cả khung lẫn hộp; tham số mã hoá nằm trọn trong `encodeArgs`, không qua `renderMedia` |
| Bọc probe | Harness (`packages/render/harness/Root.tsx`) bọc cả phân đoạn bằng `withBoxProbe` | Mã cảnh không thể tự gắn probe (chỉ được import kit, React, Remotion); kit không đổi |
| Cảnh trong phân đoạn | Harness chỉ gắn cảnh đang hoạt động, không dùng `<Sequence>` | `<Sequence>` làm `useCurrentFrame` thành khung của cảnh, còn `useCue` của kit tính mốc lời từ đầu phân đoạn |
| Nhận cảnh | Mỗi file cảnh export `Scene` (thành phần React); harness nhập chúng qua một mô-đun ảo `okol-scenes` (webpack alias) sinh từ `entry` của đặc tả, và tìm `@okol/kit`, `react`, `remotion` qua `node_modules` của `@okol/render` | Dự án video không có `node_modules` riêng |
| Cảnh không phải mã | Từ chối (`RENDER_SCENE_KIND`) | Cảnh ngữ pháp và cảnh mẫu là việc của K3 |
| Phân đoạn nhiều cảnh | Từ chối nếu người gọi không truyền `sceneFrames` (`RENDER_SCENE_SPLIT`) | Hợp đồng `segment.spec` v0 không ghi số khung mỗi cảnh; không đoán |
| Nhận diện clip | Thẻ `comment=okol-encode-profile=<id>@<phiên bản>:<hash>` trong metadata, cộng kiểm cấu trúc luồng bằng `ffprobe` | `ffprobe` không đọc được `crf`, `preset` hay GOP từ luồng; hai clip chỉ khác các tham số đó chỉ phân biệt được qua thẻ. Clip không có thẻ bị từ chối |
| Nối | `ffmpeg -f concat -safe 0 -i danh-sách -c copy`; trước khi nối kiểm từng clip với hồ sơ, sau khi nối kiểm tổng số khung | Từ chối clip lệch hồ sơ, không để lại bản nối |
| Ghép tiếng | `-map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -ar 48000` từ WAV 48 kHz; WAV khác tần số bị từ chối | Luồng hình sao chép nguyên: MD5 từng khung trước và sau ghép bằng nhau (ca thử) |
| Concurrency | `min(yêu cầu, os.availableParallelism(), os.cpus().length)`; mọi bước dựng có hạn chót | Bài học CI của `WP-K0-04` (docs/adr/0006): runner 2 lõi |
| Khoá bộ nhớ đệm | `clipCacheKey` của `@okol/store` với vân tay phân đoạn, hồ sơ, và digest **ảnh nền** đọc từ dòng `FROM …@sha256:` của `Dockerfile` (`readDockerDigest().baseImage`) | Theo yêu cầu của Orchestrator: không dùng hash cả file (`dockerCacheDigest`) vì đó không phải digest ảnh. Dockerfile không ghim digest thì từ chối (`STORE_DOCKER_DIGEST`) |
| Gói ngoài trong vân tay | `packageDigests`: `@okol/kit` theo hash nội dung thư mục, `remotion` và `react` theo phiên bản đã cài | `fingerprintSegment` chỉ tính tên gói nếu không có digest, nên đổi kit hay Remotion không làm cũ clip; có digest thì có |
| `boxes.jsonl` trong đệm | Ghi cạnh clip (`<khoá>.boxes.jsonl`), trước khi ghi clip | Lần trúng đệm vẫn có hộp; `ClipCache.keys()` chỉ đếm `.mp4` nên không bị lẫn |

## Đường lùi

- Lệch khi nối ở một nguồn hoặc trình phát khác với khung B: đã tắt khung B từ đầu, nên không cần lùi. Muốn bật lại: tăng `profileVersion` (làm cũ mọi clip, chỉ qua gói tuần tự) và chạy lại `experiment:concat` trên nguồn mới.
- `RenderInternals.callFf` (API nội bộ của Remotion dùng để gọi FFmpeg đi kèm) đổi hoặc biến mất ở bản Remotion sau: dùng lệnh `remotion ffmpeg` và `remotion ffprobe` của `@remotion/cli` (tools/smoke đã dùng `remotion ffprobe`), chậm hơn mỗi lần gọi một lần khởi động Node.
- Dựng khung qua PNG quá chậm ở phân đoạn dài: dùng `renderMedia` với `ffmpegOverride` để đặt cùng tham số; mất `boxes.jsonl` chung một lần dựng trừ khi gắn `onBrowserLog` tương tự.
- Digest ảnh nền chưa đủ vì đổi gói `apt` hay Node trong `Dockerfile` không đổi digest: chuyển sang digest của ảnh đã dựng (câu hỏi 3 của K0, `WP-K0-09`); `buildSegmentClip` nhận `dockerfile` nên đổi cách đọc chỉ ở một chỗ (`clipKey`).

## Chưa kiểm

- Hash khung giữa container của Builder và máy mục tiêu (câu hỏi 3 của K0). Phép thử nối chỉ chạy một máy.
- Nối bằng công cụ khác `ffmpeg` concat demuxer (trình phát, Premiere, `mp4box`), và clip dài hơn vài giây hay nguồn có chuyển động mạnh. Kết luận "khung B không lệch" chỉ áp cho FFmpeg n7.1 trên `testsrc` ở hai layout.
- Đối chiếu với `framemd5` thật của một `ffmpeg` có muxer đó (xem trên).
- Độ lặp lại của x264 giữa các lần dựng khác số luồng: clip có thể khác byte dù cùng khung giải mã; khoá đệm không phụ thuộc byte đầu ra.
- Âm: AAC thêm độ trễ mồi; ca thử chỉ chứng minh thời lượng tiếng và hình lệch không quá 2 khung. Phối âm và nhạc thuộc K2.
- Thời gian dựng 1080p thật của một phân đoạn 20–60 giây: ca thử chỉ dựng phân đoạn 30 khung; số đo hiệu năng thuộc `WP-K0-09` trên máy mục tiêu.
- Mô-đun ảo `okol-scenes` và `resolve.modules` đã thử với một cảnh dùng kit; chưa thử cảnh import file chung (`scenes/shared/…`).
