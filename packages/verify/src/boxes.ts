// boxes.jsonl: mỗi dòng là một hộp (`data-box`) của một diễn viên (`data-actor`) ở một khung.
// Khoá camelCase theo docs/conventions.md mục 4; toạ độ tính bằng điểm ảnh của sân khấu.
export const BOX_KINDS = ["text", "art", "decor"] as const;
export type BoxKind = (typeof BOX_KINDS)[number];

export interface BoxRow {
  readonly frame: number;
  readonly actor: string;
  readonly box: BoxKind;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  // Độ mờ hiệu dụng: tích độ mờ của phần tử và mọi tổ tiên; 0 khi display:none hoặc visibility:hidden.
  readonly opacity: number;
}

const KEYS = ["frame", "actor", "box", "x", "y", "w", "h", "opacity"] as const;

// Làm tròn để hai lần dựng cho cùng chuỗi byte.
export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function serializeBoxes(rows: readonly BoxRow[]): string {
  const sorted = [...rows].sort((a, b) => a.frame - b.frame || a.actor.localeCompare(b.actor));
  return sorted.map((row) => JSON.stringify(row)).join("\n") + (sorted.length > 0 ? "\n" : "");
}

export function parseBoxes(text: string): BoxRow[] {
  return text
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line, index) => {
      const value = JSON.parse(line) as Record<string, unknown>;
      const keys = Object.keys(value);
      if (keys.length !== KEYS.length || !KEYS.every((key) => key in value)) {
        throw new Error(`VERIFY_BOXES_SHAPE: dòng ${index + 1} của boxes.jsonl phải có đúng các khoá ${KEYS.join(", ")}`);
      }
      if (!Number.isInteger(value["frame"]) || (value["frame"] as number) < 0) {
        throw new Error(`VERIFY_BOXES_FRAME: dòng ${index + 1} có frame không phải số khung nguyên không âm`);
      }
      if (!(BOX_KINDS as readonly unknown[]).includes(value["box"])) {
        throw new Error(`VERIFY_BOXES_KIND: dòng ${index + 1} có box ngoài text, art, decor`);
      }
      return value as unknown as BoxRow;
    });
}

export function groupByActor(rows: readonly BoxRow[]): Map<string, BoxRow[]> {
  const byActor = new Map<string, BoxRow[]>();
  for (const row of rows) {
    const list = byActor.get(row.actor) ?? [];
    list.push(row);
    byActor.set(row.actor, list);
  }
  for (const list of byActor.values()) list.sort((a, b) => a.frame - b.frame);
  return byActor;
}
