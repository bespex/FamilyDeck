// Honest figures for the statistics view (docs/statistik.md): only metrics that are largely free
// from ancestor-tree geometry, survival bias and right-censoring. Pure functions, tested on
// invented families.

import { marriageAge, marriageOff, parentAge } from "../age";
import type { Data, Person } from "../data";

/** The middle of the values and the middle half around it: a median resists single typos or
 *  outliers far better than an arithmetic mean. */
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

// ------------------------------------------------------------------ 1. Age at marriage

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

// ------------------------------------------------------------------ 2. Parents' age at birth (generation gap)

export interface ParentAges {
  b: number;
  mothers: { ages: number[]; people: string[] };
  fathers: { ages: number[]; people: string[] };
}

/** Age of mothers and fathers at each child's birth, grouped by the child's birth year (50-year
 *  steps). Reflects the real generation gap without ancestor-survival distortion. */
export function parentAges(d: Pick<Data, "F" | "PI">, ids: Set<string>): ParentAges[] {
  const by: Record<number, ParentAges> = {};
  d.F.forEach((f) => {
    const mother = f.w != null ? d.PI[f.w] : undefined;
    const father = f.h != null ? d.PI[f.h] : undefined;
    for (const cid of f.ch) {
      const child = d.PI[cid];
      if (!child || child.by == null || child.bq === "none") continue;
      const b = bucket(child.by);
      if (mother && ids.has(mother.id)) {
        const a = parentAge(mother, child.by);
        if (a != null) {
          const o = (by[b] ??= { b, mothers: { ages: [], people: [] }, fathers: { ages: [], people: [] } });
          o.mothers.ages.push(a);
          o.mothers.people.push(mother.id);
        }
      }
      if (father && ids.has(father.id)) {
        const a = parentAge(father, child.by);
        if (a != null) {
          const o = (by[b] ??= { b, mothers: { ages: [], people: [] }, fathers: { ages: [], people: [] } });
          o.fathers.ages.push(a);
          o.fathers.people.push(father.id);
        }
      }
    }
  });
  return Object.values(by).sort((a, b) => a.b - b.b);
}

// ------------------------------------------------------------------ 3. Ancestor coverage & brick walls

export interface AncestorGen {
  /** Generation above the root (1 = parents, 2 = grandparents, ...). */
  gen: number;
  /** Theoretical slots: 2^gen. */
  possible: number;
  /** Filled slots (counting pedigree collapse / implex). */
  filled: number;
  /** Distinct people in this generation. */
  unique: number;
  /** Pedigree collapse slots in this generation (`filled - unique`). */
  implex: number;
  /** Distinct people in this generation who are missing at least one parent (brick walls). */
  brickWalls: string[];
  /** Distinct people in this generation. */
  people: string[];
}

export interface AncestorCoverage {
  gens: AncestorGen[];
  totalSlots: number;
  totalFilled: number;
  totalImplex: number;
  totalBrickWalls: number;
}

/** How many of the 2^g ancestor slots of `rootId` are filled per generation, where pedigree collapse
 *  (implex) occurs, and which ancestors have at least one unknown parent (brick walls). */
export function ancestorCoverage(d: Pick<Data, "PI" | "FI">, rootId: string | null | undefined, maxGen = 8): AncestorCoverage {
  if (!rootId || !d.PI[rootId]) return { gens: [], totalSlots: 0, totalFilled: 0, totalImplex: 0, totalBrickWalls: 0 };
  const gens: AncestorGen[] = [];
  let current: string[] = [rootId];
  let totalSlots = 0, totalFilled = 0, totalImplex = 0;
  const brickAll = new Set<string>();

  for (let g = 1; g <= maxGen; g++) {
    const next: string[] = [];
    for (const pid of current) {
      const famc = d.PI[pid]?.famc;
      const f = famc ? d.FI[famc] : undefined;
      if (f?.h && d.PI[f.h]) next.push(f.h);
      if (f?.w && d.PI[f.w]) next.push(f.w);
    }
    if (!next.length) break;
    const possible = 2 ** g;
    const uniqueSet = new Set(next);
    const people = [...uniqueSet];
    const brickWalls = people.filter((id) => {
      const f = d.PI[id]?.famc ? d.FI[d.PI[id].famc!] : undefined;
      return !f || !f.h || !d.PI[f.h] || !f.w || !d.PI[f.w];
    });
    brickWalls.forEach((id) => brickAll.add(id));
    const filled = next.length;
    const unique = people.length;
    const implex = filled - unique;
    gens.push({ gen: g, possible, filled, unique, implex, brickWalls, people });
    totalSlots += possible;
    totalFilled += filled;
    totalImplex += implex;
    current = next;
  }
  return { gens, totalSlots, totalFilled, totalImplex, totalBrickWalls: brickAll.size };
}

// ------------------------------------------------------------------ 4. Seasonality by month (1..12)

export interface Seasonality {
  /** Counts per month 1..12 (index 0 = January .. 11 = December). */
  births: number[];
  marriages: number[];
  deaths: number[];
  totals: { births: number; marriages: number; deaths: number };
}

/** Distribution of exact-month births, marriages and deaths across the twelve months of the year.
 *  Virtually immune to tree geometry and research depth. */
