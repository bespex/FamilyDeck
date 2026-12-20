// The criteria themselves, by the question they answer (docs/baum-filter.md section 2). Each reads
// one value per person from what the project holds; nothing here knows how it is shown.

import { age, marriageAge, parentAge } from "../age";
import { dataRev, regionAt, THIS_YEAR, type Person } from "../data";
import { reviewOf, SEVERITIES, SEVERITY_WORD, type Severity } from "../review";
import { regionName, startPerson, STATUS, twice } from "../select";
import { t } from "../i18n";
import { get } from "../store";
import { km, lonLat } from "../map/project";
import { treeModel } from "../tree/model";
import { firstYear, lacksBirth, lacksDeath, lacksParent, lacksSource } from "../stats/complete";
import { partNames } from "../tree/parts";
import { kinSteps, register, type Criterion, type Ctx } from "./model";

const known = (p: Person) => (p.by != null && p.bq !== "none" ? p.by : null);
const diff = (a: number | null | undefined, b: number | null) => (a != null && b != null ? a - b : null);
const least = (xs: (number | null)[]) => xs.reduce<number | null>((m, x) => (x != null && (m == null || x < m) ? x : m), null);
const most = (xs: (number | null)[]) => xs.reduce<number | null>((m, x) => (x != null && (m == null || x > m) ? x : m), null);

// What a criterion reckons once for everybody, kept with the context it was reckoned in
const memos = new WeakMap<Ctx, Map<string, unknown>>();
function once<T>(c: Ctx, key: string, make: () => T): T {
  let m = memos.get(c);
  if (!m) memos.set(c, (m = new Map()));
  if (!m.has(key)) m.set(key, make());
  return m.get(key) as T;
}
const blood = (c: Ctx) =>
  once(c, "blood", () => {
    const out = new Set<string>();
    if (c.ref) for (const a of c.kin.ancestors(c.ref.id)) for (const x of c.kin.descendants(a)) out.add(x);
    return out;
  });
const sideOf = (c: Ctx, parent: "father" | "mother") =>
  once(c, parent, () => {
    const q = c.ref && c.kin[parent](c.ref);
    return q ? c.kin.ancestors(q.id) : new Set<string>();
  });
const graveness = (c: Ctx) =>
  once(c, "graveness", () => {
    // The gravest finding of a person counts
    const out = new Map<string, Severity>();
    for (const r of reviewOf(c.d)) if (!out.has(r.p) || SEVERITIES.indexOf(r.sev) < SEVERITIES.indexOf(out.get(r.p)!)) out.set(r.p, r.sev);
    return out;
  });
const review = (c: Ctx) =>
  once(c, "review", () => {
    const out = new Map<string, string>();
    for (const r of reviewOf(c.d)) if (!out.has(r.p)) out.set(r.p, r.kind);
    return out;
  });
const steps = (c: Ctx) => once(c, "steps", () => (c.ref ? kinSteps(c.d, c.ref.id) : new Map<string, number>()));
// The shortest way from one person to the other, through parents, children and partners
const path = (c: Ctx) =>
  once(c, "path", () => {
    const out = new Set<string>();
    if (!c.ref || !c.ref2) return out;
    const from = new Map<string, string | null>([[c.ref.id, null]]);
    for (let todo = [c.ref.id]; todo.length && !from.has(c.ref2.id); ) {
      const next: string[] = [];
      for (const x of todo) {
        const p = c.d.PI[x];
        const near = [...c.kin.parents(p), ...c.kin.children(p), ...c.kin.families(p).map((f) => c.d.PI[(f.h === x ? f.w : f.h) ?? ""])];
        for (const q of near) if (q && !from.has(q.id)) from.set(q.id, x), next.push(q.id);
      }
      todo = next;
    }
    for (let x: string | null | undefined = from.has(c.ref2.id) ? c.ref2.id : null; x; x = from.get(x)) out.add(x);
    return out;
  });
