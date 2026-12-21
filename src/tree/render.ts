// The renderer of the tree canvas (docs/baum-leinwand.md sections 4 and 5). What makes it fast:
//  - One Canvas 2D, drawn only when something changed, and at most once per frame of the screen.
//  - Only what is in the window: rows by generation, in a row a binary search by x.
//  - Few state changes: shapes and lines are collected per colour and drawn together.
//  - No levels of detail that switch: the look of a person is a continuous function of the zoom
//    (`Camera.geo`). What is too small to see is left out, which is what saves the time.
//  - Text while the picture moves comes from a cache of small pictures (one per person, painted once
//    at a fixed font size) that are scaled like everything else. Text at a new font size in every
//    frame is what WebKitGTK without a graphics card is slow at (measured: 60 to 110 ms a frame
//    against 2 ms for all the rest). Once the picture stands still, the text is drawn sharp as text.

import { Camera, clamp, lerp, MAX_SCALE, pick, smooth, type Cam, type Geo } from "./camera";
import { css, MAX_CATS, mix, type RGB } from "../canvas/color";
import { GEO, PLACE, type TreeModel } from "./layout";

const { W, H, GS, PITCH } = GEO;


/** The colours of the canvas, resolved from the roles of the theme. */
export interface TreeColors {
  bg: RGB;
  panel: RGB;
  ink: RGB;
  ink2: RGB;
  ink3: RGB;
  accent: RGB;
  /** Lines to children, the same stepping back, lines of a couple. */
  edge: RGB;
  edgeDim: RGB;
  couple: RGB;
}
/** The lines of text in a person's box, by person. */
export interface TreeText {
  /** The name in ever shorter forms, the full one first (`nameForms`). */
  name: string[][];
  life: string[];
  more: string[];
  stats: string[];
}

/** Four numbers per entry, in an array that grows and is reused from frame to frame. */
class Buf {
  a = new Float32Array(256);
  n = 0;
  push(x: number, y: number, z: number, w: number) {
    if (this.n + 4 > this.a.length) {
      const b = new Float32Array(this.a.length * 2);
      b.set(this.a);
      this.a = b;
    }
    const a = this.a, n = this.n;
    a[n] = x;
    a[n + 1] = y;
    a[n + 2] = z;
    a[n + 3] = w;
    this.n = n + 4;
  }
}
const bufs = (n: number) => Array.from({ length: n }, () => new Buf());

// Sizes of the text in the units of the tree; padding by sex (a round box needs more)
const FONT = { name: 13, life: 10, more: 9 };
/** How many heights for the lines to the children fit between two rows. */
const LANES = 8;
const PAD = [8, 15, 15];
// The lines of a person in its cached picture: top and height in units, weight, size, ink
const BANDS = [
  { y: 0, h: 18, font: "600", size: FONT.name, ink: "ink" },
  { y: 18, h: 14, font: "400", size: FONT.life, ink: "ink2" },
  { y: 32, h: 12, font: "400", size: FONT.more, ink: "ink2" },
  { y: 44, h: 12, font: "400", size: FONT.more, ink: "ink3" },
] as const;
// Small pages: a browser copies a whole page when it was painted on since it was last drawn from
const PAGE = 1024, PAGES = 16, SLOT_W = W - 2 * PAD[0] + 2;
/** Up to this many colours per criterion; the other half of the buckets holds the dimmed. */

interface LabelCache {
  k: number;
  sw: number;
  sh: number;
  cols: number;
  per: number;
  cap: number;
  pages: HTMLCanvasElement[];
  ctxs: CanvasRenderingContext2D[];
  map: Map<number, number>;
  next: number;
}

export class TreeRenderer {
  readonly view = new Camera();
  m: TreeModel | null = null;
  /** Who is highlighted (1) while a highlight is on; `null`: nobody is dimmed. */
  match: Uint8Array | null = null;
  sel = -1;
  hover = -1;
  /** Lines shown at all; far out they step back by themselves. */
  lines = true;
  /** The family trees the tree falls into (`TreeModel.parts`) as areas behind the people: 0 not,
   *  1 in two quiet tones, 2 each in a colour. The colour of the people stays free for what the
   *  selection and the criteria say. */
  areas: 0 | 1 | 2 = 0;
  /** Pixels per second the picture moves while arrow keys are held. */
  vel = { x: 0, y: 0 };
  /** After every frame: the geometry it was drawn with. */
  onFrame: ((g: Geo) => void) | null = null;
  stats = { ms: 0, visible: 0, frame: 0 };

  private ctx: CanvasRenderingContext2D;
  private mctx: CanvasRenderingContext2D;
  private dpr = 1;
  private text: TreeText = { name: [], life: [], more: [], stats: [] };
  private colors: TreeColors | null = null;
  private family = "system-ui, sans-serif";
  private fillCat: Uint8Array = new Uint8Array(0);
  private strokeCat: Uint8Array = new Uint8Array(0);
  private fillPal: RGB[] = [];
  private areaPal: RGB[] = [];
  private marks: Uint8Array | null = null;
  private markCol: RGB = [0, 0, 0];
  private areaTitle: string[] = [];
  /** The parts with an area, the largest first, and how wide each is at its widest. */
  private areaOrder: number[] = [];
  /** Room at the right of the lower edge that something floating takes (the small map). */
  stripRight = 0;
  /** The person whose twin badge is directly under the pointer, or -1. */
  hoverTwin = -1;
  /** The area under the pointer, where no person is. */
  hoverArea = -1;
  /** The part whose title in the strip the pointer is on: it alone is shown in colour. */
  soloArea = -1;
  /** What the strip showed in the last frame, per part: part, bar from and to, title left, width, baseline; -1 for no title. */
  private strip: number[] = [];
  private strokePal: RGB[] = [];
  private eb = bufs(15);
  /** Per place: on the trace (1). The lines between traced people are drawn in the accent colour,
   *  all others step back: the kin of the chosen person, or a relation a criterion shows. */
  trace: Uint8Array | null = null;
  /** A line between the places of everybody who stands in the tree twice, not only of the chosen person. */
  twinLinks = false;
  /** The lines between highlighted people stand out too. Only where the filter asks for a
   *  relation (ancestors, a branch): between people of one age a line says nothing. */
  matchLines = false;
  private fb = bufs(MAX_CATS * 2);
  private sb = bufs(MAX_CATS * 2);
  private nameT: (string | undefined)[] = [];
  private lab: Record<number, LabelCache> = {};
  private lastCam = "";
  private settle: ReturnType<typeof setTimeout> | undefined;
  private budget = 0;
  private hist: Cam[] = [];
  private fly: { from: Cam; to: Cam; t0: number; ms: number } | null = null;
  private zoomTo: { s: number; px: number; py: number } | null = null;
  private raf = 0;
  private dirty = false;
  private last = 0;

