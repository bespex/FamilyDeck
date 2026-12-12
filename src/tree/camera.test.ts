import { expect, test } from "vitest";
import { grown } from "../testdata/families";
import { Camera, pick, screenOf } from "./camera";
import { layout } from "./layout";

const m = layout(grown());
function camera(stretch = true) {
  const c = new Camera();
  Object.assign(c, { w: 1600, h: 900, width: m.width, height: m.height, stretch });
  c.cam = c.fitTarget();
  c.clamp();
  return c;
}

test("the whole tree fits the window", () => {
  for (const stretch of [true, false]) {
    const c = camera(stretch), g = c.geo();
    expect(g.ox).toBeGreaterThanOrEqual(0);
    expect(m.width * g.s + g.ox).toBeLessThanOrEqual(1600);
    expect(g.oy).toBeGreaterThanOrEqual(0);
    expect(m.height * g.sy + g.oy).toBeLessThanOrEqual(900);
  }
});

test("zooming keeps the point under the pointer", () => {
  const c = camera();
  for (const f of [3, 2.5, 4, 0.5, 1.7]) {
    const before = c.worldAt(700, 500);
    c.zoomAt(700, 500, f);
    const after = c.worldAt(700, 500);
    // Across the tree always; down the tree unless it fits the window and is held in its middle
    expect(after[0]).toBeCloseTo(before[0], 3);
    if (m.height * c.sy() > c.h) expect(after[1]).toBeCloseTo(before[1], 3);
  }
});

test("a rectangle drawn in the window fills it afterwards", () => {
  const c = camera();
  c.zoomAt(800, 450, 4);
  const [x0, y0] = c.worldAt(600, 300), [x1, y1] = c.worldAt(900, 500);
  c.cam = c.rectTarget(x0, y0, x1, y1, 0);
  const a = c.geo();
  expect(x0 * a.s + a.ox).toBeGreaterThanOrEqual(-0.5);
  expect(x1 * a.s + a.ox).toBeLessThanOrEqual(1600.5);
  // One of the two directions is filled
  expect(Math.max(((x1 - x0) * a.s) / 1600, ((y1 - y0) * a.sy) / 900)).toBeGreaterThan(0.98);
});

test("the pointer finds the person at every zoom, and nobody between the rows", () => {
  const c = camera();
  const p = m.rowIds[3][5];
  for (const s of [c.cam.s, 0.05, 0.2, 0.6, 1, 3]) {
    c.cam = { cx: m.X[p], cy: m.row[p] * 160, s };
    c.clamp();
    const g = c.geo(), [x, y] = screenOf(m, g, p);
    expect(pick(m, g, x, y)).toBe(p);
    if (g.pitch - g.rowH > 12) expect(pick(m, g, x, y + g.rowH / 2 + (g.pitch - g.rowH) / 2)).toBe(-1);
  }
});

test("the look of a person changes without a step while zooming", () => {
  const c = camera(false);
  c.cam.s = 0.01;
  let last = c.geo();
  for (let s = 0.01; s < 3; s *= 1.01) {
    c.cam.s = s;
    const g = c.geo();
    for (const k of ["bw", "bh", "band"] as const) expect(Math.abs(g[k] - last[k])).toBeLessThan(Math.max(0.6, last[k] * 0.06));
    last = g;
  }
});
