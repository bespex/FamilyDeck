// What can be said about a place, not about a person (docs/karte.md section 6): the map colours
// its circles by one of these. A register like that of the properties of people (`src/criteria`),
// with one value per place on the map. Pure.
import type { Data, Person } from "../data";
import type { MapData } from "./model";
import { km } from "./project";

/** What the facts are read from: the map as it is shown, and per place what its events say. */
export interface PlaceCtx {
  d: Data;
  md: MapData;
  /** Per spot: first and last year of an event, moves in and out, the surnames of its people. */
  first: number[];
  last: number[];
  arrivals: number[];
  departures: number[];
  surnames: Map<string, number>[];
  /** How many findings of the review doubt where the spot lies. */
  doubts: number[];
}
export interface PlaceFact {
  id: string;
  name: string;
  kind: "num" | "cat" | "flag";
  /** A figure around zero: below and above it get two different colours. */
  diverging?: boolean;
  /** A yes that is bad: red against grey. */
  bad?: true;
  /** Where the panels of the map offer it (docs/leinwand-kriterien.md section 4); left out, nowhere:
   *  what the size of a circle or another criterion says better, and what only "Review" needs. */
  offer?: { filter: boolean; colour: boolean };
  num?: (i: number, c: PlaceCtx) => number | null;
  cat?: (i: number, c: PlaceCtx) => string | null;
  flag?: (i: number, c: PlaceCtx) => boolean;
}

export const PLACE_FACTS: PlaceFact[] = [
  { id: "balance", name: "Moved in against moved away", kind: "num", diverging: true, offer: { filter: true, colour: true }, num: (i, c) => (c.arrivals[i] + c.departures[i] ? c.arrivals[i] - c.departures[i] : null) },
  { id: "first", name: "First year on record", kind: "num", offer: { filter: true, colour: true }, num: (i, c) => (Number.isFinite(c.first[i]) ? c.first[i] : null) },
  { id: "last", name: "Last year on record", kind: "num", offer: { filter: true, colour: true }, num: (i, c) => (Number.isFinite(c.last[i]) ? c.last[i] : null) },
  { id: "span", name: "Years the family is on record here", kind: "num", offer: { filter: true, colour: true }, num: (i, c) => (Number.isFinite(c.first[i]) ? c.last[i] - c.first[i] + 1 : null) },
  { id: "people", name: "People with an event here", kind: "num", num: (i, c) => c.md.spots[i].people },
  { id: "names", name: "Surnames here", kind: "num", offer: { filter: false, colour: true }, num: (i, c) => c.surnames[i].size },
  { id: "surname", name: "Most frequent surname here", kind: "cat", cat: (i, c) => [...c.surnames[i]].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null },
  {
    // How far the place lies from every other: a far one is a destination, or a wrong place of its name
    id: "alone", name: "Kilometres to the nearest other place", kind: "num",
    num: (i, c) => {
      const s = c.md.spots[i];
      let near = Infinity;
      for (let k = 0; k < c.md.spots.length; k++) if (k !== i) near = Math.min(near, km([s.lon, s.lat], [c.md.spots[k].lon, c.md.spots[k].lat]));
      return Number.isFinite(near) ? Math.round(near) : null;
    },
  },
  {
    // The same name at two spots far apart: two places, or one of them resolved wrongly
    id: "twin", name: "The name stands at a second spot", kind: "flag",
    flag: (i, c) => {
      const s = c.md.spots[i], name = c.d.PLACES[s.id]?.name;
      return !!name && c.md.spots.some((o, k) => k !== i && c.d.PLACES[o.id]?.name === name && km([s.lon, s.lat], [o.lon, o.lat]) >= 30);
    },
  },
  {
    // A finding doubts it, or where it lies was not settled: either way the place wants a look
    id: "doubtful", name: "Where it lies is doubtful", kind: "flag", bad: true, offer: { filter: true, colour: true },
    flag: (i, c) => c.doubts[i] > 0 || !!c.d.PLACES[c.md.spots[i].id]?.unsure || !!c.d.PLACES[c.md.spots[i].id]?.near,
  },
];

