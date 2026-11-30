import type { EncodeProfile, SegmentSpec, Timeline, TimelineSegment } from "@okol/contracts";
import { hashJson, StoreError, type Json } from "./canonical.ts";
import { collectImportClosure } from "./imports.ts";
import { hashProjectFile, type ProjectInputs } from "./project.ts";

// Tăng khi cách tính vân tay đổi; mọi clip cũ sau đó.
export const FINGERPRINT_VERSION = 1;

export interface BibleToken {
  id: string;
  value: Json;
}

export interface FingerprintOptions {
  // Token hình đã phân giải từ bible cho từng phân đoạn. v0 chưa có bible: bỏ trống.
  bibleTokens?: (segmentId: string) => readonly BibleToken[];
  // Digest nội dung của gói ngoài mà mã cảnh import (ví dụ { "@okol/kit": "<hash>" }).
  // Không có thì chỉ tên gói được tính; đổi kit khi đó không làm cũ clip.
  packageDigests?: Readonly<Record<string, string>>;
}

export interface SegmentFingerprint {
  segmentId: string;
  fingerprint: string;
  // Hash của từng thành phần trong sáu thành phần, để biết thứ gì làm cũ.
  components: {
    spec: string;
    assets: string;
    cues: string;
    code: string;
    bible: string;
    handoff: string;
  };
}

const NO_BIBLE_NOTE = "v0: chưa có bible; tập token rỗng";

function timelineSegment(timeline: Timeline, id: string): TimelineSegment {
  const found = timeline.segments.find((segment) => segment.id === id);
  if (found === undefined) throw new StoreError("STORE_MISSING_INPUT", `timeline không có phân đoạn ${id}`);
  return found;
}

export function fingerprintSegment(
  project: ProjectInputs,
  segmentId: string,
  options: FingerprintOptions = {},
): SegmentFingerprint {
  const index = project.segments.findIndex((segment) => segment.id === segmentId);
  if (index === -1) throw new StoreError("STORE_MISSING_INPUT", `không có phân đoạn ${segmentId}`);
  const spec = project.segments[index] as SegmentSpec;
  const previous = project.segments[index - 1];
  const next = project.segments[index + 1];
  const timed = timelineSegment(project.timeline, segmentId);

  // 1. Đặc tả cảnh đã phân giải. v0 chưa có mốc `at` nên đặc tả đã ở dạng số khung (xem mục 3);
  //    lời hiện và lời đọc của các beat thuộc phân đoạn là phần phân giải từ kịch bản.
  const scriptBeats = project.script.chapters.flatMap((chapter) => chapter.beats);
  const beats = spec.beats.map((id) => {
    const beat = scriptBeats.find((candidate) => candidate.id === id);
    if (beat === undefined) throw new StoreError("STORE_MISSING_INPUT", `kịch bản không có beat ${id}`);
    return { id, text: beat.text, say: beat.say, tokens: beat.tokens, onScreenText: beat.visual.onScreenText };
  });
  const specPart = { spec, beats };

  // 2. Nội dung tài sản: byte thô của từng file.
  const assetsPart = [...spec.assets]
    .sort()
    .map((asset) => ({ path: asset, sha256: hashProjectFile(project.dir, asset) }));

  // 3. Mốc lời và thời lượng tính từ đầu phân đoạn. Không có startFrame của phân đoạn (tính từ đầu phim),
  //    nên sửa một beat không làm cũ phân đoạn sau.
  const cuesPart = {
    durationFrames: timed.durationFrames,
    takes: timed.takes.map((take) => ({
      id: take.id,
      beatId: take.beatId,
      startFrame: take.startFrame,
      durationFrames: take.durationFrames,
      samples: take.samples,
    })),
    cues: timed.cues,
  };

  // 4. Bao đóng import của mã cảnh: đúng các file mà các entry của phân đoạn này kéo vào.
  const entries = spec.scenes.flatMap((scene) => (scene.entry === null ? [] : [scene.entry]));
  const closure = collectImportClosure(project.dir, entries);
  const codePart = {
    files: closure.files,
    external: closure.external.map((name) => ({ name, digest: options.packageDigests?.[name] ?? null })),
  };

  // 5. Token hình đã phân giải từ bible, không phải cả bible.
  const tokens = [...(options.bibleTokens?.(segmentId) ?? [])].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  // Tập rỗng mang ghi chú cố định, nên có hay không có bộ phân giải đều cho cùng hash khi chưa có token.
  const biblePart = { tokens, note: tokens.length === 0 ? NO_BIBLE_NOTE : null };

  // 6. Tư thế handoff chung với phân đoạn kề: cả phía của mình và phía kề khai.
  const handoffPart = {
    in: { own: spec.handoffIn?.pose ?? null, neighbor: previous?.handoffOut?.pose ?? null },
    out: { own: spec.handoffOut?.pose ?? null, neighbor: next?.handoffIn?.pose ?? null },
  };

  const components = {
    spec: hashJson(specPart),
    assets: hashJson(assetsPart),
    cues: hashJson(cuesPart),
    code: hashJson(codePart),
    bible: hashJson(biblePart),
    handoff: hashJson(handoffPart),
  };
  return { segmentId, fingerprint: hashJson({ version: FINGERPRINT_VERSION, components }), components };
}

export function fingerprintAllSegments(project: ProjectInputs, options: FingerprintOptions = {}): SegmentFingerprint[] {
  return project.segments.map((segment) => fingerprintSegment(project, segment.id, options));
}

export interface ClipKeyInputs {
  segmentFingerprint: string;
  encodeProfile: EncodeProfile;
  // Digest ảnh Docker; xem readDockerDigest.
  dockerDigest: string;
}

// Khoá bộ nhớ đệm của clip = vân tay phân đoạn + hồ sơ dựng (phiên bản và nội dung) + digest ảnh Docker.
export function clipCacheKey(inputs: ClipKeyInputs): string {
  return hashJson({
    segment: inputs.segmentFingerprint,
    encodeProfile: {
      id: inputs.encodeProfile.id,
      profileVersion: inputs.encodeProfile.profileVersion,
      digest: hashJson(inputs.encodeProfile),
    },
    docker: inputs.dockerDigest,
  });
}
