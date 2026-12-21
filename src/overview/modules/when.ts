// When: births per decade (deaths are left out: a line of deaths reads like a death rate, which a
// family file cannot give, docs/statistik.md section 4). The sentence names the decade with the most births, and says
// when the early part of the span holds next to nobody.

import { completeness, type Complete } from "../../stats/complete";
import type { Build, Sentence } from "../model";
import { bornIn, counted, year } from "../model";
import { timeWindow } from "../../data";

export interface WhenPic {
  decades: { d: number; births: number }[];
  peak: number | null;
  /** How well each time is on record; the profile draws it below the births. */
  complete: Complete;
}

export const when: Build<WhenPic> = (d, s, c) => {
  const complete = completeness(d, s.people, c.thisYear);
  const births = s.people.map(bornIn).filter((y): y is number => y != null).sort((a, b) => a - b);
  const undated = s.people.length - births.length;
  // One mistyped year (185 for 1850) must not stretch the picture over a thousand years
  const first = births[Math.floor(births.length * 0.005)];
  const count: Record<number, { births: number }> = {};
  const at = (y: number) => (count[Math.floor(y / 10) * 10] ??= { births: 0 });
  let outside = 0;
  births.forEach((y) => (y < Math.floor(first / 10) * 10 || y > c.thisYear ? outside++ : at(y).births++));

  const keys = Object.keys(count).map(Number).sort((a, b) => a - b);
  const decades: WhenPic["decades"] = [];
  if (births.length) for (let d = Math.floor(first / 10) * 10; d <= keys[keys.length - 1]; d += 10) decades.push({ d, ...(count[d] ?? { births: 0 }) });
  // The first of several decades with the same number: the earlier one is the more telling
  const peak = decades.reduce<WhenPic["decades"][number] | null>((a, x) => (!a || x.births > a.births ? x : a), null);
  const lived = (d: number) => ({ view: "stats" as const, sel: { range: [d, d + 9] as [number, number] } });

  const basis: Sentence[] = [{ key: "{births} with a year.", values: { births: counted(births.length - outside, "birth") } }];
  if (undated) basis.push({ key: "{people} without a date of birth not counted.", values: { people: counted(undated, "person", "people", { view: "people", sel: { quality: "nobirth" } }) } });
  if (outside) basis.push({ key: "{births} outside the years shown.", values: { births: counted(outside, "birth") } });
  // The time window of the project (T111): who lies before it is in no figure, and the profile says so
  const w = c.demo ? null : timeWindow();
  const hidden: Sentence | null = w && w.hidden ? { key: "Hidden, born before {year}: {people}.", values: { people: counted(w.hidden, "person", "people", { window: true }), year: year(w.from) } } : null;

  if (!peak || !peak.births) return { id: "when", head: { key: "No birth with a year" }, say: hidden ? [hidden] : [], basis, pic: { decades: [], peak: null, complete } };

  const say: Sentence[] = [{ key: "Most recorded births fall in the {decade}s ({births}).", values: { decade: year(peak.d, lived(peak.d)), births: counted(peak.births, "birth", "births", lived(peak.d)) } }];
  // The early tenth of the span with under 3 % of the people: the file thins out there
  const span = decades[decades.length - 1].d + 10 - decades[0].d;
  const cut = decades[0].d + Math.max(10, Math.ceil(span / 100) * 10);
  const early = decades.filter((x) => x.d < cut).reduce((n, x) => n + x.births, 0);
  if (span >= 100 && early / (births.length - outside) < 0.03)
    say.push({ key: "Before {year} the file knows only {people}.", values: { year: year(cut), people: counted(early, "person", "people", { view: "people", sel: { born: [decades[0].d, cut - 1] } }) } });
  if (hidden) say.push(hidden);

  // Honest headline: time span covered and how completely dates of birth are recorded (instead of
  // claiming the ancestor-tree bell peak as a demographic finding)
  const birthShare = s.people.length ? Math.round(((s.people.length - undated) / s.people.length) * 100) : 0;
  const fromY = decades[0].d;
  const toY = Math.min(c.thisYear, decades[decades.length - 1].d + 9);
  return {
    id: "when",
    head: { key: "Records {from}–{to}: {q} % with birth date", values: { from: year(fromY), to: year(toY), q: birthShare } },
    say,
    basis,
    pic: { decades, peak: peak.d, complete },
  };
};
