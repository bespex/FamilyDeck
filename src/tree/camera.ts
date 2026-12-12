// The camera of the tree canvas and what follows from it: which part of the tree the window shows,
// how large a person is drawn there, who is under the pointer. Pure arithmetic, so that drawing and
// pointer always agree and both can be tested without a canvas (docs/baum-leinwand.md section 4).

import { GEO, type TreeModel } from "./layout";

const { W, H, PITCH } = GEO;

export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** From 0 at `a` to 1 at `b`, soft at both ends. */
export const smooth = (a: number, b: number, x: number) => {
  const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a);
  return t * t * (3 - 2 * t);
};

/** The point of the tree in the middle of the window, and the scale (pixels per unit). */
export interface Cam {
  cx: number;
  cy: number;
  s: number;
}

/** A person at the present zoom: every figure a continuous function of the scale, none a step. */
export interface Geo {
  s: number;
  /** The vertical scale: the same as `s`, or larger while the height of the tree fills the window. */
  sy: number;
  /** Width of a person's place and height of a row, in pixels. */
  pw: number;
  rowH: number;
  /** The shape drawn: width, height, and where it sits in its place. */
  bw: number;
  bh: number;
  bx: number;
  yIn: number;
  /** Far out men stand this much above the middle of the row, women below (0 once shapes show). */
  band: number;
  /** Tree → window: `x * s + ox`, `y * sy + oy`. */
  ox: number;
  oy: number;
  pitch: number;
}

export const MAX_SCALE = 4;

export class Camera {
  cam: Cam = { cx: 0, cy: 0, s: 0.1 };
  /** The window in CSS pixels. */
  w = 1;
  h = 1;
  /** The tree. */
  width = 0;
  height = 0;
  /** Far out the height of the tree fills the window while only the width zooms on: a whole tree is
   *  far wider than high, at one scale for both it is a thin strip. */
  stretch = true;
  /** Far out men stand in the upper half of their row, women in the lower: sex without colour. */
  bands = true;

  private fitY() {
    return this.stretch && this.height ? Math.min(0.45, (this.h - 90) / this.height) : 0;
  }
  sy(s = this.cam.s) {
    return Math.max(s, this.fitY());
  }
  minScale() {
    return this.width ? Math.min(0.2, ((this.w - 40) / this.width) * 0.7) : 0.2;
  }
  clamp() {
    const c = this.cam;
    c.s = clamp(c.s, this.minScale(), MAX_SCALE);
    c.cx = clamp(c.cx, 0, this.width);
    c.cy = this.height * this.sy() <= this.h - 60 ? this.height / 2 : clamp(c.cy, 0, this.height);
  }
  /** The point of the tree at a point of the window. */
  worldAt(px: number, py: number): [number, number] {
    const c = this.cam;
    return [c.cx + (px - this.w / 2) / c.s, c.cy + (py - this.h / 2) / this.sy()];
  }
  /** Zoom by a factor; the point of the tree under (px, py) stays there. */
  zoomAt(px: number, py: number, factor: number) {
    const c = this.cam;
    const [wx, wy] = this.worldAt(px, py);
    c.s = clamp(c.s * factor, this.minScale(), MAX_SCALE);
    c.cx = wx - (px - this.w / 2) / c.s;
    c.cy = wy - (py - this.h / 2) / this.sy();
    this.clamp();
  }
  panBy(dx: number, dy: number) {
    this.cam.cx -= dx / this.cam.s;
    this.cam.cy -= dy / this.sy();
    this.clamp();
  }
  /** The camera that shows a rectangle of the tree as large as the window allows. */
  rectTarget(x0: number, y0: number, x1: number, y1: number, pad = 30): Cam {
    const s = Math.min((this.w - 2 * pad) / Math.max(1, x1 - x0), (this.h - 2 * pad) / Math.max(1, y1 - y0));
    return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, s: clamp(s, this.minScale(), MAX_SCALE) };
  }
  fitTarget(): Cam {
    return this.rectTarget(0, 0, this.width, this.height, 24);
  }

  geo(): Geo {
    const s = this.cam.s, sy = this.sy();
    const pw = W * s, rowH = H * sy;
    const u = smooth(3, 9, pw); // bar → square or circle
    const t = smooth(14, 44, pw); // square or circle → box
    const d = Math.max(1, Math.min(pw * 0.82, rowH));
    const barH = this.bands ? Math.max(d, rowH * 0.46) : d;
    const bw = lerp(d, pw, t), bh = lerp(lerp(barH, d, u), rowH, t);
    return {
      s, sy, pw, rowH, bw, bh,
      bx: (pw - bw) / 2,
      yIn: (rowH - bh) / 2,
      band: this.bands ? lerp((rowH - barH) / 2, 0, u) : 0,
      ox: this.w / 2 - this.cam.cx * s,
      oy: this.h / 2 - this.cam.cy * sy,
      pitch: PITCH * sy,
    };
  }
}

/** Where a person stands in the window: the middle of its place. */
export function screenOf(m: TreeModel, g: Geo, p: number): [number, number] {
  return [m.X[p] * g.s + g.ox + g.pw / 2, m.row[p] * g.pitch + g.oy + g.rowH / 2];
}

/** The person at a point of the window, or -1. The whole place counts, not only the small mark in it,
 *  with three pixels to spare: far out a mark is a pixel wide. */
export function pick(m: TreeModel, g: Geo, px: number, py: number): number {
  const r = Math.floor((py - g.oy + 3) / g.pitch);
  if (r < 0 || r >= m.rows || py - g.oy - r * g.pitch > g.rowH + 3) return -1;
  const xs = m.rowX[r], wx = (px - g.ox) / g.s;
  if (!xs.length) return -1;
  let lo = 0, hi = xs.length - 1, i = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (xs[mid] <= wx) {
      i = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  const tol = 3 / g.s;
  if (wx >= xs[i] - tol && wx <= xs[i] + W + tol) return m.rowIds[r][i];
  if (i + 1 < xs.length && xs[i + 1] - wx <= tol) return m.rowIds[r][i + 1];
  return -1;
}
