import { beforeEach, expect, test } from "vitest";
import type { MediaItem } from "../backend";
import { defaultStart, setData, type Data } from "../data";
import { selected } from "../select";
import { update, type Sel } from "../store";
import { grown, tiny } from "../testdata/families";
import type { Context, ModuleId, Part } from "./model";
import { check } from "./modules/check";
import { hero } from "./modules/hero";
import { cmp } from "./modules/cmp";
import { kin } from "./modules/kin";
import { life } from "./modules/life";
import { media } from "./modules/media";
import { when } from "./modules/when";
import { where } from "./modules/where";
import { flows, relocation } from "../moves";
import { who } from "./modules/who";
import { regionSequence } from "./regions";
import { REGISTRY } from "./registry";
// The test families name their districts: ask regions there
update({ regionLevel: "region" });

const context: Context = { thisYear: 2026, coords: false, start: null, cmpB: null, sel: {}, project: null, media: null, demo: false };
const [small, large] = [tiny(), grown()];
/** A module's content for one of the invented families, narrowed or not. */
function ask<T>(build: (d: Data, s: ReturnType<typeof selected>, c: Context) => T, d: Data, sel = {}): T {
  setData(d);
  update({ sel });
  return build(d, selected(sel), { ...context, sel });
}
const value = (p: unknown) => (p as Part).v;

beforeEach(() => update({ sel: {}, hist: [] }));

test("when: the decade with the most births, and each decade leads into the statistics", () => {
  const c = ask(when, large);
  expect(c.head.key).toBe("Most births in the {decade}s");
  const peak = c.pic.decades.reduce((a, x) => (x.births > a.births ? x : a));
  expect(value(c.head.values!.decade)).toBe(String(peak.d));
  expect((c.head.values!.decade as Part).to).toEqual({ view: "stats", sel: { range: [peak.d, peak.d + 9] } });
  expect(value(c.say[0].values!.births)).toBe(peak.births);
  // Every decade between the first and the last is there, also one without a birth
  expect(c.pic.decades.every((x, i, all) => i === 0 || x.d === all[i - 1].d + 10)).toBe(true);
});

test("when: the early tenth is named only where it is nearly empty", () => {
  // Two founding couples around 1700, hundreds of people later
  const c = ask(when, large);
  expect(c.say.map((s) => s.key)).toContain("Before {year} the file knows only {people}.");
  expect(ask(when, small).say.map((s) => s.key)).toEqual(["{births} at the peak."]);
});

test("when: without a dated birth there is a sentence that says so, and no picture", () => {
  const c = ask(when, small, { quality: "nobirth" });
  expect([c.head.key, c.say, c.pic.decades]).toEqual(["No birth with a year", [], []]);
  expect(c.basis.map((s) => s.key)).toContain("{people} without a date of birth not counted.");
});

test("who: the most frequent surname with its share, the occupation only where the file has some", () => {
  const c = ask(who, large);
  expect(c.head.key).toBe("Most frequent name: {name}");
  expect(value(c.head.values!.name)).toBe(c.pic.surnames[0][0]);
  expect(c.say.map((s) => s.key)).toEqual(["{share} % bear it at birth.", "Most frequent occupation: {occ} ({n})."]);
  expect(ask(who, small).say.map((s) => s.key)).toEqual(["{share} % bear it at birth."]);
  expect(ask(who, small).basis.map((s) => s.key)).toContain("{people} without a surname.");
});

test("who: follows the selection", () => {
  const all = ask(who, large).pic.people;
  const some = ask(who, large, { region: ["region", "Neuland"] }).pic.people;
  expect(some).toBeGreaterThan(0);
  expect(some).toBeLessThan(all);
});

// ---- life ----

test("life: the first firm step against the last; steps whose people may still live are left out", () => {
  const c = ask(life, large);
  // Early generations die at about 57, later ones at about 72
  expect(c.head.key).toBe("Life span from five rose from {a} to {b} years (born {from}–{to})");
  expect(value(c.head.values!.a)).toBeLessThan(value(c.head.values!.b) as number);
  expect(c.pic.steps.every((x) => x.open === x.b + 50 > 1926)).toBe(true);
  expect((c.head.values!.a as Part).to).toEqual({ view: "stats", sel: { born: [c.pic.steps[1].b, c.pic.steps[1].b + 49] } });
});

test("life: child mortality before and after the largest jump", () => {
  const c = ask(life, large);
  expect(c.say.map((s) => s.key)).toEqual(["Child mortality: {c0} % before {year}, {c1} % after."]);
  const v = c.say[0].values!;
  // One child in four died in the early families, none later
  expect(v.c0).toBeGreaterThan(10);
  expect(v.c1).toBe(0);
  expect(value(v.year)).toBe("1800");
});

