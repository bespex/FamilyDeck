import { expect, test } from "vitest";
import { Builder } from "./testdata/families";
import { lineOf, lines, MIN_LINE } from "./lines";
import { update } from "./store";
import type { DatasetEvent } from "./backend";
import { t } from "./i18n";

const ev = (kind: string, year: number, place: string): DatasetEvent => ({ kind, label: null, year, quality: "exact", day: null, text: null, place, value: null, citations: 0 });

// One line of "Hinrichs": three generations in Altland, a detour of one generation to Moorland, back,
// then the line goes to Neuland for good; one son ends overseas. Wives come from other lines. A
// second "Hinrichs" line, not related, lives in Fernland.
function family() {
  const b = new Builder();
  b.place("alt", "Altdorf", "Altland");
  b.place("moor", "Moordorf", "Moorland");
  b.place("neu", "Neudorf", "Neuland");
  b.place("fern", "Ferndorf", "Fernland");
  b.places.push({ id: "us", name: "Newtown", parts: ["Newtown"], kind: "place", levels: { country: "Vereinigte Staaten" }, texts: ["Newtown"] });
  b.places.forEach((p) => p.id !== "us" && (p.levels = { ...p.levels, country: "Musterland" }));
  const where = ["alt", "alt", "moor", "alt", "neu", "neu"];
  const grow = (sur: string, places: string[], y0: number) => {
    let father = b.person("M", "Ahn", sur, [ev("birth", y0, places[0]), ev("death", y0 + 60, places[0])]);
    for (let g = 1; g < places.length; g++) {
      const wife = b.person("F", `Frau${g}`, `Anders${g}${sur}`, [ev("birth", y0 + g * 30 - 2, places[g])]);
      const f = b.family(father, wife, y0 + g * 30 - 5, places[g]);
      const kids = [0, 1].map((k) => b.person(k ? "F" : "M", `Kind${g}${k}`, sur, [ev("birth", y0 + g * 30 + k, places[g]), ev("death", y0 + g * 30 + 65, places[g])]));
      kids.forEach((k) => b.child(f, k));
      father = kids[0];
    }
    return father;
  };
  const last = grow("Hinrichs", where, 1650);
  // A son of the last generation emigrates
  const wife = b.person("F", "Lene", "Fremd", [ev("birth", 1798, "neu")]);
  const f = b.family(last, wife, 1825, "neu");
  const emi = b.person("M", "Jan", "Hinrichs", [ev("birth", 1830, "neu"), ev("death", 1890, "us")]);
  b.child(f, emi);
  grow("Hinrichs", ["fern", "fern", "fern", "fern", "fern", "fern"], 1700);
  return b;
}

test("lines: one descent and one surname, its way from room to room with a detour and emigrants", () => {
  update({ regionLevel: "region" });
  const d = family().data();
  const ls = lines(d);
  expect(ls.length).toBe(2);
  expect(ls.every((l) => l.people.length >= MIN_LINE)).toBe(true);
  // Wives belong to their own lines, not to their husbands'
  const main = ls.find((l) => l.way.some((s) => s.region === "Neuland"))!;
  expect(main.people.every((id) => d.PI[id].sur === "Hinrichs")).toBe(true);
  expect(main.way.map((s) => [s.region, s.g0, s.g1, !!s.detour])).toEqual([
    ["Altland", 1, 2, false],
    ["Moorland", 3, 3, true],
    ["Altland", 4, 4, false],
    ["Neuland", 5, 7, false],
  ]);
  expect(main.abroad).toEqual([{ to: "Vereinigte Staaten", n: 1, y0: 1890, y1: 1890 }]);
  // Two lines of one name are told apart by where they began
  expect(ls.map((l) => l.name).sort()).toEqual(["Hinrichs (Altland)", "Hinrichs (Fernland)"]);
  expect(lineOf(d, main.people[0])).toBe(main.id);
  expect(lineOf(d, d.P.find((p) => p.sur === "Fremd")!.id)).toBeUndefined();
});

test("lines: the overview tells the way of a line, the detour in brackets, emigrants at the end", async () => {
  update({ regionLevel: "region", sel: {} });
  const { setData } = await import("./data");
  const { selected } = await import("./select");
  const { where } = await import("./overview/modules/where");
  const d = family().data();
  setData(d);
  const c = where(d, selected(), { coords: false, sel: {}, cmpB: null } as never);
  const told = c.say.filter((x) => x.key === "Line {line}: {way}.");
  expect(told).toHaveLength(1);
  // In the language of the test machine: the pieces come through t()
  const from = (y: number) => t("from {y}", { y });
  expect(told[0].values!.way).toBe(`Altland (${from(1650)}) (${t("detour to {x}", { x: "Moorland" })}) → Neuland (${from(1771)}); ${t("{n} to {state}", { n: 1, state: "Vereinigte Staaten" })}`);
  expect((told[0].values!.line as { to: unknown }).to).toEqual({ view: "people", sel: { line: lines(d).find((l) => l.name.includes("Altland"))!.id } });
});

test("lines: a long way stands short in the sentence, in full in the tooltip of the line", async () => {
  const { wayShort } = await import("./overview/modules/where");
  const st = (region: string, y0: number, detour?: boolean) => ({ region, g0: 1, g1: 1, y0, y1: y0 + 29, at: null, detour });
  const line = {
    id: "x", surname: "Hinrichs", name: "Hinrichs", people: [], generations: 6, spread: [], km: 0,
    way: [st("Altland", 1650), st("Moorland", 1680, true), st("Altland", 1710), st("Neuland", 1740), st("Fernland", 1770), st("Weitland", 1800)],
    abroad: [{ to: "Polen", n: 3, y0: null, y1: null }, { to: "Spanien", n: 1, y0: null, y1: null }],
  };
  const from = (y: number) => t("from {y}", { y });
  expect(wayShort(line)).toBe(
    `${t("{first} → {n} more → {last}", { first: `Altland (${from(1650)})`, n: 2, last: `Weitland (${from(1800)})` })}; ${t("{n} abroad, most to {state}", { n: 4, state: "Polen" })}`,
  );
  // Short ways stay in full
  expect(wayShort({ ...line, way: line.way.slice(0, 4), abroad: [] })).toBe(`Altland (${from(1650)}) (${t("detour to {x}", { x: "Moorland" })}) → Neuland (${from(1740)})`);
});
