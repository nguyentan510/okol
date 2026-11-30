import { existsSync } from "node:fs";
import path from "node:path";
import {
  LockContract,
  ProjectBriefContract,
  ScriptContract,
  SegmentSpecContract,
  TimelineContract,
  type EncodeProfile,
  type Lock,
  type LockArtifact,
} from "@okol/contracts";
import { readArtifact, writeArtifact } from "./artifact-io.ts";
import { StoreError } from "./canonical.ts";
import { clipCacheKey, fingerprintSegment, type FingerprintOptions } from "./fingerprint.ts";
import { hashProjectFile, loadProjectInputs, type ProjectInputs } from "./project.ts";

export const LOCK_FILE = "project.lock.json";

export interface LockContext extends FingerprintOptions {
  encodeProfile: EncodeProfile;
  // Digest ảnh Docker (xem readDockerDigest / dockerCacheDigest).
  dockerDigest: string;
}

export function clipArtifactPath(segmentId: string): string {
  return `clips/${segmentId}.mp4`;
}

const CLIP_PATH = /^clips\/(c[1-9][0-9]*\.s[0-9]{2,})\.mp4$/;

function comparePath(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

interface Current {
  contract: LockArtifact["contract"];
  // string: vân tay; Error: không tính được (thiếu file, import không giải được).
  fingerprint: string | StoreError;
}

function attempt(compute: () => string): string | StoreError {
  try {
    return compute();
  } catch (error) {
    if (error instanceof StoreError && ["STORE_MISSING_INPUT", "STORE_UNRESOLVED_IMPORT"].includes(error.code)) {
      return error;
    }
    throw error;
  }
}

// Vân tay hiện tại của mọi tạo tác mà dự án này có. Tạo tác dữ liệu: hash byte thô của file.
// Clip của phân đoạn: khoá bộ nhớ đệm (vân tay phân đoạn + hồ sơ dựng + digest Docker).
function currentFingerprints(project: ProjectInputs, context: LockContext): Map<string, Current> {
  const out = new Map<string, Current>();
  const file = (relative: string, contract: LockArtifact["contract"]): void => {
    out.set(relative, { contract, fingerprint: attempt(() => hashProjectFile(project.dir, relative)) });
  };
  const ref = (c: { name: string; version: string }): LockArtifact["contract"] => ({ name: c.name, version: c.version });
  file("brief.json", ref(ProjectBriefContract));
  file("script.json", ref(ScriptContract));
  file("timeline.json", ref(TimelineContract));
  for (const segment of project.segments) {
    file(`segments/${segment.id}.json`, ref(SegmentSpecContract));
    for (const asset of segment.assets) file(asset, null);
  }
  for (const segment of project.timeline.segments) {
    for (const take of segment.takes) file(take.file, null);
  }
  for (const segment of project.segments) {
    out.set(clipArtifactPath(segment.id), {
      contract: null,
      fingerprint: attempt(() =>
        clipCacheKey({
          segmentFingerprint: fingerprintSegment(project, segment.id, context).fingerprint,
          encodeProfile: context.encodeProfile,
          dockerDigest: context.dockerDigest,
        }),
      ),
    });
  }
  return out;
}

// Dựng file khoá từ trạng thái hiện tại. Cổng đã duyệt được giữ nguyên từ `previous`
// (chỉ bỏ những dòng có path không còn); duyệt cổng mới qua approveGate.
export function buildLock(project: ProjectInputs, context: LockContext, previous: Lock | null = null): Lock {
  const artifacts: LockArtifact[] = [];
  for (const [artifactPath, current] of currentFingerprints(project, context)) {
    if (current.fingerprint instanceof StoreError) throw current.fingerprint;
    artifacts.push({ path: artifactPath, contract: current.contract, fingerprint: current.fingerprint });
  }
  artifacts.sort((a, b) => comparePath(a.path, b.path));
  const known = new Set(artifacts.map((artifact) => artifact.path));
  const gates = (previous?.gates ?? []).map((gate) => ({
    gate: gate.gate,
    approved: gate.approved.filter((approval) => known.has(approval.path)),
  }));
  return { project: project.brief.project, artifacts, gates };
}

export function readLock(projectDir: string): Lock {
  return readArtifact<Lock>(path.join(projectDir, LOCK_FILE), LockContract);
}

export function lockExists(projectDir: string): boolean {
  return existsSync(path.join(projectDir, LOCK_FILE));
}

// Chỉ mã gọi hàm này; tác nhân không ghi file khoá.
export function writeLock(projectDir: string, lock: Lock): void {
  writeArtifact(path.join(projectDir, LOCK_FILE), lock, LockContract);
}

// Duyệt `paths` ở một cổng: ghi vân tay hiện có trong file khoá làm vân tay đã duyệt.
export function approveGate(lock: Lock, gate: 1 | 2 | 3, paths: readonly string[]): Lock {
  const fingerprints = new Map(lock.artifacts.map((artifact) => [artifact.path, artifact.fingerprint]));
  const approvals = paths.map((p) => {
    const fingerprint = fingerprints.get(p);
    if (fingerprint === undefined) throw new StoreError("STORE_UNKNOWN_ARTIFACT", `${p} không có trong file khoá`);
    return { path: p, fingerprint };
  });
  const existing = lock.gates.find((candidate) => candidate.gate === gate);
  const kept = (existing?.approved ?? []).filter((approval) => !paths.includes(approval.path));
  const merged = [...kept, ...approvals].sort((a, b) => comparePath(a.path, b.path));
  const others = lock.gates.filter((candidate) => candidate.gate !== gate);
  return { ...lock, gates: [...others, { gate, approved: merged }].sort((a, b) => a.gate - b.gate) };
}

export type StaleReason = "changed" | "missing" | "unreadable" | "removed";

export interface StaleReport {
  // Mọi tạo tác trong file khoá mà đầu vào đã đổi, sắp theo path.
  artifacts: { path: string; reason: StaleReason }[];
  // Phân đoạn có clip cũ (tập con của `artifacts`, rút từ clips/<phân đoạn>.mp4).
  segments: string[];
  // Tạo tác dự án có mà file khoá chưa có.
  unlocked: string[];
}

// Tính tập tạo tác cũ: so vân tay hiện tại với file khoá.
export function computeStale(projectDir: string, lock: Lock, context: LockContext): StaleReport {
  const project = loadProjectInputs(projectDir);
  const now = currentFingerprints(project, context);
  const locked = new Map(lock.artifacts.map((artifact) => [artifact.path, artifact.fingerprint]));
  const artifacts: StaleReport["artifacts"] = [];
  for (const [artifactPath, fingerprint] of locked) {
    const current = now.get(artifactPath);
    if (current === undefined) artifacts.push({ path: artifactPath, reason: "removed" });
    else if (current.fingerprint instanceof StoreError) {
      artifacts.push({ path: artifactPath, reason: current.fingerprint.code === "STORE_MISSING_INPUT" ? "missing" : "unreadable" });
    } else if (current.fingerprint !== fingerprint) artifacts.push({ path: artifactPath, reason: "changed" });
  }
  artifacts.sort((a, b) => comparePath(a.path, b.path));
  const segments = artifacts.flatMap((artifact) => {
    const match = CLIP_PATH.exec(artifact.path);
    return match === null ? [] : [match[1] as string];
  });
  const unlocked = [...now.keys()].filter((p) => !locked.has(p)).sort(comparePath);
  return { artifacts, segments, unlocked };
}

// Phần chênh của một cổng: tạo tác đã duyệt mà vân tay hiện tại khác vân tay đã duyệt.
// Cổng chỉ mở lại cho phần chênh này.
export function gateDelta(projectDir: string, lock: Lock, gate: 1 | 2 | 3, context: LockContext): string[] {
  const approved = lock.gates.find((candidate) => candidate.gate === gate)?.approved ?? [];
  const now = currentFingerprints(loadProjectInputs(projectDir), context);
  return approved
    .filter((approval) => {
      const current = now.get(approval.path);
      return current === undefined || current.fingerprint instanceof StoreError || current.fingerprint !== approval.fingerprint;
    })
    .map((approval) => approval.path)
    .sort(comparePath);
}

