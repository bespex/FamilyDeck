// How well each time is on record (docs/statistik.md section 4): of the people of a decade, how many
// have a date of birth, a date of death, both parents, a source. It says where research thins out,
// and why other figures do there. Pure; the criteria ask the same questions (src/criteria/list.ts),
// so a click finds exactly the people counted here as missing.

import type { Data, Person } from "../data";
import type { CritCond } from "../store";

/** The first year the file knows of a person: the birth, else whatever is dated first. Without it
 *  those who lack a date of birth would belong to no decade, and every decade would look complete. */
export function firstYear(p: Person): number | null {
  if (p.by != null && p.bq !== "none") return p.by;
  let y: number | null = null;
  for (const e of p.ev) if (e.y != null && (y == null || e.y < y)) y = e.y;
  return y;
}
export const lacksBirth = (p: Person) => p.by == null || p.bq === "none";
/** Who may still live lacks nothing. */
export const lacksDeath = (p: Person, thisYear: number) => p.dy == null && !p.living && (p.by == null || p.by < thisYear - 100);
export function lacksParent(p: Person, d: Pick<Data, "FI" | "PI">): boolean {
  const f = p.famc ? d.FI[p.famc] : undefined;
  return !(f?.h && d.PI[f.h] && f.w && d.PI[f.w]);
}
export const lacksSource = (p: Person) => p.cites === 0;

export type Mark = "birth" | "death" | "parents" | "source";
export const MARKS: { id: Mark; name: string; crit: string }[] = [
  { id: "birth", name: "Date of birth", crit: "no-birth" },
  { id: "death", name: "Date of death", crit: "no-death" },
  { id: "parents", name: "Both parents", crit: "no-parent" },
  { id: "source", name: "Source", crit: "no-citation" },
];

/** Of how many the mark can be asked, and how many lack it. */
export interface Share {
  of: number;
  lack: number;
}
export interface Complete {
  /** Years per step: ten, or more where the file spans many centuries. */
  step: number;
  /** Every step from the first to the last, also those nobody falls into. */
  steps: { from: number; marks: Record<Mark, Share> }[];
  all: Record<Mark, Share>;
  /** People without any year, or with one in the future: they belong to no step. */
  outside: number;
}

/** At most this many steps, so each stays wide enough to see and to hit. */
const MAX_STEPS = 48;

export function completeness(d: Pick<Data, "FI" | "PI">, ps: Person[], thisYear: number): Complete {
  const none = (): Record<Mark, Share> => ({ birth: { of: 0, lack: 0 }, death: { of: 0, lack: 0 }, parents: { of: 0, lack: 0 }, source: { of: 0, lack: 0 } });
  const all = none();
  const dated = ps.flatMap((p) => {
    const y = firstYear(p);
    return y == null || y > thisYear ? [] : [[p, y] as const];
  });
  const outside = ps.length - dated.length;
  if (!dated.length) return { step: 10, steps: [], all, outside };
  const lo = dated.reduce((m, x) => Math.min(m, x[1]), Infinity), hi = dated.reduce((m, x) => Math.max(m, x[1]), -Infinity);
  const at = (y: number, step: number) => Math.floor(y / step) * step;
  const step = [10, 20, 50, 100].find((s) => (at(hi, s) - at(lo, s)) / s < MAX_STEPS) ?? 200;
  const steps: Complete["steps"] = [];
  for (let y = at(lo, step); y <= hi; y += step) steps.push({ from: y, marks: none() });
  for (const [p, y] of dated) {
    const here = steps[(at(y, step) - steps[0].from) / step].marks;
    const count = (m: Mark, lack: boolean) => [here[m], all[m]].forEach((s) => (s.of++, lack && s.lack++));
    count("birth", lacksBirth(p));
    // A death is missing or there; of those who may still live it cannot be asked
    if (p.dy != null || lacksDeath(p, thisYear)) count("death", p.dy == null);
    count("parents", lacksParent(p, d));
    if (p.cites != null) count("source", lacksSource(p));
  }
  return { step, steps, all, outside };
}

/** The people of a step who lack the mark, as conditions of the selection. */
export function lacking(mark: Mark, from?: number, step = 10): Record<string, CritCond> {
  const crit = MARKS.find((m) => m.id === mark)!.crit;
  return { [crit]: { v: true }, ...(from == null ? {} : { "first-year": { v: [from, from + step - 1] } }) };
}
