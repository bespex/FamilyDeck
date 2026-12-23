// The looks (T143): the view laid down beforehand comes first (src/testdata/asks.ts), each opens on
// what it says, and one step back takes all of it back.
import { beforeEach, expect, test } from "vitest";
import "../criteria/list";
import { begin, take, type Round } from "../ai/explore";
import { data, setData } from "../data";
import { count, selected, startPerson, undo } from "../select";
import { livesOf } from "../share/living";
import { get, navBack, update } from "../store";
import rounds from "../testdata/asks-answers.json";
import { ASKS, BEST_VIEW } from "../testdata/asks";
import { LOOKS, looksFor } from "./model";
import { isOpen, openLook } from "./open";

beforeEach(() => {
  setData(null);
  update({ regionLevel: "land", start: null, people: true, view: "dash", sel: {}, hist: [], navHist: [], inspect: null, anchor: null });
});
const answers = () => {
  const life = livesOf(data());
  return ASKS.map((x, i) => {
    let k = begin(x.q, !!x.living, life);
    for (const a of rounds[i] as unknown as Round[]) k = take(a, k, life);
    return { q: x.q, looks: looksFor({ asked: k.asked, people: k.reply!.people, took: k.took }, data(), startPerson()!.id, get().map) };
  });
};

test("the view that shows an answer best comes first", () => {
  const off = answers().flatMap((a, i) => ((a.looks[0]?.view ?? null) === BEST_VIEW[i] ? [] : [`${i + 1} ${a.q}: ${a.looks.map((x) => x.view)} instead of ${BEST_VIEW[i]}`]));
  expect(off.length, off.join("\n")).toBeLessThanOrEqual(4);
});

test("every look shows somebody, and one step back takes view, filter and settings back", () => {
  for (const { q, looks } of answers()) {
    expect(looks.length).toBeLessThanOrEqual(LOOKS);
    expect(new Set(looks.map((x) => x.view)).size).toBe(looks.length);
    for (const x of looks) {
      expect(count(x.sel ?? {}), `${q} ${x.view}`).toBeGreaterThan(0);
      expect(x.says).not.toContain("{");
      for (const back of [undo, navBack]) {
        const before = { ...get() };
        openLook(x);
        expect(isOpen(x, get()), `${q} ${x.view}`).toBe(true);
        expect(selected().people.length).toBe(count(x.sel ?? {}));
        back();
        for (const k of ["view", "sel", ...Object.keys(x.set)] as (keyof typeof before)[]) if (k !== "anchor") expect(get()[k], `${q} ${x.view} ${k}`).toEqual(before[k]);
        update({ hist: [], navHist: [], inspect: null, inspectHist: [] });
      }
    }
  }
});

test("two looks are taken back one after the other, by either way back and by both in turn", () => {
  const all = answers().flatMap((a) => a.looks), tree = all.find((x) => x.view === "tree")!, map = all.find((x) => x.view === "map")!;
  for (const [first, second] of [[undo, undo], [navBack, navBack], [undo, navBack], [navBack, undo]]) {
    update({ view: "dash", sel: {}, hist: [], navHist: [], inspect: null });
    openLook(tree);
    openLook(map);
    first();
    expect(get().view).toBe("tree");
    expect(isOpen(tree, get())).toBe(true);
    second();
    expect([get().view, get().sel, get().hist, get().navHist]).toEqual(["dash", {}, [], []]);
  }
});

test("a look for several does not keep the way of the person chosen before", () => {
  const map = answers().flatMap((a) => a.looks).find((x) => x.view === "map" && count(x.sel ?? {}) > 1 && !x.set.inspect)!;
  update({ inspect: { type: "person", id: startPerson()!.id }, show: { id: "age" } });
  openLook(map);
  expect(get().inspect).toBe(null);
  expect(get().show).toBe(null);
});
