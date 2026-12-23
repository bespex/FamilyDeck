// The releases at the way out (T133, D59): nothing without them, nobody who may be alive without theirs,
// and never without having been named.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { AiInfo, DatasetEvent } from "../backend";
import * as be from "../backend";
import { RequestNote } from "../components/AiRelease";
import { setData } from "../data";
import { factsOf } from "../share/facts";
import { livesOf } from "../share/living";
import { update } from "../store";
import { Builder } from "../testdata/families";
import { check, parseRelease, wording, type Draft, type Release } from "./release";
import { Held, prepare, send } from "./send";

const ev = (kind: string, year: number): DatasetEvent => ({ kind, label: null, year, quality: "exact", day: null, text: null, place: null, value: null, citations: 0 });

/** Heinrich, long dead; his son Otto, dead; Otto's wife Ilse and daughter Sabine, who may live. */
function family() {
  const b = new Builder();
  const h = b.person("M", "Heinrich", "Muster", [ev("birth", 1880), ev("death", 1950)]);
  const w = b.person("F", "Käthe", "Vogel", [ev("birth", 1885), ev("death", 1960)]);
  const otto = b.person("M", "Otto", "Muster", [ev("birth", 1910), ev("death", 1990)]);
  b.child(b.family(h, w, 1906, null), otto);
  const ilse = b.person("F", "Ilse", "Kranich", [ev("birth", 1935)]);
  const sabine = b.person("F", "Sabine", "Muster", [ev("birth", 1960)]);
  b.child(b.family(otto, ilse, 1958, null), sabine);
  const d = b.data();
  return { d, life: livesOf(d), h: h.id, otto: otto.id, ilse: ilse.id, sabine: sabine.id };
}

const ai: AiInfo = { left: 0, access: { name: "x", provider: { kind: "claude", model: "haiku" }, runsHere: false }, to: "Claude", place: "cloud", destination: "cloud|claude:|haiku", strong: "haiku" };
const release = (living = false): Release => ({ destination: ai.destination, to: ai.to, living, at: 1 });
const wish = (text: string, more: Partial<Draft> = {}): Draft => ({ purpose: "Test", level: 0, instruction: "Turn the question into filters.", input: [{ name: "question", text }], schema: { type: "object" }, ...more });

const f = family();
const go = (x: Draft, r: Release | null, a: AiInfo | null = ai) => check(x, a, r, f.d, f.life);

test("the question alone needs an access, data a release for this very destination", () => {
  const q = wish("Wer ist ausgewandert?");
  expect(go(q, null, null)).toMatchObject({ ok: false, why: "access" });
  expect(go(q, null)).toEqual({ ok: true, living: [] });
  for (const level of [1, 2] as const) {
    expect(go({ ...q, level }, null)).toMatchObject({ ok: false, why: "release" });
    expect(go({ ...q, level }, { ...release(true), destination: "cloud|claude:|opus" })).toMatchObject({ ok: false, why: "moved" });
    expect(go({ ...q, level }, release())).toEqual({ ok: true, living: [] });
  }
  // A helper that calls itself harmless and brings data all the same
  expect(go(wish("?", { input: [{ name: "note", text: "x", foreign: true }] }), null)).toMatchObject({ ok: false, why: "release" });
  expect(go(wish("?", { list: factsOf(f.d, f.life, [f.h]) }), null)).toMatchObject({ ok: false, why: "release" });
});

test("whoever may be alive stops it, wherever the name stands, and is named once released", () => {
  const places: Draft[] = [
    wish("Eine Rede für Sabine Muster"),
    wish("?", { instruction: "Write about Sabine Muster." }),
    wish("?", { schema: { enum: ["Sabine Muster"] } }),
    wish("?", { input: [{ name: "facts", text: JSON.stringify([{ given: "Sabine", surname: "Muster", sex: "F" }]) }] }),
  ];
  for (const x of places) {
    expect(go(x, null), wording(x)).toEqual({ ok: false, why: "living", living: [f.sabine] });
    expect(go(x, release())).toEqual({ ok: false, why: "living", living: [f.sabine] });
    expect(go(x, release(true))).toEqual({ ok: true, living: [f.sabine] });
  }
  expect(go(wish("Was tat Heinrich Muster?"), null)).toEqual({ ok: true, living: [] });
});

