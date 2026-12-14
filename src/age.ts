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
