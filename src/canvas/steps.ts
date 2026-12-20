// The steps a figure is coloured in (docs/leinwand-kriterien.md section 6), for the people's
// criteria and the facts about the places alike. Pure but for the words of the labels.

import { t } from "../i18n";

/** How many even steps a figure without fixed steps gets, about. */
const STEPS = 5;

export interface Step {
  /** Lowest and highest value of the step; the ends of open steps are those of the values. */
  from: number;
  to: number;
  label: string;
}
/** Even widths that read as numbers: 1, 2, 5, 10, 20, 25, 50, 100 … */
const NICE = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000];

/** The steps a figure is coloured in. With `breaks` (the lower bounds of every step but the first)
 *  they are fixed and cover every sensible value, whatever the data hold: an age at marriage starts
 *  "under 18", not at whatever the smallest value is. Without, even steps of a round width that
 *  start at a round number, so a single outlier cannot make them odd. */
export function numSteps(lo: number, hi: number, breaks?: number[]): Step[] {
  if (breaks?.length) {
    const first = breaks[0], out: Step[] = [{ from: Math.min(lo, first - 1), to: first - 1, label: first === 1 && lo >= 0 ? "0" : t("under {n}", { n: first }) }];
    breaks.forEach((b, k) => {
      const last = k === breaks.length - 1, to = last ? Math.max(hi, b) : breaks[k + 1] - 1;
      out.push({ from: b, to, label: last ? t("{n} and more", { n: b }) : b === to ? `${b}` : `${b}–${to}` });
    });
    return out;
  }
  const width = NICE.find((w) => w * STEPS >= hi - lo + 1) ?? Math.ceil((hi - lo + 1) / STEPS);
  const out: Step[] = [];
  for (let a = Math.floor(lo / width) * width; a <= hi; a += width) out.push({ from: a, to: a + width - 1, label: width === 1 ? `${a}` : `${a}–${a + width - 1}` });
  return out;
}
/** The step a value falls in: the last whose lower bound it reaches. */
export function stepOf(steps: Step[], v: number): number {
  let k = 0;
  while (k + 1 < steps.length && v >= steps[k + 1].from) k++;
  return k;
}
