// Filters in one's own words (T135): no name of the project goes out, what comes back means what was
// asked, and what cannot be said as a filter is said. The answers are real ones, written down once
// (crates/familydeck-ai/examples/answers.rs, Claude Haiku, 2026-12-23).
import { beforeEach, expect, test } from "vitest";
import "../criteria/list";
import type { AiInfo } from "../backend";
import { data, setData } from "../data";
import { count } from "../select";
import { livesOf } from "../share/living";
import { update } from "../store";
import answers from "../testdata/filter-answers.json";
import { QUESTIONS } from "../testdata/questions";
import { build, draftOf, mask, type Cond, type FilterAnswer } from "./filter";
import { check } from "./release";
import { joined } from "./tasks/filter";

beforeEach(() => {
  setData(null);
  update({ regionLevel: "land", start: null });
});
const ai = { destination: "x" } as AiInfo;
const one = (c: Cond, names = {}, picks = {}) => build({ conditions: [c], unmet: [] }, names, picks);

test("forty questions become the filter they mean, but for a few", () => {
  const wrong = QUESTIONS.filter((x, i) => !x.ok(build(answers[i] as FilterAnswer, mask(x.q, data()).names))).map((x) => x.q);
  expect(wrong.length, wrong.join("\n")).toBeLessThanOrEqual(6);
});

test("no name of the project goes out, and no release is needed", () => {
  const d = data(), life = livesOf(d);
  const names = new Set(d.P.flatMap((p) => [p.sur, ...p.given.split(" ")]));
  for (const x of QUESTIONS) {
    const draft = draftOf(mask(x.q, d));
    expect(check(draft, ai, null, d, life), x.q).toEqual({ ok: true, living: [] });
    for (const w of draft.input.map((p) => p.text).join(" ").match(/[\p{L}]+/gu)!) expect(names.has(w), `${x.q}: ${w}`).toBe(false);
  }
  // Somebody who may be alive, in every form of the name
  const alive = d.P.find((p) => life.get(p.id)!.state !== "dead" && p.given && p.sur)!;
  const first = alive.given.split(" ")[0];
  for (const q of [`Vorfahren von ${alive.given} ${alive.sur}`, `${first} ${alive.sur}s Vorfahren`, `vorfahren von ${first.toLowerCase()} ${alive.sur.toLowerCase()}`, `${first}s Nachkommen`]) {
    const m = mask(q, d);
    expect(m.text, q).toMatch(/N1/);
    expect(check(draftOf(m), ai, null, d, life), q).toEqual({ ok: true, living: [] });
  }
});

test("what is a name and what only looks like one", () => {
  const d = data(), of = (q: string) => mask(q, d);
  expect(of("Müller, die Schmied waren").names).toMatchObject({ N1: { occ: "Müller" } });
  expect(of("alle, die lange lebten").text).toBe("alle, die lange lebten");
  const twice = of("Hölscher und noch einmal Hölscher");
  expect(twice.text).toBe("N1 und noch einmal N1");
  const nobody = of("Nachkommen von Anna Zzyzx");
  expect(nobody.names.N1).toMatchObject({ given: "Anna" });
  expect(of("").text).toBe("");
});

test("one of several people of a name is chosen by the user", () => {
  const m = mask("Nachkommen von Anna Szameitat", data());
  const cond = { field: "descendants", person: "N1" };
  const b = one(cond, m.names);
  expect(b.choices).toHaveLength(1);
  expect(b.sel.branch).toBe(b.choices[0].options[0][0]);
  const other = b.choices[0].options[1][0];
  expect(one(cond, m.names, { "person:N1": other }).sel.branch).toBe(other);
  expect(one(cond, m.names, { "person:N1": "nobody" }).sel.branch).toBe(b.sel.branch);
});

test("nothing is dropped or widened in silence", () => {
  const says = (c: Cond, names = {}) => {
    const b = one(c, names);
    expect(Object.keys(b.sel), JSON.stringify(c)).toEqual([]);
    expect(b.misses.length, JSON.stringify(c)).toBe(1);
  };
  says({ field: "place", text: "Atlantis" });
  says({ field: "place" });
  says({ field: "occupation", text: "Astronaut" });
  says({ field: "born" });
  says({ field: "born", from: 1900, to: 1800 });
  says({ field: "sex", value: "x" });
  says({ field: "made-up" });
  says({ field: "ancestors" });
  says({ field: "ancestors", person: "N7" });
  says({ field: "place", text: "Atlantis", box: [9, 51, 7, 52] });
  // Anywhere in the life is wider than born there: said, and never turned round
  update({ regionLevel: "region" });
  const wide = one({ field: "deathplace", text: "Hessen" });
  expect(wide.sel.region).toBeTruthy();
  expect(wide.notes).toHaveLength(1);
  says({ field: "deathplace", text: "Hessen", not: true });
  // Two of a kind cannot both hold
  const two = build({ conditions: [{ field: "sex", value: "M" }, { field: "sex", value: "F" }], unmet: ["N1 zuerst"] }, { N1: { typed: "Anna" } });
  expect(two.sel).toEqual({ sex: "M" });
  expect(two.misses).toHaveLength(2);
  expect(two.misses[1]).toBe("Anna zuerst");
  // Both gaps at once hold side by side
  const gaps = build({ conditions: [{ field: "no-birth" }, { field: "no-birth-place" }], unmet: [] }, {});
  expect(gaps.misses).toEqual([]);
  expect(count(gaps.sel)).toBe(data().P.filter((p) => p.bq === "none" && !p.bp).length);
});

test("added to the filter that holds, the newer condition of a kind counts", () => {
  expect(joined({ sex: "M", surname: "A", not: ["sex", "surname"], crit: { twins: { v: true } } }, { sex: "F", crit: { emigrated: { v: true } } })).toEqual({ sex: "F", surname: "A", not: ["surname"], crit: { twins: { v: true }, emigrated: { v: true } } });
});
