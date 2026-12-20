// Draws the map (docs/karte.md) on one canvas: the outlines of the world, the places as circles by
// the number of events, the moves as bows. No tiles: the outlines come with FamilyDeck, so nothing
// leaves the computer. Circles keep their size on the screen at every zoom; only the map grows.
import { css, mix, type RGB } from "../canvas/color";
import { ARC_WIDTH, arcLook, arcShown, arcStep, arcTop, type Arc, type ArcLevel, type Spot } from "./model";
import type { End } from "./bundle";
import { MapView, wx, wy, type Cam } from "./project";

export interface World {
  land: number[][];
  lakes: number[][];
  rivers: number[][];
  /** The smaller rivers: drawn only from near. */
  streams: number[][];
  /** Steps per degree of the packed coordinates. */
  k: number;
}
export interface MapColors {
  bg: RGB;
  /** Sea and lakes: the ground with a breath of water in it. */
  sea: RGB;
  land: RGB;
  shore: RGB;
  water: RGB;
  ink: RGB;
  ink2: RGB;
  accent: RGB;
  move: RGB;
}
/** A line of the world, in the world square, with its box to skip what is not in view. */
interface Shape {
  xy: Float32Array;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
function unpack(packed: number[], k: number): Shape {
  const xy = new Float32Array(packed.length);
  let lon = 0, lat = 0, x0 = 1, y0 = 1, x1 = 0, y1 = 0;
  for (let i = 0; i < packed.length; i += 2) {
    lon += packed[i];
    lat += packed[i + 1];
    const x = (xy[i] = wx(lon / k)), y = (xy[i + 1] = wy(lat / k));
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  return { xy, x0, y0, x1, y1 };
}

/** The dot of an area moves are gathered by, in pixels: it counts nothing, so it has one size. */
const AREA_R = 4.5;

/** Where on a bow (parameter 0 … 1) the distance to its end x1, y1 falls to d: halving, so it meets the
 *  spot to a fraction of a pixel however long the bow is. Steps of a fixed share of the bow ended a
 *  long one, zoomed in, hundreds of pixels short of its place, and its head shrank to nothing. */
export function backTo(bx: (u: number) => number, by: (u: number) => number, x1: number, y1: number, d: number): number {
  if (Math.hypot(bx(0) - x1, by(0) - y1) <= d) return 0;
  let lo = 0, hi = 1;
  for (let k = 0; k < 40; k++) {
    const u = (lo + hi) / 2;
    if (Math.hypot(bx(u) - x1, by(u) - y1) < d) hi = u;
    else lo = u;
  }
  return lo;
}

export class MapRenderer {
  view = new MapView();
  colors: MapColors | null = null;
  /** The colours of the categories, where the map is coloured by a property. */
  pal: RGB[] = [];
  /** The value of `pal` that leaves the pies (not on record), or -1: the known values share the circle. */
  skip = -1;
  spots: Spot[] = [];
  arcs: Arc[] = [];
  /** Where the moves start and end: the places, or the areas they are gathered by. */
  ends: End[] = [];
  /** Per place its end, where moves are gathered by area; `null`: the places themselves. */
  private endOf: Int32Array | null = null;
  /** Per end the spot of its place, where it is one (a room's main place); -1: a province's or
   *  country's middle, which has no circle. */
  private endSpot: Int32Array | null = null;
  /** The ends that carry their name in the last picture: a room's main place needs none beside it. */
  private named = new Set<string>();
  /** The fewest people of a way among the strongest tenth (`arcTop`). */
  private topArc = Infinity;
  /** Coloured by a fact about the places: per spot the step it falls into (-1: none), and the colours. */
  tone: Int8Array | null = null;
  tonePal: RGB[] = [];
  showSpots = true;
  /** How many steps of moves are drawn (`ArcLevel`). */
  arcLevel: ArcLevel = 3;
  hover = -1;
  /** The move under the pointer, by its index in `arcs`. */
  hoverArc = -1;
  /** The way of one person through its stations, in the order it lived them. */
  path: { x: number; y: number; label: string }[] | null = null;
  /** The place whose details are open. */
  chosen = -1;
  /** A box being drawn, in pixels: x0, y0, x1, y1. */
  band: [number, number, number, number] | null = null;
  /** A circle around a spot, in kilometres: the look ahead at "within … km". */
  ring: { spot: number; km: number } | null = null;
  onCamera: (() => void) | null = null;
  private ctx: CanvasRenderingContext2D;
  private land: Shape[] = [];
  private lakes: Shape[] = [];
  /** A layer of tiles lies under the canvas: it draws no ground of its own and stays clear. */
  under = false;
  /** Whether the places carry their names. Not where the ground below names them already; the
   *  place under the pointer and the chosen one keep theirs. */
  names = true;
  /** Called with every picture, for what follows the camera (the layer of tiles). */
  onDraw: (() => void) | null = null;
  private rivers: Shape[] = [];
  private streams: Shape[] = [];
  private order: number[] = [];
  /** Events of the largest circle; a map played through the years sets it for all of them. */
  max = 1;
  private raf = 0;
  private fly: { from: Cam; to: Cam; t0: number; ms: number } | null = null;
  private dpr = 1;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d")!;
    this.resize();
  }
  destroy() {
    cancelAnimationFrame(this.raf);
  }
  resize() {
    const b = this.canvas.getBoundingClientRect();
    this.dpr = window.devicePixelRatio || 1;
    this.view.w = Math.max(1, b.width);
    this.view.h = Math.max(1, b.height);
    this.canvas.width = Math.round(this.view.w * this.dpr);
    this.canvas.height = Math.round(this.view.h * this.dpr);
    this.requestRender();
  }
  setWorld(w: World) {
    const un = (p: number[]) => unpack(p, w.k);
    this.land = w.land.map(un);
    this.lakes = w.lakes.map(un);
    this.rivers = w.rivers.map(un);
    this.streams = w.streams.map(un);
    this.requestRender();
  }
  setData(spots: Spot[], arcs: Arc[], areas?: { ends: End[]; endOf: (place: string) => number }) {
    this.spots = spots;
    this.ends = areas?.ends ?? spots;
    this.endOf = areas ? Int32Array.from(spots, (s) => areas.endOf(s.id)) : null;
    const spotOf = new Map(spots.map((s, i) => [s.id, i]));
    this.endSpot = areas ? Int32Array.from(this.ends, (e) => (e.id.startsWith("room:") ? (spotOf.get(e.id.slice(5)) ?? -1) : -1)) : null;
    this.arcs = arcs;
    this.topArc = arcTop(arcs);
    // Large circles first, so that a small place on a large one can still be met
    this.order = spots.map((_, i) => i).sort((a, b) => spots[b].n - spots[a].n);
    this.max = Math.max(1, ...spots.map((s) => s.n));
    this.hover = -1;
    this.hoverArc = -1;
    this.requestRender();
  }
  /** How large a place is drawn: the area grows with its events. */
  radius(n: number) {
    return 3.5 + Math.sqrt(n / this.max) * 24;
  }
  requestRender() {
    if (this.raf) return;
    this.raf = requestAnimationFrame((now) => {
      this.raf = 0;
      if (this.fly) {
        const f = this.fly, k = Math.min(1, (now - f.t0) / f.ms), e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
        // Size changes by a factor, not by a sum, or the flight would rush at its wide end
        this.view.cam = { cx: f.from.cx + (f.to.cx - f.from.cx) * e, cy: f.from.cy + (f.to.cy - f.from.cy) * e, s: f.from.s * (f.to.s / f.from.s) ** e };
        if (k >= 1) this.fly = null;
        else this.requestRender();
        this.onCamera?.();
      }
      this.draw();
    });
  }
  flyTo(to: Cam, ms = 450) {
    this.fly = { from: { ...this.view.cam }, to, t0: performance.now(), ms };
    this.requestRender();
  }
  jump(to: Cam) {
    this.fly = null;
    this.view.cam = { ...to };
    this.view.clamp();
    this.onCamera?.();
    this.requestRender();
  }
  pan(dx: number, dy: number) {
    this.fly = null;
    this.view.cam.cx -= dx / this.view.cam.s;
    this.view.cam.cy -= dy / this.view.cam.s;
    this.view.clamp();
    this.onCamera?.();
    this.requestRender();
  }
  zoom(px: number, py: number, factor: number) {
    this.fly = null;
    this.view.zoomAt(px, py, factor);
    this.onCamera?.();
    this.requestRender();
  }
  /** The place under a point of the window: the smallest circle that holds it; -1: none. */
  pick(px: number, py: number): number {
    const v = this.view;
    for (let k = this.order.length - 1; k >= 0; k--) {
      const s = this.spots[this.order[k]], r = Math.max(6, this.radius(s.n));
      if ((v.sx(s.x) - px) ** 2 + (v.sy(s.y) - py) ** 2 <= r * r) return this.order[k];
    }
    return -1;
  }

  /** The move under a point of the window: the bow that runs nearest, within reach; -1: none. */
  pickArc(px: number, py: number): number {
    if (!this.arcLevel) return -1;
    const v = this.view, sp = this.ends;
    let best = -1, bestD = Infinity;
    this.arcs.forEach((a, i) => {
      if (!arcShown(arcStep(a.n, this.topArc), this.arcLevel)) return;
      const x0 = v.sx(sp[a.from].x), y0 = v.sy(sp[a.from].y), x1 = v.sx(sp[a.to].x), y1 = v.sy(sp[a.to].y);
      const cx = (x0 + x1) / 2 + (y1 - y0) * 0.18, cy = (y0 + y1) / 2 - (x1 - x0) * 0.18, reach = 4 + ARC_WIDTH[arcStep(a.n, this.topArc)] / 2;
      if (px < Math.min(x0, x1, cx) - reach || px > Math.max(x0, x1, cx) + reach || py < Math.min(y0, y1, cy) - reach || py > Math.max(y0, y1, cy) + reach) return;
      // The bow as a row of short straight pieces, a few pixels each: a fixed number of points left
      // gaps of hundreds of pixels on a bow across the ocean, and a click there met nothing
      const steps = Math.min(4000, Math.max(24, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 6)));
      const at = (u: number): [number, number] => {
        const w = 1 - u;
        return [w * w * x0 + 2 * w * u * cx + u * u * x1, w * w * y0 + 2 * w * u * cy + u * u * y1];
      };
      let [ax, ay] = at(0);
      for (let k = 1; k <= steps; k++) {
        const [bx, by] = at(k / steps), dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
        const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
        const d = Math.hypot(ax + t * dx - px, ay + t * dy - py);
        if (d < reach && d < bestD) (best = i), (bestD = d);
        (ax = bx), (ay = by);
      }
    });
    return best;
  }

