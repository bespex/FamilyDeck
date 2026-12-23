// Invented findings with a known cause (T145), one slip each in an otherwise sound family: what an
// explanation has to name. `right` says which sorts of cause hit it, `year` the value that was there
// before the slip, where the slip is one FamilyDeck can work out. No real person.

import type { DatasetEvent } from "../backend";
import type { Data } from "../data";
import type { Sort } from "../ai/finding";
import { reviewOf, type ReviewItem } from "../review";
import { Builder } from "./families";

const ev = (kind: string, year: number, place: string | null, day?: [number, number]): DatasetEvent => ({ kind, label: null, year, quality: "exact", day: day ?? null, text: day ? `${day[0]} ${["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"][day[1] - 1]} ${year}` : null, place, value: null, citations: 0 });

export interface Known {
  name: string;
  rule: string;
  right: Sort[];
  year?: number;
  data: () => Data;
}

/** Father 1752, mother 1756, married 1780, children 1781 to 1796, all dead long since; `slip` changes it. */
interface Kid { given: string; sex: "M" | "F"; born: number; died: number; day?: [number, number]; at?: string }
interface Plan { father: [number, number]; mother: [number, number]; wed: number; kids: Kid[]; sexes: ["M" | "F", "M" | "F"] }
function family(slip: (p: Plan) => void): Data {
  const b = new Builder(), dorf = b.place("pl1", "Musterdorf", "Altland"), far = b.place("pl2", "Neustadt", "Fernland"), near = b.place("pl3", "Neustadt", "Altland");
  Object.assign(b.places[0], { lat: 53.1, lon: 8.1 }), Object.assign(b.places[1], { lat: 48.1, lon: 15.9 }), Object.assign(b.places[2], { lat: 53.2, lon: 8.2 });
  const p: Plan = {
    father: [1752, 1819], mother: [1756, 1831], wed: 1780, sexes: ["M", "F"],
    kids: [
      { given: "Harm", sex: "M", born: 1781, died: 1846, day: [4, 2] }, { given: "Gesche", sex: "F", born: 1784, died: 1851, day: [12, 3] }, { given: "Dirk", sex: "M", born: 1787, died: 1790, day: [9, 11] },
      { given: "Trientje", sex: "F", born: 1790, died: 1866, day: [30, 6] }, { given: "Wilm", sex: "M", born: 1793, died: 1859, day: [17, 8] }, { given: "Almut", sex: "F", born: 1796, died: 1872, day: [2, 5] },
    ],
  };
  slip(p);
  const life = ([a, z]: [number, number]) => [ev("birth", a, dorf), ev("death", z, dorf)];
  const h = b.person(p.sexes[0], "Gerd", "Osterkamp", life(p.father)), w = b.person(p.sexes[1], "Antje", "Westerhoff", life(p.mother)), f = b.family(h, w, p.wed, dorf);
  for (const k of p.kids) b.child(f, b.person(k.sex, k.given, "Osterkamp", [ev("birth", k.born, k.at === "far" ? far : k.at === "near" ? near : dorf, k.day), ev("death", k.died, dorf)]));
  // One of the children had a family of their own
  const wife = b.person("F", "Hilke", "Brinkmann", [ev("birth", 1786, dorf), ev("death", 1850, dorf)]), own = b.family(b.people.find((x) => x.given === "Harm")!, wife, 1808, dorf);
  for (const [given, y] of [["Onno", 1809], ["Frauke", 1812]] as const) b.child(own, b.person(given === "Onno" ? "M" : "F", given, "Osterkamp", [ev("birth", y, dorf), ev("death", y + 60, dorf)]));
  return b.data();
}
const kid = (p: Plan, given: string) => p.kids.find((k) => k.given === given)!;

export const KNOWN: Known[] = [
  { name: "death a century early", rule: "death-before-birth", right: ["date"], year: 1859, data: () => family((p) => void (kid(p, "Wilm").died = 1759)) },
  { name: "birth a century late", rule: "death-before-birth", right: ["date"], year: 1784, data: () => family((p) => void (kid(p, "Gesche").born = 1884)) },
  { name: "birth of a child with swapped digits, before the mother", rule: "born-before-mother", right: ["date"], year: 1790, data: () => family((p) => void (kid(p, "Trientje").born = 1709)) },
  { name: "birth of the mother a century late", rule: "born-before-mother", right: ["date"], year: 1756, data: () => family((p) => void (p.mother[0] = 1856)) },
  { name: "wedding a century early", rule: "age-at-marriage", right: ["date"], year: 1780, data: () => family((p) => void (p.wed = 1680)) },
  { name: "wedding long after the death", rule: "married-after-death", right: ["date"], year: 1780, data: () => family((p) => void (p.wed = 1880)) },
  { name: "a life of 165 years: death a century late", rule: "life-span-over-120", right: ["date", "person"], year: 1846, data: () => family((p) => void (kid(p, "Harm").died = 1946)) },
  { name: "a grandchild's generation entered as a child: born after the mother's death", rule: "born-after-parent-death", right: ["link", "person"], data: () => family((p) => void p.kids.push({ given: "Focko", sex: "M", born: 1838, died: 1899, day: [3, 3] })) },
  { name: "the first wife died early, the later children are of a second", rule: "born-after-parent-death", right: ["link"], data: () => family((p) => void (p.mother[1] = 1788)) },
  { name: "two births five months apart: one is a baptism or of other parents", rule: "births-too-close", right: ["event", "date", "link", "person"], data: () => family((p) => void p.kids.push({ given: "Talea", sex: "F", born: 1793, died: 1870, day: [20, 3] })) },
  { name: "husband and wife entered the wrong way round", rule: "sex-does-not-fit-role", right: ["sex"], data: () => family((p) => ((p.sexes = ["F", "M"]), void 0)) },
  { name: "one child born far away in a place of the same name as one next door", rule: "born-far-from-siblings", right: ["place"], data: () => family((p) => ((kid(p, "Trientje").at = "far"), void 0)) },
  { name: "a mother of 47 with the last of many children: may be true", rule: "mother-age-at-birth", right: ["true"], data: () => family((p) => void p.kids.push({ given: "Hinrich", sex: "M", born: 1799, died: 1870, day: [1, 9] }, { given: "Jantje", sex: "F", born: 1803, died: 1880, day: [8, 1] })) },
];
export const findingOf = (k: Known, d: Data): ReviewItem | undefined => reviewOf(d).find((x) => x.ruleId === k.rule);
