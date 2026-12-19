// The figures of the statistics view (docs/statistik.md section 4), as values: what is counted, how
// many cases stand behind each part, and what is left out. Pure, so a test can ask an invented family.

import { age, marriageAge, marriageOff } from "../age";
import type { Data, Family, Person } from "../data";

/** The middle of the values and the middle half around it: a median says more than a mean where a
 *  few lives were very short or very long. */
export function spread(v: number[]): { mid: number; lo: number; hi: number } | null {
  if (!v.length) return null;
  const s = [...v].sort((a, b) => a - b);
  const at = (q: number) => {
    const i = (s.length - 1) * q, a = Math.floor(i), b = Math.ceil(i);
    return s[a] + (s[b] - s[a]) * (i - a);
  };
  return { mid: at(0.5), lo: at(0.25), hi: at(0.75) };
}

export const STEP = 50;
const bucket = (y: number) => Math.floor(y / STEP) * STEP;

export interface Span {
  b: number;
  /** Who counts in the step, for the cases one by one */
  people: string[];
  mid: number | null;
  range: [number, number] | null;
}

/** Life span of who reached the age of 5, by year of birth; `without` leaves out a set of people (the
 *  direct ancestors of the start person, who all lived long enough to have children). */
export function lifeSpans(ps: Person[], without?: Set<string>): Span[] {
  const by: Record<number, { ages: number[]; people: string[] }> = {};
  ps.forEach((p) => {
    const a = age(p);
    if (without?.has(p.id) || p.by == null || a == null || a < 5) return;
    const o = (by[bucket(p.by)] ??= { ages: [], people: [] });
    o.ages.push(a);
    o.people.push(p.id);
  });
  return Object.keys(by)
    .map(Number)
    .sort((a, b) => a - b)
    .map((b) => {
      const s = spread(by[b].ages)!;
      return { b, people: by[b].people, mid: s.mid, range: [s.lo, s.hi] as [number, number] };
    });
}

export interface Marriages {
  b: number;
  men: { ages: number[]; people: string[] };
  women: { ages: number[]; people: string[] };
}

/** Age at marriage of each partner whose year of birth is known, by year of the marriage; ages that
 *  cannot be true count not (`marriageAge`, D49). */
export function marriageAges(d: Pick<Data, "F" | "PI">, ids: Set<string>): Marriages[] {
  const by: Record<number, Marriages> = {};
  d.F.forEach((f) => {
    if (f.y == null) return;
    const o = (by[bucket(f.y)] ??= { b: bucket(f.y), men: { ages: [], people: [] }, women: { ages: [], people: [] } });
    for (const [id, side] of [[f.h, o.men], [f.w, o.women]] as const) {
      const p = id != null ? d.PI[id] : undefined;
      const a = p && ids.has(p.id) ? marriageAge(p, f.y) : null;
      if (a == null || !p) continue;
      side.ages.push(a);
      side.people.push(p.id);
    }
  });
  return Object.values(by).sort((a, b) => a.b - b.b);
}

/** Marriages of the given people at an age that cannot be true: no figure counts them (D49). */
export function marriagesOff(d: Pick<Data, "F" | "PI">, ids: Set<string>) {
  let n = 0;
  d.F.forEach((f) => [f.h, f.w].forEach((id) => id != null && ids.has(id) && marriageOff(d.PI[id], f.y) && n++));
  return n;
}

/** Sizes of family counted: none, 1–2, 3–5, 6 and more. */
export const SIZES = [
  [0, 0],
  [1, 2],
  [3, 5],
  [6, 99],
] as const;

export interface Sizes {
  b: number;
  /** Families per size */
  n: number[];
  /** The wives, for the cases one by one */
  wives: string[];
}

/** Children per family as a distribution, only of families that had their time: the wife reached
 *  45 (a family cut short or a side line with few recorded children would pull it down). */
export function familySizes(d: Pick<Data, "F" | "PI">, ids: Set<string>, thisYear: number): Sizes[] {
  const by: Record<number, Sizes> = {};
  d.F.forEach((f: Family) => {
    const w = f.w != null ? d.PI[f.w] : undefined;
    if (f.y == null || !w || w.by == null || w.bq === "none" || !ids.has(w.id)) return;
    const reached = w.dy != null && w.dq !== "none" ? (age(w) ?? 0) >= 45 : thisYear - w.by >= 45;
    if (!reached) return;
    const o = (by[bucket(f.y)] ??= { b: bucket(f.y), n: [0, 0, 0, 0], wives: [] });
    o.n[SIZES.findIndex(([a, z]) => f.ch.length >= a && f.ch.length <= z)]++;
    o.wives.push(w.id);
  });
  return Object.values(by).sort((a, b) => a.b - b.b);
}
