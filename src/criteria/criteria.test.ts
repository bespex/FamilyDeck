import { beforeEach, expect, test } from "vitest";
import { setData } from "../data";
import { addCrit, chips, count, match, removeCrit, toggleCritNot } from "../select";
import { get, update } from "../store";
import { grown } from "../testdata/families";
import { shownOf } from "../canvas/show";
import { rateColour, runColour } from "../canvas/scale";
import { severityOf } from "../review";
import "./list";
import { criteria, criterion, field, kinOf, kinSteps } from "./model";

update({ regionLevel: "region" });
const d = grown();
beforeEach(() => {
  setData(d);
  update({ sel: {}, hist: [] });
});
const colors = { bg: [0, 0, 0], ink3: [9, 9, 9], warn: [5, 5, 5], accent: [7, 7, 7], ok: [8, 8, 8], danger: [4, 4, 4], info: [3, 3, 3], series: [1, 2, 3, 4, 5, 6].map((i) => [i, i, i]) } as unknown as import("../canvas/scale").ScaleColors;
// Somebody with ancestors on both sides
const withParents = () => d.P.filter((p) => kinOf(d).father(p) && kinOf(d).mother(p)).sort((a, b) => kinOf(d).ancestors(b.id).size - kinOf(d).ancestors(a.id).size)[0];

test("every criterion reads a value for everybody without failing, and has a name of its own", () => {
  const ref = withParents().id;
  const names = new Set<string>();
  for (const c of criteria()) {
    const f = field(c, d, ref);
    expect((f.cat ?? f.num ?? f.flag)!.length, c.id).toBe(d.P.length);
    expect(names.has(c.name), c.name).toBe(false);
    names.add(c.name);
  }
  expect(criteria().length).toBeGreaterThan(40);
});

test("a criterion narrows the shared selection, turned round it leaves the others", () => {
  const all = d.P.length, was = get().sel;
  addCrit("died-child", true);
  const kids = count(get().sel);
  expect(kids).toBeGreaterThan(0);
  expect(d.P.filter((p) => match(p, get().sel)).every((p) => p.dy! - p.by! < 15)).toBe(true);
  expect(chips(get().sel)).toHaveLength(1);
  toggleCritNot("died-child");
  expect(count(get().sel)).toBe(all - kids);
  removeCrit("died-child");
  expect(get().sel).toEqual(was);
});

test("where the other views know a condition, the criterion narrows by that one", () => {
  const name = d.P[0].sur;
  addCrit("surname", name);
  expect(get().sel).toEqual({ surname: name });
  const p = withParents();
  addCrit("ancestors", true, p.id);
  expect(get().sel.anc).toBe(p.id);
  expect(get().sel.crit).toBeUndefined();
});

test("a relation is read from its person: the sides of father and mother do not mix up", () => {
  const p = withParents(), kin = kinOf(d), side = field(criterion("side")!, d, p.id).cat!;
  const father = kin.father(p), mother = kin.mother(p);
  if (father) expect(side[kin.index.get(father.id)!]).toBe("father");
  if (mother) expect(side[kin.index.get(mother.id)!]).toBe("mother");
  expect(side[kin.index.get(p.id)!]).toBeNull();
  // Everybody on a side is an ancestor
  const anc = kin.ancestors(p.id);
  d.P.forEach((q, i) => side[i] && expect(anc.has(q.id)).toBe(true));
});

test("showing: categories get colours and counts, a figure a run with bounds, a rare yes marks", () => {
  const cat = shownOf({ id: "surname" }, d, colors, null);
  expect(cat.cats.reduce((n, c) => n + c.n, 0)).toBe(d.P.length);
  expect(cat.cats[0].n).toBeGreaterThanOrEqual(cat.cats[1].n);
  expect(Math.max(...cat.cat)).toBeLessThan(cat.cats.length);
  const num = shownOf({ id: "age" }, d, colors, null);
  expect(num.num!.hi).toBeGreaterThan(num.num!.lo);
  expect(num.cats.reduce((n, c) => n + c.n, 0)).toBe(d.P.length);
  expect(num.num!.hist.reduce((a, b) => a + b, 0)).toBe(d.P.length - num.cats[num.cats.length - 1].n);
  const flag = shownOf({ id: "died-child" }, d, colors, null);
  expect(flag.marks).not.toBeNull();
  expect(flag.cats[0].n).toBe([...flag.marks!].reduce((a, b) => a + b, 0));
  // Within a narrowing the legend counts only those
  const within = Uint8Array.from(d.P, (p) => (p.sex === "F" ? 1 : 0));
  expect(shownOf({ id: "surname" }, d, colors, within).cats.reduce((n, c) => n + c.n, 0)).toBe(d.P.filter((p) => p.sex === "F").length);
});

