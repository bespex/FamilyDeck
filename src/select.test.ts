import { beforeEach, expect, test } from "vitest";
import { setData } from "./data";
import { get, update } from "./store";
import { grown } from "./testdata/families";
import { readSel } from "./actions";
import { reviewOf } from "./review";
import { addFilter, count, from, jump, match, regionPath, setSel, undo, VIEW_FILTER } from "./select";
import { VIEWS } from "./store";

// The test families name their districts: ask regions there
update({ regionLevel: "region" });
const d = grown();
beforeEach(() => {
  setData(d);
  update({ sel: {}, hist: [], view: "dash" });
});

const click = { stopPropagation() {}, shiftKey: false } as never;

test("born asks for the year of birth, not for who lived then", () => {
  const born = count({ born: [1790, 1799] });
  expect(born).toBeGreaterThan(0);
  expect(count({ range: [1790, 1799] })).toBeGreaterThan(born);
  expect(d.P.filter((p) => match(p, { born: [1790, 1799] })).every((p) => p.by! >= 1790 && p.by! <= 1799)).toBe(true);
});

test("move finds who went from one region to the other, not back", () => {
  const moved = d.P.filter((p) => match(p, { move: ["Altland", "Neuland"] }));
  expect(moved.length).toBeGreaterThanOrEqual(5);
  expect(moved.every((p) => regionPath(p).join(">").includes("Altland>Neuland"))).toBe(true);
  expect(count({ move: ["Neuland", "Altland"] })).toBe(0);
});

test("a jump narrows and opens the view; Back takes both back in one step", () => {
  jump("stats", { range: [1850, 1859] }).onClick(click);
  expect([get().view, get().sel]).toEqual(["stats", { range: [1850, 1859] }]);
  undo();
  expect([get().view, get().sel, get().hist]).toEqual(["dash", {}, []]);
});

test("a step inside a view stays there on Back", () => {
  update({ view: "stats" });
  setSel({ surname: "Adler" });
  update({ view: "people" });
  undo();
  expect([get().view, get().sel]).toEqual(["people", {}]);
});

test("the review finds what cannot be, and only where the dates are exact", () => {
  const x = grown();
  const kinds = (id: string) => reviewOf(x).filter((r) => r.p === id).map((r) => r.kind);
  const fam = x.F.find((f) => f.h && f.w && f.ch.length >= 2 && f.ch.every((c) => x.PI[c].by != null))!;
  const [a, b] = fam.ch.map((c) => x.PI[c]), mother = x.PI[fam.w!], father = x.PI[fam.h!];
  const before = reviewOf(x).length;
  // A child born after the mother's death; "about" proves nothing
  Object.assign(a, { bq: "exact" });
  Object.assign(mother, { dy: a.by! - 2, dq: "exact" });
  expect(kinds(a.id)).toContain("Born after a parent's death");
  Object.assign(mother, { dq: "abt" });
  expect(kinds(a.id)).not.toContain("Born after a parent's death");
  // Two births four months apart; a day apart are twins
  Object.assign(a, { by: 1850, bd: [1, 10] });
  Object.assign(b, { by: 1850, bq: "exact", bd: [5, 10] });
  expect(kinds(b.id)).toContain("Births too close together");
  Object.assign(b, { bd: [1, 11] });
  expect(kinds(b.id)).not.toContain("Births too close together");
  // Husband and wife the wrong way round
  Object.assign(father, { sex: "F" });
  Object.assign(mother, { sex: "M" });
  expect(kinds(father.id)).toContain("Sex does not fit the role");
  Object.assign(father, { sex: "M" });
  expect(kinds(father.id)).not.toContain("Sex does not fit the role");
  Object.assign(mother, { sex: "F" });
  // A loop: the father becomes the child of his own child
  const own = x.F.find((f) => f.h === a.id || f.w === a.id) ?? { id: "loop", h: a.id, w: null, y: null, place: null, ch: [] as string[] };
  if (!x.FI[own.id]) x.F.push(own), (x.FI[own.id] = own), a.fams.push(own.id);
  own.ch.push(father.id);
  father.famc = own.id;
  expect(kinds(a.id)).toContain("Own ancestor");
  expect(reviewOf(x).length).toBeGreaterThan(before);
});

test("the review names a life over 120 years apart from one over 100", () => {
  const x = grown();
  const p = x.P.find((q) => q.by != null && q.dy != null)!;
  const kinds = (dy: number) => (Object.assign(p, { dy, dq: "exact" }), reviewOf(x).filter((r) => r.p === p.id).map((r) => r.kind).filter((k) => /100|120/.test(k)));
  expect(kinds(p.by! + 121)).toEqual(["Life span over 120 years"]);
  expect(kinds(p.by! + 120)).toEqual(["Older than 100 years"]);
  expect(kinds(p.by! + 100)).toEqual([]);
});

