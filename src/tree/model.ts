// The laid-out tree of the open project, kept until the data or the start person change: the view
// "Tree" draws it, and the selection asks it who stands in the tree more than once.
import type { Data } from "../data";
import { layout, type TreeModel } from "./layout";

/** Up to this many people the tree is laid out (T98). Above, the layout takes from many seconds to
 *  minutes and freezes the window meanwhile, so the view is greyed out and says why; a time window
 *  that thins the file out makes it available again. */
export const TREE_MAX = 10_000;
export const treeTooLarge = (d: Data) => d.P.length > TREE_MAX;

let kept: { d: Data; rev: number; start: string | null; twice: boolean; m: TreeModel } | null = null;

export function treeModel(d: Data, rev: number, start: string | null, twice = true): TreeModel {
  if (!kept || kept.d !== d || kept.rev !== rev || kept.start !== start || kept.twice !== twice) kept = { d, rev, start, twice, m: layout(d, start, { twice }) };
  return kept.m;
}

let twiceKept: { m: TreeModel; ids: Set<string> } | null = null;
/** The people with more than one place in the tree, as it is with second places switched on. */
export function shownTwice(d: Data, rev: number, start: string | null): Set<string> {
  // Too large to lay out: nobody stands twice, rather than a minute's wait behind a filter
  if (treeTooLarge(d)) return new Set();
  // The model the view shows, if it has second places: no second layout for the same answer
  const m = kept && kept.d === d && kept.rev === rev && kept.start === start && kept.twice ? kept.m : layout(d, start);
  if (twiceKept?.m !== m) {
    const ids = new Set<string>();
    for (let p = 0; p < m.people; p++) if (m.twin[p] >= 0) ids.add(d.P[p].id);
    twiceKept = { m, ids };
  }
  return twiceKept.ids;
}
