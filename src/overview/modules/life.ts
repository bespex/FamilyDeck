// How they lived: age at marriage and parents' age at birth (generation gap), in steps of 50 years.
// Both figures are largely free from ancestor-survival bias and right-censoring, unlike life span
// or children per family (docs/statistik.md).

import type { Data } from "../../data";
import { marriageAge, parentAge } from "../../age";
import type { Selected } from "../../select";
import { spread } from "../../stats/model";
import type { Build, Sentence } from "../model";
import { bornIn, MIN_GROUP, SAME, year } from "../model";

export const STEP = 50;

export interface LifeStep {
  /** First year of the step. */
  b: number;
  /** Median age at marriage (both partners) and how many cases. */
  marriage: number | null;
  marriageN: number;
  /** Median age of parents at a child's birth and how many cases. */
  parent: number | null;
  parentN: number;
}

export interface LifePic {
  steps: LifeStep[];
}

export function lifeSteps(d: Data, s: Selected): LifeStep[] {
  const by: Record<number, { marr: number[]; par: number[] }> = {};
  const at = (y: number) => (by[Math.floor(y / STEP) * STEP] ??= { marr: [], par: [] });
  s.families.forEach((f) => {
    const mine = [f.h, f.w].filter((id): id is string => id != null && s.ids.has(id));
    if (!mine.length) return;
    if (f.y != null) {
      const o = at(f.y);
      for (const id of mine) {
        const a = marriageAge(d.PI[id], f.y);
        if (a != null) o.marr.push(a);
      }
    }
    for (const cid of f.ch) {
      const cy = d.PI[cid] ? bornIn(d.PI[cid]) : null;
      if (cy == null) continue;
      const o = at(cy);
      for (const id of mine) {
        const p = d.PI[id];
        const a = p ? parentAge(p, cy) : null;
        if (a != null) o.par.push(a);
      }
    }
  });
  return Object.keys(by)
    .map(Number)
    .sort((a, b) => a - b)
    .map((b) => {
      const o = by[b];
      return {
        b,
        marriage: o.marr.length ? spread(o.marr)!.mid : null,
        marriageN: o.marr.length,
        parent: o.par.length ? spread(o.par)!.mid : null,
        parentN: o.par.length,
      };
    });
}

export const life: Build<LifePic> = (d, s) => {
  const steps = lifeSteps(d, s);
  const range = (b: number) => ({ view: "stats" as const, sel: { range: [b, b + STEP - 1] as [number, number] } });
  const basis: Sentence[] = [
    { key: "Median age at marriage and parents' age at birth in steps of {n} years; pale: fewer than {min} cases.", values: { n: STEP, min: MIN_GROUP } },
  ];

  // Primary headline: age at marriage across firm steps
  const firmM = steps.filter((x) => x.marriageN >= MIN_GROUP && x.marriage != null);
  const allM = steps.reduce((n, x) => n + x.marriageN, 0);
  let head: Sentence;
  if (firmM.length >= 2) {
    const [a, b] = [firmM[0], firmM[firmM.length - 1]];
    const [va, vb] = [Math.round(a.marriage!), Math.round(b.marriage!)];
    const change = (b.marriage! - a.marriage!) / a.marriage!;
    const span = { from: year(a.b), to: year(b.b + STEP - 1) };
    const values = { a: { v: va, to: range(a.b) }, b: { v: vb, to: range(b.b) }, ...span };
    head =
      change > SAME
        ? { key: "Age at marriage rose from {a} to {b} years ({from}–{to})", values }
        : change < -SAME
          ? { key: "Age at marriage fell from {a} to {b} years ({from}–{to})", values }
          : { key: "Age at marriage stayed around {a} years ({from}–{to})", values: { a: values.a, ...span } };
  } else if (allM >= MIN_GROUP) {
    const avg = steps.reduce((sum, x) => sum + (x.marriage ?? 0) * x.marriageN, 0) / allM;
    head = { key: "Age at marriage: median {v} years", values: { v: Math.round(avg) } };
  } else {
    head = { key: "Too few dates for age at marriage" };
  }

  // Supporting sentence: parents' age at birth (generation gap)
  const say: Sentence[] = [];
  const firmP = steps.filter((x) => x.parentN >= MIN_GROUP && x.parent != null);
  if (firmP.length >= 1) {
    const totalP = firmP.reduce((n, x) => n + x.parentN, 0);
    const midP = Math.round(firmP.reduce((sum, x) => sum + x.parent! * x.parentN, 0) / totalP);
    say.push({ key: "Generation gap (parents' age at birth): around {v} years.", values: { v: midP } });
  }
  return { id: "life", head, say, basis, pic: { steps } };
};