// Ancestors reached on more than one way: the same couple twice among the forebears
const collapse = (c: Ctx) =>
  once(c, "collapse", () => {
    const ways = new Map<string, number>();
    const walk = (p: Person, depth: number) => {
      if (depth > 40) return;
      for (const q of c.kin.parents(p)) ways.set(q.id, (ways.get(q.id) ?? 0) + 1), ways.get(q.id)! < 3 && walk(q, depth + 1);
    };
    if (c.ref) walk(c.ref, 0);
    return ways;
  });
// The tree canvas as it is laid out: rows and family trees
const tree = (c: Ctx) => once(c, "tree", () => treeModel(c.d, dataRev(), startPerson()?.id ?? null));
const treeNames = (c: Ctx) => once(c, "tree-names", () => partNames(c.d, tree(c), t("Family tree")));
// What hangs together at all: people no relation joins to the rest form islands
const islands = (c: Ctx) =>
  once(c, "islands", () => {
    const of = new Map<string, string>(), size = new Map<string, number>();
    for (const p of c.d.P) {
      if (of.has(p.id)) continue;
      const all = [...kinSteps(c.d, p.id).keys()];
      const count = new Map<string, number>();
      for (const x of all) if (c.d.PI[x].sur) count.set(c.d.PI[x].sur, (count.get(c.d.PI[x].sur) ?? 0) + 1);
      const name = `${[...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "?"} · ${all.length}`;
      for (const x of all) of.set(x, name);
      size.set(name, all.length);
    }
    const main = [...size].sort((a, b) => b[1] - a[1])[0]?.[0];
    for (const [id, name] of of) if (name === main) of.delete(id);
    return of;
  });
const QUALITY: Record<string, string> = { exact: "exact", abt: "about", bef: "before", aft: "after", none: "not given" };
const SIDE: Record<string, string> = { father: "Father's side", mother: "Mother's side", both: "Both sides" };
const SEX: Record<string, string> = { M: "male", F: "female", U: "unknown" };

