// Thuộc tính đo hộp theo docs/conventions.md mục 5.2 và mục 3.
export const BOX_KINDS = ["text", "art", "decor"] as const;
export type BoxKind = (typeof BOX_KINDS)[number];

const ACTOR_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

export function boxProps(
  box: BoxKind,
  actor: string,
): { readonly "data-box": BoxKind; readonly "data-actor": string } {
  if (!(BOX_KINDS as readonly string[]).includes(box)) {
    throw new RangeError(`KIT_BOX_KIND: data-box phải là text, art hoặc decor, nhận "${String(box)}"`);
  }
  if (!ACTOR_PATTERN.test(actor)) {
    throw new RangeError(`KIT_ACTOR_ID: data-actor phải là kebab-case không dấu, nhận "${actor}"`);
  }
  return { "data-box": box, "data-actor": actor };
}
