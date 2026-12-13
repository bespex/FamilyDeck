// What the map shows of a project (docs/karte.md): the events of the people at their places, and
// their moves between them. Pure: the view gives the people, the kinds of events and the years.
import type { Data, Person } from "../data";
import { lonLat, wx, wy } from "./project";

export interface Spot {
  id: string;
  name: string;
  x: number;
  y: number;
  lon: number;
  lat: number;
  /** Events here. */
  n: number;
  /** The people these events belong to. */
  people: number;
  /** Events by the category of their person, where the map is coloured by a property. */
  cats: number[] | null;
}
export interface Arc {
  from: number;
  to: number;
  n: number;
}
/** How strong a move between two places is, measured against all moves shown: thin (0) a few, middle
 *  (1) at least 2 % of them, strong (2) at least 10 % and five people. Three clear steps instead of a
 *  width by the largest move, where one great move makes all others look the same. */
export const ARC_STEPS = { mid: 0.02, strong: 0.1, strongMin: 5 } as const;
export function arcStep(n: number, total: number): 0 | 1 | 2 {
  if (n >= ARC_STEPS.strongMin && n >= total * ARC_STEPS.strong) return 2;
  if (n >= 2 && n >= total * ARC_STEPS.mid) return 1;
  return 0;
}
export const ARC_WIDTH = [1.2, 2.6, 4.6] as const;

export interface MapData {
  spots: Spot[];
  /** By the place's id, the index in `spots`. */
  at: Map<string, number>;
  arcs: Arc[];
  /** Events with a place, those of them the map can show, and the places it cannot. */
  withPlace: number;
  onMap: number;
  off: { id: string; name: string; n: number }[];
  /** The kinds of events with a place, most frequent first. */
  kinds: [string, number][];
  /** The years of the events shown. */
  years: [number, number] | null;
}
export interface MapAsk {
  /** The kinds of events to show; `null`: all. */
  kinds: Set<string> | null;
  /** Only events in these years; an event without a year is left out then. */
  window: [number, number] | null;
  /** Per person (by its index in `d.P`) the category it is coloured by, and how many there are. */
  cat?: Uint8Array | null;
  cats?: number;
}

// An occupation names a place at times, but nobody lived an event there
const SKIP = new Set(["OCCU"]);

export function mapData(d: Data, people: Person[], ask: MapAsk): MapData {
  const index = new Map(d.P.map((p, i) => [p.id, i]));
  const spots: Spot[] = [], at = new Map<string, number>(), off = new Map<string, number>(), kinds = new Map<string, number>();
  const seen: Set<string>[] = [];
  let withPlace = 0, onMap = 0, y0 = Infinity, y1 = -Infinity;
  const ids = new Set<string>();
  for (const p of people) {
    ids.add(p.id);
    const k = ask.cat ? ask.cat[index.get(p.id)!] : 0;
    for (const e of p.ev) {
      if (!e.pl || SKIP.has(e.t)) continue;
      kinds.set(e.t, (kinds.get(e.t) ?? 0) + 1);
      if (ask.kinds && !ask.kinds.has(e.t)) continue;
      if (ask.window && (e.y == null || e.y < ask.window[0] || e.y > ask.window[1])) continue;
      withPlace++;
      let i = at.get(e.pl);
      if (i == null) {
        const c = lonLat(d.PLACES, e.pl);
        if (!c) {
          off.set(e.pl, (off.get(e.pl) ?? 0) + 1);
          continue;
        }
        i = spots.push({ id: e.pl, name: d.PLACES[e.pl].name, x: wx(c[0]), y: wy(c[1]), lon: c[0], lat: c[1], n: 0, people: 0, cats: ask.cat ? new Array<number>(ask.cats ?? 0).fill(0) : null }) - 1;
        at.set(e.pl, i);
        seen.push(new Set());
      }
      onMap++;
      spots[i].n++;
      seen[i].add(p.id);
      if (spots[i].cats) spots[i].cats![k]++;
      if (e.y != null) (y0 = Math.min(y0, e.y)), (y1 = Math.max(y1, e.y));
    }
  }
  spots.forEach((s, i) => (s.people = seen[i].size));
  const arcs = new Map<string, Arc>();
  for (const m of d.MOVES) {
    if (!ids.has(m.p) || (ask.window && (m.y < ask.window[0] || m.y > ask.window[1]))) continue;
    // A move between places the map does not show (another kind of event, no coordinates) has no ends
    const a = at.get(m.from), b = at.get(m.to);
    if (a == null || b == null || a === b) continue;
    const key = `${a}>${b}`, arc = arcs.get(key);
    if (arc) arc.n++;
    else arcs.set(key, { from: a, to: b, n: 1 });
  }
  return {
    spots, at, arcs: [...arcs.values()], withPlace, onMap,
    off: [...off].map(([id, n]) => ({ id, name: d.PLACES[id]?.name ?? id, n })).sort((a, b) => b.n - a.n),
    kinds: [...kinds].sort((a, b) => b[1] - a[1]),
    years: y0 <= y1 ? [y0, y1] : null,
  };
}

/** The box around spots, in the world square; `null` without any. Far outliers (one emigrant among
 *  a thousand at home) do not set the frame: the box leaves out `cut` of the events at each side, a
 *  twentieth by default. */
export function frame(spots: Spot[], cut = 0.05): [number, number, number, number] | null {
  if (!spots.length) return null;
  const total = spots.reduce((a, s) => a + s.n, 0);
  const side = (key: "x" | "y"): [number, number] => {
    const sorted = [...spots].sort((a, b) => a[key] - b[key]);
    let lo = 0, hi = sorted.length - 1, out = total * cut, a = 0, b = 0;
    while (lo < hi && a + sorted[lo].n <= out) a += sorted[lo++].n;
    while (hi > lo && b + sorted[hi].n <= out) b += sorted[hi--].n;
    return [sorted[lo][key], sorted[hi][key]];
  };
  const [x0, x1] = side("x"), [y0, y1] = side("y");
  return [x0, y0, x1, y1];
}
