import { expect, test } from "vitest";
import type { Family, Person } from "../data";
import "../criteria/list";
import { grown } from "../testdata/families";
import { match } from "../select";
import { setData } from "../data";
import { completeness, lacking, MARKS } from "./complete";
import { ancestorCoverage, birthIntervals, marriageAges, parentAges, seasonality, spread } from "./model";

const person = (id: string, by: number | null, dy: number | null, sex: "M" | "F" = "M", bd?: [number, number], dd?: [number, number]): Person =>
  ({ id, by, dy, sex, bq: by == null ? "none" : "exact", dq: dy == null ? "none" : "exact", bd, dd, famc: null, fams: [], ev: [] }) as unknown as Person;
const family = (id: string, h: string | null, w: string | null, y: number | null, ch: string[]): Family => ({ id, h, w, y, ch }) as unknown as Family;

test("the median and the middle half, not a mean pulled by one outlier", () => {
  expect(spread([60, 62, 64, 66, 99])).toEqual({ mid: 64, lo: 62, hi: 66 });
  expect(spread([])).toBeNull();
});

test("ages at marriage per partner", () => {
  const PI = Object.fromEntries([person("h", 1800, 1870, "M"), person("w", 1805, 1880, "F")].map((p) => [p.id, p]));
  const F = [family("f1", "h", "w", 1828, [])];
  const ids = new Set(Object.keys(PI));
  const m = marriageAges({ F, PI }, ids);
  expect(m[0].men.ages).toEqual([28]);
  expect(m[0].women.ages).toEqual([23]);
});

test("parents' age at birth (generation gap) per sex", () => {
  const PI = Object.fromEntries([
    person("h", 1800, 1870, "M"),
    person("w", 1804, 1875, "F"),
    person("c1", 1830, 1895, "M"),
    person("c2", 1834, 1900, "F"),
  ].map((p) => [p.id, p]));
  const F = [family("f1", "h", "w", 1828, ["c1", "c2"])];
  const pa = parentAges({ F, PI }, new Set(Object.keys(PI)));
  expect(pa).toHaveLength(1);
  expect(pa[0].b).toBe(1800);
  expect(pa[0].fathers.ages).toEqual([30, 34]);
  expect(pa[0].mothers.ages).toEqual([26, 30]);
});

test("ancestor coverage counts filled slots, pedigree collapse (implex) and brick walls", () => {
  // Root r -> parents f1 (p1, p2); both p1 and p2 share the same father gp1 (implex!)
  const r = person("r", 1900, null); r.famc = "f0";
  const p1 = person("p1", 1870, null, "M"); p1.famc = "f1";
  const p2 = person("p2", 1872, null, "F"); p2.famc = "f2";
  const gp1 = person("gp1", 1840, null, "M");
  const gp2 = person("gp2", 1842, null, "F");
  const PI = Object.fromEntries([r, p1, p2, gp1, gp2].map((p) => [p.id, p]));
  const FI = {
    f0: family("f0", "p1", "p2", 1895, ["r"]),
    f1: family("f1", "gp1", "gp2", 1868, ["p1"]),
    f2: family("f2", "gp1", null, 1870, ["p2"]),
  };
  const cov = ancestorCoverage({ PI, FI }, "r", 5);
  expect(cov.gens).toHaveLength(2);
  expect(cov.gens[0]).toMatchObject({ gen: 1, possible: 2, filled: 2, unique: 2, implex: 0 });
  // p2 misses a mother -> brick wall in gen 1
  expect(cov.gens[0].brickWalls).toEqual(["p2"]);
  // Gen 2: 3 filled slots (gp1 twice, gp2 once), 2 unique, 1 implex
  expect(cov.gens[1]).toMatchObject({ gen: 2, possible: 4, filled: 3, unique: 2, implex: 1 });
  expect(cov.totalImplex).toBe(1);
});

test("seasonality counts exact-month births, marriages and deaths across 12 months", () => {
  const h = person("h", 1800, 1870, "M", [3, 15], [12, 2]);
  h.ev = [{ t: "MARR", y: 1825, q: "exact", d: [5, 10], f: "f1" }];
  const w = person("w", 1803, 1880, "F", [3, 20], [1, 8]);
  w.ev = [{ t: "MARR", y: 1825, q: "exact", d: [5, 10], f: "f1" }];
  const PI = { h, w };
  const F = [family("f1", "h", "w", 1825, [])];
  const s = seasonality({ F, PI }, [h, w], new Set(["h", "w"]));
  expect(s.births[2]).toBe(2); // March
  expect(s.marriages[4]).toBe(1); // May (counted once for the couple)
  expect(s.deaths[0]).toBe(1); // January
  expect(s.deaths[11]).toBe(1); // December
  expect(s.totals).toEqual({ births: 2, marriages: 1, deaths: 2 });
});

test("birth intervals skip twins and bucket gaps in months", () => {
  const h = person("h", 1800, 1870, "M");
  const w = person("w", 1805, 1880, "F");
  const c1 = person("c1", 1830, null, "M", [1, 10]);
  const c2 = person("c2", 1830, null, "F", [1, 10]); // twin -> skipped
  const c3 = person("c3", 1832, null, "M", [3, 5]); // 26 months -> 2–3 yr
  const c4 = person("c4", 1838, null, "F", [3, 5]); // 72 months -> 5+ yr
  const PI = Object.fromEntries([h, w, c1, c2, c3, c4].map((p) => [p.id, p]));
  const F = [family("f1", "h", "w", 1828, ["c1", "c2", "c3", "c4"])];
  const bi = birthIntervals({ F, PI }, new Set(Object.keys(PI)));
  expect(bi.twinsSkipped).toBe(1);
  expect(bi.total).toBe(2);
  expect(bi.bands.find((b) => b.id === "24-35")!.n).toBe(1);
  expect(bi.bands.find((b) => b.id === "60+")!.n).toBe(1);
  expect(bi.medianMonths).toBe(49);
});

test("the completeness counts whom a click on the missing part finds", () => {
  const d = grown();
  setData(d);
  const gone = d.P.find((p) => p.by != null && p.dy != null)!;
  const none = d.P.find((p) => p !== gone && p.by != null)!;
  gone.ev = gone.ev.filter((e) => e.t !== "BIRT");
  Object.assign(gone, { by: null, bq: "none" });
  Object.assign(none, { by: null, bq: "none", dy: undefined, ev: [] });
  const c = completeness(d, d.P, 2026);
  expect(c.outside).toBe(1);
  expect(c.all.birth.lack).toBe(1);
  let seen = 0;
  for (const { id } of MARKS)
    for (const s of c.steps) {
      const found = d.P.filter((p) => match(p, { crit: lacking(id, s.from, c.step) })).length;
      expect(found, `${id} ${s.from}`).toBe(s.marks[id].lack);
      seen += found;
    }
  expect(seen).toBeGreaterThan(0);
  setData(null);
});

test("the steps grow with the span, so that each stays wide enough to hit", () => {
  const d = { FI: {}, PI: {} };
  const ps = [-550, 1200, 1999, 2850].map((y) => ({ ...person(String(y), y, null), ev: [] }) as unknown as Person);
  const c = completeness(d, ps, 2026);
  expect([c.step, c.steps[0].from, c.outside]).toEqual([100, -600, 1]);
  expect(c.steps.length).toBeLessThanOrEqual(48);
});