test("life: child mortality only for steps whose families look complete", () => {
  const steps = ask(life, large).pic.steps;
  const at = (b: number) => steps.find((x) => x.b === b)!;
  // Two families with a first child before 1750 are too few to judge
  expect(at(1700).full).toBe(false);
  // Twelve families of four children each look complete
  expect(at(1750).kids).toBe(4);
  expect(at(1750).full).toBe(true);
  // Every person counts once: died young, reached five or end unknown
  steps.forEach((x) => expect(x.young + x.grown).toBe(x.infantN));
});

test("life: every dated life lands in one bar of the ages at death; children who died young in the first", () => {
  const c = ask(life, large);
  const dated = large.P.filter((p) => p.by != null && p.dy != null).length;
  const { bars, centuries } = c.pic.deaths;
  expect(bars.reduce((n, x) => n + x.n, 0)).toBe(dated);
  // Each bar splits into its centuries of birth without remainder
  bars.forEach((x) => expect(x.by.reduce((n, k) => n + k, 0)).toBe(x.n));
  expect(centuries).toEqual([1700, 1800]);
  // The early families each lose their fourth child in its second year
  expect(bars[0]).toMatchObject({ lo: 0, hi: 4 });
  expect(bars[0].by[0]).toBeGreaterThan(0);
});

test("life: a few people give no sentence that sounds firm", () => {
  const c = ask(life, small);
  expect(c.head.key).toBe("Too few dates for a life span");
  expect(c.say).toEqual([]);
  // Enough people overall, but in one step only: an average, no course
  const one = ask(life, large, { born: [1750, 1799] });
  expect(one.head.key).toBe("Life span Ø {v} years");
});

// ---- check ----

test("check: counts the review items of the selection by kind", () => {
  const all = ask(check, large);
  // Wives are invented two years younger or older than their husbands; nothing implausible in it
  expect([all.head.key, all.pic.kinds]).toEqual(["Nothing open", []]);
  expect(all.say.map((s) => s.key)).toEqual(["{q} % of the people have date and place of birth."]);
  expect(all.say[0].values!.q).toBe(100);
  const gaps = ask(check, small);
  expect(gaps.pic.gaps).toEqual({ nobirth: 1, noplace: 1 });
  expect(gaps.say[0].values!.q).toBe(91);
});

test("check: an implausible date is an item, and leads into the review of its kind", () => {
  const d = tiny();
  // Emma, born 1835, becomes a mother of someone born 1820; so does Carl, born 1830, as the father
  const child = d.P.find((p) => p.given === "Fritz")!;
  child.by = 1820;
  child.dy = 1880;
  const c = ask(check, d);
  expect(c.head.key).toBe("{points} to review");
  expect(value(c.head.values!.points)).toBe(2);
  expect(c.pic.kinds).toEqual([["Born before the mother", 1], ["Born before the father", 1]]);
});

// ---- cmp ----

test("cmp: without a comparison of the user, the two regions most people lived in", () => {
  const c = ask(cmp, large);
  // Altland lived about 57 years, Neuland about 72: the head names the longer one and the difference
  expect(c.head.key).toBe("{a}: life span {d} years longer");
  expect(value(c.head.values!.a)).toBe("Neuland");
  const regions = c.pic.sides!.map((s) => s.sel.region?.[1]).sort();
  expect(regions).toEqual(["Altland", "Neuland"]);
  // Two regions of one level: named by the region alone, the level said once
  expect(c.pic.sides!.map((s) => s.name).sort()).toEqual(["Altland", "Neuland"]);
  expect(c.pic.by).toBe("District");
  expect(c.say[0].key).toBe("Compared by {by}, born {from}–{to}.");
  expect(c.basis.map((s) => s.key)).toContain("No comparison chosen: the two regions most people lived in.");
});

test("cmp: a narrowed selection against the group the user chose", () => {
  setData(large);
  const sel = { surname: "Adler" };
  update({ sel });
  const c = cmp(large, selected(sel), { ...context, sel, cmpB: { surname: "Bauer" } });
  expect(c.pic.sides!.map((s) => s.sel)).toEqual([{ surname: "Adler" }, { surname: "Bauer" }]);
  expect((c.head.values!.a as Part).to).toEqual({ compare: [{ surname: "Adler" }, { surname: "Bauer" }] });
});

test("cmp: a selection compared with itself, or one that is a region already, gives the hint", () => {
  setData(large);
  const sel: Sel = { region: ["region", "Altland"] };
  update({ sel });
  expect(cmp(large, selected(sel), { ...context, sel, cmpB: { region: ["region", "Altland"] } }).head.key).toBe("Comparison: choose a group");
  expect(cmp(large, selected(sel), { ...context, sel, cmpB: { region: ["region", "Neuland"] } }).pic.sides!.map((s) => s.sel.region?.[1])).toEqual(["Altland", "Neuland"]);
});

