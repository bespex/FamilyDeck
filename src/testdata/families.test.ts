import { beforeEach, expect, test } from "vitest";
import { defaultStart, setData, stations, type Person, type Place } from "../data";
import { chips, match, metrics } from "../demo/select";
import { grown, tiny } from "./families";
import { update } from "../store";
// The test families name their districts: ask regions there
update({ regionLevel: "region" });

beforeEach(() => setData(null));

test("the tiny family stays under the minimum of twenty people", () => {
  const d = tiny();
  expect(d.P.length).toBeLessThan(20);
  expect(d.regions).toEqual(["Altland"]);
});

test("the grown family has two regions and people who moved between them", () => {
  const d = grown();
  expect(d.P.length).toBeGreaterThan(200);
  expect(d.regions.sort()).toEqual(["Altland", "Neuland"]);
  expect(d.MOVES.length).toBeGreaterThan(5);
});

test("figures of a group: life span without those who died as children", () => {
  const d = tiny();
  setData(d);
  const m = metrics(d.P);
  expect(m.n).toBe(11);
  expect(m.fam).toBe(2);
  // Dora died at one: she counts for child mortality, not for the life span
  expect(m.life).toBeGreaterThan(60);
  expect(m.infant).toBeCloseTo(1 / 10);
});

test("the start is the youngest person who has parents", () => {
  const d = tiny();
  // Jakob is the last born; the person without any date never is the start
  expect(d.PI[defaultStart(d)!].given).toBe("Jakob");
  const g = grown();
  const start = g.PI[defaultStart(g)!];
  expect(start.famc).not.toBeNull();
  expect(start.by).toBe(Math.max(...g.P.map((p) => p.by ?? 0)));
});

test("a condition turned round fits everyone it did not fit", () => {
  const d = grown();
  setData(d);
  const fits = d.P.filter((p) => match(p, { region: ["region", "Neuland"] })).length;
  const not = d.P.filter((p) => match(p, { region: ["region", "Neuland"], not: ["region"] })).length;
  expect(fits).toBeGreaterThan(0);
  expect(fits + not).toBe(d.P.length);
  // The list of turned-round conditions is no condition of its own
  expect(chips({ region: ["region", "Neuland"], not: ["region"] }).map((c) => [c.k, c.not])).toEqual([["region", true]]);
});

test("a text naming only a region is no station where it agrees with the place beside it", () => {
  const pl = (id: string, levels: Place["levels"], vague?: boolean): Place => ({ id, name: id, region: "", lat: null, lon: null, levels, vague });
  const PLACES = {
    dorf: pl("dorf", { region: "Ostfriesland", land: "Niedersachsen" }),
    gegend: pl("gegend", { region: "Ostfriesland" }, true),
    anders: pl("anders", { region: "Westfalen" }, true),
  };
  const ev = (y: number, place: string) => ({ t: "RESI", y, pl: place });
  const p = { ev: [ev(1800, "dorf"), ev(1810, "gegend"), ev(1820, "dorf"), ev(1830, "anders")] } as unknown as Person;
  // The region the village lies in is no move; a region that contradicts it is one
  expect(stations(p, PLACES).map((e) => e.pl)).toEqual(["dorf", "dorf", "anders"]);
});
