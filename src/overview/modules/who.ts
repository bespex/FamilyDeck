// Who: how many people and families, which surnames, which occupations.

import { tally } from "../../demo/select";
import type { Build, Sentence } from "../model";
import { counted } from "../model";

export interface WhoPic {
  people: number;
  living: number;
  families: number;
  /** Surnames at birth and occupations, most frequent first. */
  surnames: [string, number][];
  occupations: [string, number][];
}

export const who: Build<WhoPic> = (_d, s) => {
  const ps = s.people;
  const surnames = tally(ps, (p) => p.sur);
  const occupations = tally(ps, (p) => p.occ);
  const named = surnames.reduce((n, x) => n + x[1], 0);
  const pic: WhoPic = { people: ps.length, living: ps.filter((p) => p.living).length, families: s.families.length, surnames: surnames.slice(0, 12), occupations: occupations.slice(0, 8) };

  const basis: Sentence[] = [{ key: "{people}, {families}.", values: { people: counted(ps.length, "person", "people"), families: counted(s.families.length, "family", "families") } }];
  if (ps.length - named) basis.push({ key: "{people} without a surname.", values: { people: counted(ps.length - named, "person", "people") } });
  basis.push({ key: "The surname is the first the file gives a person: as a rule the name at birth." });

  const top = surnames[0];
  if (!top) return { id: "who", head: { key: "The file names no surnames" }, say: [], basis, pic };
  const say: Sentence[] = [{ key: "{share} % bear it at birth.", values: { share: Math.round((top[1] / ps.length) * 100) } }];
  const job = occupations[0];
  if (job) say.push({ key: "Most frequent occupation: {occ} ({n}).", values: { occ: { v: job[0], to: { view: "people", sel: { occ: job[0] } } }, n: job[1] } });
  return { id: "who", head: { key: "Most frequent name: {name}", values: { name: { v: top[0], to: { view: "people", sel: { surname: top[0] } } } } }, say, basis, pic };
};
