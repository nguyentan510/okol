// Phán quyết của spike: mã thoát suy ra từ kết quả từng cảnh. Tách khỏi spike.ts để ca thử gọi được mà không dựng.
export interface SpikeOutcome {
  readonly id: string;
  readonly renders: "ok" | "failed";
  readonly sameCodeTwiceConcurrency1: number | null;
  readonly concurrency1VsN: number | null;
}

export const EXIT_OK = 0;
export const EXIT_MISMATCH = 1;

// Mỗi cảnh có thể nêu một lý do hỏng: dựng hỏng, hoặc số khung lệch khác 0 ở một trong hai phép so.
export function spikeProblems(results: readonly SpikeOutcome[]): string[] {
  const problems: string[] = [];
  for (const r of results) {
    if (r.renders !== "ok") {
      problems.push(`${r.id}: dựng hỏng`);
      continue;
    }
    if (r.sameCodeTwiceConcurrency1 === null || r.concurrency1VsN === null) {
      problems.push(`${r.id}: thiếu kết quả so hash`);
      continue;
    }
    if (r.sameCodeTwiceConcurrency1 > 0) problems.push(`${r.id}: cùng mã, concurrency 1 hai lần lệch ${String(r.sameCodeTwiceConcurrency1)} khung`);
    if (r.concurrency1VsN > 0) problems.push(`${r.id}: concurrency 1 so với N lệch ${String(r.concurrency1VsN)} khung`);
  }
  return problems;
}

export function spikeExitCode(results: readonly SpikeOutcome[]): number {
  return spikeProblems(results).length === 0 ? EXIT_OK : EXIT_MISMATCH;
}
