// Questions about the tree (T140): right answers from recorded rounds, nobody who may be alive
// without the release, and no figure passes that nothing holds. The rounds are real ones, written
// down once (Claude Haiku, 2026-12-23).
import { beforeEach, expect, test } from "vitest";
import "../criteria/list";
import type { AiInfo } from "../backend";
import { data, setData } from "../data";
import { nm, startPerson } from "../select";
import { livesOf } from "../share/living";
import { update } from "../store";
import rounds from "../testdata/asks-answers.json";
import { ASKS } from "../testdata/asks";
import { begin, draftFor, ROUNDS, take, type Round, type Talk } from "./explore";
import { check, type Release } from "./release";

beforeEach(() => {
  setData(null);
  update({ regionLevel: "land", start: null });
});
const ai = { destination: "x" } as AiInfo;
const free = (living: boolean): Release => ({ destination: "x", to: "x", living, at: 1 });
const life = () => livesOf(data());
const alive = (id: string) => life().get(id)!.state !== "dead";
const step = (k: Talk, ...steps: Round["steps"] & object) => take({ steps }, k, life());

test("questions get the answer the data hold, and every round could go out", () => {
  const wrong: string[] = [];
  ASKS.forEach((x, i) => {
    let k = begin(x.q, !!x.living, life());
    for (const a of rounds[i] as unknown as Round[]) {
      const v = check(draftFor(k, life()), ai, free(!!x.living), data(), life());
      expect(v.ok, x.q).toBe(true);
      if (!x.living) expect(v.living, x.q).toEqual([]);
      k = take(a, k, life());
    }
    if (!k.reply || !x.ok(k)) wrong.push(x.q);
  });
  expect(wrong).toEqual([]);
});

test("nothing goes out without the release, not even the bare question", () => {
  const draft = draftFor(begin("Wer wurde am ältesten?", false, life()), life());
  expect(check(draft, ai, null, data(), life())).toMatchObject({ ok: false, why: "release" });
  expect(check(draft, ai, { ...free(true), destination: "y" }, data(), life())).toMatchObject({ ok: false, why: "moved" });
});

test("without their release those who may be alive are never met", () => {
  const d = data(), me = startPerson()!.id;
  expect(alive(me)).toBe(true);
  let k = begin("Wer?", false, life());
  k = step(k, { op: "filter", conditions: [{ field: "born", from: 1950 }] }, { op: "person", person: "me" }, { op: "relatives", of: 2, relation: "siblings" }, { op: "relatives", person: "me", relation: "parents" }, { op: "tally", by: "surname" });
  k = take({ steps: [{ op: "relatives", of: 1, relation: "parents" }], show: [1, 2, 3, 4, 6] }, k, life());
  expect(k.seen.length).toBeGreaterThan(0);
  expect(k.seen.filter(alive)).toEqual([]);
  expect([...k.sets[0]!].filter(alive)).toEqual([]);
  expect(k.sets[2]!.size).toBe(0);
  const draft = draftFor(k, life());
  expect(check(draft, ai, free(false), d, life())).toEqual({ ok: true, living: [] });
  const text = draft.input.map((p) => p.text).join("\n");
  expect(text).not.toContain(nm(d.PI[me]));
  expect(text).toMatch(/left out/);
});

test("a question that names somebody who may be alive is held back, and goes out without the name when released", () => {
  const d = data(), one = d.P.find((p) => alive(p.id) && d.P.filter((q) => nm(q) === nm(p)).length === 1)!;
  const q = `Was weiß man über ${nm(one)}?`;
  expect(check(draftFor(begin(q, false, life()), life()), ai, free(false), d, life())).toEqual({ ok: false, why: "living", living: [one.id] });
  const draft = draftFor(begin(q, true, life()), life());
  expect(check(draft, ai, free(true), d, life())).toEqual({ ok: true, living: [one.id] });
  expect(draft.input.map((p) => p.text).join(" ")).not.toContain(one.sur);
});

test("whoever may be alive and is met on the way is named before the next request", () => {
  const d = data(), me = startPerson()!.id;
  let k = begin("Wie heißen meine Geschwister?", true, life());
  expect(check(draftFor(k, life()), ai, free(true), d, life())).toEqual({ ok: true, living: [] });
  k = step(k, { op: "relatives", person: "me", relation: "siblings" });
  const v = check(draftFor(k, life()), ai, free(true), d, life());
  const siblings = d.FI[d.PI[me].famc!].ch.filter((x) => x !== me && alive(x));
  expect(v).toEqual({ ok: true, living: siblings });
  expect(siblings.length).toBeGreaterThan(0);
  // Taken back in between: held
  expect(check(draftFor(k, life()), ai, free(false), d, life())).toMatchObject({ ok: false, why: "living" });
});

