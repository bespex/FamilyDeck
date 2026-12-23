// Going on from an answer (T141) and the longest line: who is meant, what goes out, and that nobody
// who may be alive slips in with the talk.
import { beforeEach, expect, test } from "vitest";
import "../criteria/list";
import type { AiInfo } from "../backend";
import { data, setData, type Data } from "../data";
import { longestLines } from "../graph/model";
import { looksFor } from "../looks/model";
import { nm, startPerson } from "../select";
import { livesOf } from "../share/living";
import { update } from "../store";
import { TALKS } from "../testdata/asks";
import talks from "../testdata/talks-answers.json";
import { begin, draftFor, goOn, take, type Round, type Talk } from "./explore";
import { mask, maskOn } from "./filter";
import { check, type Release } from "./release";
import { TASKS } from "./tasks";

beforeEach(() => {
  setData(null);
  update({ regionLevel: "land", start: null, sel: {} });
});
const ai = { destination: "x" } as AiInfo;
const free = (living: boolean): Release => ({ destination: "x", to: "x", living, at: 1 });
const life = () => livesOf(data());
const alive = (id: string) => life().get(id)!.state !== "dead";
const step = (k: Talk, ...steps: Round["steps"] & object) => take({ steps }, k, life());
const sent = (k: Talk) => draftFor(k, life()).input.map((p) => p.text).join("\n");

/** People by "child: parents", everybody of one family tree. */
const small = (of: Record<string, string[]>): Pick<Data, "PI" | "FI"> => {
  const PI: Record<string, { id: string; fams: string[] }> = {}, FI: Record<string, { ch: string[] }> = {};
  for (const id of new Set(Object.entries(of).flatMap(([c, ps]) => [c, ...ps]))) PI[id] = { id, fams: [] };
  for (const [c, ps] of Object.entries(of)) if (ps.length) (FI[`f${c}`] = { ch: [c] }), ps.forEach((p) => PI[p].fams.push(`f${c}`));
  return { PI, FI } as unknown as Pick<Data, "PI" | "FI">;
};

test("the longest line: one whole line first, everybody on the others too, and an error of the file does not hang it", () => {
  const d = small({ b: ["a"], c: ["b"], d1: ["c"], d2: ["c"], x: ["a"], y: ["x"] });
  expect(longestLines(d, Object.keys(d.PI))).toEqual({ line: ["a", "b", "c", "d1"], all: ["a", "b", "c", "d1", "d2"], ends: 2 });
  // Only among the ones asked about
  expect(longestLines(d, ["a", "x", "y", "c"]).line).toEqual(["a", "x", "y"]);
  expect(longestLines(d, [])).toEqual({ line: [], all: [], ends: 0 });
  // p and q are each other's parent
  const wrong = small({ p: ["q"], q: ["p"], b: ["a"] });
  expect(longestLines(wrong, Object.keys(wrong.PI)).line).toEqual(["a", "b"]);
});

test("the longest line is a step, and its looks are the way up, the marks in the tree and all of its people", () => {
  let k = step(begin("Längste Kette?", false, life()), { op: "line" });
  const x = longestLines(data(), data().P.map((p) => p.id).filter((id) => !alive(id)));
  expect(k.log[0]).toContain(`the longest line has ${x.line.length} generations`);
  // Shown in their order: the AI can tell the first from the last
  expect(k.seen.slice(0, x.line.length)).toEqual(x.line);
  // The ends alone are named; the line is the answer
  k = take({ sentences: [{ text: `Sie führt über ${x.line.length} Generationen von [p1] bis [p${x.line.length}].` }], people: ["p1", `p${x.line.length}`] }, k, life());
  expect(k.reply!.sentences[0].doubt).toEqual([]);
  // Dozens of lines are as long here: one is shown, the others are counted
  expect(x.all.length).toBeGreaterThan(40);
  expect(k.log[0]).toContain(`${x.ends - 1} more last descendants`);
  expect(k.reply!.people).toEqual(x.line);
  const looks = looksFor({ asked: k.label, people: k.reply!.people, took: k.took }, data());
  expect(looks.map((l) => l.view)).toEqual(["graph", "tree", "people"]);
  expect(looks[0].set).toMatchObject({ focus: x.line.at(-1), graphTarget: x.line[0], graphMode: "path" });
  for (const l of looks.slice(1)) expect((l.sel!.list as [string, string[]])[1].length).toBe(x.line.length);
});

