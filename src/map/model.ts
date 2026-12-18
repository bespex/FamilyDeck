// What the map shows of a project (docs/karte.md): the events of the people at their places, and
// their moves between them. Pure: the view gives the people, the kinds of events and the years.
import type { Data, Person } from "../data";
import { MIN_MOVE } from "../overview/model";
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
  /** The people who moved this way: what its width and the filter "who moved this way" count. */
  n: number;
  /** The moves on it: one person can take a way twice. */
  moves: number;
}
/** How strong a move between two places is, by the people who took it: faint (0) one person, a
 *  single case; thin (1) two to four; middle (2) from five, the number from which the statistics
 *  count a migration as a statement (`MIN_MOVE`); strong (3) the top tenth of those ways. Equal
 *  numbers always get the same step. A share of all moves alone failed: shown by place, hundreds of
 *  ways of one or two people each leave every way under any share. */
export const ARC_STEPS = { thin: 2, mid: MIN_MOVE, top: 0.1 } as const;
/** The fewest people a way needs to be among the strongest tenth of the ways from five people. */
export function arcTop(arcs: { n: number }[]): number {
  const big = arcs.map((a) => a.n).filter((n) => n >= ARC_STEPS.mid).sort((a, b) => b - a);
  if (!big.length) return Infinity;
  return big[Math.max(0, Math.ceil(big.length * ARC_STEPS.top) - 1)];
}
export function arcStep(n: number, top = Infinity): 0 | 1 | 2 | 3 {
  if (n >= ARC_STEPS.mid && n >= top) return 3;
  if (n >= ARC_STEPS.mid) return 2;
  if (n >= ARC_STEPS.thin) return 1;
  return 0;
}
export const ARC_WIDTH = [0.8, 1.8, 3.5, 6.5] as const;
/** How many steps of moves the map shows (0 none … 4 all): each level adds the next weaker step,
 *  from the strongest down. */
export type ArcLevel = 0 | 1 | 2 | 3 | 4;
export const ARC_LEVELS: ArcLevel[] = [0, 1, 2, 3, 4];
export const arcShown = (step: number, level: ArcLevel) => level > 0 && step >= 4 - level;
/** How strong a shown step is drawn, by its rank among the steps shown (0 the weakest shown): the
 *  weakest stays faint at every level, and each level added lifts the stronger ones above the denser
 *  net, so that they keep standing out. Alpha and how far the colour is deepened towards the ink. */
export function arcLook(step: number, level: ArcLevel): { alpha: number; deep: number } {
  const rank = step - (4 - level);
  return { alpha: [0.28, 0.5, 0.72, 0.95][rank], deep: [0, 0.25, 0.45, 0.6][rank] };
}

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
  /** Arcs from every station of a life (`d.TRIPS`) instead of the moves of the generations. */
  stations?: boolean;
  /** Who the moves may belong to, where `people` is only a part of them (the people with an event
   *  in a decade, `mapDecades`); default the people given. */
  ids?: Set<string>;
  /** The moves to look at, where the caller sorted them already; default all of the data. */
  moves?: { p: string; from: string; to: string; y: number }[];
}

// An occupation names a place at times, but nobody lived an event there
const SKIP = new Set(["OCCU"]);

export function mapData(d: Data, people: Person[], ask: MapAsk): MapData {
  // The index of every person only where a category is asked: built for 200,000 people it costs
  // more than the rest of a small map
  const index = ask.cat ? new Map(d.P.map((p, i) => [p.id, i])) : null;
  const spots: Spot[] = [], at = new Map<string, number>(), off = new Map<string, number>(), kinds = new Map<string, number>();
  const seen: Set<string>[] = [];
  let withPlace = 0, onMap = 0, y0 = Infinity, y1 = -Infinity;
  const ids = ask.ids ?? new Set<string>();
  for (const p of people) {
    if (!ask.ids) ids.add(p.id);
    const k = ask.cat ? ask.cat[index!.get(p.id)!] : 0;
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
  const arcs = new Map<string, Arc>(), who = new Map<string, Set<string>>();
  // The moves of the generations by default: from the parents' centre of life to the person's own
  // (D44); a wedding elsewhere makes none. The stations of a life only when asked for
  for (const m of ask.moves ?? (ask.stations ? d.TRIPS : d.MOVES)) {
    if (!ids.has(m.p) || (ask.window && (m.y < ask.window[0] || m.y > ask.window[1]))) continue;
    // A move between places the map does not show (another kind of event, no coordinates) has no ends
    const a = at.get(m.from), b = at.get(m.to);
    if (a == null || b == null || a === b) continue;
    const key = `${a}>${b}`, arc = arcs.get(key);
    if (arc) arc.moves++;
    else arcs.set(key, { from: a, to: b, n: 0, moves: 1 });
    (who.get(key) ?? who.set(key, new Set()).get(key)!).add(m.p);
  }
  for (const [key, arc] of arcs) arc.n = who.get(key)!.size;
  return {
    spots, at, arcs: [...arcs.values()], withPlace, onMap,
    off: [...off].map(([id, n]) => ({ id, name: d.PLACES[id]?.name ?? id, n })).sort((a, b) => b.n - a.n),
    kinds: [...kinds].sort((a, b) => b[1] - a[1]),
    years: y0 <= y1 ? [y0, y1] : null,
  };
}

/** The map of each decade (the view "Over time"): the same as `mapData` with the decade as window,
 *  but in one pass over the people instead of one per decade. Each decade looks only at the people
 *  with an event in it and at its own moves (finding 13: fifty decades of 200,000 people took 16 s).
 *  `kinds` counts the people of the decade only. */
export function mapDecades(d: Data, people: Person[], decades: number[], step: number): MapData[] {
  const first = decades[0] ?? 0;
  const slot = (y: number) => {
    const i = Math.floor((y - first) / step);
    return i >= 0 && i < decades.length && decades[i] === first + i * step ? i : -1;
  };
  const who: Person[][] = decades.map(() => []);
  const ids = new Set<string>();
  for (const p of people) {
    ids.add(p.id);
    let last = -1;
    for (const e of p.ev) {
      if (e.y == null || !e.pl) continue;
      const i = slot(e.y);
      // Events come in order of time mostly; a set guards the rest
      if (i < 0 || i === last) continue;
      if (!who[i].length || who[i][who[i].length - 1] !== p) who[i].push(p);
      last = i;
    }
  }
  const moves: GenMoveLike[][] = decades.map(() => []);
  for (const m of d.MOVES) {
    const i = slot(m.y);
    if (i >= 0) moves[i].push(m);
  }
  // A person with events in two decades that alternate (an undated order) may stand twice in one
  // list; the map would count their events twice, so lists are made unique
  return decades.map((y, i) => mapData(d, [...new Set(who[i])], { kinds: null, window: [y, y + step - 1], ids, moves: moves[i] }));
}
type GenMoveLike = { p: string; from: string; to: string; y: number };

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
