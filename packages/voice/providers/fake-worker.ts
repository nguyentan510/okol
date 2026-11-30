// Worker giả theo cùng giao thức với vieneu/worker.py, chỉ để thử provider mà không cần model hay Python.
// Chạy bằng `node fake-worker.ts`; biến môi trường FAKE_WORKER_FAIL=1 làm mọi lời gọi báo lỗi.
import { createInterface } from "node:readline";
import { writeFileSync } from "node:fs";

console.log(JSON.stringify({ ready: true, loadSeconds: 0, sdk: "fake", sampleRate: Number(process.env["FAKE_WORKER_RATE"] ?? 48000) }));
createInterface({ input: process.stdin }).on("line", (line) => {
  const req = JSON.parse(line) as { id: number; text: string; seed: number; out: string };
  if (process.env["FAKE_WORKER_FAIL"] === "1") {
    console.log(JSON.stringify({ id: req.id, error: "RuntimeError: giả lập" }));
    return;
  }
  const n = 4800 + req.text.length * 480;
  const wav = new Float32Array(n);
  for (let i = 0; i < n; i += 1) wav[i] = 0.2 * Math.sin((2 * Math.PI * (200 + (req.seed % 50)) * i) / 48000);
  writeFileSync(req.out, Buffer.from(wav.buffer));
  console.log(JSON.stringify({ id: req.id, samples: n, seconds: 0 }));
});