const LIST: Criterion[] = [
  // ---- Who? ----
  { id: "surname", group: "who", name: "Surname", kind: "cat", cat: (p) => p.sur, fixed: (v) => ({ surname: v as string }) },
  { id: "given", group: "who", name: "Given name", kind: "cat", cat: (p) => p.given.split(" ")[0] },
  { id: "sex", group: "who", name: "Sex", kind: "cat", cat: (p) => p.sex, label: (v) => t(SEX[v] ?? v), fixed: (v) => (v === "M" || v === "F" ? { sex: v } : null) },
  { id: "birth-region", group: "where", name: "Region of birth", kind: "cat", cat: (p, c) => (p.bp ? regionAt(c.d.PLACES[p.bp], get().regionLevel) : null), label: (v) => regionName(v) },
  { id: "birth-place", group: "where", name: "Place of birth", kind: "cat", cat: (p, c) => (p.bp ? (c.d.PLACES[p.bp]?.name ?? null) : null) },
  { id: "death-place", group: "where", name: "Place of death", kind: "cat", cat: (p, c) => c.d.PLACES[p.ev.find((e) => e.t === "DEAT")?.pl ?? ""]?.name ?? null },
  // ---- Where? Read from the coordinates of the places (docs/karte.md) ----
  {
    id: "birth-death-km", breaks: [10, 50, 200, 1000], group: "where", name: "Kilometres between birth and death", kind: "num",
    num: (p, c) => {
      const a = lonLat(c.d.PLACES, p.bp), b = lonLat(c.d.PLACES, p.ev.find((e) => e.t === "DEAT")?.pl);
      return a && b ? Math.round(km(a, b)) : null;
    },
  },
  {
    id: "farthest-km", breaks: [10, 50, 200, 1000], group: "where", name: "Farthest station from the place of birth (km)", kind: "num",
    num: (p, c) => {
      const a = lonLat(c.d.PLACES, p.bp);
      if (!a) return null;
      let far = 0;
      for (const id of p.places) {
        const b = lonLat(c.d.PLACES, id);
        if (b) far = Math.max(far, km(a, b));
      }
      return Math.round(far);
    },
  },
  { id: "stations", group: "where", name: "Number of places in the life", kind: "num", num: (p) => p.places.size },
  // ---- Questions a map asks: who stayed, who left, and which way ----
  {
    // Born and died within a walk of each other: the people who stayed
    id: "stayed", group: "where", name: "Died where born (within 10 km)", kind: "flag",
    flag: (p, c) => {
      const a = lonLat(c.d.PLACES, p.bp), b = lonLat(c.d.PLACES, p.ev.find((e) => e.t === "DEAT")?.pl);
      return !!a && !!b && km(a, b) <= 10;
    },
  },
  {
    id: "born-like-parent", group: "where", name: "Born where a parent was born (within 10 km)", kind: "flag",
    flag: (p, c) => {
      const a = lonLat(c.d.PLACES, p.bp);
      return !!a && c.kin.parents(p).some((q) => {
        const b = lonLat(c.d.PLACES, q.bp);
        return !!b && km(a, b) <= 10;
      });
    },
  },
  {
    // Where the life led, as the crow flies from the place of birth to the farthest station
    id: "direction", group: "where", name: "Direction of the farthest station", kind: "cat", label: (v) => t(v),
    cat: (p, c) => {
      const a = lonLat(c.d.PLACES, p.bp);
      if (!a) return null;
      let far = 0, to: [number, number] | null = null;
      for (const id of p.places) {
        const b = lonLat(c.d.PLACES, id), d = b ? km(a, b) : 0;
        if (b && d > far) (far = d), (to = b);
      }
      if (!to || far < 25) return "stayed within 25 km";
      // East and west shrink with the latitude; without that every move in the north looks sideways
      const dx = (to[0] - a[0]) * Math.cos((a[1] * Math.PI) / 180), dy = to[1] - a[1];
      return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "to the east" : "to the west") : dy > 0 ? "to the north" : "to the south";
    },
  },
  {
    id: "states", group: "where", name: "States in the life", kind: "num",
    num: (p, c) => {
      const seen = new Set<string>();
      for (const id of p.places) {
        const s = c.d.PLACES[id]?.levels?.state;
        if (s) seen.add(s);
      }
      return seen.size || null;
    },
  },
  { id: "off-map", group: "where", name: "A place without coordinates", kind: "flag", flag: (p, c) => [...p.places].some((id) => !lonLat(c.d.PLACES, id)) },
  { id: "occupation", group: "who", name: "Occupation", kind: "cat", cat: (p) => p.occ, fixed: (v) => ({ occ: v as string }) },
  { id: "status", group: "who", name: "State of research", kind: "cat", cat: (p) => p.status, label: (v) => t(STATUS[v] ?? v), rate: { documented: 1, open: 0.5, unclear: 0 }, fixed: (v) => ({ status: v as "documented" | "open" | "unclear" }) },
  { id: "living", group: "who", name: "Living", kind: "flag", flag: (p) => !!p.living },

  // ---- When and how many? ----
  { id: "born", group: "when", name: "Year of birth", kind: "num", num: known, fixed: (v) => ({ born: v as [number, number] }) },
  { id: "died", group: "when", name: "Year of death", kind: "num", num: (p) => (p.dy != null && p.dq !== "none" ? p.dy : null) },
  { id: "first-year", group: "when", name: "First year on record", kind: "num", num: firstYear },
  { id: "age", breaks: [1, 5, 15, 40, 60, 80], group: "when", name: "Age reached", kind: "num", num: age },
  { id: "children", breaks: [1, 3, 6, 10], group: "when", name: "Number of children", kind: "num", num: (p, c) => (p.fams.length ? c.kin.children(p).length : null) },
  { id: "marriages", group: "when", name: "Number of marriages", kind: "num", num: (p) => p.fams.length || null },
  { id: "siblings", group: "when", name: "Number of siblings", kind: "num", num: (p, c) => (p.famc && c.d.FI[p.famc] ? c.d.FI[p.famc].ch.length - 1 : null) },
  { id: "marriage-age", breaks: [18, 22, 26, 30, 40], group: "when", name: "Age at marriage", kind: "num", num: (p, c) => marriageAge(p, least(c.kin.families(p).map((f) => f.y))) },
  { id: "first-child-age", breaks: [20, 25, 30, 35, 40], group: "when", name: "Age at the first child", kind: "num", num: (p, c) => parentAge(p, least(c.kin.children(p).map(known))) },
  { id: "last-child-age", breaks: [30, 35, 40, 45], group: "when", name: "Age at the last child", kind: "num", num: (p, c) => parentAge(p, most(c.kin.children(p).map(known))) },
  {
    id: "partner-gap", breaks: [1, 3, 6, 10, 15], group: "when", name: "Years between the partners", kind: "num",
    num: (p, c) => {
      const f = c.kin.families(p)[0], q = f && c.d.PI[(f.h === p.id ? f.w : f.h) ?? ""];
      const d = q ? diff(known(q), known(p)) : null;
      return d == null ? null : Math.abs(d);
    },
  },
  { id: "orphan-age", breaks: [1, 5, 10, 15, 20, 30], group: "when", name: "Age when a parent died", kind: "num", num: (p, c) => diff(least(c.kin.parents(p).map((q) => q.dy ?? null)), known(p)) },
  { id: "citations", breaks: [1, 2, 5, 10], group: "when", name: "Number of citations", kind: "num", num: (p) => p.cites ?? null, better: "high" },
  { id: "media", breaks: [1, 2, 5], group: "when", name: "Number of media", kind: "num", num: (p) => p.media ?? null },
  { id: "ancestors-known", group: "when", name: "Ancestors on record", kind: "num", num: (p, c) => c.kin.ancestors(p.id).size - 1 },
  { id: "descendants-known", group: "when", name: "Descendants on record", kind: "num", num: (p, c) => c.kin.descendants(p.id).size - 1 },

  // ---- How related? ----
  { id: "ancestors", group: "kin", name: "Ancestors of", kind: "flag", ref: true, lines: true, flag: (p, c) => !!c.ref && c.kin.ancestors(c.ref.id).has(p.id), fixed: (_, ref) => (ref ? { anc: ref } : null) },
  { id: "descendants", bar: true, group: "kin", name: "Descendants of", kind: "flag", ref: true, lines: true, flag: (p, c) => !!c.ref && c.kin.descendants(c.ref.id).has(p.id), fixed: (_, ref) => (ref ? { branch: ref } : null) },
  { id: "blood", group: "kin", name: "Blood relatives of", kind: "flag", ref: true, flag: (p, c) => blood(c).has(p.id) },
  { id: "in-law", group: "kin", name: "Married into the family of", kind: "flag", ref: true, flag: (p, c) => !blood(c).has(p.id) && c.kin.families(p).some((f) => blood(c).has((f.h === p.id ? f.w : f.h) ?? "")) },
  {
    id: "side", group: "kin", name: "Father's and mother's side of", kind: "cat", ref: true, label: (v) => t(SIDE[v] ?? v),
    cat: (p, c) => {
      const f = sideOf(c, "father").has(p.id), m = sideOf(c, "mother").has(p.id);
      return f && m ? "both" : f ? "father" : m ? "mother" : null;
    },
  },
  { id: "kin-steps", group: "kin", name: "Steps of kinship to", kind: "num", ref: true, num: (p, c) => steps(c).get(p.id) ?? null },
  { id: "path", group: "kin", name: "Way between", kind: "flag", ref: true, two: true, lines: true, flag: (p, c) => path(c).has(p.id) },
  { id: "common-ancestors", group: "kin", name: "Common ancestors of", kind: "flag", ref: true, two: true, flag: (p, c) => !!c.ref && !!c.ref2 && p.id !== c.ref.id && p.id !== c.ref2.id && c.kin.ancestors(c.ref.id).has(p.id) && c.kin.ancestors(c.ref2.id).has(p.id) },
  { id: "family-tree", drawn: true, group: "kin", name: "Family tree", kind: "cat", cat: (p, c) => (tree(c).part[c.kin.index.get(p.id)!] >= 0 ? treeNames(c)[tree(c).part[c.kin.index.get(p.id)!]] || null : null) },
  { id: "generation", drawn: true, group: "kin", name: "Generation in the tree", kind: "num", num: (p, c) => tree(c).row[c.kin.index.get(p.id)!] + 1 },

  // ---- What is special? ----
  { id: "emigrated", group: "life", name: "Emigrated", kind: "flag", flag: (p) => p.emig },
  { id: "died-child", group: "life", name: "Died as a child", kind: "flag", flag: (p) => p.young || (age(p) ?? 99) < 15 },
  { id: "childless", group: "life", name: "No children on record", kind: "flag", flag: (p, c) => (age(p) ?? 0) >= 40 && !c.kin.children(p).length },
  { id: "remarried", group: "life", name: "Married more than once", kind: "flag", flag: (p) => p.fams.length > 1 },
  { id: "half-siblings", group: "life", name: "Has half-siblings", kind: "flag", flag: (p, c) => c.kin.parents(p).some((q) => c.kin.families(q).filter((f) => f.ch.length).length > 1) },
  { id: "settled", group: "life", name: "Stayed in one place", kind: "flag", flag: (p) => p.places.size === 1 && p.ev.filter((e) => e.pl).length > 1 },
  {
    id: "twins", group: "life", name: "Twins and more", kind: "flag",
    flag: (p, c) => !!p.famc && !!p.bd && (c.d.FI[p.famc]?.ch ?? []).some((id) => id !== p.id && c.d.PI[id]?.by === p.by && c.d.PI[id]?.bd?.[0] === p.bd![0] && c.d.PI[id]?.bd?.[1] === p.bd![1]),
  },
  { id: "died-in-childbed", group: "life", name: "Mother died around a birth", kind: "flag", flag: (p, c) => p.sex === "F" && p.dy != null && c.kin.children(p).some((k) => known(k) != null && p.dy! - k.by! >= 0 && p.dy! - k.by! <= 1) },
  { id: "born-before-marriage", group: "life", name: "Born before the parents married", kind: "flag", flag: (p, c) => known(p) != null && !!p.famc && c.d.FI[p.famc]?.y != null && p.by! < c.d.FI[p.famc].y! },

  // ---- What is missing? ----
  { id: "no-birth", group: "gaps", name: "No date of birth", kind: "flag", flag: lacksBirth, fixed: () => ({ quality: "nobirth" }) },
  { id: "no-birth-place", group: "gaps", name: "No place of birth", kind: "flag", flag: (p) => !p.bp, fixed: () => ({ quality: "noplace" }) },
  { id: "no-death", group: "gaps", name: "No date of death", kind: "flag", flag: (p) => lacksDeath(p, THIS_YEAR) },
  { id: "no-father", group: "gaps", name: "No father", kind: "flag", flag: (p, c) => !c.kin.father(p) },
  { id: "no-mother", group: "gaps", name: "No mother", kind: "flag", flag: (p, c) => !c.kin.mother(p) },
  { id: "no-parent", group: "gaps", name: "Father or mother missing", kind: "flag", flag: (p, c) => lacksParent(p, c.d) },
  { id: "ends", group: "gaps", name: "Ends of research among the ancestors of", kind: "flag", ref: true, flag: (p, c) => !!c.ref && c.kin.ancestors(c.ref.id).has(p.id) && !c.kin.parents(p).length },
  { id: "no-citation", group: "gaps", name: "No citation", kind: "flag", flag: lacksSource },
  { id: "has-media", group: "gaps", name: "With media", kind: "flag", flag: (p) => (p.media ?? 0) > 0 },
  { id: "birth-date-quality", group: "gaps", name: "How exact the date of birth is", kind: "cat", cat: (p) => p.bq, label: (v) => t(QUALITY[v] ?? v), rate: { exact: 1, abt: 0.5, bef: 0.5, aft: 0.5, none: 0 } },

  // ---- What does not fit? ----
  { id: "review", group: "wrong", name: "Findings of the review", kind: "cat", cat: (p, c) => review(c).get(p.id) ?? null, label: (v) => t(v) },
  // The kinds do not say how bad: one kind holds the impossible and the merely unusual alike
  { id: "review-severity", group: "wrong", name: "How grave the findings are", kind: "cat", none: "no finding", cat: (p, c) => graveness(c).get(p.id) ?? null, label: (v) => t(SEVERITY_WORD[v as Severity] ?? v), rate: { wrong: 0, likely: 0.4, odd: 1 } },

  // ---- How is the tree built? ----
  { id: "twice", drawn: true, group: "build", name: "Twice in the tree", kind: "flag", flag: (p) => twice().has(p.id), fixed: () => ({ tree: "twice" }) },
  {
    id: "bridge", drawn: true, group: "build", name: "Joins two family trees", kind: "flag",
    flag: (p, c) => {
      const m = tree(c), i = c.kin.index.get(p.id)!;
      for (let q = m.twin[i], k = 0; q >= 0 && q !== i && k < 8; q = m.twin[q], k++) if (m.part[q] !== m.part[i]) return true;
      return false;
    },
  },
  { id: "collapse", group: "build", name: "Ancestor on more than one way of", kind: "flag", ref: true, flag: (p, c) => (collapse(c).get(p.id) ?? 0) > 1 },
  {
    id: "kin-marriage", group: "build", name: "Married to a relative", kind: "flag",
    flag: (p, c) =>
      c.kin.families(p).some((f) => {
        const q = c.d.PI[(f.h === p.id ? f.w : f.h) ?? ""];
        if (!q) return false;
        const mine = c.kin.ancestors(p.id);
        for (const a of c.kin.ancestors(q.id)) if (a !== q.id && a !== p.id && mine.has(a)) return true;
        return false;
      }),
  },
  // The largest part is the tree itself: only who stands apart from it has a value, and counts
  { id: "island", group: "build", name: "Parts no relation joins", kind: "cat", none: "the connected tree", cat: (p, c) => islands(c).get(p.id) ?? null },
];
// Where the panels of the canvases offer each criterion (docs/leinwand-kriterien.md section 3):
// f filtering (both canvases), m colouring on the map, t colouring in the tree. What the header
// offers one to one ("fixed") stays out of the filter panel; a line there points to the header.
const OFFER: Record<string, string> = {
  "surname": "-mt",
  "given": "f-t",
  "sex": "--t",
  "birth-region": "fmt",
  "birth-place": "f--",
  "death-place": "f--",
  "birth-death-km": "f--",
  "farthest-km": "fmt",
  "stations": "f--",
  "born-like-parent": "fmt",
  "states": "f--",
  "off-map": "f--",
  "occupation": "-mt",
  "status": "-mt",
  "living": "fm-",
  "born": "--t",
  "died": "f--",
  "first-year": "f--",
  "age": "fmt",
  "children": "fmt",
  "marriages": "f--",
  "siblings": "---",
  "marriage-age": "fmt",
  "first-child-age": "fmt",
  "last-child-age": "f-t",
  "partner-gap": "fmt",
  "orphan-age": "f-t",
  "citations": "fmt",
  "media": "--t",
  "ancestors-known": "f--",
  "descendants-known": "f--",
  "ancestors": "fm-",
  "descendants": "-m-",
  "blood": "fmt",
  "in-law": "---",
  "side": "fm-",
  "kin-steps": "fm-",
  "path": "f--",
  "common-ancestors": "f--",
  "family-tree": "fm-",
  "generation": "f--",
  "emigrated": "fmt",
  "died-child": "f-t",
  "childless": "f--",
  "remarried": "f-t",
  "half-siblings": "f-t",
  "settled": "f--",
  "twins": "f-t",
  "died-in-childbed": "f-t",
  "born-before-marriage": "fmt",
  "no-birth": "---",
  "no-birth-place": "--t",
  "no-death": "f--",
  "no-father": "---",
  "no-mother": "---",
  "no-parent": "f--",
  "ends": "fmt",
  "no-citation": "f--",
  "has-media": "f--",
  "birth-date-quality": "f-t",
  "review": "fmt",
  "twice": "--t",
  "bridge": "f-t",
  "collapse": "f-t",
  "kin-marriage": "f-t",
  "island": "f-t",
  "review-severity": "fmt",
};
for (const c of LIST) {
  const o = OFFER[c.id] ?? "fmt";
  c.offer = { filter: o[0] === "f" && !c.fixed && !c.bar, map: o[1] === "m", tree: o[2] === "t" };
}

register(LIST);