test("a figure or a person nothing holds is marked", () => {
  let k = begin("Wer wurde am ältesten?", false, life());
  k = step(k, { op: "most", by: "age", n: 1 });
  const p = data().PI[k.seen[0]];
  const say = (text: string, facts: string[] = []) => take({ sentences: [{ text, facts }] }, k, life()).reply!.sentences[0];
  expect(say(`[p1] starb ${p.dy}.`).doubt).toEqual([]);
  expect(say(`[p1] starb ${p.dy! - 7}.`).doubt).toEqual([String(p.dy! - 7)]);
  expect(say(`p1 starb in den ${Math.floor(p.dy! / 10) * 10}er Jahren.`).doubt).toEqual([]);
  expect(say("[p77] war älter.").doubt).toEqual(["p77"]);
  expect(say("[p1] lebte lange [e1].", ["e1", "e999"])).toMatchObject({ parts: [{ person: p.id }, " lebte lange."], doubt: [] });
  expect(say("[p1] lebte lange [e1].", ["e1", "e999"]).facts.map((f) => f.id)).toEqual(["e1"]);
});

test("steps that make no sense are told, not taken, and the rounds end", () => {
  let k = begin("Kinder von Anna Zzyzx?", false, life());
  k = step(k, { op: "relatives", of: 9, relation: "children" }, { op: "between", person: "p5", person2: "me" }, { op: "tally", by: "constructor" }, { op: "nonsense" }, { op: "filter", conditions: [{ field: "sex", value: "F" }] });
  expect(k.sets.map((s) => !!s)).toEqual([false, false, false, false, true]);
  expect(k.log.slice(0, 4).every((l) => l.includes("not possible"))).toBe(true);
  while (!k.reply) k = step(k, { op: "tally", by: "surname" });
  expect(k.round).toBe(ROUNDS);
  expect(k.reply.sentences).toEqual([]);
});

test("many people: some are shown, all are counted, and all become the filter", () => {
  let k = begin("Alle Frauen", false, life());
  k = step(k, { op: "filter", conditions: [{ field: "sex", value: "F" }] });
  expect(k.seen.length).toBe(40);
  expect(k.log[0]).toMatch(/only 40 of them shown/);
  k = step(k, { op: "relatives", of: 1, relation: "children" }, { op: "between", person: "p1", person2: "p2" });
  for (let i = 0; i < 5; i++) k = step(k, { op: "filter", conditions: [{ field: "born", from: 1700 + i * 40, to: 1735 + i * 40 }] });
  expect(k.seen.length).toBeLessThanOrEqual(160);
  expect(draftFor(k, life()).input.reduce((n, p) => n + p.text.length, 0)).toBeLessThan(60_000);
  expect(take({ sentences: [{ text: "Viele." }], people_of_step: 2 }, k, life()).reply!.people.length).toBe(k.sets[1]!.size);
});

test("a question starts from what stands beside it, without anybody who may be alive", () => {
  const d = data(), some = d.P.slice(0, 200).map((p) => p.id), dead = some.filter((id) => !alive(id)), me = startPerson()!.id;
  const beside = [{ text: "the person whose details are open", ids: [me] }, { text: "the people the filter leaves", ids: some }];
  let k = begin("Wer von ihnen wurde am ältesten?", false, life(), {}, d, beside);
  // The home person may be alive: only the filter is left, numbered apart from the AI's own steps
  expect(k.sets.map((s) => s!.size)).toEqual([dead.length]);
  const draft = draftFor(k, life());
  expect(check(draft, ai, free(false), d, life())).toEqual({ ok: true, living: [] });
  expect(draft.input.find((x) => x.name === "log")!.text).toContain(`101 (the people the filter leaves) -> ${dead.length} people`);
  // Only to read about them
  expect(step(k, { op: "filter", of: 101 }).sets[1]).toEqual(k.sets[0]);
  k = step(k, { op: "most", of: 101, by: "age" }, { op: "filter", of: 1, conditions: [{ field: "born", to: 2000 }] });
  expect(k.log.map((l) => l.slice(0, 2)).slice(-2)).toEqual(["1 ", "2 "]);
  expect(k.sets[2]).toEqual(k.sets[1]);
  // A number nothing has is no step, and an answer may name either kind
  expect(step(k, { op: "relatives", of: 107, relation: "children" }).sets[3]).toBeNull();
  expect(take({ sentences: [{ text: "Ja." }], people_of_step: 2 }, k, life()).reply!.people).toEqual([...k.sets[2]!]);
  expect([...k.sets[1]!].every((id) => dead.includes(id))).toBe(true);
  // Nothing beside it: the request is the one it always was
  expect(draftFor(begin("Wer?", false, life()), life()).input.some((x) => x.name === "log")).toBe(false);
});