test("a question goes on from the answer: whom it was about, what was said, and the same placeholders", () => {
  const d = data(), who = d.P.find((p) => nm(p) === "Christina Scholz" && p.by === 1701)!;
  let k = step(begin(`Wer waren die Kinder von ${nm(who)}, geboren 1701?`, false, life(), { "person:N1": who.id }), { op: "person", person: "N1" }, { op: "relatives", of: 1, relation: "children" });
  k = take({ sentences: [{ text: `N1 hatte ${k.sets[1]!.size} Kinder, darunter [p1].` }], people_of_step: 2 }, k, life());
  expect(k.reply!.sentences[0].parts[0]).toContain(nm(who));
  const on = goOn(`Und die Enkel von ${nm(who)}?`, k, false, life());
  expect([...on.sets[0]!].sort()).toEqual([...k.reply!.people].sort());
  expect(on.masked.text).toBe("Und die Enkel von N1?");
  expect(on.picks["person:N1"]).toBe(who.id);
  const text = sent(on);
  expect(text).toContain("101 (the people of your last answer)");
  expect(text).toMatch(/Question: Wer waren die Kinder von N1, geboren 1701\?\nYour answer: N1 hatte \d+ Kinder, darunter \[p1\]\./);
  // Their facts go along: a question about them needs no looking up
  expect(on.seen).toContain(k.seen[0]);
  expect(check(draftFor(on, life()), ai, free(false), d, life())).toEqual({ ok: true, living: [] });
  // A figure said before may be said again
  expect(take({ sentences: [{ text: `Es waren ${k.sets[1]!.size}.` }] }, on, life()).reply!.sentences[0].doubt).toEqual([]);
});

test("only the last questions are told, however long one goes on", () => {
  let k = begin("Frage 0?", false, life());
  for (let i = 1; i < 9; i++) k = goOn(`Frage ${i}?`, take({ sentences: [{ text: "Ja." }] }, k, life()), false, life());
  expect(k.earlier.map((x) => x.text)).toEqual([4, 5, 6, 7].map((n) => `Frage ${n}?`));
});

test("those who may be alive are named again with each question, and leave the talk with their release", () => {
  const d = data(), me = startPerson()!.id;
  let k = step(begin("Wie heißen meine Geschwister?", true, life()), { op: "relatives", person: "me", relation: "siblings" });
  k = take({ sentences: [{ text: "Das sind [p1]." }], people_of_step: 1 }, k, life());
  const siblings = k.reply!.people.filter(alive);
  expect(siblings.length).toBeGreaterThan(0);
  const on = goOn("Und deren Kinder?", k, true, life());
  expect(check(draftFor(on, life()), ai, free(true), d, life())).toEqual({ ok: true, living: expect.arrayContaining(siblings) });
  // Taken back in between
  const off = goOn("Und deren Kinder?", k, false, life()), draft = draftFor(off, life());
  expect(check(draft, ai, free(false), d, life())).toEqual({ ok: true, living: [] });
  expect(off.earlier).toEqual([]);
  expect(off.seen).toEqual([]);
  expect(off.sets).toEqual([]);
  for (const id of [...siblings, me]) expect(sent(off)).not.toContain(nm(d.PI[id]));
});

test("a filter goes on with the questions and steps of before, and with nothing out of the project", () => {
  const d = data(), sur = d.P[0].sur, steps = [{ op: "filter", conditions: [{ field: "surname", text: "N1" }] }];
  const one = TASKS.filter.prepare(`Alle ${sur}`, false, {}, []);
  const two = TASKS.filter.follow("Nur die Männer davon", false, {}, { answer: { steps, unmet: [] }, keep: one.keep }, []);
  expect(two.draft.level).toBe(0);
  expect(check(two.draft, ai, null, d, life())).toEqual({ ok: true, living: [] });
  const text = two.draft.input.map((p) => p.text).join("\n");
  expect(text).not.toContain(sur);
  expect(text).toContain('Alle N1 -> [{"op":"filter"');
});

test("a new name gets the next placeholder, a known one keeps its own", () => {
  const d = data(), [a, b] = [...new Set(d.P.map((p) => p.sur))];
  const m = maskOn(mask(`Alle ${a}`, d), `Sind ${b} mit ${a} verwandt?`, d);
  expect(m.text).toBe("Sind N2 mit N1 verwandt?");
  expect([m.names.N1.typed, m.names.N2.typed]).toEqual([a, b]);
});

// Real rounds (Claude Haiku, 2026-12-23), as in explore.test.ts
test("talks get the answer the data hold, and every round could go out", () => {
  const wrong: string[] = [];
  TALKS.forEach((x, i) => {
    let k!: Talk, before!: Talk;
    x.q.forEach((q, t) => {
      before = k;
      k = t ? goOn(q, k, false, life()) : begin(q, false, life());
      for (const a of talks[i][t] as unknown as Round[]) {
        expect(check(draftFor(k, life()), ai, free(false), data(), life()), q).toEqual({ ok: true, living: [] });
        k = take(a, k, life());
      }
    });
    if (!k.reply || !x.ok(k, before)) wrong.push(x.q.join(" / "));
  });
  expect(wrong).toEqual([]);
});
