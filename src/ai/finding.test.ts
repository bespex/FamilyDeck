// Explaining a finding (T145): the cause that was put in is among those named, no sentence rests on
// something wrong, and no value is the AI's own. The answers are real ones, written down once (Claude
// Sonnet, 2026-12-23) for invented families.
import { beforeEach, expect, test } from "vitest";
import "../criteria/list";
import type { AiInfo } from "../backend";
import { data, setData, type Data } from "../data";
import { nm } from "../select";
import { readingsOf, slips } from "../readings";
import { reviewOf } from "../review";
import { livesOf } from "../share/living";
import answers from "../testdata/findings-answers.json";
import { findingOf, KNOWN } from "../testdata/findings";
import { caseOf, explained, explains, findingDraft, type Weighed } from "./finding";
import { check, type Release } from "./release";

beforeEach(() => setData(null));
const ai = { destination: "x" } as AiInfo;
const free = (living: boolean): Release => ({ destination: "x", to: "x", living, at: 1 });
const each = (f: (k: (typeof KNOWN)[number], d: Data, a: Weighed) => void) =>
  KNOWN.forEach((k, i) => {
    const d = k.data();
    setData(d);
    f(k, d, answers[i] as Weighed);
  });

test("the slip that was put in is among the readings, and every reading settles the finding", () => {
  each((k, d) => {
    const all = readingsOf(findingOf(k, d)!, d);
    if (k.year) expect(all.map((r) => r.year), k.name).toContain(k.year);
    for (const r of all) expect(r.also, k.name).toBeGreaterThanOrEqual(0);
  });
  expect(slips(1784).slice(0, 4)).toEqual([{ year: 1748, slip: "swapped" }, { year: 1874, slip: "swapped" }, { year: 1684, slip: "century" }, { year: 1884, slip: "century" }]);
  expect(slips(900)).toEqual([]);
});

test("no reading gives anybody of the demo an impossible life, not even where a date was uncertain", () => {
  const d = data();
  let n = 0;
  for (const item of reviewOf(d).filter((x) => x.area !== "places"))
    for (const r of readingsOf(item, d)) {
      const p = d.PI[r.option.entity];
      if (!p || r.year == null) continue;
      const born = r.option.targetKey === "birth:0" ? r.year : p.by, died = r.option.targetKey === "death:0" ? r.year : p.dy;
      if (born != null && died != null) n++, expect(died - born, nm(p)).toBeGreaterThanOrEqual(0), expect(died - born, nm(p)).toBeLessThanOrEqual(120);
    }
  expect(n).toBeGreaterThan(5);
});

test("the real cause is named, first in most cases, and the value with it", () => {
  let first = 0;
  each((k, d, a) => {
    const c = caseOf(findingOf(k, d)!, d, livesOf(d), false), e = explained(c, a, d);
    const at = e.causes.findIndex((x) => k.right.includes(x.sort));
    expect(at, k.name).toBeGreaterThanOrEqual(0);
    if (!at) first++;
    if (k.year) expect(e.causes.map((x) => x.reading?.year), k.name).toContain(k.year);
    // A value only out of the list
    for (const x of e.causes) if (x.reading) expect(c.readings).toContain(x.reading);
  });
  expect(first).toBeGreaterThanOrEqual(11);
});

test("right sentences are not doubted, and what is wrong in one is found", () => {
  const doubts: string[] = [];
  each((_, d, a) => {
    const e = explained(caseOf(findingOf(_, d)!, d, livesOf(d), false), a, d);
    for (const l of [...e.causes.flatMap((x) => [x.title, ...x.pro, ...x.con]), ...e.check]) doubts.push(...l.doubt);
  });
  expect(doubts.length).toBeLessThanOrEqual(4);
  const k = KNOWN[2], d = k.data();
  setData(d);
  const c = caseOf(findingOf(k, d)!, d, livesOf(d), false);
  const doubt = (text: string, facts = ["e1"]) => explained(c, { causes: [{ title: "x", sort: "date", reading: "v9", for: [{ text, facts }] }] }, d).causes[0];
  expect(doubt("[p1:Trientje] wurde 1709 geboren.").pro[0].doubt).toEqual([]);
  expect(doubt("[p1:Trientje] wurde 1733 geboren.").pro[0].doubt).toEqual(["1733"]);
  expect(doubt("[p1:Kunigunde] wurde 1709 geboren.").pro[0].doubt).toEqual(["Kunigunde"]);
  expect(doubt("[p1:Trientje] kam drei Jahre später.").pro[0].doubt).toEqual(["drei"]);
  expect(doubt("Das kommt vor.", []).pro[0].doubt).toEqual([""]);
  expect(doubt("x").reading).toBe(null);
});

test("nothing about somebody who may be alive goes out without their release", () => {
  const d = data(), life = livesOf(d);
  let held = 0, sent = 0;
  for (const item of reviewOf(d).filter(explains).slice(0, 60)) {
    const draft = findingDraft(caseOf(item, d, life, false), "de"), v = check(draft, ai, free(false), d, life);
    if (v.ok) sent++, expect(v.living).toEqual([]);
    else held++, expect(v).toMatchObject({ why: "living" });
    expect(check(draft, ai, null, d, life).ok).toBe(false);
    // Whoever it is about has a number in it
    expect(draft.input[0].text, nm(d.PI[item.p])).toMatch(/^f1 about p1/);
  }
  expect(sent).toBeGreaterThan(20);
  console.info(`held ${held}, sent ${sent}`);
});
