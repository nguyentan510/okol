// Tiến trình con cho ca thử ngắt tiến trình. Không phải ca thử: crash.test.ts spawn file này.
// Dùng: node crash-child.ts once <đích> <điểm-giết|none> <nội-dung-file> | loop <đích> <số-lần>
import { readFileSync } from "node:fs";
import { writeFileAtomic, type WritePoint } from "./atomic.ts";
import { canonicalJson } from "./canonical.ts";

const [mode, target, arg, payloadFile] = process.argv.slice(2) as [string, string, string, string?];

const kill = (): never => {
  process.kill(process.pid, "SIGKILL");
  throw new Error("không tới được");
};

if (mode === "once") {
  const data = readFileSync(payloadFile as string);
  writeFileAtomic(target, data, {
    chunkBytes: 4096,
    onPoint: (point: WritePoint) => {
      if (point === arg) kill();
    },
  });
} else if (mode === "loop") {
  // Ghi liên tục các phiên bản tự mô tả; báo "ready" sau lần ghi đầu để cha biết khi nào bắt đầu đếm giờ.
  const rounds = Number(arg);
  for (let n = 1; n <= rounds; n += 1) {
    const padding = "x".repeat(200_000 + n * 1000);
    writeFileAtomic(target, canonicalJson({ version: n, padding, length: padding.length }), { chunkBytes: 4096 });
    if (n === 1) process.stdout.write("ready\n");
  }
}
