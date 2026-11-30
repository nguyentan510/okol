import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getContract } from "@okol/contracts";
import { buildRequest, createAgent, ledgerPath } from "./adapter.ts";
import { ClaudeCliTransport } from "./claude-cli.ts";

// Lời gọi thật, không nằm trong `pnpm test`: một phong bì `script.beat` đi đường subscription qua `ask`.
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const contract = getContract("script.beat");
const promptText = [
  "Bạn là Biên kịch. Từ câu cho trước, viết đúng một beat theo schema.",
  "Dùng nguyên `id` và `voiceGroup` trong đầu vào. `text` là câu cho trước, `say` là null, `tokens` là mảng rỗng, `claimIds` là mảng rỗng.",
  "`intent` là intro; `energy` là 2; `visual.idea` là một câu mô tả hình; `visual.motif` là ly-ca-phe; `visual.onScreenText` là mảng rỗng.",
].join("\n");
const request = buildRequest({
  ticket: "v0:script.beat:c1.b01:1",
  project: "v0",
  runId: `run-${new Date().toISOString().slice(0, 10)}-smk1`,
  parentTicket: null,
  contract: { name: contract.name, version: contract.version },
  role: "writer",
  route: "subscription",
  provider: "anthropic",
  model: process.env.OKOL_SMOKE_MODEL ?? "claude-sonnet-5-5",
  capabilities: ["text", "schema"],
  promptPath: "packages/agents/prompts/writer.script.beat.md",
  promptText,
  input: { id: "c1.b01", voiceGroup: "c1.g01", sentence: "Mỗi sáng, một ly cà phê bắt đầu từ một hạt." },
});
const dir = path.join(REPO_ROOT, ".cache/agents/smoke");
const response = await createAgent({ transport: new ClaudeCliTransport(), dir }).ask(request, { promptText });
console.log(`status: ${response.status}`);
console.log(`route: ${response.route}`);
if (response.errors.length > 0) console.log(`errors: ${JSON.stringify(response.errors)}`);
if (response.output !== null) console.log(`output: ${response.output.replace(/\s+/g, " ")}`);
const lines = readFileSync(ledgerPath(dir), "utf8").trim().split("\n");
console.log(`ledger: ${lines[lines.length - 1]}`);
process.exitCode = response.status === "ok" ? 0 : 1;
