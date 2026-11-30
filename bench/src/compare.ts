// So MD5 từng khung giải mã của hai bản nối (ví dụ bản chạy tiếp sau SIGKILL và bản chạy liền một mạch).
import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { frameHashes } from "../../packages/render/src/index.ts";
import { BENCH_DIR } from "./lock.ts";

const [a, b, name = "compare.json"] = process.argv.slice(2);
if (a === undefined || b === undefined) throw new Error("dùng: node src/compare.ts <a.mp4> <b.mp4> [tên-file-kết-quả]");
const [ha, hb] = [await frameHashes(path.resolve(a)), await frameHashes(path.resolve(b))];
const differing = ha.md5.filter((h, i) => h !== hb.md5[i]).length;
const result = { a: path.relative(BENCH_DIR, path.resolve(a)), b: path.relative(BENCH_DIR, path.resolve(b)), framesA: ha.md5.length, framesB: hb.md5.length, differing };
console.log(JSON.stringify(result));
mkdirSync(path.join(BENCH_DIR, "results"), { recursive: true });
writeFileSync(path.join(BENCH_DIR, "results", name), `${JSON.stringify(result, null, 2)}\n`);
process.exit(differing === 0 && ha.md5.length === hb.md5.length ? 0 : 1);
