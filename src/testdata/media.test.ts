import { expect, test, vi } from "vitest";
import type { Anchor, MediaItem } from "../backend";
import { groupMedia, plain, yearStarts, type GroupInput, type Who } from "../views/mediaGroups";

// The labels are checked in English, whatever language the machine runs in: the interface takes its
// language from the system when the module loads, so this runs before the imports
vi.hoisted(() => vi.stubGlobal("navigator", { language: "en" }));

// Invented media: a few people, two sources, years across three centuries, some without a file
const at = (record: string, extra: Partial<Anchor> = {}): Anchor => ({ record, people: [record], event: null, source: null, citation: false, year: null, ...extra });
let next = 0;
function medium(title: string, year: number | null, anchors: Anchor[], status: MediaItem["status"] = "inside", kind: MediaItem["kind"] = "image"): MediaItem {
  const id = next++;
  return {
    id, originals: [`${title}.jpg`], status, found: null, refKind: "relative", path: status === "inside" ? `/p/${title}.jpg` : null, rel: null,
    name: `${title}.jpg`, kind, size: null, title, owners: anchors.map((a) => a.record!).filter(Boolean), primary: false, refs: anchors.length,
    candidates: [], anchors, year, ownYear: false,
  };
}

const PEOPLE: Record<string, Who> = {
  "@I1@": { given: "Anna", sur: "Beispiel", by: 1871, dy: 1950 },
  "@I2@": { given: "Karl", sur: "Beispiel", by: 1868, dy: 1931 },
  "@I3@": { given: "Maria", sur: "Muster", by: 1802, dy: 1870 },
};
const NAMES: Record<string, string> = { "@I1@": "Anna Beispiel", "@I2@": "Karl Beispiel", "@I3@": "Maria Muster", "@F1@": "Karl & Anna", "@S1@": "Kirchenbuch", "@S2@": "Adressbuch" };

const ITEMS = [
  medium("Taufe", 1871, [at("@I1@"), at("@I1@", { event: "baptism", year: 1871 })]),
  medium("Hochzeit", 1895, [at("@I1@"), at("@I2@"), at("@F1@", { event: "marriage", year: 1895 })]),
  medium("Hof", 1895, [at("@I2@")]),
  medium("Grabstein", 1931, [at("@I2@", { event: "burial", year: 1931 })]),
  medium("Kirchenbuch 1801", 1802, [at("@I3@", { source: "@S1@", citation: true })], "inside", "pdf"),
  medium("Adressbuch", null, [at("@I3@", { source: "@S2@", citation: true })], "inside", "pdf"),
  medium("Brief", null, [at("@F1@")]),
  medium("Porträt", 1830, [at("@I3@")]),
  medium("Verloren", null, [at("@I1@")], "missing"),
];

const input = (o: Partial<GroupInput>): GroupInput => ({
  items: ITEMS, tab: "all", kind: "all", sort: "date", names: NAMES, who: (x) => PEOPLE[x], eventName: (k) => k, ...o,
});

test("all by date: decades in order under their century, those without a year last, then the lists", () => {
  const g = groupMedia(input({}));
  expect(g.map((x) => x.label)).toEqual(["1800s", "1830s", "1870s", "1890s", "1930s", "Without a year", "not found"]);
  expect(g.map((x) => x.sec)).toEqual(["1800–1899", "1800–1899", "1800–1899", "1800–1899", "1900–1999", "Without a year", "Without a file to show"]);
  expect(g[0].years).toEqual([1800, 1809]);
  expect(g.at(-1)!.list).toBe(true);
  // A kind of file chosen: no lists of media without a file
  expect(groupMedia(input({ kind: "image" })).some((x) => x.list)).toBe(false);
});

test("all by title: groups by first letter, inside by title", () => {
  const g = groupMedia(input({ sort: "title" }));
  expect(g.filter((x) => !x.list).map((x) => x.label)).toEqual(["A", "B", "G", "H", "K", "P", "T"]);
  expect(g.find((x) => x.label === "H")!.items.map((i) => i.title)).toEqual(["Hochzeit", "Hof"]);
});

test("people by name: under the first letter of their surname, families at the end, a shared medium in each group", () => {
  const g = groupMedia(input({ tab: "people", sort: "name" }));
  expect(g.map((x) => [x.sec, x.label])).toEqual([
    ["B", "Anna Beispiel"],
    ["B", "Karl Beispiel"],
    ["M", "Maria Muster"],
    ["Families", "Karl & Anna"],
  ]);
  const titles = (label: string) => g.find((x) => x.label === label)!.items.map((i) => i.title);
  expect(titles("Anna Beispiel")).toEqual(["Taufe", "Hochzeit"]);
  expect(titles("Karl Beispiel")).toEqual(["Hochzeit", "Hof"]);
  expect(g[0].life).toBe("1871–1950");
  expect(g[0].born).toBe(1871);
});

test("people by birth and by count", () => {
  const born = groupMedia(input({ tab: "people", sort: "born" }));
  expect(born.map((x) => x.sec)).toEqual(["1800–1849", "1850–1899", "1850–1899", "Families"]);
  expect(born[1].label).toBe("Karl Beispiel");
  const count = groupMedia(input({ tab: "people", sort: "count" }));
  expect(count.every((x) => x.sec == null)).toBe(true);
  expect(count[0].items.length).toBeGreaterThanOrEqual(count.at(-1)!.items.length);
});

test("sources by title under their initial, by count without headings", () => {
  const g = groupMedia(input({ tab: "sources", sort: "title" }));
  expect(g.map((x) => [x.sec, x.label])).toEqual([
    ["A", "Adressbuch"],
    ["K", "Kirchenbuch"],
  ]);
  expect(groupMedia(input({ tab: "sources", sort: "count" })).every((x) => x.sec == null)).toBe(true);
});

test("the first medium of each year carries the year", () => {
  const g = groupMedia(input({})).find((x) => x.label === "1890s")!;
  const marks = yearStarts(g);
  expect(g.items.filter((i) => marks.has(i.id)).map((i) => i.year)).toEqual([1895]);
});

test("source titles lose their markup and, in the contents bar, the beginning they share", () => {
  expect(plain("Kirchenbuch <i>Beispielstadt</i> &amp; Umgebung")).toBe("Kirchenbuch Beispielstadt & Umgebung");
  const src = (title: string) => medium(title, 1900, [at("@I1@", { source: title, citation: true })]);
  const names = { ...NAMES, "Taufen Beispielstadt 1800–1850": "<i>Taufen Beispielstadt</i> 1800–1850", "Taufen Beispielstadt 1851–1900": "Taufen Beispielstadt 1851–1900", Kurz: "Kurz" };
  const g = groupMedia(input({ tab: "sources", items: [src("Taufen Beispielstadt 1800–1850"), src("Taufen Beispielstadt 1851–1900"), src("Kurz")], names }));
  expect(g.map((x) => [x.label, x.short])).toEqual([
    ["Kurz", undefined],
    ["Taufen Beispielstadt 1800–1850", "… 1800–1850"],
    ["Taufen Beispielstadt 1851–1900", "… 1851–1900"],
  ]);
});