  constructor(private cv: HTMLCanvasElement) {
    this.ctx = cv.getContext("2d", { alpha: false })!;
    this.mctx = document.createElement("canvas").getContext("2d")!;
  }
  destroy() {
    cancelAnimationFrame(this.raf);
    clearTimeout(this.settle);
    this.raf = 0;
    this.onFrame = null;
  }

  // ---- What is shown ----
  setModel(m: TreeModel, text: TreeText) {
    this.m = m;
    this.text = text;
    this.view.width = m.width;
    this.view.height = m.height;
    this.nameT = new Array(m.n);
    this.sel = this.hover = this.hoverArea = this.soloArea = -1;
    const P = m.parts;
    this.areaOrder = Array.from({ length: P.n }, (_, k) => k).filter((k) => P.slot[k] >= 0).sort((a, b) => P.size[b] - P.size[a]);
    this.trace = null;
    this.match = null;
    this.hist.length = 0;
    this.fillCat = this.strokeCat = new Uint8Array(m.n);
    this.resetLabels();
  }
  setColors(colors: TreeColors, family: string) {
    this.colors = colors;
    this.family = family;
    this.mctx.font = `600 ${FONT.name}px ${family}`;
    this.nameT = new Array(this.m?.n ?? 0);
    this.resetLabels();
    this.requestRender();
  }
  /** The colour of the shapes: a category per person and the colour of each category. */
  setFill(cat: Uint8Array, pal: RGB[]) {
    this.fillCat = cat;
    this.fillPal = pal;
    this.requestRender();
  }
  /** Per part of the tree its title, and the colours the areas take in turn. */
  setAreas(title: string[], pal: RGB[]) {
    this.areaTitle = title;
    this.areaPal = pal;
    this.requestRender();
  }
  /** Who carries a mark (1): a ring that keeps a size far out, where a colour alone is not found. */
  setMarks(marks: Uint8Array | null, color: RGB) {
    this.marks = marks;
    this.markCol = color;
    this.requestRender();
  }
  setStroke(cat: Uint8Array, pal: RGB[]) {
    this.strokeCat = cat;
    this.strokePal = pal;
    this.requestRender();
  }
  /** The cached pictures of the text are void: other people, other colours or another font. */
  private resetLabels() {
    this.lab = {};
    this.lastCam = "";
  }
  resize() {
    const r = this.cv.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.dpr = window.devicePixelRatio || 1;
    this.view.w = r.width;
    this.view.h = r.height;
    this.cv.width = Math.round(r.width * this.dpr);
    this.cv.height = Math.round(r.height * this.dpr);
    this.view.clamp();
    this.requestRender();
  }

  // ---- Moving ----
  pick(px: number, py: number) {
    return this.m ? pick(this.m, this.view.geo(), px, py) : -1;
  }
  /** Returns the place `p` if `(sx, sy)` hits its twin-place badge (the two small boxes in the top
   *  right corner), else -1. Uses a generous 5 px hit padding so clicking the icon feels effortless. */
  twinMarkAt(sx: number, sy: number): number {
    const m = this.m;
    if (!m) return -1;
    const p = this.pick(sx, sy);
    if (p < 0 || m.twin[p] < 0) return -1;
    const { s, ox, oy, pitch, yIn, bx, bw, bh } = this.view.geo();
    const mk = clamp(bh * 0.17, 0, 9);
    if (mk < 3) return -1;
    const left = m.X[p] * s + ox + bx;
    const top = m.row[p] * pitch + oy + yIn;
    const x = left + bw - mk * 2.1;
    const y = top + mk * 0.6;
    const pad = 5;
    return sx >= x - pad && sx <= x + mk * 1.4 + pad && sy >= y - pad && sy <= y + mk * 1.4 + pad ? p : -1;
  }
  /** The wheel: zoom towards a target, so that the steps of a mouse wheel become one movement. */
  wheelZoom(px: number, py: number, factor: number) {
    const from = this.zoomTo ? this.zoomTo.s : this.view.cam.s;
    this.fly = null;
    this.zoomTo = { s: clamp(from * factor, this.view.minScale(), MAX_SCALE), px, py };
    this.requestRender();
  }
  panBy(dx: number, dy: number) {
    this.fly = this.zoomTo = null;
    this.view.panBy(dx, dy);
    this.requestRender();
  }
  /** Put the camera somewhere at once (the small map). */
  jumpTo(cx: number, cy: number) {
    this.fly = this.zoomTo = null;
    this.view.cam.cx = cx;
    this.view.cam.cy = cy;
    this.view.clamp();
    this.requestRender();
  }
  /** Keep the present view for "back", before a jump. */
  remember() {
    this.hist.push({ ...this.view.cam });
    if (this.hist.length > 50) this.hist.shift();
  }
  back() {
    const c = this.hist.pop();
    if (c) this.flyTo(c);
  }
  flyTo(to: Cam, ms = 260) {
    this.zoomTo = null;
    this.fly = { from: { ...this.view.cam }, to: { ...to, s: clamp(to.s, this.view.minScale(), MAX_SCALE) }, t0: performance.now(), ms };
    this.requestRender();
  }
  fitAll(animate = true) {
    const t = this.view.fitTarget();
    if (animate) return this.flyTo(t);
    this.view.cam = t;
    this.view.clamp();
    this.requestRender();
  }
  /** The middle of a person in the tree. */
  center(p: number): [number, number] {
    return [this.m!.X[p] + W / 2, this.m!.row[p] * PITCH + H / 2];
  }

