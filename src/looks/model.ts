// Looks (T143, D63, docs/ki-ansichten.md section 4): the views that show an answer best, set up and one
// click away. Worked out from the steps that were taken anyway, so no request is needed and nothing
// goes out. A look says what it sets; opening and taking it back is `open.ts`. Pure.

import { criterion, kinOf } from "../criteria/model";
import type { Data } from "../data";
import { findPaths } from "../graph/model";
import { fmt, plural, t } from "../i18n";
import { lonLat } from "../map/project";
import { MIN_GROUP } from "../overview/model";
import { nm, sameSel } from "../select";
import type { AppState, Sel, View } from "../store";
import { treeTooLarge } from "../tree/model";

/** One step as it was taken: what it asked, from whom, and whom it found. */
export interface Took {
  op: string;
  by?: string | null;
  relation?: string | null;
  /** The conditions of a filter, and the people they are read from. */
  fields: string[];
  refs: string[];
  /** The place in the list of the step it started from; `null`: from everybody or from `person`. */
  of: number | null;
  person?: string | null;
  set: string[] | null;
  text: string;
}
export interface Answered {
  asked: string;
  /** Who is the answer; may be nobody. */
  people: string[];
  took: Took[];
  /** The conditions that say the same people, where there are such. */
  sel?: Sel;
}
export interface Look {
  view: View;
  /** What one sees there. */
  says: string;
  /** Whom the view counts; left out, the filter stays as it is (the graph shows everybody anyway). */
  sel?: Sel;
  /** Settings of the view. */
  set: Partial<AppState>;
}

/** At most so many. */
export const LOOKS = 3;
/** Marks in the tree one can still compare by their colour. */
const COMPARED = 200;

const WHERE = new Set(["place", "near", "birthplace", "deathplace", "moved", "emigrated"]);
const isWhere = (f: string) => WHERE.has(f) || criterion(f)?.group === "where";
const TALLY_WHERE: Record<string, string> = { birthplace: "BIRT", birthregion: "BIRT", deathplace: "DEAT", deathregion: "DEAT" };
/** Where the figures of a tally are drawn: the view, the card in it, what it shows. */
const DRAWN: Record<string, [View, string, string]> = {
  birthdecade: ["trend", "card-births", "Births per decade"],
  occupation: ["stats", "card-jobs", "Occupations by era"],
  given: ["stats", "card-names", "Fashions in first names"],
  "marriage-age": ["stats", "card-marriage", "Age at marriage"],
  "first-child-age": ["stats", "card-parents", "Parents' age at birth"],
  "last-child-age": ["stats", "card-parents", "Parents' age at birth"],
};
const UP = ["parents", "father", "mother", "ancestors"], DOWN = ["children", "descendants"];

const uniq = (xs: string[]) => [...new Set(xs)];