test("regions: one generation elsewhere between two of the same region is no move", () => {
  const b = grown();
  // Those born 1800–1829 are born back in Altland: Altland, Neuland, Altland, Neuland without the rule
  b.P.filter((p) => p.by != null && p.by >= 1800 && p.by < 1830).forEach((p) => (p.bp = "a1"));
  const epochs = regionSequence(b.P, b);
  expect(epochs.map((e) => e.region)).toEqual(["Altland", "Neuland"]);
  expect(epochs[0].to).toBe(1829);
});

test("cmp: one region or too few people: the hint, not a sentence", () => {
  expect(ask(cmp, small).head.key).toBe("Comparison: choose a group");
  expect(ask(cmp, small).pic.sides).toBeNull();
});

// ---- where ----

test("where: the most frequent move, from the parents' centre of life to the own", () => {
  const c = ask(where, large);
  expect(c.head.key).toBe("Most frequent move: {from} → {to}");
  expect([value(c.head.values!.from), value(c.head.values!.to)]).toEqual(["Altland", "Neuland"]);
  // Without coordinates the people are where an element leads to
  expect((c.head.values!.from as Part).to).toEqual({ view: "people", sel: { move: ["Altland", "Neuland"] } });
  // No coordinates and no countries in the test family: no distance, no move abroad. The most
  // frequent place gives way to the moves, the bars and the map name it
  expect(c.say.map((s) => s.key).filter((k) => k !== "Line {line}: {way}.")).toEqual(["{people} between {a} and {b}."]);
  const moved = value(c.say[0].values!.people) as number;
  expect(moved).toBeGreaterThanOrEqual(5);
  expect(moved).toBe(flows(large, large.P)[0].moves.length);
  // The filter of a click finds the same people the sentence counted
  setData(large);
  expect(selected({ move: ["Altland", "Neuland"] }).people.length).toBe(moved);
  expect(c.pic.moves![0]).toMatchObject({ kind: "near", from: "Altland", to: "Neuland", n: moved });
  expect(c.pic.moves![0].a).toHaveLength(moved);
  expect(c.pic.epochs.map((e) => e.region)).toEqual(["Altland", "Neuland"]);
});

test("where: a wedding in another region with a return home is no move", () => {
  const b = grown();
  const p = b.P.find((x) => x.ev.some((e) => e.t === "BIRT") && x.ev.some((e) => e.t === "DEAT"))!;
  const home = p.ev.find((e) => e.t === "BIRT")!.pl!;
  const away = Object.keys(b.PLACES).find((id) => b.PLACES[id].region !== b.PLACES[home].region)!;
  // On the person's own: no parents and no children tell another centre (src/centre.test.ts does)
  [p.famc, p.fams] = [null, []];
  p.ev = [{ t: "BIRT", y: 1800, pl: home }, { t: "MARR", y: 1825, pl: away }, { t: "DEAT", y: 1870, pl: home }];
  expect(relocation(p, b)).toBeNull();
  p.ev = [{ t: "BIRT", y: 1800, pl: home }, { t: "RESI", y: 1830, pl: away }, { t: "DEAT", y: 1870, pl: away }];
  expect(relocation(p, b)).toMatchObject({ from: b.PLACES[home].region, to: b.PLACES[away].region, y: 1830 });
});

test("where: fewer than five who moved give the most frequent place instead", () => {
  const c = ask(where, small);
  expect(c.head.key).toBe("Most frequent place: {place}");
  expect(value(c.head.values!.place)).toBe("Kleindorf");
  expect(c.say.map((s) => s.key)).toEqual(["{events} name it."]);
  expect(ask(where, small, { quality: "noplace" }).head.key).toBe("The file names no places");
});

test("regions one after the other: the same region in a row is one epoch", () => {
  const epochs = regionSequence(large.P, large);
  expect(epochs.length).toBe(2);
  expect(epochs[0].to + 1).toBe(epochs[1].from);
  // Eleven people are no generation to speak for a region
  expect(regionSequence(small.P, small)).toEqual([]);
});

// ---- kin ----

