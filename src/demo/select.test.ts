import { beforeEach, expect, test } from "vitest";
import { setData } from "../data";
import { get, update } from "../store";
import { grown } from "../testdata/families";
import { count, jump, match, regionPath, setSel, undo } from "./select";

// The test families name their districts: ask regions there
update({ regionLevel: "region" });
const d = grown();
beforeEach(() => {
  setData(d);
  update({ sel: {}, hist: [], view: "dash" });
});

const click = { stopPropagation() {}, shiftKey: false } as never;

test("born asks for the year of birth, not for who lived then", () => {
  const born = count({ born: [1790, 1799] });
  expect(born).toBeGreaterThan(0);
  expect(count({ range: [1790, 1799] })).toBeGreaterThan(born);
  expect(d.P.filter((p) => match(p, { born: [1790, 1799] })).every((p) => p.by! >= 1790 && p.by! <= 1799)).toBe(true);
});

test("move finds who went from one region to the other, not back", () => {
  const moved = d.P.filter((p) => match(p, { move: ["Altland", "Neuland"] }));
  expect(moved.length).toBeGreaterThanOrEqual(5);
  expect(moved.every((p) => regionPath(p).join(">").includes("Altland>Neuland"))).toBe(true);
  expect(count({ move: ["Neuland", "Altland"] })).toBe(0);
});

test("a jump narrows and opens the view; Back takes both back in one step", () => {
  jump("stats", { range: [1850, 1859] }).onClick(click);
  expect([get().view, get().sel]).toEqual(["stats", { range: [1850, 1859] }]);
  undo();
  expect([get().view, get().sel, get().hist]).toEqual(["dash", {}, []]);
});

test("a step inside a view stays there on Back", () => {
  update({ view: "stats" });
  setSel({ surname: "Adler" });
  update({ view: "people" });
  undo();
  expect([get().view, get().sel]).toEqual(["people", {}]);
});