export function looksFor(a: Answered, d: Data, home: string | null = null, map?: AppState["map"]): Look[] {
  const took = a.took, last = took.at(-1);
  if (!last) return [];
  const out: Look[] = [];
  const add = (x: Look | null) => {
    if (x && out.length < LOOKS && !out.some((y) => y.view === x.view)) out.push(x);
  };
  const some = (n: number) => plural(n, "person", "people");
  const everybody = (ids: string[] | null | undefined) => !ids || ids.length >= d.P.length;
  const listed = (label: string, ids: string[]): Sel => (a.sel && sameSet(ids, a.people) ? a.sel : { list: [label, ids] });
  const base = (s: Took) => (s.of == null ? null : (took[s.of] ?? null));
  /** What the question is about: the answer, else what was found, else what was looked through. */
  const found = last.set?.length && last.op !== "tally" ? last.set : last.op === "tally" ? [] : (took.find((s) => s.op === "filter" && s.set?.length)?.set ?? []);
  const about = uniq(a.people.length ? a.people : found).filter((id) => d.PI[id]);
  const single = about.length === 1 ? about[0] : null;
  // Nobody chosen is said too: the way or the lines of whoever was chosen before would lie over the picture
  const chosen = (id: string | null): Partial<AppState> => ({ inspect: id ? { type: "person", id } : null });

  const located = (ids: string[]) => {
    const at = new Set<string>();
    for (const id of ids) for (const pl of d.PI[id].places) if (lonLat(d.PLACES, pl)) at.add(pl);
    return at.size;
  };
  const onMap = (ids: string[] | null, label: string, says: string, kind = "all", who: string | null = null): Look | null => {
    const n = located(ids ?? d.P.map((p) => p.id));
    if (!n) return null;
    return { view: "map", says, sel: ids ? listed(label, ids) : {}, set: { show: null, ...(map ? { map: { ...map, whole: true, kind, fact: null, places: true, playing: false, arcs: map.arcs || 3 } } : {}), ...chosen(who) } };
  };
  const path = (from: string, to: string): Look | null => {
    if (from === to || !findPaths(d, from, to, 1).length) return null;
    return { view: "graph", says: t("How {a} and {b} are related", { a: nm(d.PI[from]), b: nm(d.PI[to]) }), set: { focus: from, graphTarget: to, graphMode: "path" } };
  };
  const kin = (id: string, mode: "ancestors" | "descendants" | "ego", depth = 3): Look => ({
    view: "graph",
    says: t({ ancestors: "The ancestors of {name}", descendants: "The descendants of {name}", ego: "The family around {name}" }[mode], { name: nm(d.PI[id]) }),
    set: { focus: id, graphTarget: null, graphMode: mode, ...(mode === "ego" ? {} : { depth: Math.max(2, Math.min(mode === "ancestors" ? 7 : 5, depth)) }) },
  });
  const inTree = (ids: string[] | null, label: string, says: string, show: AppState["show"], who: string | null = null): Look | null =>
    treeTooLarge(d) ? null : { view: "tree", says, sel: ids ? listed(label, ids) : {}, set: { show, treeParts: "soft", canvasColour: true, ...chosen(who) } };
  const asList = (ids: string[]): Look | null => (ids.length < 2 || everybody(ids) ? null : { view: "people", says: t("{n}, by year of birth", { n: some(ids.length) }), sel: listed(a.asked, ids), set: { sort: { k: "by", d: 1 }, pq: "" } });

  // ---- What the last step says about the kind of answer ----
  const chain: Took[] = [];
  for (let s: Took | null = last; s && !chain.includes(s); s = base(s)) chain.push(s);
  const two = took.find((s) => (s.op === "between" || s.fields.some((f) => f === "common-ancestors" || f === "path")) && s.refs.length === 2);
  if (two) add(path(two.refs[0], two.refs[1]));

  // A line of generations: from the last one up to the first, and everybody on it marked in the tree
  const row = chain.find((s) => s.op === "line" && s.refs.length === 2);
  if (row?.set) {
    const [first, end] = row.refs, says = { a: nm(d.PI[end]), b: nm(d.PI[first]) }, way = path(end, first);
    if (way) add({ ...way, says: t("The line from {a} up to {b}", says), set: { ...way.set, graphDir: "v" } });
    add(inTree(row.set, a.asked, t("All {n} on the line marked", { n: row.set.length }), { id: "path", ref: first, ref2: end }));
    add(asList(row.set));
  }

  const kinned = kinOfOne(took, about);
  if (kinned) {
    const { id, relations } = kinned, up = relations.every((r) => UP.includes(r)), down = relations.every((r) => DOWN.includes(r));
    const whole = relations.some((r) => r === "ancestors" || r === "descendants");
    add(up ? kin(id, "ancestors", whole ? 5 : relations.length + 1) : down ? kin(id, "descendants", whole ? 5 : relations.length + 1) : relations.length > 1 && single ? (path(id, single) ?? kin(id, "ego")) : kin(id, "ego"));
  }

  const ranked = last.op === "most" || last.op === "least", from = base(last);
  const placed = chain.find((s) => s.fields.some(isWhere));
  if (last.op === "tally") {
    const of = from?.set ?? null, label = from?.text ?? "", kind = TALLY_WHERE[last.by ?? ""], drawn = DRAWN[last.by ?? ""];
    if (kind) add(onMap(everybody(of) ? null : of, label, t(kind === "BIRT" ? "Where they were born" : "Where they died"), kind));
    else if (last.by === "surname") add(inTree(everybody(of) ? null : of, label, t("The families in colour"), { id: "surname" }));
    // A chart of a handful says nothing; then the people themselves
    else if (drawn && (of ?? d.P).length >= MIN_GROUP) add({ view: drawn[0], says: t(drawn[2]), sel: everybody(of) ? {} : listed(label, of!), set: { anchor: drawn[1] } });
    // A figure without a chart: everybody it was taken over, coloured by it
    else if (!drawn && of && of.length <= COMPARED && criterion(last.by ?? "")) add(inTree(of, label, t("{what} of all {n}", { what: t(criterion(last.by!)!.name), n: fmt(of.length) }), { id: last.by! }));
    if (of && !everybody(of)) add(asList(of));
  } else if (placed) {
    // One of several found by where they went: the others are what one is compared with
    const all = single && placed.set && placed.set.length > 1 ? placed.set : about;
    if (all.length) add(onMap(all, all === about ? a.asked : placed.text, single && all !== about ? t("The way of {name} among {n}", { name: nm(d.PI[single]), n: some(all.length) }) : t("Where they lived and moved: {n}", { n: some(all.length) }), "all", single));
  } else if (ranked && from?.set && !everybody(from.set) && from.set.length >= 5 && from.set.length <= COMPARED) {
    const k = criterion(last.by ?? "");
    if (k) add(inTree(from.set, from.text, t("{what} of all {n}", { what: t(k.name), n: fmt(from.set.length) }), { id: k.id }, single));
  }
  const line = chain.find((s) => s.refs.length === 1 && s.fields.some((f) => f === "ancestors" || f === "descendants"));
  if (line && !ranked && last.op !== "tally") {
    const id = line.refs[0], what = line.fields.includes("ancestors") ? "ancestors" : "descendants";
    if (line.fields.length === 1 && chain.length === 1) add(kin(id, what, 5));
    const lines = [...kinOf(d)[what](id)];
    add(inTree(about.length ? about : lines, about.length ? a.asked : t(what === "ancestors" ? "Ancestors of {name}" : "Descendants of {name}", { name: nm(d.PI[id]) }), about.length ? t("{n} in the lines of the {what}", { n: some(about.length), what: t(what) }) : t("The lines of the {what}", { what: t(what) }), { id: what, ref: id }));
  }

  // ---- What fits whoever was found ----
  if (single) {
    if (!out.length) add(kin(single, "ego"));
    if (located([single]) > 1) add(onMap([single], nm(d.PI[single]), t("The way of {name}", { name: nm(d.PI[single]) }), "all", single));
    if (home && home !== single && d.PI[home]) add(path(home, single));
  } else if (about.length > 1 && !everybody(about)) {
    add(asList(about));
    // A question about places has its map already; for any other the tree says more
    add(inTree(about, a.asked, t("Where they stand in the tree"), { id: "surname" }));
    if (located(about) > 1) add(onMap(about, a.asked, t("Where they lived and moved: {n}", { n: some(about.length) })));
  }
  return out;
}

const sameSet = (a: string[], b: string[]) => a.length === b.length && sameSel({ list: ["", [...a].sort()] }, { list: ["", [...b].sort()] });

/** The one person whose relatives were looked up, and by which relations, one after the other. A name
 *  several have starts from all of them: then the later step that picks one says who is meant, or
 *  the answer does. */
function kinOfOne(took: Took[], about: string[]): { id: string; relations: string[] } | null {
  const relations: string[] = [];
  let s = took.filter((x) => x.op === "relatives").at(-1);
  if (!s) return null;
  while (s?.op === "relatives") {
    relations.unshift(s.relation ?? "");
    if (s.person) return { id: s.person, relations };
    s = s.of == null ? undefined : took[s.of];
  }
  if (!s?.set) return null;
  if (s.set.length === 1) return { id: s.set[0], relations };
  if (s.op !== "person") return null;
  const at = took.indexOf(s), one = took.find((x) => x.of === at && x.op !== "relatives" && x.set?.length === 1)?.set![0] ?? (about.filter((id) => s!.set!.includes(id)).length === 1 ? about.find((id) => s!.set!.includes(id)) : undefined);
  return one ? { id: one, relations } : null;
}
