import { expect, test } from "vitest";
import type { Family, Person } from "../data";
import { MAX_AGE, tooLong } from "../age";
import "../criteria/list";
import { grown } from "../testdata/families";
import { match } from "../select";
import { setData } from "../data";
import { completeness, lacking, MARKS } from "./complete";
import { familySizes, lifeSpans, marriageAges, spread } from "./model";

const person = (id: string, by: number | null, dy: number | null): Person => ({ id, by, dy, bq: by == null ? "none" : "exact", dq: dy == null ? "none" : "exact" }) as unknown as Person;
const family = (id: string, h: string, w: string, y: number, ch: number): Family => ({ id, h, w, y, ch: Array.from({ length: ch }, (_, i) => `${id}c${i}`) }) as unknown as Family;

test("the median and the middle half, not a mean pulled by one long life", () => {
  expect(spread([60, 62, 64, 66, 99])).toEqual({ mid: 64, lo: 62, hi: 66 });
  expect(spread([])).toBeNull();
});

test("life spans count who reached five, by year of birth, and can leave out ancestors", () => {
  const ps = [person("a", 1801, 1860), person("b", 1810, 1812), person("c", 1820, 1890), person("d", 1860, 1930)];
  const spans = lifeSpans(ps);
  expect(spans.map((s) => [s.b, s.people.length])).toEqual([[1800, 2], [1850, 1]]);
  expect(spans[0].mid).toBe(64.5);
  expect(lifeSpans(ps, new Set(["c"]))[0].people).toEqual(["a"]);
});

test("ages at marriage per partner and families only when the wife reached 45", () => {
  const PI = Object.fromEntries([person("h", 1800, 1870), person("w", 1805, 1880), person("v", 1900, 1920)].map((p) => [p.id, p]));
  const F = [family("f1", "h", "w", 1828, 7), family("f2", "h", "v", 1919, 1)];
  const ids = new Set(Object.keys(PI));
  const m = marriageAges({ F, PI }, ids);
  expect(m[0].men.ages).toEqual([28]);
  expect(m[0].women.ages).toEqual([23]);
  // The second wife died at 20: her family had no time to grow and is not counted
  const sizes = familySizes({ F, PI }, ids, 2026);
  expect(sizes).toEqual([{ b: 1800, n: [0, 0, 0, 1], wives: ["w"] }]);
});

test("a life over the limit, or one that ends before it began, counts in no figure", () => {
  const ps = [person("a", 1800, 1860), person("b", 1800, 1800 + MAX_AGE), person("c", 1800, 1801 + MAX_AGE), person("d", -800, 700), person("e", 1800, 1750)];
  expect(lifeSpans(ps).flatMap((s) => s.people)).toEqual(["a", "b"]);
  expect(tooLong(ps)).toBe(2);
});

test("the completeness counts whom a click on the missing part finds", () => {
  const d = grown();
  setData(d);
  // One without birth but with a death, one without any year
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
