// How they lived: life span and child mortality by year of birth, in steps of 50 years. A step whose
// people may still be alive is drawn but not used for a sentence: of them, the file knows those who
// died young, and their span says nothing yet (P6).
//
// Beside it the ages at death, as recorded: no rate is claimed. Child mortality as a share needs
// complete families, and genealogies seldom record the children who died young (two or three children
// per family where five to seven were born). So it is only said in a sentence, where a step's
// families look complete; few children per family mean missing ones.

import type { Data } from "../../data";
import { age, MAX_AGE, tooLong } from "../../age";
import { TOO_LONG } from "../../review";
import type { Selected } from "../../select";
import type { Build, Sentence } from "../model";
import { bornIn, counted, MIN_GROUP, SAME, year } from "../model";

export const STEP = 50;
/** Before 1900 families had five to seven children; below four per family, children are missing. */
export const FULL_FAMILY = 4;
/** Families a step needs to judge by their average whether children are missing. */
export const MIN_FAMILIES = 10;

export interface LifeStep {
  /** First year of the step. */
  b: number;
  /** Average life span of those who reached five, and how many that are. */
  life: number | null;
  lifeN: number;
  /** Share who died before five, among those whose end is known. */
  infant: number | null;
  infantN: number;
  /** Died before five, reached five (or live past it), end unknown. */
  young: number;
  grown: number;
  unknown: number;
  /** Average children of the families whose first known child was born in the step, and how many. */
  kids: number | null;
  kidsN: number;
  /** The families of the step look complete enough to name a share of child mortality. */
  full: boolean;
  /** People born in it may still live. */
  open: boolean;
}
/** One bar of the ages at death: from `lo` to `hi` years, inclusive; `by` counts per century of
 *  birth, in the order of `DeathAges.centuries`. */
export interface DeathAge {
  lo: number;
  hi: number;
  n: number;
  by: number[];
}
export interface DeathAges {
  bars: DeathAge[];
  /** The centuries of birth that occur, oldest first (1700 for 1700–1799). */
  centuries: number[];
}
export interface LifePic {
  steps: LifeStep[];
  /** How old the people were at their death, as far as the file dates both ends. */
  deaths: DeathAges;
}

/** Steps of the ages at death: the first five years apart, as there the deaths of children lie. */
const DEATH_AGES: [number, number][] = [[0, 4], [5, 9], ...[1, 2, 3, 4, 5, 6, 7, 8].map((d): [number, number] => [d * 10, d * 10 + 9]), [90, MAX_AGE]];

/** The ages at death of a selection, split by the century of birth; also read by the statistics view. */
export function deathAges(s: Selected): DeathAges {
  const dated = s.people.flatMap((p) => {
    const a = age(p);
    return a == null ? [] : [{ a, c: Math.floor(p.by! / 100) * 100 }];
  });
  const centuries = [...new Set(dated.map((x) => x.c))].sort((a, b) => a - b);
  const bars = DEATH_AGES.map(([lo, hi]) => ({ lo, hi, n: 0, by: centuries.map(() => 0) }));
  dated.forEach(({ a, c }) => {
    const bar = bars.find((x) => a >= x.lo && a <= x.hi);
    if (!bar) return;
    bar.n++;
    bar.by[centuries.indexOf(c)]++;
  });
  return { bars, centuries };
}

/** A colour per century: the older the paler, all from the colour of death. */
export const centuryColor = (i: number, of: number) => `color-mix(in srgb, var(--death) ${Math.round(of > 1 ? 30 + (70 * i) / (of - 1) : 100)}%, var(--sx-field))`;