  private trace(shapes: Shape[], close: boolean, min: number) {
    const { ctx, view: v } = this, s = v.cam.s;
    const left = v.worldX(0), right = v.worldX(v.w), top = v.worldY(0), bottom = v.worldY(v.h);
    // Points nearer than a pixel fall together: far out a coast needs a tenth of its points
    const skip = 0.8 / s;
    for (const sh of shapes) {
      if (sh.x1 < left || sh.x0 > right || sh.y1 < top || sh.y0 > bottom) continue;
      if ((sh.x1 - sh.x0) * s < min && (sh.y1 - sh.y0) * s < min) continue;
      const xy = sh.xy;
      let px = xy[0], py = xy[1];
      ctx.moveTo(v.sx(px), v.sy(py));
      for (let i = 2; i < xy.length; i += 2) {
        if (Math.abs(xy[i] - px) < skip && Math.abs(xy[i + 1] - py) < skip && i < xy.length - 2) continue;
        (px = xy[i]), (py = xy[i + 1]);
        ctx.lineTo(v.sx(px), v.sy(py));
      }
      if (close) ctx.closePath();
    }
  }

  draw() {
    const { ctx, view: v, colors: C } = this;
    if (!C) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.onDraw?.();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    if (this.under) ctx.clearRect(0, 0, v.w, v.h);
    else this.ground(C);
    this.places(C);
  }

