// The age a person reached, in one place: what the dates say, and up to where FamilyDeck believes it.

import type { Person } from "./data";

/** Nobody is taken to have lived longer (T94, D45): beyond it one of the dates is wrong or two
 *  people are mixed up. "Prüfen" names such lives, every figure leaves them out. */
export const MAX_AGE = 120;

type Dates = Pick<Person, "by" | "dy" | "bq" | "dq">;

/** Years between birth and death as the dates have it, however absurd. */
export const yearsLived = (p: Dates) => (p.by != null && p.dy != null && p.bq !== "none" && p.dq !== "none" ? p.dy - p.by : null);

/** The age reached, where it can be true: not negative and not over the limit. */
export const age = (p: Dates) => {
  const a = yearsLived(p);
  return a != null && a >= 0 && a <= MAX_AGE ? a : null;
};

/** How many lives the figures leave out for being too long. */
export const tooLong = (ps: Dates[]) => ps.filter((p) => (yearsLived(p) ?? 0) > MAX_AGE).length;

// ---------------------------------------------------------------- ages at a marriage and a birth
// Hard limits cannot be true: such cases count in no figure, "Prüfen" names them. Between the hard
// and the soft limit it is unusual but possible: it counts, and "Prüfen" mentions it (D49).

/** Married younger than this cannot be true; younger than `MARRY_SOFT` is unusual. */
export const MARRY_HARD = 12;
export const MARRY_SOFT = 15;

/** Ages of a parent at a child's birth: outside `hard` impossible, outside `soft` unusual. */
export const PARENT: Record<"mother" | "father", { hard: [number, number]; soft: [number, number] }> = {
  mother: { hard: [13, 55], soft: [15, 46] },
  father: { hard: [13, 75], soft: [13, 60] },
};

type Born = Pick<Person, "by" | "bq">;
const bornIn = (p: Born | undefined | null) => (p?.by != null && p.bq !== "none" ? p.by : null);

/** Age at a marriage in `year` as the dates have it, however absurd. */
export const yearsAtMarriage = (p: Born | undefined | null, year: number | null | undefined) => {
  const b = bornIn(p);
  return b != null && year != null ? year - b : null;
};

/** Age at a marriage, where it can be true. */
export const marriageAge = (p: Born | undefined | null, year: number | null | undefined) => {
  const a = yearsAtMarriage(p, year);
  return a != null && a >= MARRY_HARD && a <= MAX_AGE ? a : null;
};

/** The marriage of `p` in `year` cannot be true by the dates (married as a child, or before birth). */
export const marriageOff = (p: Born | undefined | null, year: number | null | undefined) => {
  const a = yearsAtMarriage(p, year);
  return a != null && (a < MARRY_HARD || a > MAX_AGE);
};

/** Which limits hold for a parent: a woman's as a mother; without a sex, the wider ones of both. */
const limits = (parent: Pick<Person, "sex">) =>
  parent.sex === "F" ? PARENT.mother : parent.sex === "M" ? PARENT.father : { hard: [PARENT.father.hard[0], PARENT.father.hard[1]] as [number, number], soft: PARENT.mother.soft };

/** A parent's age at a child's birth, where it can be true. */
export const parentAge = (parent: Born & Pick<Person, "sex">, childBorn: number | null | undefined) => {
  const b = bornIn(parent);
  if (b == null || childBorn == null) return null;
  const a = childBorn - b, [lo, hi] = limits(parent).hard;
  return a >= lo && a <= hi ? a : null;
};

/** How a parent's age at a birth looks: "hard" cannot be true, "soft" is unusual, null is fine. */
export const parentAgeIs = (a: number, role: "mother" | "father"): "hard" | "soft" | null => {
  const { hard, soft } = PARENT[role];
  return a < hard[0] || a > hard[1] ? "hard" : a < soft[0] || a > soft[1] ? "soft" : null;
};

// ---------------------------------------------------------------------------- names that are none

/** Words a file writes where it knows no name: "Unknown", "NN", "Mrs.", "Living", "Infant" … */
const PLACEHOLDER = /^\s*(unknown|unbekannt|unbek\.?|n\.?\s?n\.?|\?+|_+|-+|\.\.\.|mrs\.?|mr\.?|miss|living|lebend|private|privat|fnu|lnu|unk|anonym\w*|infant|baby|son|daughter|sohn|tochter|child|stillborn|totgeburt)\s*$/i;

/** A name part that only stands in for a missing one. */
export const placeholder = (s: string | null | undefined) => !!s && PLACEHOLDER.test(s);