export function seasonality(d: Pick<Data, "F" | "PI">, ps: Person[], ids: Set<string>): Seasonality {
  const births = Array(12).fill(0) as number[];
  const marriages = Array(12).fill(0) as number[];
  const deaths = Array(12).fill(0) as number[];

  for (const p of ps) {
    const bm = p.bq === "exact" && p.bd && p.bd[0] >= 1 && p.bd[0] <= 12 ? p.bd[0] : null;
    if (bm != null) births[bm - 1]++;
    const dm = p.dq === "exact" && p.dd && p.dd[0] >= 1 && p.dd[0] <= 12 ? p.dd[0] : null;
    if (dm != null) deaths[dm - 1]++;
  }

  // Count each marriage at most once, reading the month from either partner's MARR event
  const seenFam = new Set<string>();
  for (const f of d.F) {
    if (seenFam.has(f.id)) continue;
    const partners = [f.h, f.w].filter((id): id is string => id != null && ids.has(id));
    if (!partners.length) continue;
    let month: number | null = null;
    for (const pid of partners) {
      const ev = d.PI[pid]?.ev.find((e) => e.t === "MARR" && (!e.f || e.f === f.id) && e.q === "exact" && e.d && e.d[0] >= 1 && e.d[0] <= 12);
      if (ev?.d) {
        month = ev.d[0];
        break;
      }
    }
    if (month != null) {
      seenFam.add(f.id);
      marriages[month - 1]++;
    }
  }

  return {
    births,
    marriages,
    deaths,
    totals: {
      births: births.reduce((a, b) => a + b, 0),
      marriages: marriages.reduce((a, b) => a + b, 0),
      deaths: deaths.reduce((a, b) => a + b, 0),
    },
  };
}

// ------------------------------------------------------------------ 5. Birth intervals between siblings

/** Interval classes in months: under 15, 15–23, 24–35, 36–59, and 60+ (5+ years: potential research gap). */
export const INTERVAL_BANDS: { id: string; label: string; min: number; max: number }[] = [
  { id: "lt15", label: "< 15 mo", min: 2, max: 14 },
  { id: "15-23", label: "15–23 mo", min: 15, max: 23 },
  { id: "24-35", label: "2–3 yr", min: 24, max: 35 },
  { id: "36-59", label: "3–5 yr", min: 36, max: 59 },
  { id: "60+", label: "5+ yr", min: 60, max: 300 },
];

export interface BirthIntervalBand {
  id: string;
  label: string;
  n: number;
  /** Parent (or older child) IDs involved in these gaps, so a click can inspect them. */
  people: string[];
}

export interface BirthIntervals {
  bands: BirthIntervalBand[];
  total: number;
  medianMonths: number | null;
  twinsSkipped: number;
}

/** Months between consecutive siblings in families of the selection. Twins (<= 1 month) and
 *  implausible spans (> 25 years) are skipped. Much less sensitive to missing children than raw
 *  family size, and large gaps (5+ years) often point to an unrecorded child. */
export function birthIntervals(d: Pick<Data, "F" | "PI">, ids: Set<string>): BirthIntervals {
  const bands: BirthIntervalBand[] = INTERVAL_BANDS.map((b) => ({ id: b.id, label: b.label, n: 0, people: [] }));
  const bandSets = INTERVAL_BANDS.map(() => new Set<string>());
  const months: number[] = [];
  let twinsSkipped = 0;

  for (const f of d.F) {
    const parentMatch = (f.h != null && ids.has(f.h)) || (f.w != null && ids.has(f.w));
    const dated = f.ch
      .map((id) => d.PI[id])
      .filter((p): p is Person => !!p && p.by != null && p.bq !== "none")
      .map((p) => ({
        p,
        // Month precision where both children have exact months; otherwise year * 12
        exactM: p.bq === "exact" && p.bd && p.bd[0] >= 1 && p.bd[0] <= 12 ? p.bd[0] : null,
      }))
      .sort((a, b) => a.p.by! - b.p.by! || (a.exactM ?? 6) - (b.exactM ?? 6));

    if (dated.length < 2) continue;
    if (!parentMatch && dated.filter((x) => ids.has(x.p.id)).length < 2) continue;

    for (let i = 1; i < dated.length; i++) {
      const prev = dated[i - 1], cur = dated[i];
      const diff =
        prev.exactM != null && cur.exactM != null
          ? (cur.p.by! - prev.p.by!) * 12 + (cur.exactM - prev.exactM)
          : (cur.p.by! - prev.p.by!) * 12;
      if (diff <= 1) {
        twinsSkipped++;
        continue;
      }
      if (diff > 300) continue;
      months.push(diff);
      const bi = INTERVAL_BANDS.findIndex((b) => diff >= b.min && diff <= b.max);
      if (bi >= 0) {
        bands[bi].n++;
        const ref = f.w ?? f.h ?? cur.p.id;
        bandSets[bi].add(ref);
      }
    }
  }
  bands.forEach((b, i) => (b.people = [...bandSets[i]]));
  return {
    bands,
    total: months.length,
    medianMonths: months.length ? Math.round(spread(months)!.mid) : null,
    twinsSkipped,
  };
}