  /** The world: land with coast and borders, lakes, rivers from a size they help at. */
  private ground(C: MapColors) {
    const { ctx, view: v } = this;
    ctx.fillStyle = css(C.sea);
    ctx.fillRect(0, 0, v.w, v.h);

    ctx.beginPath();
    this.trace(this.land, true, 1.5);
    ctx.fillStyle = css(C.land);
    ctx.fill();
    ctx.strokeStyle = css(C.shore);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.beginPath();
    this.trace(this.lakes, true, 3);
    ctx.fillStyle = css(C.sea);
    ctx.fill();
    ctx.stroke();
    // The great rivers from a continent on, the smaller ones once a land fills the window: farther
    // out they would be a web over everything
    const near = v.cam.s > 14000;
    if (v.cam.s > 2500) {
      ctx.beginPath();
      this.trace(this.rivers, false, 12);
      ctx.strokeStyle = css(C.water);
      ctx.lineWidth = near ? 1.8 : 1.1;
      ctx.stroke();
    }
    if (near) {
      ctx.beginPath();
      this.trace(this.streams, false, 16);
      ctx.lineWidth = v.cam.s > 60000 ? 1.3 : 0.9;
      ctx.stroke();
    }
  }

  /** The areas the moves are gathered by: a dot in the colour of the moves and the name, before any
   *  place gets its own, as the arrows say nothing without them. Returns the ground they take. */
  private areas(C: MapColors): number[] {
    const taken: number[] = [];
    this.named.clear();
    if (!this.endOf || !this.arcLevel) return taken;
    const { ctx, view: v } = this, people = new Map<number, number>();
    for (const a of this.arcs)
      if (arcShown(arcStep(a.n, this.topArc), this.arcLevel)) for (const i of [a.from, a.to]) people.set(i, (people.get(i) ?? 0) + a.n);
    ctx.font = "600 12.5px system-ui, sans-serif";
    for (const [i] of [...people].sort((a, b) => b[1] - a[1])) {
      const e = this.ends[i], x = v.sx(e.x), y = v.sy(e.y);
      if (x < 0 || x > v.w || y < 0 || y > v.h) continue;
      ctx.beginPath();
      ctx.arc(x, y, AREA_R, 0, Math.PI * 2);
      ctx.fillStyle = css(mix(C.move, C.ink, 0.45));
      ctx.fill();
      ctx.strokeStyle = css(C.bg);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      const w = ctx.measureText(e.name).width + 8, x0 = x - w / 2, y0 = y + AREA_R + 3;
      let free = true;
      for (let k = 0; k < taken.length && free; k += 4) free = x0 > taken[k + 2] || x0 + w < taken[k] || y0 > taken[k + 3] || y0 + 15 < taken[k + 1];
      if (!free) continue;
      taken.push(x0, y0, x0 + w, y0 + 15);
      this.named.add(e.id);
      ctx.lineWidth = 3;
      ctx.strokeText(e.name, x, y0);
      ctx.fillStyle = css(C.ink);
      ctx.fillText(e.name, x, y0);
    }
    return taken;
  }