/** The steps, also read by the statistics view. */
export function lifeSteps(d: Data, s: Selected, thisYear: number): LifeStep[] {
  type Acc = { ages: number[]; fates: number; died: number; unknown: number; kids: number[] };
  const by: Record<number, Acc> = {};
  const at = (y: number) => (by[Math.floor(y / STEP) * STEP] ??= { ages: [], fates: 0, died: 0, unknown: 0, kids: [] });
  s.people.forEach((p) => {
    const y = bornIn(p);
    if (y == null) return;
    const o = at(y);
    const a = age(p);
    if (a != null && a >= 5) o.ages.push(a);
    // Whose end is known: died at a known age, or alive
    if (a != null || p.living) {
      o.fates++;
      if (a != null && a < 5) o.died++;
    } else o.unknown++;
  });
  // A family belongs to the step of its first known child
  s.families.forEach((f) => {
    const ys = f.ch.map((id) => d.PI[id]).flatMap((p) => (p ? [bornIn(p)] : [])).filter((y): y is number => y != null);
    if (ys.length) at(Math.min(...ys)).kids.push(f.ch.length);
  });
  return Object.keys(by).map(Number).sort((a, b) => a - b).map((b) => {
    const o = by[b];
    const kids = o.kids.length ? o.kids.reduce((x, y) => x + y, 0) / o.kids.length : null;
    return {
      b,
      life: o.ages.length ? o.ages.reduce((x, y) => x + y, 0) / o.ages.length : null,
      lifeN: o.ages.length,
      infant: o.fates ? o.died / o.fates : null,
      infantN: o.fates,
      young: o.died,
      grown: o.fates - o.died,
      unknown: o.unknown,
      kids,
      kidsN: o.kids.length,
      // Since about 1900 families are small by choice, so few children no longer mean missing ones
      full: o.fates >= MIN_GROUP && o.kids.length >= MIN_FAMILIES && (b >= 1900 || (kids ?? 0) >= FULL_FAMILY),
      open: b + STEP > thisYear - 100,
    };
  });
}

export const life: Build<LifePic> = (d, s, c) => {
  const steps = lifeSteps(d, s, c.thisYear);
  const born = (b: number) => ({ view: "stats" as const, sel: { born: [b, b + STEP - 1] as [number, number] } });
  // Short: the figure explains itself, the basis only names what is counted
  const basis: Sentence[] = [
    { key: "Life span by year of birth, in steps of {n} years, of those who reached five; pale: too few people, or some may still live.", values: { n: STEP } },
    { key: "Age at death: everyone whose years of birth and death are known." },
  ];
  const long = tooLong(s.people);
  if (long) basis.push({ key: "{people} over {n} years by their dates not counted.", values: { people: counted(long, "person", "people", { review: TOO_LONG }), n: MAX_AGE } });

  // Life span: the first against the last step that says enough
  const firm = steps.filter((x) => !x.open && x.lifeN >= MIN_GROUP);
  const ages = steps.filter((x) => !x.open).flatMap((x) => (x.life == null ? [] : [[x.life, x.lifeN] as const]));
  const known = ages.reduce((n, x) => n + x[1], 0);
  let head: Sentence;
  if (firm.length >= 2) {
    const [a, b] = [firm[0], firm[firm.length - 1]];
    const [va, vb] = [Math.round(a.life!), Math.round(b.life!)];
    const change = (b.life! - a.life!) / a.life!;
    // The sentence names what it measures and which births it covers: without, "stayed the same"
    // reads as life expectancy and as reaching up to today, and both are wrong.
    const range = { from: year(a.b), to: year(b.b + STEP - 1) };
    const values = { a: { v: va, to: born(a.b) }, b: { v: vb, to: born(b.b) }, ...range };
    head = change > SAME
      ? { key: "Life span from five rose from {a} to {b} years (born {from}–{to})", values }
      : change < -SAME
        ? { key: "Life span from five fell from {a} to {b} years (born {from}–{to})", values }
        : { key: "Life span from five stayed the same: {a} years (born {from}–{to})", values: { a: values.a, ...range } };
  } else if (known >= MIN_GROUP) head = { key: "Life span Ø {v} years", values: { v: Math.round(ages.reduce((n, x) => n + x[0] * x[1], 0) / known) } };
  else head = { key: "Too few dates for a life span" };

  // Child mortality: before and after the largest jump between two steps
  const say: Sentence[] = [];
  // Only steps whose families look complete: elsewhere the share is too low (docs/statistik.md)
  const kids = steps.filter((x) => x.full);
  let cut = -1;
  for (let i = 1; i < kids.length; i++) if (cut < 0 || Math.abs(kids[i].infant! - kids[i - 1].infant!) > Math.abs(kids[cut].infant! - kids[cut - 1].infant!)) cut = i;
  if (cut > 0) {
    const share = (part: LifeStep[]) => Math.round((part.reduce((n, x) => n + x.infant! * x.infantN, 0) / part.reduce((n, x) => n + x.infantN, 0)) * 100);
    const [c0, c1] = [share(kids.slice(0, cut)), share(kids.slice(cut))];
    // A point or two between before and after is no change worth a sentence
    if (Math.abs(c0 - c1) >= SAME * 100) say.push({ key: "Child mortality: {c0} % before {year}, {c1} % after.", values: { c0, year: year(kids[cut].b, born(kids[cut].b)), c1 } });
  }
  return { id: "life", head, say, basis, pic: { steps, deaths: deathAges(s) } };
};
