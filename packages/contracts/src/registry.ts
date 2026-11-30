import { BoardSegmentContract } from "./board.ts";
import { ProjectBriefContract } from "./brief.ts";
import type { Contract } from "./contract.ts";
import { EncodeProfileContract } from "./encode-profile.ts";
import { EnvelopeRequestContract, EnvelopeResponseContract } from "./envelope.ts";
import { LedgerEntryContract } from "./ledger.ts";
import { LockContract } from "./lock.ts";
import { ScriptBeatContract, ScriptContract } from "./script.ts";
import { SegmentSpecContract } from "./segment.ts";
import { ThresholdsContract } from "./thresholds.ts";
import { TimelineContract } from "./timeline.ts";

// Mọi hợp đồng v0. Lint và bộ sinh JSON Schema duyệt danh sách này.
export const CONTRACTS: readonly Contract[] = [
  ProjectBriefContract,
  ScriptBeatContract,
  ScriptContract,
  SegmentSpecContract,
  BoardSegmentContract,
  TimelineContract,
  EncodeProfileContract,
  EnvelopeRequestContract,
  EnvelopeResponseContract,
  LedgerEntryContract,
  ThresholdsContract,
  LockContract,
];

export function getContract(name: string): Contract {
  const contract = CONTRACTS.find((candidate) => candidate.name === name);
  if (contract === undefined) {
    throw new Error(`CONTRACTS_UNKNOWN_CONTRACT: không có hợp đồng "${name}"`);
  }
  return contract;
}
