import { expect, test } from "vitest";
import type { Family, Person } from "../data";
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
