import { beforeEach, expect, test } from "vitest";
import type { Dataset } from "../backend";
import { fromCore, setData, type Data } from "../data";
import { chip, count } from "../select";
import { get, update } from "../store";
import { bundled, bundleNow, bundlesOf, endsOf } from "./bundle";
import { latOf, lonOf } from "./project";

// An invented family: from small places of one province to a province abroad, to a country the file
// names alone, and next door
const place = (id: string, levels: Record<string, string>, at?: [number, number], room?: string): Dataset["places"][number] => ({
  id, name: id, parts: [id], kind: "place", levels, texts: [id], lat: at?.[0] ?? null, lon: at?.[1] ?? null, sure: !!at, rooms: room ? { mid: room } : undefined,
});
const north = { province: "Musterland", country: "Deutschland" };
const places = [
  place("Adorf", north, [53, 8], "Adorf"), place("Beedorf", north, [53.02, 8.02], "Adorf"), place("Cedorf", north, [52.2, 9.8], "Cedorf"),
  // Near Adorf, but the main place of a room of its own
  place("Nebenan", north, [53.05, 8.05], "Nebenan"),
  place("Alton", { province: "Illinois", country: "Vereinigte Staaten" }, [39, -90], "Alton"), place("Belleville", { province: "Illinois", country: "Vereinigte Staaten" }, [38.5, -90], "Belleville"),
  place("Irgendwo", { country: "Vereinigte Staaten" }), place("Heimat", { country: "Deutschland" }), place("Dakotadorf", { province: "Dakota", country: "Vereinigte Staaten" }), place("Nirgends", {}),
];
const ways: [string, string][] = [
  ["Adorf", "Alton"], ["Beedorf", "Belleville"], ["Cedorf", "Alton"], ["Cedorf", "Irgendwo"], ["Adorf", "Dakotadorf"],
  ["Adorf", "Cedorf"], ["Adorf", "Beedorf"], ["Adorf", "Nebenan"], ["Heimat", "Adorf"], ["Nirgends", "Adorf"],
];
const ev = (kind: string, year: number, pl: string) => ({ kind, label: null, year, quality: "exact" as const, day: null, text: null, place: pl, value: null, citations: 0 });
const family = (): Data =>
  fromCore({
    people: ways.map(([a, b], i) => ({ id: `p${i}`, xref: `@I${i}@`, sex: "M", given: `Muster${i}`, surname: "Beispiel", childOf: [], partnerIn: [], tags: [], media: 0, citations: 0, events: [ev("birth", 1840, a), ev("residence", 1870, b), ev("death", 1900, b)] })),
    families: [], places, centres: { "province:Dakota": [47, -100], "country:Vereinigte Staaten": [39.5, -97.5] },
  });
let d: Data;
const all = () => new Set(d.P.map((p) => p.id));
const list = (by: "room" | "province" | "country") => {
  const w = bundled(d, all(), by, { window: null });
  return Object.fromEntries(w.arcs.map((a) => [`${w.ends[a.from].name} > ${w.ends[a.to].name}`, a.n]));
};
beforeEach(() => {
  update({ sel: {}, hist: [], roomFine: "mid", placeMode: "curated" });
  setData((d = family()));
});

test("gathered by country, single moves between small places are one stream", () => {
  expect(d.MOVES.length).toBe(ways.length);
  expect(list("country")).toEqual({ "Deutschland > Vereinigte Staaten": 5 });
  expect(bundled(d, all(), "country", { window: null })).toMatchObject({ inside: 4, unknown: 1 });
});

test("an end known more roughly stands for itself abroad, and claims no move at home", () => {
  expect(list("province")).toEqual({ "Musterland > Illinois": 3, "Musterland > Vereinigte Staaten": 1, "Musterland > Dakota": 1 });
  // "Germany" to a village there may be no move at all
  expect(endsOf(d, "Heimat", "Adorf", "province")).toBe("unknown");
  expect(bundled(d, all(), "province", { window: null })).toMatchObject({ inside: 3, unknown: 2 });
});

test("by area, neighbours are no move and a room stands at its main place", () => {
  const w = bundled(d, all(), "room", { window: null });
  expect(endsOf(d, "Adorf", "Beedorf", "room")).toBe("inside");
  expect(endsOf(d, "Adorf", "Nebenan", "room")).toBe("inside");
  const a = w.ends[w.endOf("Beedorf")];
  expect([latOf(a.y), lonOf(a.x)].map((x) => Math.round(x * 100) / 100)).toEqual([53, 8]);
});

test("by area, an end known only by its province or country draws no arrow", () => {
  // It would end in the middle of the family's places there, where no place is
  expect(endsOf(d, "Cedorf", "Irgendwo", "room")).toBe("unknown");
  expect(endsOf(d, "Adorf", "Dakotadorf", "room")).toBe("unknown");
  expect(Object.keys(list("room")).sort()).toEqual(["~ Adorf > ~ Alton", "~ Adorf > ~ Belleville", "~ Adorf > ~ Cedorf", "~ Cedorf > ~ Alton"]);
  expect(bundled(d, all(), "room", { window: null })).toMatchObject({ inside: 2, unknown: 4 });
});

test("an area without any place on the map stands in its own middle", () => {
  const w = bundled(d, all(), "province", { window: null }), e = w.ends[w.endOf("Dakotadorf")];
  expect([latOf(e.y), lonOf(e.x)].map(Math.round)).toEqual([47, -100]);
});

test("an arrow and the filter it offers count the same people, on every level", () => {
  for (const by of ["room", "province", "country"] as const) {
    const w = bundled(d, all(), by, { window: null });
    expect(w.arcs.length).toBeGreaterThan(0);
    for (const a of w.arcs) expect(count({ trip: [w.ends[a.from].id, w.ends[a.to].id, by] })).toBe(a.n);
  }
  expect(chip("trip", ["province:Musterland:Deutschland", "province:Illinois:Vereinigte Staaten", "province"])[1]).toBe("Musterland → Illinois");
});

test("places as the file writes them have no areas: the moves go from place to place", () => {
  expect(bundleNow(d, "country")).toBe("country");
  expect([...bundlesOf({ ...d, original: true })]).toEqual(["place"]);
  expect(bundleNow({ ...d, original: true }, get().map.bundle)).toBe("place");
});

// Rooms are computed on demand: a main place gone since (split in two, say) must not lend its id as a
// name; the room is named after its place with the most events
test("a room whose main place is gone is named after its busiest place, never by an id", () => {
  const gone = "0A1B2C3D-0000-4000-8000-000000000000";
  const x = fromCore({
    people: [["Ostdorf", "Westdorf"], ["Westdorf", "Westdorf"]].map(([a, b], i) => ({ id: `q${i}`, xref: `@I${i}@`, sex: "M", given: "X", surname: "Y", childOf: [], partnerIn: [], tags: [], media: 0, citations: 0, events: [ev("birth", 1840, a), ev("death", 1900, b)] })),
    families: [], places: [place("Ostdorf", north, [53, 8], gone), place("Westdorf", north, [53.01, 8.01], gone)],
  });
  expect(x.PLACES.Ostdorf.levels?.room).toBe("~ Westdorf");
  expect(Object.values(x.PLACES).some((p) => Object.values(p.levels ?? {}).some((n) => n?.includes(gone)))).toBe(false);
});