test("a group saved under the old name of an area still finds its people", () => {
  expect(readSel({ region: ["room", "Raum um Bremen"], move: ["around A", "around B"], surname: "around X" })).toEqual({ region: ["room", "~ Bremen"], move: ["~ A", "~ B"], surname: "around X" });
});

test("the review finds a place far off the way of a life, and leaves a real move alone", () => {
  const x = grown();
  const [home, next, far] = x.places;
  Object.assign(home, { lon: 8.0, lat: 52.0 });
  Object.assign(next, { lon: 8.2, lat: 52.1 });
  Object.assign(far, { lon: 20.0, lat: 54.0 });
  const p = x.P.find((q) => q.ev.length > 0)!;
  const ev = (y: number, pl: string) => ({ ...p.ev[0], t: "RESI", y, pl });
  const kinds = () => reviewOf(x).filter((r) => r.p === p.id).map((r) => r.kind);
  // Home, hundreds of kilometres away, home again, all within three years
  p.ev = [ev(1850, home.id), ev(1851, far.id), ev(1852, next.id)];
  expect(kinds()).toContain("Detour to a far place");
  // Somebody who went away and stayed has moved
  p.ev = [ev(1850, home.id), ev(1851, far.id), ev(1852, far.id)];
  expect(kinds()).not.toContain("Detour to a far place");
  // Decades between the stations: time enough to go and come back
  p.ev = [ev(1850, home.id), ev(1870, far.id), ev(1890, next.id)];
  expect(kinds()).not.toContain("Detour to a far place");
});

test("the review finds a child born far from where its parents stayed, and a life that leaps back and forth", () => {
  const x = grown();
  const [home, next, far] = x.places;
  Object.assign(home, { lon: 8.0, lat: 52.0 });
  Object.assign(next, { lon: 8.2, lat: 52.1 });
  Object.assign(far, { lon: 20.0, lat: 54.0 });
  const fam = x.F.find((f) => f.w && f.ch.length >= 1)!;
  const mother = x.PI[fam.w!], child = x.PI[fam.ch[0]];
  const ev = (y: number, pl: string) => ({ ...x.P.find((q) => q.ev.length > 0)!.ev[0], t: "RESI", y, pl });
  const kinds = (id: string) => reviewOf(x).filter((r) => r.p === id).map((r) => r.kind);
  // The mother stayed at home; the only child is on record as born hundreds of kilometres away
  if (fam.h) x.PI[fam.h].ev = [];
  for (const c of fam.ch.slice(1)) Object.assign(x.PI[c], { bp: null });
  mother.ev = [ev(1848, home.id), ev(1853, next.id)];
  Object.assign(child, { by: 1850, bq: "exact", bp: far.id });
  expect(kinds(child.id)).toContain("Born far from the parents");
  expect(reviewOf(x).find((r) => r.p === child.id && r.kind === "Born far from the parents")!.place).toBe(far.id);
  // The mother is on record there in those years: she was there, and it is a journey or a move
  mother.ev = [ev(1848, home.id), ev(1850, far.id), ev(1853, next.id)];
  expect(kinds(child.id)).not.toContain("Born far from the parents");
  // There, back, there, back: more leaps than a life has
  mother.ev = [ev(1840, home.id), ev(1845, far.id), ev(1850, next.id), ev(1860, far.id)];
  expect(kinds(mother.id)).toContain("Back and forth over long distances");
  mother.ev = [ev(1840, home.id), ev(1845, far.id), ev(1860, far.id)];
  expect(kinds(mother.id)).not.toContain("Back and forth over long distances");
});

// docs/filter-rueckmeldung.md: every change of the filter tells the answer where it was made and how
// many people it left, so the receipt can say it in words
test("a change of the filter says where it was made and what it left", () => {
  update({ people: true });
  const all = d.P.length;
  addFilter("born", [1790, 1799]);
  expect(get().selFx).toMatchObject({ origin: "outside", before: all, after: count({ born: [1790, 1799] }), key: "born" });
  from("bar", () => addFilter("sex", "F"));
  expect(get().selFx).toMatchObject({ origin: "bar", key: "sex" });
  undo();
  expect(get().selFx).toMatchObject({ origin: "undo", after: count({ born: [1790, 1799] }) });
  setSel({});
  expect(get().selFx).toMatchObject({ origin: "reset", after: all });
  // Every view says how it follows the filter
  for (const v of VIEWS) expect(VIEW_FILTER[v][1].length).toBeGreaterThan(0);
  update({ people: false });
});