test("steps of kinship: one step is the own families, and nobody is nearer than the count says", () => {
  const p = withParents(), kin = kinOf(d);
  const one = kinSteps(d, p.id, 1);
  for (const q of [...kin.parents(p), ...kin.children(p)]) expect(one.get(q.id)).toBe(1);
  expect(one.get(p.id)).toBe(0);
  const two = kinSteps(d, p.id, 2);
  expect(two.size).toBeGreaterThan(one.size);
  expect([...one.keys()].every((id) => two.has(id))).toBe(true);
  expect(Math.max(...two.values())).toBe(2);
});

test("a way between two leads from one to the other without a gap; common ancestors are ancestors of both", () => {
  const p = withParents(), kin = kinOf(d);
  const far = [...kin.ancestors(p.id)].map((id) => d.PI[id]).find((q) => q.id !== p.id && !kin.parents(p).includes(q))!;
  const way = field(criterion("path")!, d, p.id, far.id).flag!;
  const on = d.P.filter((_, i) => way[i]);
  expect(on).toContain(p);
  expect(on).toContain(far);
  // Everybody on the way but the ends has two neighbours on it
  for (const q of on) {
    const near = [...kinSteps(d, q.id, 1).keys()].filter((id) => id !== q.id && way[kin.index.get(id)!]);
    expect(near.length, q.id).toBeGreaterThanOrEqual(q === p || q === far ? 1 : 2);
  }
  const sib = kin.children(kin.father(p)!).find((q) => q.id !== p.id);
  if (sib) {
    const both = field(criterion("common-ancestors")!, d, p.id, sib.id).flag!;
    expect(both[kin.index.get(kin.father(p)!.id)!]).toBeTruthy();
    expect(both[kin.index.get(p.id)!]).toBeFalsy();
  }
});

test("a range can take those along the figure is not given for", () => {
  const c = criterion("marriage-age")!, f = field(c, d, null).num!;
  const blank = [...f].filter((x) => Number.isNaN(x)).length;
  expect(blank).toBeGreaterThan(0);
  addCrit("marriage-age", [0, 200]);
  const given = count(get().sel);
  addCrit("marriage-age", [0, 200], undefined, { blank: true });
  expect(count(get().sel)).toBe(given + blank);
  expect(d.P.length).toBe(given + blank);
});

test("offering: the filter panel leaves out what the header asks one to one, every criterion says where it shows", () => {
  for (const c of criteria()) {
    expect(c.offer, c.id).toBeDefined();
    if (c.fixed || c.bar) expect(c.offer!.filter, c.id).toBe(false);
  }
  // Said on the canvas by where a person stands: not coloured in the tree
  for (const id of ["generation", "ancestors", "side"]) expect(criterion(id)!.offer!.tree).toBe(false);
  // Says something about a place
  for (const id of ["birth-region", "side", "family-tree"]) expect(criterion(id)!.offer!.map).toBe(true);
});

test("scales: a run changes hue, a rating runs red to green, a rated category takes its grade", () => {
  expect(rateColour(colors, 0)).toEqual(colors.danger);
  expect(rateColour(colors, 1)).toEqual(colors.ok);
  expect(runColour(colors, 1)).toEqual(colors.warn);
  const status = shownOf({ id: "status" }, d, colors, null);
  const documented = status.cats.find((c) => c.v === "documented");
  if (documented) expect(documented.rgb).toEqual(colors.ok);
});

test("findings: the sentence decides how grave, where the kind does not", () => {
  expect(severityOf("Death before birth", "")).toBe("wrong");
  expect(severityOf("Age at marriage", "Married {n} years before the own birth")).toBe("wrong");
  expect(severityOf("Age at marriage", "Married at {a}: one of the dates is wrong?")).toBe("likely");
  expect(severityOf("Age at marriage", "Married at {a}")).toBe("odd");
  expect(severityOf("Link without a source", "")).toBe("odd");
});

test("not on record can step back; what does not apply cannot", () => {
  const age = shownOf({ id: "age" }, d, colors, null, true);
  expect(age.cats.filter((c) => c.blank).length).toBe(1);
  // "No finding" is a value of its own, not a gap
  expect(shownOf({ id: "review-severity" }, d, colors, null, true).cats.some((c) => c.blank)).toBe(false);
  expect(shownOf({ id: "emigrated" }, d, colors, null, true).cats.some((c) => c.blank)).toBe(false);
});
