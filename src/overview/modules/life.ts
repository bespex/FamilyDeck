// How they lived: life span and child mortality by year of birth, in steps of 50 years. A step whose
// people may still be alive is drawn but not used for a sentence: of them, the file knows those who
// died young, and their span says nothing yet (P6).

import { age } from "../../demo/select";
import type { Build, Sentence } from "../model";
import { bornIn, MIN_GROUP, SAME, year } from "../model";

export const STEP = 50;

export interface LifeStep {
  /** First year of the step. */
  b: number;
  /** Average life span of those who reached five, and how many that are. */
  life: number | null;
  lifeN: number;
  /** Share who died before five, among those whose end is known. */
  infant: number | null;
  infantN: number;
  /** People born in it may still live. */
  open: boolean;
}
export interface LifePic {
  steps: LifeStep[];
}

export const life: Build<LifePic> = (_d, s, c) => {
  const by: Record<number, { ages: number[]; fates: number; died: number }> = {};
  s.people.forEach((p) => {
    const y = bornIn(p);
    if (y == null) return;
    const o = (by[Math.floor(y / STEP) * STEP] ??= { ages: [], fates: 0, died: 0 });
    const a = age(p);
    if (a != null && a >= 5) o.ages.push(a);
    // Whose end is known: died at a known age, or alive
    if (p.dy != null || p.living) {
      o.fates++;
      if (p.dy != null && p.dy - y < 5) o.died++;
    }
  });
  const steps: LifeStep[] = Object.keys(by).map(Number).sort((a, b) => a - b).map((b) => {
    const o = by[b];
    return { b, life: o.ages.length ? o.ages.reduce((x, y) => x + y, 0) / o.ages.length : null, lifeN: o.ages.length, infant: o.fates ? o.died / o.fates : null, infantN: o.fates, open: b + STEP > c.thisYear - 100 };
  });
  const born = (b: number) => ({ view: "stats" as const, sel: { born: [b, b + STEP - 1] as [number, number] } });
  const basis: Sentence[] = [
    { key: "By year of birth, in steps of {n} years. Life span only of those who reached the age of five." , values: { n: STEP } },
    { key: "A sentence needs {n} people in a step; steps whose people may still live are drawn pale and not used." , values: { n: MIN_GROUP } },
  ];

  // Life span: the first against the last step that says enough
  const firm = steps.filter((x) => !x.open && x.lifeN >= MIN_GROUP);
  const ages = steps.filter((x) => !x.open).flatMap((x) => (x.life == null ? [] : [[x.life, x.lifeN] as const]));
  const known = ages.reduce((n, x) => n + x[1], 0);
  let head: Sentence;
  if (firm.length >= 2) {
    const [a, b] = [firm[0], firm[firm.length - 1]];
    const [va, vb] = [Math.round(a.life!), Math.round(b.life!)];
    const change = (b.life! - a.life!) / a.life!;
    const values = { a: { v: va, to: born(a.b) }, b: { v: vb, to: born(b.b) } };
    head = change > SAME ? { key: "Life span rose from {a} to {b} years", values } : change < -SAME ? { key: "Life span fell from {a} to {b} years", values } : { key: "Life span stayed the same: {a} years", values: { a: values.a } };
  } else if (known >= MIN_GROUP) head = { key: "Life span Ø {v} years", values: { v: Math.round(ages.reduce((n, x) => n + x[0] * x[1], 0) / known) } };
  else head = { key: "Too few dates for a life span" };

  // Child mortality: before and after the largest jump between two steps
  const say: Sentence[] = [];
  const kids = steps.filter((x) => x.infantN >= MIN_GROUP);
  let cut = -1;
  for (let i = 1; i < kids.length; i++) if (cut < 0 || Math.abs(kids[i].infant! - kids[i - 1].infant!) > Math.abs(kids[cut].infant! - kids[cut - 1].infant!)) cut = i;
  if (cut > 0) {
    const share = (part: LifeStep[]) => Math.round((part.reduce((n, x) => n + x.infant! * x.infantN, 0) / part.reduce((n, x) => n + x.infantN, 0)) * 100);
    const [c0, c1] = [share(kids.slice(0, cut)), share(kids.slice(cut))];
    // A point or two between before and after is no change worth a sentence
    if (Math.abs(c0 - c1) >= SAME * 100) say.push({ key: "Child mortality: {c0} % before {year}, {c1} % after.", values: { c0, year: year(kids[cut].b, born(kids[cut].b)), c1 } });
  }
  return { id: "life", head, say, basis, pic: { steps } };
};
