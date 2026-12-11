// The head of the profile: one sentence about the whole, the regions one after the other, and the
// counts every chapter starts from.

import type { Data } from "../../data";
import type { Selected } from "../../demo/select";
import type { Context, Sentence } from "../model";
import { bornIn, counted, year } from "../model";
import { GENERATION, regionSequence } from "../regions";

export interface Hero {
  intro: Sentence[];
  people: number;
  families: number;
  places: number;
  regions: number;
  /** First and last year the people lived in, or `null` where no birth has a year. */
  years: [number, number] | null;
}

export function hero(d: Data, s: Selected, c: Context): Hero {
  const ps = s.people;
  const places = new Set<string>();
  const regions = new Set<string>();
  ps.forEach((p) => {
    p.places.forEach((x) => places.add(x));
    p.regions.forEach((x) => regions.add(x));
  });
  const births = ps.map(bornIn).filter((y): y is number => y != null).sort((a, b) => a - b);
  // As in the picture of births: one mistyped year must not add centuries
  const y0 = births[Math.floor(births.length * 0.005)];
  const living = ps.some((p) => p.living);
  const y1 = living ? c.thisYear : Math.min(c.thisYear, ps.reduce((a, p) => Math.max(a, p.dy ?? bornIn(p) ?? -Infinity), -Infinity));
  const out: Hero = { intro: [], people: ps.length, families: s.families.length, places: places.size, regions: regions.size, years: births.length ? [y0, y1] : null };

  const people = counted(ps.length, "person", "people", { view: "people" });
  if (!births.length) out.intro.push({ key: "{people}, none with a year of birth.", values: { people } });
  else {
    const generations = counted(Math.max(1, Math.round((y1 - y0) / GENERATION)), "generation");
    out.intro.push(living ? { key: "{people} in {generations}, {y0} until today.", values: { people, generations, y0: year(y0) } } : { key: "{people} in {generations}, {y0} to {y1}.", values: { people, generations, y0: year(y0), y1: year(y1) } });
  }
  const path = regionSequence(ps, d).map((e) => e.region);
  if (path.length >= 2) out.intro.push({ key: "Homes one after the other: {path}.", values: { path: path.join(" → ") } });
  return out;
}
