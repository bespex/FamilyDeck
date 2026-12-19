// The time window (T111): who lies before it, what the data keep, which steps it offers.
import { afterEach, expect, test } from "vitest";
import type { DatasetEvent } from "./backend";
import { fromCore, setWindow } from "./data";
import { Builder } from "./testdata/families";
import { hiddenBefore, offer, stepCounts, windowed } from "./window";

const ev = (kind: string, year: number | null): DatasetEvent => ({ kind, label: null, year, quality: year == null ? "none" : "exact", day: null, text: null, place: null, value: null, citations: 0 });

/** A legendary line from 300 BC down to a family of today, many people only in the last centuries. */
function legend() {
  const b = new Builder();
  let parent = b.person("M", "Ahn", "Sage", [ev("birth", -300)]);
  for (const y of [-250, 100, 600, 1200]) {
    const child = b.person("M", "Ahn", "Sage", [ev("birth", y)]);
    b.child(b.family(parent, b.person("F", "Frau", "Sage", [ev("birth", y - 25)]), null, null), child);
    parent = child;
  }
  // Without a date of his own, the child of a man of 1200: follows his father
  const undated = b.person("M", "Ohne", "Datum", []);
  b.child(b.family(parent, b.person("F", "Frau", "Sage", []), null, null), undated);
  // The many: 300 people born 1700 to 1999, linked to nobody old
  for (let i = 0; i < 300; i++) b.person(i % 2 ? "F" : "M", "Viele", "Neu", [ev("birth", 1700 + i)]);
  return b;
}

afterEach(() => setWindow(null, false));

test("who lies before a year: born before it, or undated below someone who was", () => {
  const b = legend();
  const hide = hiddenBefore(b, 1000);
  // 300 BC, 250 BC, 100, 600 and their wives (75 BC, 575): eight people; the man of 1200 stays
  const born = (id: string) => b.people.find((p) => p.id === id)!.events[0]?.year;
  expect([...hide].map(born).filter((y) => y != null).sort((x, y) => x! - y!)).toEqual([-300, -275, -250, 75, 100, 575, 600]);
  expect(hide.has(b.people.find((p) => p.given === "Ohne")!.id)).toBe(false);
  expect(hiddenBefore(b, 1300).has(b.people.find((p) => p.given === "Ohne")!.id)).toBe(true);
});

test("the windowed data keep families of who is left and drop the empty ones", () => {
  const b = legend();
  const w = windowed(b, 1000);
  expect(w.people.length).toBe(b.people.length - 7);
  const ids = new Set(w.people.map((p) => p.id));
  for (const f of w.families) for (const id of [...f.partners.map((x) => x[0]), ...f.children]) expect(ids.has(id)).toBe(true);
  for (const p of w.people) for (const f of [...p.childOf, ...p.partnerIn]) expect(w.families.some((x) => x.id === f)).toBe(true);
});

test("offered for early data only, with what each step hides", () => {
  const b = legend();
  expect(offer(b)).toBe(true);
  expect(stepCounts(b).map((s) => s.hidden)).toEqual([0, 3, 5, 7, 10]);
  const plain = new Builder();
  for (let i = 0; i < 50; i++) plain.person("M", "A", "B", [ev("birth", 1800 + i)]);
  expect(offer(plain)).toBe(false);
});

test("the data of the views follow the window", () => {
  const b = legend();
  const all = fromCore({ people: b.people, families: b.families, places: b.places });
  setWindow(1000, false);
  const shown = fromCore({ people: b.people, families: b.families, places: b.places });
  expect(all.P.length - shown.P.length).toBe(7);
  expect(Math.min(...shown.P.filter((p) => p.by != null).map((p) => p.by!))).toBe(1175);
});
