// pnpm check:owns -- --package WP-K0-05 --base <git ref> [--files a,b,c]
//          pnpm check:owns -- --package WP-K0-05 --local --files a,b,c   (chỉ thử tại máy)
// Thoát 0: mọi file đổi nằm trong owns. Thoát 1: có vi phạm. Thoát 2: gọi sai hoặc lỗi môi trường.
// --base là bắt buộc trừ khi có --local. Có --base thì owns đọc từ build/packages/<id>.yaml ở <base>, không từ nhánh đang kiểm.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runCheck } from "./check.ts";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

const result = runCheck(process.argv.slice(2), REPO_ROOT);
for (const line of result.stdout) {
  console.log(line);
}
for (const line of result.stderr) {
  console.error(line);
}
process.exitCode = result.code;
