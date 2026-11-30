import path from "node:path";
import { fileURLToPath } from "node:url";
import { runDoctor, writeProvidersFile } from "./doctor.ts";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

function flag(args: string[], name: string): string | undefined {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args[i + 1];
}

async function main(argv: string[]): Promise<number> {
  const [command, ...rest] = argv;
  if (command !== "doctor") {
    console.error("AGENTS_CLI_USAGE: dùng `okol doctor [--model <tên>] [--out <providers.json>]`");
    return 2;
  }
  const out = flag(rest, "--out") ?? path.join(REPO_ROOT, "providers.json");
  const model = flag(rest, "--model");
  const result = await runDoctor({ ledgerDir: path.join(REPO_ROOT, ".cache/agents/doctor"), ...(model ? { model } : {}) });
  writeProvidersFile(out, result);
  for (const provider of result.providers) {
    for (const route of provider.routes) {
      console.log(`${provider.id}/${route.route}: ${route.present ? "có mặt" : "không có"} (${route.evidence})`);
      if (route.present) console.log(`  đường đã đi: ${route.usedRoute ?? "không rõ"}; xác nhận: ${route.routeConfirmed ? "có" : "không"}`);
      for (const c of route.capabilities) {
        console.log(`  ${c.capability}: ${c.status}${c.latencyMs === null ? "" : ` (${c.latencyMs} ms)`}${c.reason === null ? "" : ` - ${c.reason}`}`);
      }
    }
  }
  console.log(`Đã ghi ${out}`);
  return 0;
}

process.exitCode = await main(process.argv.slice(2));