  private places(C: MapColors) {
    const { ctx, view: v } = this;

    const spots = this.spots, X = (i: number) => v.sx(spots[i].x), Y = (i: number) => v.sy(spots[i].y);
    // ---- Moves: a bow from station to station, wider with the number of people ----
    if (this.arcLevel && this.arcs.length) {
      // A flat end: a round one would reach half a width into the head and darken it there
      ctx.lineCap = "butt";
      const over = this.hover < 0 ? -1 : this.endOf ? this.endOf[this.hover] : this.hover;
      for (let ai = 0; ai < this.arcs.length; ai++) {
        const a = this.arcs[ai];
        const A = this.ends[a.from], B = this.ends[a.to];
        const x0 = v.sx(A.x), y0 = v.sy(A.y), x1 = v.sx(B.x), y1 = v.sy(B.y), dx = x1 - x0, dy = y1 - y0;
        if (Math.max(x0, x1) < 0 || Math.min(x0, x1) > v.w || Math.max(y0, y1) < -200 || Math.min(y0, y1) > v.h + 200) continue;
        const on = this.hoverArc === ai || (over >= 0 && (over === a.from || over === a.to));
        const step = arcStep(a.n, this.topArc);
        if (!arcShown(step, this.arcLevel)) continue;
        const look = arcLook(step, this.arcLevel);
        ctx.strokeStyle = css(mix(C.move, C.ink, look.deep));
        // A pointed place or move, or the way of one person, is the subject then: the moves of all
        // step back, but keep their order of strength
        ctx.globalAlpha = this.hover >= 0 || this.hoverArc >= 0 ? (on ? 0.95 : look.alpha * 0.3) : this.path ? look.alpha * 0.3 : look.alpha;
        ctx.lineWidth = ARC_WIDTH[step];
        // The bow leans to the right of its way: there and back do not lie on each other
        const cx = (x0 + x1) / 2 + dy * 0.18, cy = (y0 + y1) / 2 - dx * 0.18, w = ctx.lineWidth;
        const bx = (u: number) => (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * cx + u * u * x1;
        const by = (u: number) => (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * cy + u * u * y1;
        // Where it arrives: a slim filled head at the rim of the circle. The bow ends at its base, so
        // that bow and head never lie on each other and the colour stays even
        // Gathered by room the bow ends at the main place, whose circle is drawn over it: the head
        // stands at the rim of that circle, as for a place, or it lies hidden under it
        const at = this.endSpot ? this.endSpot[a.to] : -1;
        const rim = !this.endSpot ? this.radius(spots[a.to].n) : at >= 0 && this.showSpots ? Math.max(AREA_R, this.radius(spots[at].n)) : AREA_R;
        const r = rim + 2, hl = 9 + w * 1.6, hw = 4 + w * 0.8;
        const back = (d: number) => backTo(bx, by, x1, y1, d);
        const head = Math.hypot(dx, dy) > 40;
        const ut = head ? back(r) : 1, ub = head ? back(r + hl) : 1;
        // The part of the bow from its start to ub (de Casteljau): control point moved along
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(x0 + (cx - x0) * ub, y0 + (cy - y0) * ub, bx(ub), by(ub));
        ctx.stroke();
        if (head) {
          const tx = bx(ut), ty = by(ut), ex = bx(ub), ey = by(ub), l = Math.hypot(tx - ex, ty - ey) || 1;
          const ux = (tx - ex) / l, uy = (ty - ey) / l;
          ctx.fillStyle = ctx.strokeStyle;
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(ex - uy * hw, ey + ux * hw);
          ctx.lineTo(ex + uy * hw, ey - ux * hw);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      ctx.lineCap = "round";
    }

    // ---- Places ----
    if (this.showSpots) {
      const accent = css(C.accent);
      for (const i of this.order) {
        const s = spots[i], x = X(i), y = Y(i), r = this.radius(s.n);
        if (x < -r || x > v.w + r || y < -r || y > v.h + r) continue;
        const parts = s.cats ? s.cats.filter((n, k) => n > 0 && k !== this.skip).length : 0;
        const known = s.cats ? s.n - (this.skip >= 0 ? s.cats[this.skip] : 0) : s.n;
        if (this.tone && this.tone[i] >= 0 && this.tonePal[this.tone[i]]) {
          // A fact about the place: the whole circle in the colour of its step
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fillStyle = css(this.tonePal[this.tone[i]]);
          ctx.globalAlpha = 0.9;
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.strokeStyle = css(C.bg);
          ctx.lineWidth = 1;
          ctx.stroke();
        } else if (s.cats && parts > 0) {
          // Coloured by a property: the circle is shared out among its values
          let from = -Math.PI / 2;
          ctx.globalAlpha = 0.85;
          for (let k = 0; k < s.cats.length; k++) {
            if (!s.cats[k] || k === this.skip) continue;
            const to = from + (s.cats[k] / known) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.arc(x, y, r, from, to);
            ctx.closePath();
            ctx.fillStyle = css(this.pal[k] ?? C.ink2);
            ctx.fill();
            from = to;
          }
          ctx.globalAlpha = 1;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.strokeStyle = css(C.bg);
          ctx.lineWidth = 1;
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fillStyle = accent;
          ctx.globalAlpha = 0.32;
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.strokeStyle = accent;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }
      // Names: the places with most events first, each where no other name stands yet
      ctx.font = "11.5px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.lineWidth = 3;
      ctx.strokeStyle = css(C.bg);
      ctx.fillStyle = css(C.ink);
      const taken: number[] = this.areas(C);
      ctx.font = "11.5px system-ui, sans-serif";
      ctx.strokeStyle = css(C.bg);
      ctx.fillStyle = css(C.ink);
      ctx.lineWidth = 3;
      let shown = 0;
      for (const i of this.order) {
        if (shown >= 70) break;
        const s = spots[i], x = X(i), y = Y(i), r = this.radius(s.n);
        if (x < 0 || x > v.w || y < 0 || y > v.h) continue;
        const w = ctx.measureText(s.name).width + 8, x0 = x - w / 2, y0 = y + r + 2;
        let free = true;
        for (let k = 0; k < taken.length && free; k += 4) free = x0 > taken[k + 2] || x0 + w < taken[k] || y0 > taken[k + 3] || y0 + 14 < taken[k + 1];
        if ((!free || !this.names || this.named.has(`room:${s.id}`)) && i !== this.hover && i !== this.chosen) continue;
        taken.push(x0, y0, x0 + w, y0 + 14);
        ctx.strokeText(s.name, x, y0);
        ctx.fillText(s.name, x, y0);
        shown++;
      }
      const mark = (i: number, color: string, width: number) => {
        if (i < 0 || i >= spots.length) return;
        ctx.beginPath();
        ctx.arc(X(i), Y(i), this.radius(spots[i].n) + 3, 0, Math.PI * 2);
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke();
      };
      mark(this.hover, css(C.ink), 1.5);
      mark(this.chosen, css(C.accent), 3);
    }
    // ---- The way of one person: from station to station, each with its year ----
    const path = this.path;
    if (path && path.length) {
      const P = path.map((p) => [v.sx(p.x), v.sy(p.y)] as const);
      ctx.strokeStyle = css(C.accent);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      P.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
      ctx.font = "600 11.5px system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      P.forEach(([x, y], i) => {
        // Halfway along each leg an arrow says which way it went
        if (i) {
          const [ax, ay] = P[i - 1], len = Math.hypot(x - ax, y - ay);
          if (len > 30) {
            const ux = (x - ax) / len, uy = (y - ay) / len, mx = (ax + x) / 2, my = (ay + y) / 2;
            ctx.beginPath();
            ctx.moveTo(mx - ux * 6 - uy * 4, my - uy * 6 + ux * 4);
            ctx.lineTo(mx + ux * 3, my + uy * 3);
            ctx.lineTo(mx - ux * 6 + uy * 4, my - uy * 6 - ux * 4);
            ctx.stroke();
          }
        }
        ctx.beginPath();
        ctx.arc(x, y, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = css(i === 0 ? C.accent : C.bg);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.lineWidth = 3;
        ctx.strokeStyle = css(C.bg);
        ctx.strokeText(path[i].label, x + 9, y - 9);
        ctx.fillStyle = css(C.ink);
        ctx.fillText(path[i].label, x + 9, y - 9);
        ctx.strokeStyle = css(C.accent);
        ctx.lineWidth = 2.5;
      });
    }
    // ---- What is being asked: a box, or a circle of kilometres around a place ----
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = css(C.accent);
    ctx.lineWidth = 1.5;
    if (this.band) {
      const [x0, y0, x1, y1] = this.band;
      ctx.strokeRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
    }
    if (this.ring && this.ring.spot < spots.length) {
      const s = spots[this.ring.spot];
      // A kilometre in world squares grows with the latitude on this projection
      const r = (this.ring.km / (40075 * Math.cos((s.lat * Math.PI) / 180))) * v.cam.s;
      ctx.beginPath();
      ctx.arc(v.sx(s.x), v.sy(s.y), r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
}
