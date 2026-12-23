// What leaves the project (T122): the list copies only what it may, and the search finds what it must.
import { expect, test } from "vitest";
import type { DatasetEvent } from "../backend";
import type { Data } from "../data";
import { demo, THIS_YEAR } from "../demo/data";
import { Builder, grown, tiny } from "../testdata/families";
import { factsOf } from "./facts";
import { grave, leaks } from "./leaks";
import { lives } from "./living";

const ev = (kind: string, year: number | null, o: Partial<DatasetEvent> = {}): DatasetEvent => ({ kind, label: null, year, quality: year == null ? "none" : "exact", day: null, text: null, place: null, value: null, citations: 0, ...o });

/** Heinrich and Käthe, long dead; their dead son Otto, whose wife Ilse and daughter Sabine may live. */
function family() {
  const b = new Builder();
  const dorf = b.place("pl1", "Kleindorf", "Altland");
  const h = b.person("M", "Heinrich", "Muster", [ev("birth", 1880, { day: [10, 5], place: dorf }), ev("occupation", 1905, { value: "Schmied, zog mit Sohn Otto fort" }), ev("other", 1910, { value: "geheim", label: "Vermerk" }), ev("death", 1950, { day: [1, 2] })]);
  const w = b.person("F", "Käthe", "Vogel", [ev("birth", 1885), ev("death", 1960)]);
  const f1 = b.family(h, w, 1906, dorf);
  const otto = b.person("M", "Otto", "Muster", [ev("birth", 1910), ev("death", 1990)]);
  b.child(f1, otto);
  const ilse = b.person("F", "Ilse", "Kranich", [ev("birth", 1935)]);
  const f2 = b.family(otto, ilse, 1958, dorf);
  const sabine = b.person("F", "Sabine", "Muster", [ev("birth", 1960)]);
  b.child(f2, sabine);
  const d = b.data();
  return { d, life: lives(d), h: h.id, w: w.id, otto: otto.id, ilse: ilse.id, sabine: sabine.id };
}

test("copies the dead with new ids, and says what it left out", () => {
  const { d, life, ...x } = family();
  const l = factsOf(d, life, d.P.map((p) => p.id));
  expect(l.people.map((p) => p.given)).toEqual(["Heinrich", "Käthe", "Otto"]);
  expect(l.withheld.sort()).toEqual([x.ilse, x.sabine].sort());
  expect(l.living).toEqual([]);
  expect(l.people[2]).toMatchObject({ father: "p1", mother: "p2", partners: [], children: [] });
  // The wedding of Heinrich and Käthe once, of both; Otto's with Ilse not at all
  const weddings = l.facts.filter((f) => f.kind === "MARR");
  expect(weddings).toHaveLength(1);
  expect(weddings[0]).toMatchObject({ who: ["p1", "p2"], year: 1906, place: "Kleindorf", region: "Altland" });
  // Children are counted where all of them may be named, and nowhere else
  expect(l.facts.filter((f) => f.kind === "children").map((f) => [f.who[0], f.n])).toEqual([["p1", 1], ["p2", 1]]);
  // An occupation is its title; what the file adds, and kinds of events of its own, stay behind
  expect(l.facts.find((f) => f.kind === "OCCU")!.value).toBe("Schmied");
  expect(JSON.stringify([l.people, l.facts])).not.toMatch(/geheim|Vermerk|@I|zog mit/);
});

test("ages are worked out here, to the day where the days are known", () => {
  const { d, life } = family();
  const l = factsOf(d, life, d.P.map((p) => p.id));
  const by = Object.fromEntries(l.facts.map((f) => [f.id, f]));
  const of = (kind: string, who: string) => l.facts.find((f) => f.kind === kind && f.who[0] === who)!;
  // Born in May 1880, died in February 1950: 69, not 70
  expect(of("ageAtDeath", "p1")).toMatchObject({ n: 69 });
  expect(of("ageAtDeath", "p1").around).toBeUndefined();
  expect(of("ageAtDeath", "p2")).toMatchObject({ n: 75, around: true });
  expect(of("ageAtMarriage", "p1")).toMatchObject({ n: 26, around: true });
  expect(of("ageAtMarriage", "p2")).toMatchObject({ n: 21, around: true });
  expect(of("ageAtParentDeath", "p3")).toMatchObject({ who: ["p3", "p1"], n: 40 });
  for (const f of l.facts) for (const id of f.from ?? []) expect(by[id], `${f.kind} rests on ${id}`).toBeTruthy();
});