  // ---- Loop ----
  requestRender() {
    this.dirty = true;
    if (!this.raf) this.raf = requestAnimationFrame((t) => this.tick(t));
  }
  private tick(now: number) {
    this.raf = 0;
    const dt = Math.min(50, now - (this.last || now));
    this.stats.frame = this.last ? now - this.last : 0;
    this.last = now;
    const v = this.view;
    let more = false;
    if (this.fly) {
      const f = this.fly, k = clamp((now - f.t0) / f.ms, 0, 1), e = 1 - Math.pow(1 - k, 3);
      v.cam.s = f.from.s * Math.pow(f.to.s / f.from.s, e);
      v.cam.cx = lerp(f.from.cx, f.to.cx, e);
      v.cam.cy = lerp(f.from.cy, f.to.cy, e);
      if (k >= 1) this.fly = null;
      else more = true;
      v.clamp();
      this.dirty = true;
    }
    if (this.zoomTo) {
      const z = this.zoomTo, r = z.s / v.cam.s;
      const done = Math.abs(Math.log(r)) < 0.004;
      v.zoomAt(z.px, z.py, done ? r : Math.pow(r, 1 - Math.pow(0.72, dt / 16.7)));
      if (done) this.zoomTo = null;
      else more = true;
      this.dirty = true;
    }
    if (this.vel.x || this.vel.y) {
      v.cam.cx += (this.vel.x * dt) / 1000 / v.cam.s;
      v.cam.cy += (this.vel.y * dt) / 1000 / v.sy();
      v.clamp();
      this.dirty = more = true;
    }
    if (this.dirty) {
      this.dirty = false;
      this.draw();
    }
    // One callback per frame, never two: something above may already have asked for the next one.
    // Asking twice doubles the callbacks with every frame of a movement
    if (more && !this.raf) this.raf = requestAnimationFrame((t) => this.tick(t));
    else if (!more && !this.raf) this.last = 0;
  }

  /** A flight through the tree, every frame timed: what drawing costs here (T53). Milliseconds. */
  async measure(): Promise<{ draw: number; draw95: number; frame: number; frame95: number }> {
    const v = this.view, fit = v.fitTarget();
    const mid = { cx: v.width / 2, cy: v.height * 0.6 };
    const keys: Cam[] = [fit, { ...mid, s: 0.06 }, { ...mid, s: 0.3 }, { cx: mid.cx + 6000, cy: mid.cy, s: 0.45 }, { cx: mid.cx + 9000, cy: mid.cy, s: 1.3 }, { ...mid, s: 0.12 }, fit];
    const draw: number[] = [], frame: number[] = [];
    this.fly = this.zoomTo = null;
    let last = 0;
    for (let k = 0; k + 1 < keys.length; k++)
      for (let i = 0; i < 50; i++) {
        const a = keys[k], b = keys[k + 1], e = i / 50;
        v.cam = { s: a.s * Math.pow(b.s / a.s, e), cx: lerp(a.cx, b.cx, e), cy: lerp(a.cy, b.cy, e) };
        v.clamp();
        this.draw();
        draw.push(this.stats.ms);
        const now = await new Promise<number>(requestAnimationFrame);
        if (last) frame.push(now - last);
        last = now;
      }
    const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
    const p95 = (a: number[]) => a.slice().sort((x, y) => x - y)[Math.floor(a.length * 0.95)];
    this.fitAll(false);
    return { draw: mean(draw), draw95: p95(draw), frame: mean(frame), frame95: p95(frame) };
  }

