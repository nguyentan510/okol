// Lấy mẫu bộ nhớ của cả cây tiến trình (tiến trình này và mọi con cháu) từ /proc, mặc định 500 ms.
// RSS cộng dồn đếm trùng trang dùng chung giữa các tiến trình Chrome, nên ghi thêm PSS (smaps_rollup) nếu đọc được.
import { readdirSync, readFileSync } from "node:fs";

export interface MemSample {
  readonly tMs: number;
  readonly rssMb: number;
  readonly pssMb: number | null;
  readonly processes: number;
}

function readStatus(pid: number): { ppid: number; rssKb: number } | null {
  try {
    const text = readFileSync(`/proc/${pid}/status`, "utf8");
    const ppid = Number(/^PPid:\s+(\d+)/m.exec(text)?.[1] ?? "0");
    const rssKb = Number(/^VmRSS:\s+(\d+)/m.exec(text)?.[1] ?? "0");
    return { ppid, rssKb };
  } catch {
    return null;
  }
}

function readPssKb(pid: number): number | null {
  try {
    return Number(/^Pss:\s+(\d+)/m.exec(readFileSync(`/proc/${pid}/smaps_rollup`, "utf8"))?.[1] ?? "NaN");
  } catch {
    return null;
  }
}

export function snapshotTree(rootPid: number): { rssKb: number; pssKb: number | null; processes: number } {
  const parent = new Map<number, number>();
  const rss = new Map<number, number>();
  for (const name of readdirSync("/proc")) {
    if (!/^\d+$/.test(name)) continue;
    const pid = Number(name);
    const status = readStatus(pid);
    if (status === null) continue;
    parent.set(pid, status.ppid);
    rss.set(pid, status.rssKb);
  }
  const inTree = new Set<number>([rootPid]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const [pid, ppid] of parent) {
      if (!inTree.has(pid) && inTree.has(ppid)) {
        inTree.add(pid);
        grew = true;
      }
    }
  }
  let rssKb = 0;
  let pssKb: number | null = 0;
  for (const pid of inTree) {
    rssKb += rss.get(pid) ?? 0;
    const pss = readPssKb(pid);
    pssKb = pssKb === null || pss === null || Number.isNaN(pss) ? null : pssKb + pss;
  }
  return { rssKb, pssKb, processes: inTree.size };
}

export class TreeSampler {
  readonly samples: MemSample[] = [];
  private timer: NodeJS.Timeout | null = null;
  private startedAt = 0;

  private readonly rootPid: number;
  private readonly intervalMs: number;

  constructor(rootPid: number = process.pid, intervalMs = 500) {
    this.rootPid = rootPid;
    this.intervalMs = intervalMs;
  }

  private take(): void {
    const s = snapshotTree(this.rootPid);
    this.samples.push({
      tMs: Math.round(performance.now() - this.startedAt),
      rssMb: Math.round(s.rssKb / 1024),
      pssMb: s.pssKb === null ? null : Math.round(s.pssKb / 1024),
      processes: s.processes,
    });
  }

  start(): void {
    this.startedAt = performance.now();
    this.take();
    this.timer = setInterval(() => this.take(), this.intervalMs);
  }

  stop(): MemSample[] {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    this.take();
    return this.samples;
  }
}

export function peak(samples: readonly MemSample[]): { rssMb: number; pssMb: number | null; atMs: number; maxProcesses: number } {
  let best = samples[0];
  for (const s of samples) if (best === undefined || s.rssMb > best.rssMb) best = s;
  const pss = samples.map((s) => s.pssMb);
  return {
    rssMb: best?.rssMb ?? 0,
    atMs: best?.tMs ?? 0,
    pssMb: pss.some((v) => v === null) ? null : Math.max(...(pss as number[])),
    maxProcesses: Math.max(0, ...samples.map((s) => s.processes)),
  };
}