test("the living only with their own release, and then named as such", () => {
  const { d, life, ...x } = family();
  const l = factsOf(d, life, [x.otto, x.ilse, x.sabine], { living: true });
  expect(l.living.sort()).toEqual([x.ilse, x.sabine].sort());
  expect(l.withheld).toEqual([]);
  expect(l.facts.some((f) => f.kind === "MARR" && f.who.length === 2)).toBe(true);
  expect(l.facts.find((f) => f.kind === "children")!.n).toBe(1);
});

test("dates that contradict each other are marked and give no age", () => {
  const b = new Builder();
  b.person("M", "Ernst", "Falsch", [ev("birth", 1850), ev("death", 1840)]);
  const d = b.data(), l = factsOf(d, lives(d), ["p1"]);
  expect(l.facts.map((f) => [f.kind, f.doubt]).sort()).toEqual([["BIRT", true], ["DEAT", true]]);
});

test("every way out of the table is found", () => {
  const { d, life, ...x } = family();
  const l = factsOf(d, life, [x.h, x.w, x.otto]);
  const opt = { allowed: Object.values(l.ref), near: l.withheld };
  const kinds = (text: string) => grave(leaks(text, d, life, opt)).map((k) => k.kind);
  expect(kinds(JSON.stringify([l.people, l.facts]))).toEqual([]);
  for (const text of [
    "<p>Sabine Muster</p>",
    "<p><b>Sabine</b> <i>Muster</i></p>",
    '<img alt="Taufe Sabine Muster">',
    `<a href="mailto:x?body=${encodeURIComponent("Frag Sabine Muster")}">`,
    "<p>Muster, Sabine</p>",
    "<p>S&#97;bine&nbsp;Muster</p>",
    '<script>const a = "Sab\\u0069ne Muster"</script>',
    // Under her husband's name, and with a middle name
    "Ilse Muster",
    "Ilse Kranich",
    "Sabine M. Muster",
    "sabine muster",
  ])
    expect(kinds(text), text).toEqual(["name"]);
  expect(kinds("Tochter Sabine")).toEqual(["given"]);
  expect(kinds("Sabine, geboren 1960")).toEqual(["year"]);
  expect(kinds(`<i id="${d.PI[x.sabine].xref}">`)).toEqual(["id"]);
  // Neither a part of a word nor a picture's data
  expect(kinds("Sabinental, Ilsenburg")).toEqual([]);
  expect(kinds('<img src="data:image/jpeg;base64,Sabine+Muster/">')).toEqual([]);
});

test("a namesake is a remark, no alarm", () => {
  const b = new Builder();
  const old = b.person("M", "Karl", "Muster", [ev("birth", 1850)]);
  b.person("M", "Karl", "Muster", [ev("birth", 1970)]);
  const d = b.data(), life = lives(d);
  const found = leaks("Karl Muster wurde 1850 geboren", d, life, { allowed: [old.id] });
  expect(found).toEqual([{ person: "p2", kind: "name", namesake: true }]);
  expect(grave(found)).toEqual([]);
  // Without the older one there is nobody else it could mean
  expect(grave(leaks("Karl Muster", d, life))).toHaveLength(1);
});

test("whole projects: a list of everybody gives nobody away", () => {
  const check = (d: Data) => {
    const life = lives(d), l = factsOf(d, life, d.P.map((p) => p.id));
    const hidden = new Set(d.P.filter((p) => life.get(p.id)!.state !== "dead").map((p) => p.id));
    expect(l.people.length + hidden.size).toBe(d.P.length);
    for (const id of Object.values(l.ref)) expect(hidden.has(id)).toBe(false);
    for (const f of l.facts) for (const w of f.who) expect(l.ref[w]).toBeTruthy();
    for (const f of l.facts) if (f.year != null) expect(f.year).toBeLessThanOrEqual(THIS_YEAR);
    expect(grave(leaks(JSON.stringify([l.people, l.facts]), d, life, { allowed: Object.values(l.ref) }))).toEqual([]);
    return hidden.size;
  };
  check(tiny());
  check(grown());
  expect(check(demo())).toBeGreaterThan(100);
  // Two seconds on its own; a busy computer must not make it look like a leak
}, 20_000);
