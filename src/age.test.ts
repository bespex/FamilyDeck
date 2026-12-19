// Ages that cannot be true and ages that are only unusual (D49, docs/ungewoehnliche-daten.md).
import { expect, test } from "vitest";
import type { DatasetEvent } from "./backend";
import { marriageAge, marriageOff, parentAge, parentAgeIs, placeholder } from "./age";
import { THIS_YEAR } from "./data";
import { reviewOf } from "./review";
import { marriageAges, marriagesOff } from "./stats/model";
import { Builder } from "./testdata/families";
import "./criteria/list";
import { criterion } from "./criteria/model";
import { kinOf } from "./criteria/model";

const ev = (kind: string, year: number | null, says?: DatasetEvent["says"]): DatasetEvent => ({
  kind, label: null, year, quality: year == null ? "none" : "exact", day: null, text: null, place: null, value: null, citations: 0, ...(says ? { says } : {}),
});
const born = (y: number, died?: number) => [ev("birth", y), ...(died != null ? [ev("death", died)] : [])];

test("ages at a marriage: under 12 or before birth cannot be true, 12 to 14 only unusual", () => {
  const p = { by: 1800, bq: "exact" as const };
  expect(marriageAge(p, 1811)).toBeNull();
  expect(marriageOff(p, 1811)).toBe(true);
  expect(marriageOff(p, 1790)).toBe(true);
  expect(marriageAge(p, 1813)).toBe(13);
  expect(marriageOff(p, 1813)).toBe(false);
  expect(marriageAge({ by: null, bq: "none" }, 1820)).toBeNull();
});

test("ages of parents: the limits of mother and father differ", () => {
  expect(parentAgeIs(12, "mother")).toBe("hard");
  expect(parentAgeIs(14, "mother")).toBe("soft");
  expect(parentAgeIs(50, "mother")).toBe("soft");
  expect(parentAgeIs(56, "mother")).toBe("hard");
  expect(parentAgeIs(70, "father")).toBe("soft");
  expect(parentAgeIs(76, "father")).toBe("hard");
  expect(parentAgeIs(30, "father")).toBeNull();
  expect(parentAge({ by: 1800, bq: "exact", sex: "F" }, 1860)).toBeNull();
  expect(parentAge({ by: 1800, bq: "exact", sex: "M" }, 1860)).toBe(60);
});

test("words that stand in for a name are none", () => {
  for (const w of ["Unknown", "NN", "N.N.", "?", "Mrs.", "Living", "Unbekannt", "Infant", "___"]) expect(placeholder(w), w).toBe(true);
  for (const w of ["Anna", "Nanno", "Livingston", ""]) expect(placeholder(w), w).toBe(false);
});

/** An invented family with every case once. */
function odd() {
  const b = new Builder();
  const h = b.person("M", "Unknown", "Probe", born(1800, 1880));
  const w = b.person("F", "Wiebke", "NN", born(1805, 1870));
  // Married at 11 (him) and 6 (her) by the dates
  const f = b.family(h, w, 1811, null);
  b.child(f, b.person("F", "Alt", "Probe", born(1863))); // mother 58, father 63
  b.child(f, b.person("M", "Jung", "Probe", [ev("birth", 1830), ev("death", null, "young")]));
  // A marriage at 13 and one long after the own death
  const a = b.person("M", "Claas", "Probe", born(1830, 1860));
  const c = b.person("F", "Dina", "Probe", born(1850));
  b.family(a, c, 1863, null);
  // A year still to come
  b.person("F", "Zukunft", "Probe", born(THIS_YEAR + 3));
  return b.data();
}

test("the review names impossible and unusual ages, a year in the future and a marriage after death", () => {
  const d = odd();
  const kinds = reviewOf(d).map((r) => `${r.kind}: ${r.key}`);
  expect(kinds).toContain("Age at marriage: Married at {a}: one of the dates is wrong?");
  expect(kinds).toContain("Age at marriage: Married at {a}");
  expect(kinds).toContain("Married after death: Married {n} years after the own death");
  expect(kinds).toContain("Age of the mother at the birth: Mother {a} years old at the birth: one of the dates is wrong?");
  expect(kinds).toContain("Age of the father at the birth: Father {a} years old at the birth");
  expect(kinds).toContain("Year in the future: {y} lies in the future");
});

test("impossible ages count in no figure; names standing in are none; a year to come dates nothing", () => {
  const d = odd();
  const all = new Set(d.P.map((p) => p.id));
  // The marriage of 1811 is out for both, the one of 1863 at 13 counts
  expect(marriagesOff(d, all)).toBe(2);
  expect(marriageAges(d, all).flatMap((m) => [...m.men.ages, ...m.women.ages])).toEqual([33, 13]);
  expect(d.P[0].given).toBe("");
  expect(d.P[1].sur).toBe("");
  const future = d.P.find((p) => p.given === "Zukunft")!;
  expect(future.by).toBeNull();
  // "young" in place of the date of death: died as a child, without an age
  const young = d.P.find((p) => p.given === "Jung")!;
  expect(young.young).toBe(true);
  const ctx = { d, kin: kinOf(d) } as never;
  expect(criterion("died-child")!.flag!(young, ctx)).toBe(true);
  // The mother was 58 at the birth of "Alt": not counted as her age at the last child
  expect(criterion("last-child-age")!.num!(d.P[1], ctx)).toBeNull();
});
