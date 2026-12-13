import { expect, test } from "vitest";
import { Builder } from "./testdata/families";
import { farMove, relocation } from "./moves";
import { update } from "./store";
import type { DatasetEvent } from "./backend";

const ev = (kind: string, year: number, place: string): DatasetEvent => ({ kind, year, quality: "exact", place }) as DatasetEvent;

// Two villages on either side of a district border, in one room; a town far off in a room of its own
function border() {
  const b = new Builder();
  const west = b.place("w", "Westdorf", "Altkreis");
  const east = b.place("e", "Ostdorf", "Neukreis");
  const far = b.place("f", "Fernstadt", "Fernkreis");
  b.places.find((p) => p.id === west)!.rooms = { tight: "w", mid: "w", wide: "w" };
  b.places.find((p) => p.id === east)!.rooms = { tight: "e", mid: "w", wide: "w" };
  b.places.find((p) => p.id === far)!.rooms = { tight: "f", mid: "f", wide: "f" };
  b.person("M", "Hinnerk", "Grenz", [ev("birth", 1800, west), ev("death", 1860, east)]);
  b.person("F", "Fenna", "Fern", [ev("birth", 1800, west), ev("death", 1860, far)]);
  return b;
}

test("rooms: a move across a district border inside one room is no move", () => {
  update({ regionLevel: "region", roomFine: "mid" });
  let d = border().data();
  expect(d.P.map((p) => relocation(p, d.PLACES)?.to ?? null)).toEqual(["Neukreis", "Fernkreis"]);
  update({ regionLevel: "room" });
  d = border().data();
  // Named after the main place of the room; the border village belongs to the room of the other
  expect(d.PLACES.e.levels?.room).toBe(d.PLACES.w.levels?.room);
  expect(d.P.map((p) => relocation(p, d.PLACES)?.to ?? null)).toEqual([null, d.PLACES.f.levels?.room]);
  // A tight room cuts the two villages apart again
  update({ roomFine: "tight" });
  d = border().data();
  expect(relocation(d.P[0], d.PLACES)).not.toBeNull();
  update({ regionLevel: "region", roomFine: "mid" });
});

test("far moves: emigration by the country of today, coming in from abroad, far by province", () => {
  update({ regionLevel: "region", roomFine: "mid" });
  const b = new Builder();
  const at = (id: string, name: string, district: string, land: string, country: string | undefined, lat: number, lon: number) => {
    b.place(id, name, district);
    const p = b.places.find((x) => x.id === id)!;
    Object.assign(p, { lat, lon, levels: { region: district, land, ...(country ? { country } : {}) } });
  };
  at("h1", "Heimdorf", "Altkreis", "Nordland", "Musterland", 53.5, 8.0);
  at("h2", "Heimstadt", "Altkreis", "Nordland", "Musterland", 53.6, 8.1);
  at("s1", "Suedstadt", "Suedkreis", "Suedland", "Musterland", 51.0, 8.0);
  at("o1", "Ostdorf", "Ostkreis", "Ostprovinz", "Nachbarland", 51.1, 17.0);
  // Overseas: no coordinates, the country from the text
  b.places.push({ id: "u1", name: "Newtown, Ohio, Vereinigte Staaten", parts: ["Newtown", "Ohio", "Vereinigte Staaten"], kind: "place", levels: { land: "Ohio", country: "Vereinigte Staaten" }, texts: ["Newtown"] });
  // A former state the text names: no country of today
  b.places.push({ id: "x1", name: "Altburg, Oldenburg", parts: ["Altburg", "Oldenburg"], kind: "place", levels: { state: "Oldenburg" }, texts: ["Altburg"] });
  for (let i = 0; i < 6; i++) b.person("M", `Heim${i}`, "Bleib", [ev("birth", 1800, "h1"), ev("death", 1860, "h2")]);
  b.person("M", "Hinnerk", "Weg", [ev("birth", 1820, "h1"), ev("death", 1880, "u1")]);
  b.person("F", "Jadwiga", "Zu", [ev("birth", 1850, "o1"), ev("death", 1910, "h1")]);
  b.person("M", "Fiete", "Fern", [ev("birth", 1830, "h1"), ev("death", 1890, "s1")]);
  b.person("M", "Olli", "Alt", [ev("birth", 1830, "h1"), ev("death", 1890, "x1")]);
  const d = b.data();
  const kinds = d.P.map((p) => farMove(p, d)?.kind ?? null);
  expect(kinds.slice(6)).toEqual(["abroad", "in", "far", null]);
  expect(farMove(d.P[6], d)).toMatchObject({ from: "Musterland", to: "Vereinigte Staaten", km: null });
  expect(farMove(d.P[7], d)).toMatchObject({ from: "Nachbarland", to: "Nordland" });
  expect(farMove(d.P[8], d)).toMatchObject({ from: "Nordland", to: "Suedland" });
});
