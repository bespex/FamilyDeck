// Comparison: two groups side by side. With a narrowed selection it is the comparison the user
// set up (the selection against group B); otherwise the two regions most people lived in.

import { atLevel, LEVEL_NAME, match, metrics, regionCond, regionName, sameSel, selText, type Metrics } from "../../select";
import { t } from "../../i18n";
import { NO_REGION } from "../../data";
import type { Sel } from "../../store";
import type { Build, Part, Sentence } from "../model";
import { bornIn, MIN_GROUP, year } from "../model";

/** A family figure needs this many families on each side. */
export const MIN_FAMILIES = 5;

export interface CmpSide {
  sel: Sel;
  /** What the side is called: only what tells it from the other side. */
  name: string;
  m: Metrics;
  /** Age at marriage over both partners. */
  married: number | null;
}
export interface CmpPic {
  /** The two groups, or `null`: nothing to compare yet. */
  sides: [CmpSide, CmpSide] | null;
  /** What the two differ in, if only that: the level of the regions ("District"). */
  by?: string;
}

/** Below these differences two groups count as the same in a figure. */
const SAME_YEARS = 2;
const SAME_KIDS = 0.15;

/** Two groups that differ only in their region of one level are named by the region alone, the
 *  level said once for both: "District Landkreis Leer" twice is more than the eye needs. */
function names(a: Sel, b: Sel): { names: [string, string]; by?: string } {
  const keys = (x: Sel) => Object.keys(x).filter((k) => k !== "region").sort().join();
  const rest = (x: Sel) => JSON.stringify({ ...x, region: undefined });
  if (a.region && b.region && keys(a) === keys(b) && rest(a) === rest(b)) {
    const [la, ra] = regionCond(a.region), [lb, rb] = regionCond(b.region);
    if (la === lb) return { names: [regionName(ra, la), regionName(rb, lb)], by: LEVEL_NAME[la] };
  }
  return { names: [selText(a), selText(b)] };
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
  const named = names(sels[0], sels[1]);
  const sides = sels.map((sel, i) => {
    const m = metrics(groups[i]);
    const both = [m.marrM, m.marrF].filter((x): x is number => x != null);
    return { sel, name: named.names[i], m, married: both.length ? both.reduce((a, b) => a + b, 0) / both.length : null };
  }) as [CmpSide, CmpSide];
  const [a, b] = sides;
  if (a.m.n < MIN_GROUP || b.m.n < MIN_GROUP || a.m.life == null || b.m.life == null) return { ...none, pic: { sides: a.m.n && b.m.n ? sides : null, by: named.by } };

  const to = { compare: sels };
  const name = (side: CmpSide): Part => ({ v: side.name, to });
  const years = groups.flat().map(bornIn).filter((y): y is number => y != null);

  // The left column says what differs, the figure beside it has the numbers
  const [la, lb] = [Math.round(a.m.life), Math.round(b.m.life)];
  const long = la >= lb ? a : b;
  const head: Sentence = Math.abs(la - lb) < SAME_YEARS
    ? { key: "{a} and {b}: life span about the same", values: { a: name(a), b: name(b) } }
    : { key: "{a}: life span {d} years longer", values: { a: name(long), d: Math.abs(la - lb) } };

  const say: Sentence[] = [];
  const range = years.length ? { from: year(years.reduce((x, y) => Math.min(x, y))), to: year(years.reduce((x, y) => Math.max(x, y))) } : null;
  if (range && named.by) say.push({ key: "Compared by {by}, born {from}–{to}.", values: { by: t(named.by), ...range } });
  else if (range) say.push({ key: "Born {from}–{to}.", values: range });
  const families = a.m.fam >= MIN_FAMILIES && b.m.fam >= MIN_FAMILIES;
  let alike = 0;
  if (families && a.m.kids != null && b.m.kids != null) {
    const [more, less] = a.m.kids >= b.m.kids ? [a, b] : [b, a];
    if ((more.m.kids! - less.m.kids!) / less.m.kids! > SAME_KIDS) say.push({ key: "{a}: more children per family ({k1} against {k2}).", values: { a: name(more), k1: { v: more.m.kids!, digits: 1 }, k2: { v: less.m.kids!, digits: 1 } } });
    else alike++;
  }
  if (families && a.married != null && b.married != null) {
    const [later, sooner] = a.married >= b.married ? [a, b] : [b, a];
    const dy = Math.round(later.married!) - Math.round(sooner.married!);
    if (dy >= SAME_YEARS) say.push({ key: "{a}: married {d} years later ({h1} against {h2}).", values: { a: name(later), d: dy, h1: Math.round(later.married!), h2: Math.round(sooner.married!) } });
    else alike++;
  }
  if (alike === 2) say.push({ key: "Children per family and age at marriage about the same." });
  return { id: "cmp", head, say, basis, pic: { sides, by: named.by } };
};