test("a list of facts is held to the releases as well", () => {
  const ids = f.d.P.map((p) => p.id);
  const all = factsOf(f.d, f.life, ids, { living: true }), some = factsOf(f.d, f.life, ids);
  const of = (list: typeof all, text = "Erzähle.") => wish(text, { level: 2, list, input: [{ name: "facts", text: JSON.stringify(list.people), foreign: true }, { name: "wish", text }] });
  expect(go(of(some), release())).toEqual({ ok: true, living: [] });
  const held = go(of(all), release());
  expect(held).toMatchObject({ ok: false, why: "living" });
  expect([...held.living].sort()).toEqual([f.ilse, f.sabine].sort());
  expect(go(of(all), release(true))).toMatchObject({ ok: true });
  // Left out of the facts, but named in the wish by the given name alone
  expect(go(of(some, "Und was ist mit Ilse?"), release())).toEqual({ ok: false, why: "living", living: [f.ilse] });
  // A list that says nothing about who in it may live does not help
  expect(go(of({ ...all, living: [] }), release())).toMatchObject({ ok: false, why: "living" });
});

test("only a whole release is one, and the living are never released by accident", () => {
  expect(parseRelease(release(true))).toEqual(release(true));
  expect(parseRelease({ ...release(), living: "yes" })?.living).toBe(false);
  for (const v of [null, undefined, true, "x", {}, { destination: "", to: "x", at: 1 }, { destination: "x" }]) expect(parseRelease(v)).toBeNull();
});

const asked = vi.spyOn(be, "aiAsk");
beforeEach(() => {
  asked.mockReset().mockResolvedValue({ ok: 1 });
  setData(f.d);
  update({ ai, aiRelease: release(true), project: { dir: "/a" } as be.ProjectInfo });
});
afterEach(() => {
  setData(null);
  update({ ai: null, aiRelease: null, project: null });
});

test("sends what was checked, to the destination it was released for", async () => {
  const x = wish("Was tat Heinrich Muster?", { level: 2 });
  const p = prepare(x);
  x.input[0].text = "Sabine Muster";
  expect(await send(p)).toEqual({ ok: 1 });
  expect(asked).toHaveBeenCalledExactlyOnceWith(ai.destination, "Test", { instruction: x.instruction, input: [{ name: "question", text: "Was tat Heinrich Muster?" }], schema: x.schema }, false);
});

test("a report goes to the model for reports", async () => {
  await send(prepare(wish("Was tat Heinrich Muster?", { level: 2, strong: true })));
  expect(asked.mock.calls[0][3]).toBe(true);
});

test("without the word on this very request nobody who may be alive goes out", async () => {
  const p = prepare(wish("Sabine Muster und Ilse Kranich", { level: 2 }));
  expect(p.verdict.ok && [...p.verdict.living].sort()).toEqual([f.ilse, f.sabine].sort());
  await expect(send(p)).rejects.toBeInstanceOf(Held);
  await expect(send(p, [f.sabine])).rejects.toBeInstanceOf(Held);
  expect(asked).not.toHaveBeenCalled();
  await send(p, [f.sabine, f.ilse]);
  // Seen once is not seen for the next one
  await expect(send(prepare(p.draft))).rejects.toBeInstanceOf(Held);
  expect(asked).toHaveBeenCalledTimes(1);
});

test("what changed between the look and the click counts", async () => {
  const p = prepare(wish("?", { level: 1 }));
  expect(p.verdict.ok).toBe(true);
  update({ aiRelease: null });
  await expect(send(p)).rejects.toBeInstanceOf(Held);
  update({ aiRelease: release(), ai: { ...ai, destination: "cloud|claude:|opus" } });
  await expect(send(p)).rejects.toBeInstanceOf(Held);
  update({ ai, project: { dir: "/b" } as be.ProjectInfo });
  await expect(send(p)).rejects.toMatchObject({ message: "project" });
  expect(asked).not.toHaveBeenCalled();
});

test("the word before a request names everybody and the destination", () => {
  const html = (x: Draft, r: Release | null) => renderToStaticMarkup(createElement(RequestNote, { verdict: go(x, r), ai, onSend: () => {} }));
  const both = wish("Sabine Muster und Ilse Kranich");
  for (const s of ["Sabine Muster", "Ilse Kranich", "Claude", "<button"]) expect(html(both, release(true))).toContain(s);
  const held = html(both, release());
  expect(held).toContain("Sabine Muster");
  expect(held).not.toContain("<button");
  expect(html(wish("?"), release())).toBe("");
});

test("no other file of the window asks the AI", () => {
  const files = import.meta.glob<string>("/src/**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true });
  const who = Object.keys(files).filter((x) => !/\.test\.tsx?$/.test(x) && /\baiAsk\b|"ai_ask"/.test(files[x]));
  expect(who.sort()).toEqual(["/src/ai/send.ts", "/src/backend.ts"]);
});
