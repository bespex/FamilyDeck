// Comparison: two groups side by side. With a narrowed selection it is the comparison the user
// set up (the selection against group B); otherwise the two regions most people lived in.

import { atLevel, match, metrics, sameSel, type Metrics } from "../../demo/select";
import { NO_REGION } from "../../data";
import type { Sel } from "../../store";
import type { Build, Part, Sentence } from "../model";
import { bornIn, MIN_GROUP, year } from "../model";

/** A family figure needs this many families on each side. */
export const MIN_FAMILIES = 5;

export interface CmpSide {
  sel: Sel;
  m: Metrics;
  /** Age at marriage over both partners. */
  married: number | null;
}
export interface CmpPic {
  /** The two groups, or `null`: nothing to compare yet. */
  sides: [CmpSide, CmpSide] | null;
}

export const cmp: Build<CmpPic> = (d, s, c) => {
  const basis: Sentence[] = [{ key: "A comparison needs {n} people in each group, a figure of families {f} families." , values: { n: MIN_GROUP, f: MIN_FAMILIES } }];
  const none = { id: "cmp" as const, head: { key: "Comparison: choose a group", values: {} } as Sentence, say: [], basis, pic: { sides: null } };

  let sels: [Sel, Sel];
  if (Object.keys(c.sel).length && c.cmpB && !sameSel(c.sel, c.cmpB)) sels = [c.sel, c.cmpB];
  // A selection that is a region already cannot be split into its two largest regions
  else if (c.sel.region) return none;
  else {
    // The two regions most of the selected people lived in
    const count: Record<string, number> = {};
    s.people.forEach((p) => p.regions.forEach((r) => r !== NO_REGION && (count[r] = (count[r] ?? 0) + 1)));
    const top = Object.keys(count).sort((a, b) => count[b] - count[a]);
    if (top.length < 2) return none;
    sels = [{ ...c.sel, region: atLevel(top[0]) }, { ...c.sel, region: atLevel(top[1]) }];
    basis.push({ key: "No comparison chosen: the two regions most people lived in." });
  }
  const groups = sels.map((sel) => d.P.filter((p) => match(p, sel)));
  const sides = sels.map((sel, i) => {
    const m = metrics(groups[i]);
    const both = [m.marrM, m.marrF].filter((x): x is number => x != null);
    return { sel, m, married: both.length ? both.reduce((a, b) => a + b, 0) / both.length : null };
  }) as [CmpSide, CmpSide];
  const [a, b] = sides;
  if (a.m.n < MIN_GROUP || b.m.n < MIN_GROUP || a.m.life == null || b.m.life == null) return { ...none, pic: { sides: a.m.n && b.m.n ? sides : null } };

  const to = { compare: sels };
  const name = (sel: Sel): Part => ({ v: "", sel, to });
  const years = groups.flat().map(bornIn).filter((y): y is number => y != null);
  const say: Sentence[] = [];
  if (years.length) say.push({ key: "Born {from}–{to}.", values: { from: year(years.reduce((x, y) => Math.min(x, y))), to: year(years.reduce((x, y) => Math.max(x, y))) } });
  const families = a.m.fam >= MIN_FAMILIES && b.m.fam >= MIN_FAMILIES;
  if (families && a.m.kids != null && b.m.kids != null) say.push({ key: "Children per family {k1} against {k2}.", values: { k1: { v: a.m.kids, digits: 1 }, k2: { v: b.m.kids, digits: 1 } } });
  if (families && a.married != null && b.married != null) say.push({ key: "Age at marriage {h1} against {h2}.", values: { h1: Math.round(a.married), h2: Math.round(b.married) } });
  return {
    id: "cmp",
    head: { key: "{a}: life span {x} years, {b}: {y} years", values: { a: name(a.sel), x: Math.round(a.m.life), b: name(b.sel), y: Math.round(b.m.life) } },
    say,
    basis,
    pic: { sides },
  };
};