test("kin: the deepest generation of which half is known, from the home person", () => {
  setData(large);
  const start = { id: defaultStart(large)!, chosen: false };
  const c = kin(large, selected({}), { ...context, start });
  // Spouses come from outside: only one of the grandparents' couples is known, a quarter after that
  expect(c.head.key).toBe("{p} % of generation {g} known");
  expect([c.head.values!.p, c.head.values!.g]).toEqual([50, 2]);
  expect(c.pic.gens.map((g) => g.length)).toEqual([2, 4, 8, 16, 32, 64, 128]);
  expect(c.pic.gens[1].filter(Boolean).length).toBe(2);
  expect(c.say[0].key).toBe("Home person: {person}, the centre of the tree; none is chosen.");
  // A gap is an unknown parent of a known person, and names that person
  const [g, i] = Object.keys(c.pic.gapOf)[0].split(":").map(Number);
  expect(c.pic.gens[g - 1][i]).toBeNull();
  expect(large.PI[c.pic.gapOf[`${g}:${i}`]]).toBeDefined();
});

test("kin: a home person without parents says so; a chosen one is named as chosen", () => {
  setData(small);
  const founder = small.P.find((p) => p.given === "Anton")!;
  const c = kin(small, selected({}), { ...context, start: { id: founder.id, chosen: true } });
  expect(c.head.key).toBe("No ancestors of {person} known");
  expect(c.say.map((s) => s.key)).toEqual(["Home person: {person}."]);
  expect(kin(small, selected({}), context).head.key).toBe("No home person");
});

// ---- media ----

const item = (id: number, people: string[], extra: Partial<MediaItem> = {}): MediaItem => ({
  id, originals: [], status: "inside", found: "as-written", refKind: "relative", path: `/m/${id}.jpg`, rel: `${id}.jpg`, name: `${id}.jpg`, kind: "image", size: 1, title: null,
  owners: people, primary: false, refs: 1, candidates: [], anchors: [{ record: people[0] ?? null, people, event: null, source: null, citation: false } as MediaItem["anchors"][number]], year: null, ownYear: false, ...extra,
});

test("media: counts files by where they hang, and follows the selection", () => {
  const [a, b] = [small.P[0], small.P[1]];
  const list = { names: {}, items: [item(1, [a.xref]), item(2, [a.xref], { primary: true }), item(3, [b.xref], { status: "missing" as const }), item(4, [b.xref])] };
  setData(small);
  const all = media(small, selected({}), { ...context, media: list });
  expect(all.head.key).toBe("{n} pictures and documents");
  expect([all.pic.files, all.pic.people, all.pic.nofile]).toEqual([3, 3, 1]);
  expect(all.say.map((s) => s.key)).toEqual(["At people: {p}, at events: {e}.", "Without a file: {x}."]);
  // A person's main picture comes first
  expect(all.pic.thumbs).toEqual([2, 1, 4]);
  const sel = { surname: b.sur };
  update({ sel });
  const one = media(small, selected(sel), { ...context, sel, media: list });
  expect([one.head.key, one.pic.files, one.pic.nofile]).toEqual(["One picture or document", 1, 1]);
});

test("media: a file without media says so and is not hidden", () => {
  const c = ask(media, small);
  expect([c.head.key, c.say]).toEqual(["The file names no media", []]);
});

// ---- the head of the profile, and all of it together ----

test("hero: people, generations and years; the regions only where there are two", () => {
  setData(large);
  const h = hero(large, selected({}), context);
  // The last of them died around 1930: nobody is taken for living
  expect(h.intro.map((s) => s.key)).toEqual(["{people} in {generations}, {y0} to {y1}.", "Homes one after the other: {path}."]);
  expect(h.intro[1].values!.path).toBe("Altland → Neuland");
  expect([h.places, h.regions]).toEqual([4, 2]);
  setData(small);
  const few = hero(small, selected({}), context);
  expect(few.intro.map((s) => s.key)).toEqual(["{people} in {generations}, {y0} to {y1}."]);
  expect(few.years).toEqual([1800, 1934]);
});

test("a file with few people gives no sentence that needs a minimum", () => {
  setData(small);
  const s = selected({});
  const c = { ...context, start: { id: defaultStart(small)!, chosen: false } };
  const said = (Object.keys(REGISTRY) as ModuleId[]).flatMap((id) => {
    const m = REGISTRY[id].build(small, s, c);
    return [m.head, ...m.say].map((x) => x.key);
  });
  // What eleven people can carry: counts, the most frequent, and that the rest is too thin
  expect(said.sort()).toEqual([
    "Comparison: choose a group",
    "Most births in the {decade}s",
    "Most frequent name: {name}",
    "Most frequent place: {place}",
    "Nothing open",
    "Home person: {person}, the centre of the tree; none is chosen.",
    "The file names no media",
    "The gaps lie on the father's side.",
    "Too few dates for a life span",
    "{births} at the peak.",
    "{events} name it.",
    "{p} % of generation {g} known",
    "{q} % of the people have date and place of birth.",
    "{share} % bear it at birth.",
  ].sort());
});
