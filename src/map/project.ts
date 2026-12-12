// The map without tiles (docs/karte.md): where a place lies on the sheet, and what the window shows
// of it. Web Mercator, as every map on a screen: the world is a square from 0 to 1, north at the
// top. Pure, so the tests can read it.
import type { Place } from "../data";

/** Longitude and latitude to the world square. */
export const wx = (lon: number) => (lon + 180) / 360;
export const wy = (lat: number) => 0.5 - Math.log(Math.tan(Math.PI / 4 + (Math.max(-85, Math.min(85, lat)) * Math.PI) / 360)) / (2 * Math.PI);
export const lonOf = (x: number) => x * 360 - 180;
export const latOf = (y: number) => (Math.atan(Math.exp((0.5 - y) * 2 * Math.PI)) * 360) / Math.PI - 90;

/** Where a place lies: its own coordinates, else those of the place its text names next (a hamlet
 *  the gazetteer does not have). `null`: not on the map. */
export function lonLat(places: Record<string, Place>, id: string | null | undefined): [number, number] | null {
  const p = id ? places[id] : undefined;
  if (!p) return null;
  if (p.lat != null && p.lon != null) return [p.lon, p.lat];
  const n = p.near ? places[p.near] : undefined;
  return n && n.lat != null && n.lon != null ? [n.lon, n.lat] : null;
}

/** Kilometres between two points on the globe. */
export function km(a: [number, number], b: [number, number]): number {
  const rad = Math.PI / 180, dLat = (b[1] - a[1]) * rad, dLon = (b[0] - a[0]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** The window: the point of the world in its middle, and pixels per world square. */
export interface Cam {
  cx: number;
  cy: number;
  s: number;
}
// From the whole world in a small window down to a village
export const S_MIN = 200, S_MAX = 6e6;

export class MapView {
  cam: Cam = { cx: 0.53, cy: 0.33, s: 3000 };
  w = 1;
  h = 1;
  sx = (x: number) => (x - this.cam.cx) * this.cam.s + this.w / 2;
  sy = (y: number) => (y - this.cam.cy) * this.cam.s + this.h / 2;
  worldX = (px: number) => (px - this.w / 2) / this.cam.s + this.cam.cx;
  worldY = (py: number) => (py - this.h / 2) / this.cam.s + this.cam.cy;
  clamp() {
    const c = this.cam;
    c.s = Math.max(S_MIN, Math.min(S_MAX, c.s));
    c.cx = Math.max(0, Math.min(1, c.cx));
    c.cy = Math.max(0.05, Math.min(0.95, c.cy));
  }
  /** Larger or smaller around a point of the window, which stays where it is. */
  zoomAt(px: number, py: number, factor: number) {
    const x = this.worldX(px), y = this.worldY(py);
    this.cam.s = Math.max(S_MIN, Math.min(S_MAX, this.cam.s * factor));
    this.cam.cx = x - (px - this.w / 2) / this.cam.s;
    this.cam.cy = y - (py - this.h / 2) / this.cam.s;
    this.clamp();
  }
  /** The camera that shows a box of the world with a margin; a single point gets a region around it.
   *  `left`, `right`: so many pixels at that edge are covered (a panel) and do not count as room. */
  fit(x0: number, y0: number, x1: number, y1: number, left = 0, pad = 70, right = 0): Cam {
    const bw = Math.max(x1 - x0, 1e-4), bh = Math.max(y1 - y0, 1e-4);
    const s = Math.max(S_MIN, Math.min(S_MAX / 40, Math.min((this.w - left - right - 2 * pad) / bw, (this.h - 2 * pad) / bh)));
    return { cx: (x0 + x1) / 2 - (left - right) / 2 / s, cy: (y0 + y1) / 2, s };
  }
}