/** `doubted`: the places the review's findings name (`ReviewItem.place`). */
export function placeCtx(d: Data, people: Person[], md: MapData, window: [number, number] | null, kinds: Set<string> | null, doubted: (string | undefined)[] = []): PlaceCtx {
  const n = md.spots.length;
  const first = new Array<number>(n).fill(Infinity), last = new Array<number>(n).fill(-Infinity);
  const arrivals = new Array<number>(n).fill(0), departures = new Array<number>(n).fill(0);
  const surnames: Map<string, number>[] = Array.from({ length: n }, () => new Map());
  for (const p of people) {
    const here = new Set<number>();
    for (const e of p.ev) {
      const i = e.pl ? md.at.get(e.pl) : undefined;
      if (i == null || e.t === "OCCU" || (kinds && !kinds.has(e.t)) || (window && (e.y == null || e.y < window[0] || e.y > window[1]))) continue;
      here.add(i);
      if (e.y != null) (first[i] = Math.min(first[i], e.y)), (last[i] = Math.max(last[i], e.y));
    }
    if (p.sur) for (const i of here) surnames[i].set(p.sur, (surnames[i].get(p.sur) ?? 0) + 1);
  }
  for (const a of md.arcs) (departures[a.from] += a.n), (arrivals[a.to] += a.n);
  const doubts = new Array<number>(n).fill(0);
  for (const id of doubted) {
    const i = id ? md.at.get(id) : undefined;
    if (i != null) doubts[i]++;
  }
  return { d, md, first, last, arrivals, departures, surnames, doubts };
}

/** A step of the legend: its text, and how many places fall into it. */
export interface Tone {
  label: string;
  n: number;
  /** Where on the scale it stands: -1 … 1 for a figure around zero, 0 … 1 else; `null`: no value. */
  at: number | null;
}
/** A fact over all places of the map: per spot the step it falls into (-1: none), and the steps. */
export function tonesOf(fact: PlaceFact, c: PlaceCtx, words: { yes: string; no: string; none: string; other: string }): { tone: Int8Array; tones: Tone[] } {
  const n = c.md.spots.length, tone = new Int8Array(n).fill(-1);
  if (fact.kind === "flag") {
    const tones: Tone[] = [{ label: words.yes, n: 0, at: 1 }, { label: words.no, n: 0, at: null }];
    for (let i = 0; i < n; i++) tones[(tone[i] = fact.flag!(i, c) ? 0 : 1)].n++;
    return { tone, tones };
  }
  if (fact.kind === "cat") {
    const values = Array.from({ length: n }, (_, i) => fact.cat!(i, c)), count = new Map<string, number>();
    for (const v of values) if (v != null) count.set(v, (count.get(v) ?? 0) + 1);
    const top = [...count].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([v]) => v);
    const tones: Tone[] = [...top.map((v, k) => ({ label: v, n: 0, at: k })), { label: words.other, n: 0, at: null }];
    values.forEach((v, i) => tones[(tone[i] = v != null && top.includes(v) ? top.indexOf(v) : top.length)].n++);
    return { tone, tones: tones.filter((t, k) => t.n > 0 || k < top.length) };
  }
  const values = Array.from({ length: n }, (_, i) => fact.num!(i, c));
  const given = values.filter((v): v is number => v != null);
  if (!given.length) return { tone, tones: [] };
  const lo = Math.min(...given), hi = Math.max(...given), STEPS = 5;
  const tones: Tone[] = [];
  if (fact.diverging) {
    // Two steps away, two steps in, and the middle for those in balance
    const top = Math.max(Math.abs(lo), Math.abs(hi), 1), half = Math.max(1, Math.ceil(top / 2));
    const edges: [number, number, number][] = [[-top, -half - 1, -1], [-half, -1, -0.5], [0, 0, 0], [1, half, 0.5], [half + 1, top, 1]];
    for (const [a, b, at] of edges) if (a <= b) tones.push({ label: a === b ? `${a > 0 ? "+" : ""}${a}` : `${a > 0 ? "+" : ""}${a} … ${b > 0 ? "+" : ""}${b}`, n: 0, at });
    const ranges = edges.filter(([a, b]) => a <= b);
    values.forEach((v, i) => v != null && tones[(tone[i] = ranges.findIndex(([a, b]) => v >= a && v <= b))].n++);
  } else {
    const width = Math.max(1, Math.ceil((hi - lo + 1) / STEPS));
    for (let k = 0; k < STEPS && lo + k * width <= hi; k++) {
      const a = lo + k * width, b = Math.min(hi, a + width - 1);
      tones.push({ label: a === b ? `${a}` : `${a}–${b}`, n: 0, at: STEPS > 1 ? k / (STEPS - 1) : 1 });
    }
    values.forEach((v, i) => v != null && tones[(tone[i] = Math.min(tones.length - 1, Math.floor((v - lo) / width)))].n++);
  }
  const none = values.filter((v) => v == null).length;
  if (none) {
    const k = tones.push({ label: words.none, n: none, at: null }) - 1;
    values.forEach((v, i) => v == null && (tone[i] = k));
  }
  return { tone, tones };
}
