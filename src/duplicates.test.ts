import { describe, expect, it } from "vitest";
import { findDuplicates, personDifferences } from "./duplicates";
import type { Person } from "./data";

const mk = (id: string, given: string, sur: string, by: number, over: Partial<Person> = {}): Person => ({
  id,
  xref: `@${id}@`,
  sex: "M",
  sur,
  given,
  famc: null,
  fams: [],
  tags: [],
  by,
  bp: "pl1",
  bq: "exact",
  occ: "",
  ev: [],
  places: new Set(["pl1"]),
  regions: new Set(),
  emig: false,
  status: "open",
  ...over,
});

describe("duplicate person detection (E10 Duplicates)", () => {
  it("detects probable duplicates with same/phonetic name and close birth year", () => {
    const p1 = mk("p1", "Johann Heinrich", "Meyer", 1842, { dy: 1910 });
    const p2 = mk("p2", "Johann", "Meier", 1842, { dy: 1910 });
    const p3 = mk("p3", "Anna", "Meyer", 1842, { sex: "F" });
    const res = findDuplicates({ P: [p1, p2, p3], PLACES: {} });
    expect(res.length).toBe(1);
    expect([res[0].a, res[0].b]).toEqual(["p1", "p2"]);
    expect(res[0].score).toBeGreaterThanOrEqual(80);
  });

  it("excludes necronyms (nachbenannte Kinder) of the same parents", () => {
    const older = mk("p1", "Johann", "Beispiel", 1840, { famc: "f1", dy: 1841 });
    const younger = mk("p2", "Johann", "Beispiel", 1842, { famc: "f1", dy: 1905 });
    const res = findDuplicates({ P: [older, younger], PLACES: {} });
    expect(res).toEqual([]);
  });

  it("lists concrete differences between two compared people", () => {
    const a = mk("p1", "Johann Heinrich", "Meyer", 1842, { dy: 1910, famc: "f1" });
    const b = mk("p2", "Johann", "Meier", 1843, { dy: 1910, famc: "f2" });
    const diffs = personDifferences(a, b, {});
    expect(diffs).toEqual([
      "surname: Meyer / Meier",
      "given name: Johann Heinrich / Johann",
      "birth year: 1842 / 1843",
      "different parents",
    ]);
  });
});
