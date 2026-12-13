import { expect, test } from "vitest";
import { decades, means, MIN_MEAN, STEP, trend } from "./model";
import { grown } from "../testdata/families";

test("trend: one axis of decades, every series as long as it", () => {
  const d = grown();
  const tr = trend(d, d.P);
  expect(tr.decades.length).toBeGreaterThan(3);
  expect(tr.decades.every((x, i) => i === 0 || x - tr.decades[i - 1] === STEP)).toBe(true);
  for (const series of [tr.births.n, tr.moves.n, tr.moves.abroad, tr.life.v, tr.marriage.v, tr.kids.v, tr.regions.rows, tr.jobs.rows]) expect(series.length).toBe(tr.decades.length);
  // Every birth inside the axis is counted once
  const inside = d.P.filter((p) => p.by != null && p.bq !== "none" && p.by >= tr.decades[0] && p.by < tr.decades.at(-1)! + STEP).length;
  expect(tr.births.n.reduce((a, b) => a + b, 0)).toBe(inside);
  // Shares add up to the events of the decade
  tr.regions.rows.forEach((r, i) => expect(r.reduce((a, b) => a + b, 0)).toBe(tr.regions.total[i]));
});

test("trend: a mean over thirty years around the middle of the decade, with the values it took", () => {
  const m = means([1800, 1810, 1820], [[1790, 40], [1805, 50], [1819, 60], [1835, 70]]);
  // 1800–1809: window 1790–1819 takes 40, 50, 60
  expect(m.v[0]).toBe(50);
  expect(m.n[0]).toBe(3);
  // 1820–1829: window 1810–1839 takes 60 and 70
  expect(m.v[2]).toBe(65);
  expect(m.n[2]).toBeLessThan(MIN_MEAN);
});

test("trend: a mistyped year does not stretch the axis", () => {
  const d = grown();
  const p = d.P[0];
  const before = decades(d.P);
  p.ev = [...p.ev, { t: "RESI", y: 1066 }];
  // The cut at the ends may now reach one other early year, but not the year of the mistake
  expect(decades(d.P)[0]).toBeGreaterThanOrEqual(before[0] - 3 * STEP);
  // In a small group the gap rule takes it out, where a half percent is not even one event
  const few = grown().P.slice(0, 12);
  const lone = decades(few);
  few[0].ev = [...few[0].ev, { t: "RESI", y: 1066 }];
  expect(decades(few)[0]).toBe(lone[0]);
});

test("trend: every decade knows all the names it held, the rare ones too", () => {
  const d = grown();
  const tr = trend(d, d.P);
  tr.regions.all.forEach((m, i) => expect(Object.values(m).reduce((a, b) => a + b, 0)).toBe(tr.regions.total[i]));
});

test("occupations: only the title counts, a slash names two, remarks are cut off", async () => {
  const { jobTitles } = await import("../data");
  expect(jobTitles("Landwirt,Jahr geschätzt (Alter 20)")).toEqual(["Landwirt"]);
  expect(jobTitles("Hausbesitzer / Häusler in Musterdorf (Mdf) Nr. 56")).toEqual(["Hausbesitzer", "Häusler"]);
  expect(jobTitles("Dienstmädchen (zum Zeitpunkt der Heirat)")).toEqual(["Dienstmädchen"]);
  expect(jobTitles("Softwareentwickler, Musterfirma")).toEqual(["Softwareentwickler"]);
  expect(jobTitles("Schlosser")).toEqual(["Schlosser"]);
  expect(jobTitles("")).toEqual([]);
});
