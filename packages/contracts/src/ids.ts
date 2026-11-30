// Mẫu định danh nội dung, theo docs/conventions.md mục 2.
// Mọi số đánh từ 1; số hai hoặc ba chữ số có số 0 đứng đầu.
import { z } from "zod";

const N = "[1-9][0-9]*";
const NN = "(?:0[1-9]|[1-9][0-9])";
const NNN = "(?:00[1-9]|0[1-9][0-9]|[1-9][0-9]{2})";
const KEBAB = "[a-z0-9]+(?:-[a-z0-9]+)*";

function exact(source: string): RegExp {
  return new RegExp(`^${source}$`);
}

export const PROJECT_ID_SOURCE = `v(?:0|${N})`;
export const CHAPTER_ID_SOURCE = `c${N}`;
export const BEAT_ID_SOURCE = `${CHAPTER_ID_SOURCE}\\.b${NN}`;
export const VOICE_GROUP_ID_SOURCE = `${CHAPTER_ID_SOURCE}\\.g${NN}`;
export const TAKE_ID_SOURCE = `${VOICE_GROUP_ID_SOURCE}\\.t${NN}`;
export const SEGMENT_ID_SOURCE = `${CHAPTER_ID_SOURCE}\\.s${NN}`;
export const SCENE_ID_SOURCE = `${SEGMENT_ID_SOURCE}\\.sc${N}`;
export const CLAIM_ID_SOURCE = `f${NNN}`;
export const SOURCE_ID_SOURCE = `src${NN}`;
export const CONTRACT_NAME_SOURCE = "[a-z]+(?:\\.[a-z]+)?";

export const PROJECT_ID = exact(PROJECT_ID_SOURCE);
export const CHAPTER_ID = exact(CHAPTER_ID_SOURCE);
export const BEAT_ID = exact(BEAT_ID_SOURCE);
export const VOICE_GROUP_ID = exact(VOICE_GROUP_ID_SOURCE);
export const TAKE_ID = exact(TAKE_ID_SOURCE);
export const SEGMENT_ID = exact(SEGMENT_ID_SOURCE);
export const SCENE_ID = exact(SCENE_ID_SOURCE);
export const CLAIM_ID = exact(CLAIM_ID_SOURCE);
export const SOURCE_ID = exact(SOURCE_ID_SOURCE);
export const KEBAB_ID = exact(KEBAB);
export const ASSET_PATH = exact(`art/${KEBAB}\\.svg`);
export const TAKE_AUDIO_PATH = exact(`audio/${TAKE_ID_SOURCE}\\.wav`);
export const CODE_SCENE_ENTRY = exact(`scenes/${SEGMENT_ID_SOURCE}/sc${N}\\.tsx`);
export const GRAPH_SCENE_ENTRY = exact(`scenes/${SEGMENT_ID_SOURCE}/sc${N}\\.graph\\.json`);
export const CONTRACT_NAME = exact(CONTRACT_NAME_SOURCE);
export const CONTRACT_VERSION = /^(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)$/;
export const TICKET_ID = exact(
  `${PROJECT_ID_SOURCE}:${CONTRACT_NAME_SOURCE}:[a-z0-9]+(?:[.-][a-z0-9]+)*:${N}`,
);
export const RUN_ID = /^run-[0-9]{4}-[0-9]{2}-[0-9]{2}-[a-z0-9]{4}$/;
export const SHA256_HEX = /^[0-9a-f]{64}$/;
export const ERROR_CODE = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+$/;

export const ProjectIdSchema = z.string().regex(PROJECT_ID);
export const ChapterIdSchema = z.string().regex(CHAPTER_ID);
export const BeatIdSchema = z.string().regex(BEAT_ID);
export const VoiceGroupIdSchema = z.string().regex(VOICE_GROUP_ID);
export const TakeIdSchema = z.string().regex(TAKE_ID);
export const SegmentIdSchema = z.string().regex(SEGMENT_ID);
export const SceneIdSchema = z.string().regex(SCENE_ID);
export const ClaimIdSchema = z.string().regex(CLAIM_ID);
export const SourceIdSchema = z.string().regex(SOURCE_ID);
export const KebabIdSchema = z.string().regex(KEBAB_ID);
export const AssetPathSchema = z.string().regex(ASSET_PATH);
export const TicketIdSchema = z.string().regex(TICKET_ID);
export const RunIdSchema = z.string().regex(RUN_ID);
export const Sha256Schema = z.string().regex(SHA256_HEX);
export const ErrorCodeSchema = z.string().regex(ERROR_CODE);
export const ContractNameSchema = z.string().regex(CONTRACT_NAME);
export const ContractVersionSchema = z.string().regex(CONTRACT_VERSION);
export const DateTimeSchema = z.iso.datetime({ offset: true });

// Chương chứa một định danh có tiền tố chương (beat, nhóm giọng, phân đoạn, take, cảnh).
export function chapterOf(id: string): string {
  const dot = id.indexOf(".");
  return dot === -1 ? id : id.slice(0, dot);
}
