// Over time (T77): what changed in the course of the years, on one axis of decades. Counts per decade;
// means over a sliding 30 years, so that thin decades do not jump, pale under a minimum (P6). Pure:
// gets the data and the filtered people, gives numbers.

import type { Data, Person } from "../data";
import { NO_REGION, THIS_YEAR, jobTitles } from "../data";
import { relocation } from "../moves";

/** The step of the axis and the width of the window a mean is taken over. */
export const STEP = 10;
export const WINDOW = 30;
/** Fewer values in a window say too little: the line is drawn pale there. */
export const MIN_MEAN = 10;
/** Fewer events in a decade: its shares are drawn pale. */
export const MIN_SHARE = 20;
/** Regions and occupations shown by name; the rest is "other". */
export const TOP = 5;
/** Years this far from all others at an end of the axis are taken for mistakes. */
const GAP = 60;

const dec = (y: number) => Math.floor(y / STEP) * STEP;
const born = (p: Person) => (p.by != null && p.bq !== "none" ? p.by : null);

/** The decades the filtered people lived in: from the earliest to the latest dated event, without
 *  the half percent at either end, nor a few years far from all others (a mistyped year must not
 *  stretch the axis over centuries). */
export function decades(people: Person[]): number[] {
  const ys: number[] = [];
  people.forEach((p) => p.ev.forEach((e) => e.y != null && e.y <= THIS_YEAR && ys.push(e.y)));
  if (!ys.length) return [];
  ys.sort((a, b) => a - b);
  let lo = Math.floor(ys.length * 0.005), hi = ys.length - 1 - lo;
  // A few years far apart from all others at either end are mistakes too, even in a small file
  const few = Math.max(1, Math.floor(ys.length * 0.02));
  for (let i = lo; i < lo + few && i < hi; i++) if (ys[i + 1] - ys[i] > GAP) lo = i + 1;
  for (let i = hi; i > hi - few && i > lo; i--) if (ys[i] - ys[i - 1] > GAP) hi = i - 1;
  const [a, b] = [dec(ys[lo]), dec(ys[hi])];
  const out: number[] = [];
  for (let d = a; d <= b; d += STEP) out.push(d);
  return out;
}

/** A count per decade, for a line or bars. */
export interface Counts {
  n: number[];
}
function counts(decs: number[], years: number[]): Counts {
  const n = decs.map(() => 0);
  years.forEach((y) => {
    const i = decs.indexOf(dec(y));
    if (i >= 0) n[i]++;
  });
  return { n };
}

/** A mean per decade over a sliding window around its middle; `n` values went in. */
export interface Means {
  v: (number | null)[];
  n: number[];
}
export function means(decs: number[], points: [number, number][]): Means {
  const v: (number | null)[] = [], n: number[] = [];
  decs.forEach((d) => {
    const mid = d + STEP / 2, lo = mid - WINDOW / 2, hi = mid + WINDOW / 2;
    let s = 0, k = 0;
    for (const [y, x] of points) if (y >= lo && y < hi) (s += x), k++;
    v.push(k ? s / k : null);
    n.push(k);
  });
  return { v, n };
}

/** Shares of a few names per decade, the rest as "other" (the last row of `names` is null then). */
export interface Shares {
  names: (string | null)[];
  /** Per decade the count of each name, in the order of `names`. */
  rows: number[][];
  total: number[];
  /** Per decade the count of every name, the rare ones too: the legend names what the decade held. */
  all: Record<string, number>[];
}
function shares(decs: number[], items: [number, string][]): Shares {
  const all: Record<string, number> = {};
  items.forEach(([, k]) => (all[k] = (all[k] ?? 0) + 1));
  const top = Object.entries(all).sort((a, b) => b[1] - a[1]).slice(0, TOP).map((x) => x[0]);
  const other = Object.keys(all).length > top.length;
  const names: (string | null)[] = other ? [...top, null] : top;
  const rows = decs.map(() => names.map(() => 0));
  const total = decs.map(() => 0);
  const each: Record<string, number>[] = decs.map(() => ({}));
  items.forEach(([y, k]) => {
    const i = decs.indexOf(dec(y));
    if (i < 0) return;
    const j = top.indexOf(k);
    rows[i][j >= 0 ? j : names.length - 1]++;
    total[i]++;
    each[i][k] = (each[i][k] ?? 0) + 1;
  });
  return { names, rows, total, all: each };
}

export interface Trend {
  decades: number[];
  /** Events per region (on the level the views ask) in each decade. */
  regions: Shares;
  /** People born in each decade. */
  births: Counts;
  /** Moves (src/moves.ts) by the year of arrival; `abroad` those into another country. */
  moves: Counts & { abroad: number[] };
  /** Age at death of those who reached five, by the year of birth. */
  life: Means;
  /** Age at marriage, by the year of the marriage, both partners. */
  marriage: Means;
  /** Children of a family with at least one on record, by the year of the marriage or else the first birth. */
  kids: Means;
  /** Occupations named in the decade. */
  jobs: Shares;
}

export function trend(d: Data, people: Person[]): Trend {
  const decs = decades(people);
  const ids = new Set(people.map((p) => p.id));

  const places: [number, string][] = [];
  const jobs: [number, string][] = [];
  people.forEach((p) =>
    p.ev.forEach((e) => {
      if (e.y == null) return;
      if (e.t === "OCCU") {
        jobTitles(e.v).forEach((j) => jobs.push([e.y!, j]));
        return;
      }
      const r = e.pl ? d.PLACES[e.pl]?.region : undefined;
      if (r && r !== NO_REGION) places.push([e.y, r]);
    }),
  );

  const moves = people.map((p) => relocation(p, d.PLACES)).filter((r) => r?.y != null);
  const abroad = counts(decs, moves.filter((r) => r!.states[0] && r!.states[1] && r!.states[0] !== r!.states[1]).map((r) => r!.y!)).n;

  const life: [number, number][] = [];
  people.forEach((p) => {
    const b = born(p);
    if (b != null && p.dy != null && p.dq !== "none" && p.dy - b >= 5 && p.dy - b < 120) life.push([b, p.dy - b]);
  });

  const marriage: [number, number][] = [];
  const kids: [number, number][] = [];
  d.F.forEach((f) => {
    const mine = [f.h, f.w].filter((x): x is string => x != null && ids.has(x));
    if (!mine.length) return;
    if (f.y != null)
      mine.forEach((id) => {
        const b = born(d.PI[id]);
        if (b != null && f.y! - b >= 14 && f.y! - b <= 80) marriage.push([f.y!, f.y! - b]);
      });
    if (f.ch.length) {
      const first = f.ch.map((c) => (d.PI[c] ? born(d.PI[c]) : null)).filter((y): y is number => y != null);
      const y = f.y ?? (first.length ? Math.min(...first) : null);
      if (y != null) kids.push([y, f.ch.length]);
    }
  });

  return {
    decades: decs,
    regions: shares(decs, places),
    births: counts(decs, people.map(born).filter((y): y is number => y != null)),
    moves: { ...counts(decs, moves.map((r) => r!.y!)), abroad },
    life: means(decs, life),
    marriage: means(decs, marriage),
    kids: means(decs, kids),
    jobs: shares(decs, jobs),
  };
}