  // ---- Drawing ----
  private shape(x: number, y: number, w: number, h: number, sex: number, round: number) {
    const ctx = this.ctx, r = (Math.min(w, h) / 2) * round;
    if (sex === 0 || r < 1.2) ctx.rect(x, y, w, h);
    else if (sex === 1) ctx.roundRect(x, y, w, h, r);
    else {
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.lineTo(x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.lineTo(x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.lineTo(x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.closePath();
    }
  }
  /** The name as it fits the box, found once: the box has a fixed width in the tree. */
  private nameOf(p: number): string {
    let s = this.nameT[p];
    if (s === undefined) {
      const forms = this.text.name[p] ?? [""], avail = W - 2 * PAD[this.m!.sex[p]];
      // The longest form that fits; only when even the shortest does not, it is cut
      for (const form of forms) {
        const w = this.mctx.measureText(form).width;
        s = w <= avail ? form : form.slice(0, Math.max(1, Math.floor((form.length * avail) / w) - 1)) + "…";
        if (w <= avail) break;
      }
      this.nameT[p] = s ??= "";
    }
    return s;
  }
  private labelCache(k: number): LabelCache {
    let c = this.lab[k];
    if (!c) {
      const sw = Math.ceil(SLOT_W * k), sh = Math.ceil(H * k);
      const cols = Math.floor(PAGE / sw), per = cols * Math.floor(PAGE / sh);
      c = this.lab[k] = { k, sw, sh, cols, per, cap: per * PAGES, pages: [], ctxs: [], map: new Map(), next: 0 };
    }
    return c;
  }
  /** Paints the picture of a person's text into the cache, unless it is there. */
  private slot(c: LabelCache, p: number) {
    if (c.map.has(p) || this.budget <= 0) return;
    this.budget--;
    if (c.next >= c.cap) {
      // Full: start over. Simpler than keeping track of who was seen last, and rare
      c.map.clear();
      c.next = 0;
      this.budget = 0; // not within one frame: its earlier people would lose their place
    }
    const i = c.next++;
    c.map.set(p, i);
    const pg = (i / c.per) | 0, j = i % c.per;
    if (!c.pages[pg]) {
      const cv = (c.pages[pg] = document.createElement("canvas"));
      cv.width = cv.height = PAGE;
      c.ctxs[pg] = cv.getContext("2d")!;
      c.ctxs[pg].textBaseline = "middle";
    }
    const ctx = c.ctxs[pg], x = (j % c.cols) * c.sw, y = ((j / c.cols) | 0) * c.sh, k = c.k, t = this.text;
    ctx.clearRect(x, y, c.sw, c.sh);
    const lines = [this.nameOf(p), t.life[p], t.more[p], t.stats[p]];
    for (let b = 0; b < 4; b++) {
      if (!lines[b]) continue;
      ctx.font = `${BANDS[b].font} ${BANDS[b].size * k}px ${this.family}`;
      ctx.fillStyle = css(this.colors![BANDS[b].ink]);
      ctx.fillText(lines[b], x + k, y + (BANDS[b].y + BANDS[b].h / 2) * k, c.sw - k);
    }
  }

  /** The outline of a part's area as the current path; false when it lies beside the window. */
  private areaPath(k: number, g: Geo, pad: number, up: number, rad: number, vl: number, vr: number) {
    const P = this.m!.parts, lo = P.lo[k], hi = P.hi[k], n = lo.length, ctx = this.ctx;
    let left = Infinity, right = -Infinity;
    for (let i = 0; i < n; i++) {
      if (lo[i] < left) left = lo[i];
      if (hi[i] > right) right = hi[i];
    }
    if (right + pad < vl || left - pad > vr) return false;
    const y = (i: number) => (P.r0[k] + i) * g.pitch + g.oy - up;
    // Down the right edge, up the left one; a corner only where the edge steps
    const xs: number[] = [], ys: number[] = [];
    const add = (x: number, yy: number) => {
      const j = xs.length - 1;
      if (j >= 0 && xs[j] === x && ys[j] === yy) return;
      xs.push(x);
      ys.push(yy);
    };
    for (let i = 0; i < n; i++) {
      const x = (hi[i] + pad) * g.s + g.ox;
      if (!i || hi[i] !== hi[i - 1]) add(x, y(i));
      if (i === n - 1 || hi[i] !== hi[i + 1]) add(x, y(i + 1));
    }
    for (let i = n - 1; i >= 0; i--) {
      const x = (lo[i] - pad) * g.s + g.ox;
      if (i === n - 1 || lo[i] !== lo[i + 1]) add(x, y(i + 1));
      if (!i || lo[i] !== lo[i - 1]) add(x, y(i));
    }
    const c = xs.length;
    ctx.beginPath();
    ctx.moveTo((xs[c - 1] + xs[0]) / 2, (ys[c - 1] + ys[0]) / 2);
    for (let i = 0; i < c; i++) {
      const a = (i + c - 1) % c, b = (i + 1) % c;
      const r = Math.min(rad, Math.hypot(xs[i] - xs[a], ys[i] - ys[a]) / 2, Math.hypot(xs[b] - xs[i], ys[b] - ys[i]) / 2);
      ctx.arcTo(xs[i], ys[i], xs[b], ys[b], r);
    }
    ctx.closePath();
    return true;
  }
  /** The part of the tree whose bar or title in the strip along the lower edge lies at a point, or -1. */
  stripAt(px: number, py: number) {
    const a = this.strip, yBar = this.view.h - 27;
    for (let i = 0; i < a.length; i += 6) {
      if (py >= yBar - 4 && py <= yBar + 7 && px >= a[i + 1] && px <= a[i + 2]) return a[i];
      if (a[i + 4] >= 0 && px >= a[i + 3] - 4 && px <= a[i + 3] + a[i + 4] + 4 && py >= a[i + 5] - 14 && py <= a[i + 5] + 1) return a[i];
    }
    return -1;
  }
  /** The part of the tree whose area lies at a point of the window, or -1. */
  areaAt(px: number, py: number) {
    const m = this.m;
    if (!m || !this.areas) return -1;
    const g = this.view.geo(), P = m.parts;
    const x = (px - g.ox) / g.s, r = Math.floor((py - g.oy + (g.pitch - g.rowH) * 0.75) / g.pitch);
    for (let k = 0; k < P.n; k++) {
      const i = r - P.r0[k];
      if (P.slot[k] >= 0 && i >= 0 && i < P.lo[k].length && x >= P.lo[k][i] - 7 && x <= P.hi[k][i] + 7) return k;
    }
    return -1;
  }

  private draw() {
    const t0 = performance.now();
    const ctx = this.ctx, m = this.m, C = this.colors, v = this.view;
    if (!C) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = css(C.bg);
    ctx.fillRect(0, 0, v.w, v.h);
    if (!m || !m.n) return;
    const g = v.geo();
    const { s, sy, pw, rowH, bw, bh, bx, yIn, band, ox, oy, pitch } = g;
    const vl = -ox / s, vr = (v.w - ox) / s, vt = -oy / sy, vb = (v.h - oy) / sy;
    const r0 = Math.max(0, Math.floor((vt - H) / PITCH)), r1 = Math.min(m.rows - 1, Math.floor(vb / PITCH));
    const mt = this.match, act = mt !== null, ml = act && this.matchLines;
    const X = m.X, row = m.row, fam = m.fam, kind = m.kind, twin = m.twin;

    // ---- Areas: the family trees the tree falls into, each one shape with round corners and a
    //      fine outline, like a card the people lie on. A row of hard rectangles looked like a
    //      fault of the drawing. Neighbours differ in tone too: far out the gap between them is
    //      thinner than a pixel.
    const P = m.parts, areas = P.n ? this.areas : 0;
    const AP = 7, aTop = (pitch - rowH) * 0.75, aRad = clamp(14 * s, 0, 12);
    if (areas) {
      ctx.lineWidth = 1;
      for (let k = 0; k < P.n; k++) {
        const slot = P.slot[k];
        if (slot < 0 || P.r0[k] > r1 || P.r0[k] + P.lo[k].length <= r0 || !this.areaPath(k, g, AP, aTop, aRad, vl, vr)) continue;
        // While the pointer is on a title in the strip below, that family tree alone is in colour
        const inColour = this.soloArea >= 0 ? k === this.soloArea : areas === 2;
        const c = inColour ? (this.areaPal[slot % this.areaPal.length] ?? C.ink3) : C.ink3;
        ctx.fillStyle = css(mix(C.bg, c, inColour ? 0.2 : slot % 2 ? 0.11 : 0.07));
        ctx.fill();
        ctx.strokeStyle = css(mix(C.bg, c, k === this.hoverArea ? 0.8 : inColour ? 0.5 : 0.3));
        ctx.stroke();
      }
    }

    // ---- Lines: couple, down to the children. Buckets: kind (trunk, to a child, couple) × state
    //      (as usual, stepping back, between highlighted people)
    const eb = this.eb;
    for (const b of eb) b.n = 0;
    // The lines between the traced people stand out and all others step back: where several lines
    // run close to each other, nobody can follow one by eye
    const tr = this.trace;
    const dropA = smooth(1.2, 4, pw);
    for (let i = 0; i < fam.n; i++) {
      if (fam.row[i] > r1 || fam.maxRow[i] < r0 || fam.maxX[i] < vl || fam.minX[i] > vr) continue;
      const a = fam.a[i], b = fam.b[i], ch = fam.ch[i];
      const top = fam.row[i] * pitch + oy, yMid = top + rowH / 2, yBot = top + rowH - yIn;
      const ma = act ? mt[a] : 0, mb = act && b >= 0 ? mt[b] : 0;
      // A family is on the trace when a parent and a child are; the couple alone when both partners are
      let foc = false;
      if (tr && (tr[a] || (b >= 0 && tr[b]))) for (let k = 0; k < ch.length && !foc; k++) foc = tr[ch[k]] === 1;
      const pair = foc || (tr !== null && b >= 0 && tr[a] === 1 && tr[b] === 1), back = act || tr !== null;
      let px: number, py: number;
      if (b >= 0) {
        const xa = X[a] * s + ox + bx + bw, xb = X[b] * s + ox + bx;
        const buf = eb[pair ? 14 : 6 + (act ? (ml && ma && mb ? 2 : 1) : tr ? 1 : 0)];
        if (fam.adj[i]) {
          buf.push(xa, yMid, xb, yMid);
          px = (xa + xb) / 2;
          py = yMid;
        } else {
          // Others stand between the two (a further marriage): the line runs below the boxes, the
          // lower the further apart the two stand, so that the lines of a second and a third
          // marriage do not lie on each other. The children hang below the partner who stands
          // away, not somewhere along the line: that is who tells the marriages apart.
          const k = clamp(Math.round((X[b] - X[a]) / (W + GS)) - 1, 1, 3);
          const yg = yBot + 8 * k * sy, ca = xa - bw / 2, cb = xb + bw / 2;
          buf.push(ca, yBot, ca, yg);
          buf.push(ca, yg, cb, yg);
          buf.push(cb, yg, cb, yBot);
          px = m.fams[a].length < m.fams[b].length ? ca : cb;
          py = yBot;
        }
      } else {
        px = X[a] * s + ox + pw / 2;
        py = yBot;
      }
      if (!ch.length) continue;
      // Each family its own height where several lines would lie on each other (`fam.lane`); more
      // heights than fit between two rows share them
      const nl = Math.min(m.lanes[fam.row[i]], LANES);
      const busY = (fam.row[i] + 1) * pitch + oy - (nl > 1 ? 14 + (((fam.lane[i] % LANES) + 0.5) * 62) / nl : b < 0 || fam.adj[i] ? 38 : 24) * sy;
      let lo = px, hi = px, anyM = 0;
      for (let k = 0; k < ch.length; k++) {
        const x = X[ch[k]] * s + ox + pw / 2;
        if (x < lo) lo = x;
        if (x > hi) hi = x;
        if (act && mt[ch[k]]) anyM = 1;
      }
      const pm = ma || mb, st = act ? (ml && pm && anyM ? 2 : 1) : back ? 1 : 0;
      eb[st].push(px, py, px, busY);
      eb[st].push(lo, busY, hi, busY);
      if (foc) {
        // On top, in the accent colour: down from the parents and along to the traced children only
        let tl = px, th = px;
        for (let k = 0; k < ch.length; k++) {
          if (!tr![ch[k]]) continue;
          const x = X[ch[k]] * s + ox + pw / 2;
          if (x < tl) tl = x;
          if (x > th) th = x;
          eb[13].push(x, busY, x, row[ch[k]] * pitch + oy + yIn);
        }
        eb[12].push(px, py, px, busY);
        eb[12].push(tl, busY, th, busY);
      }
      if (dropA > 0)
        for (let k = 0; k < ch.length; k++) {
          const c = ch[k], x = X[c] * s + ox + pw / 2;
          if (foc && tr![c]) continue;
          // Dashed down to a place in a further family: adopted, step-parents
          eb[(kind[c] === PLACE.FAMILY ? 9 : 3) + (act ? (ml && pm && mt[c] ? 2 : 1) : back ? 1 : 0)].push(x, busY, x, row[c] * pitch + oy + yIn);
        }
    }
    const stroke = (k: number, color: string, lw: number, alpha: number) => {
      const b = eb[k];
      if (!b.n || alpha < 0.02) return;
      const a = b.a;
      ctx.beginPath();
      for (let i = 0; i < b.n; i += 4) {
        ctx.moveTo(a[i], a[i + 1]);
        ctx.lineTo(a[i + 2], a[i + 3]);
      }
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      ctx.stroke();
    };
    // Far out a person is a thin bar and would compete with the lines: they step back, the more the
    // smaller the people are. Lines between highlighted people keep their strength
    const tone = this.lines ? lerp(0.22, 1, smooth(1.5, 14, pw)) : 0;
    // Between highlighted people a line is as it always is; an own colour would shout as soon as
    // half the tree is highlighted (all women)
    const edgeCol = [css(C.edge), css(C.edgeDim), css(C.edge)];
    const coupleCol = [css(C.couple), css(C.edgeDim), css(C.couple)];
    const coupleW = clamp(pw / 30, 1, 2.6);
    for (const st of [1, 0, 2]) {
      const al = st === 2 ? (this.lines ? 1 : 0.6) : tone;
      stroke(st, edgeCol[st], 1, al);
      stroke(3 + st, edgeCol[st], 1, dropA * al);
      ctx.setLineDash([4, 3]);
      stroke(9 + st, edgeCol[st], 1, dropA * al);
      ctx.setLineDash([]);
      stroke(6 + st, coupleCol[st], coupleW, al);
    }
    const accent = css(C.accent);
    stroke(12, accent, 2, 1);
    stroke(13, accent, 1.5, 1);
    stroke(14, accent, Math.max(coupleW, 2), 1);
    ctx.globalAlpha = 1;

    // ---- People ----
    const fb = this.fb, sb = this.sb;
    for (const b of fb) b.n = 0;
    for (const b of sb) b.n = 0;
    const fc = this.fillCat, sc = this.strokeCat, sexA = m.sex;
    const lw = Math.min(1.6, pw / 36), doStroke = lw >= 0.35;
    const dense = pw < 1;
    let vis = 0;
    for (let r = r0; r <= r1; r++) {
      const top = r * pitch + oy + yIn, ids = m.rowIds[r], xs = m.rowX[r], len = xs.length;
      let lo = 0, hi = len;
      const from = vl - W;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (xs[mid] < from) lo = mid + 1;
        else hi = mid;
      }
      let lastPx = -1e9, lastKey = -1;
      for (let i = lo; i < len; i++) {
        const xw = xs[i];
        if (xw > vr) break;
        const p = ids[i], k = sexA[p], dim = act && !mt[p] ? MAX_CATS : 0;
        const x = xw * s + ox + bx, y = top + (k === 0 ? -band : k === 1 ? band : 0);
        vis++;
        if (dense) {
          // Several people on one pixel: one mark per pixel, colour and band is enough
          const ipx = x | 0, key = fc[p] + dim + (k << 6);
          if (ipx === lastPx && key === lastKey) continue;
          lastPx = ipx;
          lastKey = key;
        }
        fb[fc[p] + dim].push(x, y, k, p);
        if (doStroke) sb[sc[p] + dim].push(x, y, k, 0);
      }
    }
    const aN = smooth(3.2, 5.5, FONT.name * s), aL = smooth(3.2, 5.5, FONT.life * s), aD = smooth(3.2, 5.5, FONT.more * s);
    // The corners of a woman's box stay round but make room for the text
    const round = lerp(1, 0.5, aL);
    const plain = (Math.min(bw, bh) / 2) * round < 1.2;
    const paint = (bs: Buf[], pal: RGB[], colorOf: (c: RGB, dim: boolean) => RGB, fill: boolean) => {
      for (const base of [MAX_CATS, 0])
        for (let c = 0; c < MAX_CATS; c++) {
          const b = bs[base + c];
          if (!b.n) continue;
          const a = b.a;
          const col = css(colorOf(pal[c] ?? C.ink3, base > 0));
          if (fill && plain) {
            // One fillRect each: a single path of ten thousands of rects is slow to fill in software
            ctx.fillStyle = col;
            for (let i = 0; i < b.n; i += 4) ctx.fillRect(a[i], a[i + 1], bw, bh);
            continue;
          }
          ctx.beginPath();
          for (let i = 0; i < b.n; i += 4) this.shape(a[i], a[i + 1], bw, bh, a[i + 2], round);
          if (fill) {
            ctx.fillStyle = col;
            ctx.fill();
          } else {
            ctx.strokeStyle = col;
            ctx.stroke();
          }
        }
    };
    // Small marks carry the full colour, boxes with text a tint of it: one blend, no switch
    paint(fb, this.fillPal, (c, dim) => {
      const base = mix(c, mix(C.panel, c, 0.26), aN);
      return dim ? mix(C.bg, base, 0.2) : base;
    }, true);
    // A further place of somebody steps back: the person itself stands elsewhere
    ctx.fillStyle = css(C.bg);
    ctx.globalAlpha = 0.5;
    for (const b of fb)
      for (let i = 0, a = b.a; i < b.n; i += 4) {
        if (!kind[a[i + 3]]) continue;
        ctx.beginPath();
        this.shape(a[i], a[i + 1], bw, bh, a[i + 2], round);
        ctx.fill();
      }
    ctx.globalAlpha = 1;
    if (doStroke) {
      ctx.lineWidth = lw;
      paint(sb, this.strokePal, (c, dim) => (dim ? mix(C.bg, c, 0.25) : c), false);
    }
    // What "Show" marks: a frame around a box, a ring around a small shape. The ring keeps its size
    // far out; those the narrowing greys out carry none.
    const marks = this.marks;
    if (marks) {
      ctx.strokeStyle = css(this.markCol);
      ctx.lineWidth = bw > 28 ? 2 : 1.5;
      ctx.beginPath();
      for (let c = 0; c < MAX_CATS; c++)
        for (let i = 0, b = fb[c], a = b.a; i < b.n; i += 4) {
          if (!marks[a[i + 3]]) continue;
          if (bw > 28) this.shape(a[i] - 3, a[i + 1] - 3, bw + 6, bh + 6, a[i + 2], round);
          else {
            const x = a[i] + bw / 2, y = a[i + 1] + bh / 2;
            ctx.moveTo(x + 7, y);
            ctx.arc(x, y, 7, 0, Math.PI * 2);
          }
        }
      ctx.stroke();
    }
    // Everybody with more than one place carries a mark, on each of them: two small boxes
    const mk = clamp(bh * 0.17, 0, 9);
    if (mk >= 3) {
      ctx.strokeStyle = css(C.ink);
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const b of fb)
        for (let i = 0, a = b.a; i < b.n; i += 4) {
          if (twin[a[i + 3]] < 0) continue;
          const x = a[i] + bw - mk * 2.1, y = a[i + 1] + mk * 0.6;
          ctx.rect(x, y + mk * 0.4, mk, mk);
          ctx.rect(x + mk * 0.4, y, mk, mk);
        }
      ctx.globalAlpha = act ? 0.6 : 0.85;
      ctx.stroke();
      ctx.globalAlpha = 1;
      // Highlight the twin badge in accent colour while the pointer hovers it
      if (this.hoverTwin >= 0 && this.hoverTwin < m.n && twin[this.hoverTwin] >= 0) {
        const p = this.hoverTwin;
        const x = X[p] * s + ox + bx + bw - mk * 2.1, y = row[p] * pitch + oy + yIn + mk * 0.6;
        ctx.strokeStyle = css(C.accent);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.rect(x, y + mk * 0.4, mk, mk);
        ctx.rect(x + mk * 0.4, y, mk, mk);
        ctx.stroke();
      }
    }

    // ---- Text: each line from the size at which it can be seen at all ----
    if (aN > 0.02) {
      const text = this.text;
      const nameY = lerp(0, lerp(-8, -17, aD), aL) * s, lifeY = lerp(7, -2, aD) * s;
      const offs = [nameY, lifeY, 10 * s, 21 * s], alphas = [aN, aL, aD, aD];
      // The picture moved since the last frame: text from the cache; it stands: text as text
      const camKey = `${v.cam.cx},${v.cam.cy},${s},${sy},${v.w},${v.h}`;
      const moving = camKey !== this.lastCam && s <= 2.2;
      this.lastCam = camKey;
      clearTimeout(this.settle);
      if (moving) {
        this.settle = setTimeout(() => this.requestRender(), 140);
        const c = this.labelCache(s * this.dpr <= 1.1 ? 1 : 2), z = s / c.k;
        // All painting into the cache before the first picture is taken from it
        this.budget = 60;
        for (const b of fb) for (let i = 0; i < b.n; i += 4) this.slot(c, b.a[i + 3]);
        for (let line = 0; line < 4; line++) {
          if (alphas[line] <= 0.02) continue;
          const bd = BANDS[line], sh = bd.h * c.k, dh = bd.h * s, dw = c.sw * z;
          for (const base of [0, MAX_CATS]) {
            ctx.globalAlpha = base ? alphas[line] * 0.32 : alphas[line];
            for (let cc = 0; cc < MAX_CATS; cc++) {
              const b = fb[base + cc], a = b.a;
              for (let i = 0; i < b.n; i += 4) {
                const sl = c.map.get(a[i + 3]);
                if (sl === undefined) continue;
                const j = sl % c.per;
                ctx.drawImage(c.pages[(sl / c.per) | 0], (j % c.cols) * c.sw, ((j / c.cols) | 0) * c.sh + bd.y * c.k, c.sw, sh, a[i] + PAD[a[i + 2]] * s - z, a[i + 1] + bh / 2 + offs[line] - dh / 2, dw, dh);
              }
            }
          }
        }
        // More new people than one frame may paint: the rest follows in the next
        if (this.budget <= 0) {
          this.lastCam = "";
          this.requestRender();
        }
      } else {
        ctx.textBaseline = "middle";
        const strs = [(p: number) => this.nameOf(p), (p: number) => text.life[p], (p: number) => text.more[p], (p: number) => text.stats[p]];
        for (let line = 0; line < 4; line++) {
          if (alphas[line] <= 0.02) continue;
          const bd = BANDS[line];
          ctx.font = `${bd.font} ${bd.size * s}px ${this.family}`;
          ctx.fillStyle = css(C[bd.ink]);
          for (const base of [0, MAX_CATS]) {
            ctx.globalAlpha = base ? alphas[line] * 0.32 : alphas[line];
            for (let cc = 0; cc < MAX_CATS; cc++) {
              const b = fb[base + cc], a = b.a;
              for (let i = 0; i < b.n; i += 4) {
                const txt = strs[line](a[i + 3]);
                if (txt) ctx.fillText(txt, a[i] + PAD[a[i + 2]] * s, a[i + 1] + bh / 2 + offs[line]);
              }
            }
          }
        }
      }
      ctx.globalAlpha = 1;
    }

    // ---- The person under the pointer and the chosen one ----
    const ring = (p: number, color: string, width: number) => {
      if (p < 0 || p >= m.n || row[p] < r0 || row[p] > r1) return;
      const k = sexA[p], x = X[p] * s + ox + bx, y = row[p] * pitch + oy + yIn + (k === 0 ? -band : k === 1 ? band : 0);
      ctx.beginPath();
      if (bw < 9) ctx.arc(x + bw / 2, y + bh / 2, Math.max(bh / 2 + 4, 7), 0, 6.2832);
      else this.shape(x - 2, y - 2, bw + 4, bh + 4, k, round);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    };
    ring(this.hover, css(C.ink), 1.5);
    ring(this.sel, css(C.accent), 3);
    // The other places of the chosen person, thinner
    if (this.sel >= 0 && this.sel < m.n) for (let q = twin[this.sel], k = 0; q >= 0 && q !== this.sel && k < 8; q = twin[q], k++) ring(q, css(C.accent), 1.5);
    // The places of one person belong together, and no line of the tree says so: a dashed bow
    // between them, for the chosen person always, for everybody while "twice in the tree" is shown
    const bow = (p: number, q: number) => {
      const x1 = X[p] * s + ox + pw / 2, x2 = X[q] * s + ox + pw / 2;
      if (Math.max(x1, x2) < 0 || Math.min(x1, x2) > v.w) return;
      const y1 = row[p] * pitch + oy + yIn, y2 = row[q] * pitch + oy + yIn;
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo((x1 + x2) / 2, Math.min(y1, y2) - Math.min((pitch - rowH) * 0.6, Math.abs(x2 - x1) * 0.2 + 10), x2, y2);
    };
    ctx.beginPath();
    if (this.twinLinks) {
      for (let p = 0; p < m.n; p++) if (twin[p] > p) bow(p, twin[p]);
    } else if (this.sel >= 0 && this.sel < m.n) for (let q = twin[this.sel], k = 0; q >= 0 && q !== this.sel && k < 8; q = twin[q], k++) bow(this.sel, q);
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = css(C.accent);
    ctx.lineWidth = 1.2;
    ctx.globalAlpha = 0.85;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;

    // ---- The family trees in view, named along the lower edge: each a bar as wide as what is seen
    //      of it, its title above. They run along while the picture moves, so one always knows
    //      which family trees are in the window. (Titles at the areas themselves stood all over
    //      the place: the areas are tall and narrow, and their tops are seldom in view.)
    this.strip.length = 0;
    if (areas) {
      const limit = v.w - this.stripRight, yBar = v.h - 27;
      const seg: { k: number; a: number; b: number }[] = [];
      for (const k of this.areaOrder) {
        const lo = P.lo[k], hi = P.hi[k];
        let a = Infinity, b = -Infinity;
        for (let i = Math.max(0, r0 - P.r0[k]), end = Math.min(lo.length - 1, r1 - P.r0[k]); i <= end; i++) {
          if (lo[i] < a) a = lo[i];
          if (hi[i] > b) b = hi[i];
        }
        a = Math.max((a - AP) * s + ox, 4);
        b = Math.min((b + AP) * s + ox, limit);
        if (b - a >= 2) seg.push({ k, a, b });
      }
      // Stepped areas lie above each other at their edges: neighbours share that stretch
      const byX = seg.slice().sort((p, q) => p.a + p.b - q.a - q.b);
      for (let i = 1; i < byX.length; i++) {
        const p = byX[i - 1], q = byX[i];
        if (p.b > q.a - 3) {
          const cut = clamp((p.b + q.a) / 2, p.a + 1, q.b - 1);
          p.b = cut - 1.5;
          q.a = cut + 1.5;
        }
      }
      ctx.font = `600 11px ${this.family}`;
      ctx.textBaseline = "bottom";
      ctx.lineJoin = "round";
      const taken: number[][] = [[], []];
      const bgc = css(C.bg);
      // The largest first: where two titles would lie on each other, the smaller tree's goes a
      // line up (one family tree may lie right above another); without room there too it gives way.
      // The strip is in colour always: it is the legend of the areas, also while they are quiet.
      for (const g2 of seg) {
        if (g2.b - g2.a < 1) continue;
        const kk = g2.k, hot = kk === this.hoverArea;
        const c = mix(this.areaPal[P.slot[kk] % this.areaPal.length] ?? C.ink3, C.ink, hot ? 0.5 : 0.15);
        ctx.fillStyle = css(c);
        ctx.fillRect(g2.a, yBar, g2.b - g2.a, hot ? 3 : 2);
        const title = this.areaTitle[kk];
        const at = this.strip.push(kk, g2.a, g2.b, 0, -1, 0) - 3;
        if (!title) continue;
        const tw = ctx.measureText(title).width;
        const x = clamp((g2.a + g2.b - tw) / 2, 4, Math.max(4, limit - tw));
        if (x + tw > limit) continue;
        let line = 0;
        for (; line < 2; line++) {
          const row = taken[line];
          let fits = true;
          for (let q = 0; fits && q < row.length; q += 2) if (x < row[q] + row[q + 1] + 10 && x + tw + 10 > row[q]) fits = false;
          if (fits) break;
        }
        if (line > 1) continue;
        taken[line].push(x, tw);
        const y = yBar - 3 - line * 14;
        this.strip[at] = x;
        this.strip[at + 1] = tw;
        this.strip[at + 2] = y;
        ctx.lineWidth = 3;
        ctx.strokeStyle = bgc;
        ctx.strokeText(title, x, y);
        ctx.fillStyle = css(mix(c, C.ink, 0.35));
        ctx.fillText(title, x, y);
      }
      ctx.textBaseline = "alphabetic";
    }

    this.stats.ms = performance.now() - t0;
    this.stats.visible = vis;
    this.onFrame?.(g);
  }
}
