import assert from "node:assert/strict";
import { test } from "node:test";
import { CAPTION_HEIGHT, HEIGHT, SAFE_MARGIN, WIDTH } from "./constants.ts";
import { boxProps } from "./box.ts";
import { CONTENT_AREA, ZONES, isZoneName, zoneCenter, zoneRect } from "./zones.ts";

const GRID = ["top-left", "top", "top-right", "left", "center", "right", "bottom-left", "bottom", "bottom-right"] as const;

test("tập vùng đóng đúng 11 giá trị, kebab-case, không trùng", () => {
  assert.equal(ZONES.length, 11);
  assert.equal(new Set(ZONES).size, ZONES.length);
  for (const zone of ZONES) assert.match(zone, /^[a-z]+(?:-[a-z]+)*$/);
  // Các vùng conventions.md đã nêu làm ví dụ phải nằm trong tập.
  for (const zone of ["left", "center", "right", "top", "bottom"]) assert.ok(isZoneName(zone));
  assert.equal(isZoneName("middle"), false);
});

test("mọi vùng nằm trọn trong sân khấu 1920×1080 và trong lề an toàn", () => {
  for (const zone of ZONES) {
    const r = zoneRect(zone);
    assert.ok(r.x >= SAFE_MARGIN && r.y >= SAFE_MARGIN, zone);
    assert.ok(r.x + r.width <= WIDTH - SAFE_MARGIN, zone);
    assert.ok(r.y + r.height <= HEIGHT - SAFE_MARGIN, zone);
  }
});

test("chín ô lưới lát kín vùng nội dung, không chồng nhau", () => {
  const area = GRID.reduce((sum, zone) => sum + zoneRect(zone).width * zoneRect(zone).height, 0);
  assert.equal(area, CONTENT_AREA.width * CONTENT_AREA.height);
  for (let a = 0; a < GRID.length; a++) {
    for (let b = a + 1; b < GRID.length; b++) {
      const p = zoneRect(GRID[a] as (typeof GRID)[number]);
      const q = zoneRect(GRID[b] as (typeof GRID)[number]);
      const overlap = p.x < q.x + q.width && q.x < p.x + p.width && p.y < q.y + q.height && q.y < p.y + p.height;
      assert.equal(overlap, false, `${GRID[a]} chồng ${GRID[b]}`);
    }
  }
});

test("vùng phụ đề nằm dưới vùng nội dung và không chồng ô lưới", () => {
  const caption = zoneRect("caption");
  assert.equal(caption.height, CAPTION_HEIGHT);
  assert.ok(caption.y >= CONTENT_AREA.y + CONTENT_AREA.height);
});

test("thứ tự trái-phải và trên-dưới của lưới", () => {
  assert.ok(zoneCenter("left").x < zoneCenter("center").x);
  assert.ok(zoneCenter("center").x < zoneCenter("right").x);
  assert.ok(zoneCenter("top").y < zoneCenter("center").y);
  assert.ok(zoneCenter("center").y < zoneCenter("bottom").y);
  assert.deepEqual(zoneCenter("center"), { x: WIDTH / 2, y: SAFE_MARGIN + CONTENT_AREA.height / 2 });
});

test("boxProps chỉ nhận text, art, decor và actor kebab-case", () => {
  assert.deepEqual(boxProps("art", "ly-ca-phe"), { "data-box": "art", "data-actor": "ly-ca-phe" });
  assert.throws(() => boxProps("image" as never, "x"), /KIT_BOX_KIND/);
  assert.throws(() => boxProps("text", "Ly Cà Phê"), /KIT_ACTOR_ID/);
});
