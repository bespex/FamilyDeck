// The workshop's logic (T138): what goes out, that a report keeps what it was written from, and that
// the living stay out or are named.
import { beforeEach, expect, test } from "vitest";
import "../criteria/list";
import type { AiInfo } from "../backend";
import { data, setData } from "../data";
import { nm } from "../select";
import { livesOf } from "../share/living";
import { check, type Release } from "./release";
import * as R from "./report";

beforeEach(() => setData(null));
const ai = { destination: "x" } as AiInfo;
const free = (living: boolean): Release => ({ destination: "x", to: "x", living, at: 1 });
const life = () => livesOf(data());
/** Withheld from the report about Peter, and nobody in it is called the same. */
const sabine = () => peter().list.withheld.find((id) => nm(data().PI[id]) === "Sabine Kretschmer")!;
const one = (name: string, by: number) => data().P.find((p) => nm(p) === name && p.by === by)!.id;
const peter = (living = false) => R.begin("life", R.peopleFor("life", one("Peter Kretschmer", 1926), data()), "Ein Lebensbild", living, "m", data(), life());
const full = (living = false) => {
  const r = R.outlined(peter(living), { title: "T", sections: [{ title: "A", about: "a" }, { title: "B", about: "b" }] });
  const born = r.list.facts.find((f) => f.who[0] === "p1" && f.kind === "BIRT")!.id;
  return { born, r: R.written(r, { sections: [{ sentences: [{ text: "[p1:Peter] wurde 1926 geboren.", kind: "fact", facts: [born] }] }, { sentences: [{ text: "[p1:Peter] wurde 1933 geboren.", kind: "fact", facts: [born] }, { text: "Es war eine andere Zeit.", kind: "background", facts: [] }] }] }) };
};

test("whom a life and a line are about", () => {
  const d = data(), id = one("Peter Kretschmer", 1926);
  const names = (t: R.Template) => R.peopleFor(t, id, d).map((x) => nm(d.PI[x]));
  expect(names("life")[0]).toBe("Peter Kretschmer");
  expect(names("life")).toEqual(expect.arrayContaining(["August Kretschmer", "Minna Scholz", "Hedwig Buttgereit", "Paul Kretschmer"]));
  // The direct line first, so that a cap never cuts it
  expect(names("line").slice(0, 4)).toEqual(["Peter Kretschmer", "August Kretschmer", "Paul Kretschmer", "Wilhelm Kretschmer"]);
  for (const p of d.P) expect(R.peopleFor("line", p.id, d).length).toBeLessThanOrEqual(R.MAX_PEOPLE);
});

test("every request needs the release and holds nobody who may be alive without theirs", () => {
  const { r } = full(), me = sabine();
  expect(r.list.living).toEqual([]);
  expect(r.list.withheld).toContain(me);
  for (const draft of [R.outlineDraft(r), R.writeDraft(r), R.sectionDraft(r, r.sections[1].id, "kürzer")]) {
    expect(draft.strong).toBe(true);
    expect(check(draft, ai, null, data(), life())).toMatchObject({ ok: false, why: "release" });
    expect(check(draft, ai, free(false), data(), life())).toEqual({ ok: true, living: [] });
    // Named by the user in a wish or a change all the same: held
    const named = { ...draft, input: [...draft.input, { name: "change", text: `mehr über ${nm(data().PI[me])}` }] };
    expect(check(named, ai, free(false), data(), life())).toMatchObject({ ok: false, why: "living" });
  }
  const all = full(true).r;
  expect(check(R.writeDraft(all), ai, free(true), data(), life())).toMatchObject({ ok: true, living: expect.arrayContaining([me]) });
  // Taken back later: the report kept them, but they do not go out again
  expect(check(R.writeDraft(all), ai, free(false), data(), life())).toMatchObject({ ok: false, why: "living" });
});

test("one section is written anew, the others stay, and the version before comes back", () => {
  const { r, born } = full(), id = r.sections[1].id;
  const draft = R.sectionDraft(r, id, "kürzer"), part = (n: string) => draft.input.find((p) => p.name === n)?.text;
  expect(part("change")).toBe("kürzer");
  expect(part("section")).toContain("1933");
  expect(part("other sections")).toContain("1926");
  const next = R.rewritten(r, id, { title: "B2", sentences: [{ text: "Neu.", kind: "fact", facts: [born] }] });
  expect(next.sections[0]).toBe(r.sections[0]);
  expect(next.sections[1]).toMatchObject({ title: "B2", before: { title: "B" } });
  expect(R.swapped(next.sections[1])).toMatchObject({ title: "B", before: { title: "B2" } });
  // An empty answer takes nothing away
  expect(R.rewritten(r, id, { title: "", sentences: [] }).sections[1]).toEqual(r.sections[1]);
});

test("what has to be looked at, until the user says so", () => {
  const { r, born } = full(), d = data();
  expect(R.open(r, d)).toBe(1);
  const bad = r.sections[1].sentences[0];
  expect(R.doubts(bad, r.list, d).map((x) => x.why)).toEqual(["figure"]);
  expect(R.doubts({ ...bad, ok: true }, r.list, d)).toEqual([]);
  expect(R.doubts({ ...bad, kind: "own" }, r.list, d)).toEqual([]);
  expect(R.doubts({ text: "Kunibert kam 1926 dazu.", kind: "fact", facts: [born] }, r.list, d).map((x) => x.why)).toContain("name");
  expect(R.doubts({ text: "Im Jahr 1926 begann alles.", kind: "fact", facts: [born] }, r.list, d).map((x) => x.why)).toEqual(["nobody named"]);
});

test("a report survives being kept, and the finished text names no numbers and warns of the living", () => {
  const { r } = full();
  expect(R.parseReports(JSON.parse(JSON.stringify([r, { id: 1 }, null])))).toEqual([JSON.parse(JSON.stringify(r))]);
  expect(R.parseReports("x")).toEqual([]);
  const text = R.plainText(r, "Fuß");
  expect(text).toContain("Peter wurde 1926 geboren.");
  expect(text).not.toMatch(/\[p\d/);
  expect(R.htmlText({ ...r, title: "<b>" }, "")).toContain("<h1>&lt;b&gt;</h1>");
  expect(R.aliveIn(r, data(), life())).toEqual([]);
  const me = sabine();
  // Written into it by the user
  const own = { ...r, sections: [{ ...r.sections[0], sentences: [{ text: `Seine Tochter ist ${nm(data().PI[me])}.`, kind: "own" as const, facts: [] }] }] };
  expect(R.aliveIn(own, data(), life())).toEqual([me]);
});
