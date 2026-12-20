// The register of criteria (docs/baum-filter.md): a criterion is a field with one value per person,
// reckoned once per project. Whatever shows or narrows by it (the panel "Show" of the tree canvas,
// the shared selection) reads that field; a new criterion is one entry in `list.ts`.

import { dataRev, type Data, type Family, type Person } from "../data";
import { get, type CritCond, type Sel } from "../store";

/** The question a criterion answers; the panel lists them under it. */
export type Group = "who" | "when" | "where" | "kin" | "life" | "gaps" | "wrong" | "build";
export const GROUPS: [Group, string][] = [
  ["who", "Who?"],
  ["when", "When and how many?"],
  ["where", "Where?"],
  ["kin", "How related?"],
  ["life", "What is special?"],
  ["gaps", "What is missing?"],
  ["wrong", "What does not fit?"],
  ["build", "How is the tree built?"],
];

/** The family around a person, by person instead of by id. */
export interface Kin {
  index: Map<string, number>;
  parents: (p: Person) => Person[];
  father: (p: Person) => Person | null;
  mother: (p: Person) => Person | null;
  children: (p: Person) => Person[];
  families: (p: Person) => Family[];
  /** A person and everybody it descends from. */
  ancestors: (id: string) => Set<string>;
  descendants: (id: string) => Set<string>;
}
export interface Ctx {
  d: Data;
  kin: Kin;
  /** The person a relation is read from (`Criterion.ref`), and the second one of a relation between two. */
  ref: Person | null;
  ref2: Person | null;
}

/** How a criterion shows: categories in colours, a figure as a run from light to strong, a yes
 *  as a mark. It follows from the kind; nobody has to choose it. */
export type Kind = "cat" | "num" | "flag";
export interface Criterion {
  id: string;
  group: Group;
  /** English, the key for `t()`. */
  name: string;
  kind: Kind;
  /** Read from a person: the chosen one, else the start of the project. */
  ref?: boolean;
  /** What the legend calls those without a value, where "not given" would be wrong. */
  none?: string;
  /** Between two people: asked from the menu of the second, the chosen one is the first. */
  two?: boolean;
  /** A fact of how the tree is drawn (a second place, the part it stands in): only the tree
   *  canvas offers it, on a map it says nothing. */
  drawn?: boolean;
  /** A relation: the tree draws the lines between those it fits in the accent colour. */
  lines?: boolean;
  cat?: (p: Person, c: Ctx) => string | null;
  /** A category as it is shown, where the value is not the word. */
  label?: (v: string) => string;
  num?: (p: Person, c: Ctx) => number | null;
  flag?: (p: Person, c: Ctx) => boolean;
  /** The condition of the shared selection that says the same: the other views know those already. */
  fixed?: (v: CritCond["v"], ref?: string) => Partial<Sel> | null;
  /** "+ Narrow down" of the header asks the same without `fixed` (descendants of a chosen person). */
  bar?: true;
  /** Where the panels of the canvases offer it (docs/leinwand-kriterien.md): filtering (the same on
   *  both canvases, the filter holds everywhere), colouring on the map, colouring in the tree. */
  offer?: { filter: boolean; map: boolean; tree: boolean };
  /** A figure coloured in fixed steps: the lower bounds of every step but the first (under the
   *  first bound), so the legend covers every sensible value, not only those the data hold. */
  breaks?: number[];
  /** A figure that rates: which end is good. Coloured red to green instead of as a run. */
  better?: "high" | "low";
  /** Categories that rate: per value from 0 (bad) to 1 (good). */
  rate?: Record<string, number>;
  /** A yes that is bad: red against grey instead of the mark colour. */
  bad?: true;
}

/** Everybody within `max` steps of a person, with the number of steps. One step leads to all of
 *  one's families: parents and siblings, partners and children. */
export function kinSteps(d: Data, id: string, max = Infinity): Map<string, number> {
  const out = new Map<string, number>();
  if (!d.PI[id]) return out;
  out.set(id, 0);
  let edge = [id];
  for (let step = 1; step <= max && edge.length; step++) {
    const next: string[] = [];
    for (const x of edge) {
      const p = d.PI[x];
      for (const f of [p.famc, ...p.fams]) {
        const fam = f ? d.FI[f] : null;
        if (!fam) continue;
        for (const q of [fam.h, fam.w, ...fam.ch]) if (q && d.PI[q] && !out.has(q)) out.set(q, step), next.push(q);
      }
    }
    edge = next;
  }
  return out;
}

const REG = new Map<string, Criterion>();
export const register = (list: Criterion[]) => list.forEach((c) => REG.set(c.id, c));
export const criterion = (id: string) => REG.get(id);
export const criteria = () => [...REG.values()];

const kins = new WeakMap<Data, Kin>();
export function kinOf(d: Data): Kin {
  let k = kins.get(d);
  if (k) return k;
  const person = (id: string | null | undefined) => (id ? (d.PI[id] ?? null) : null);
  const walk = (start: string, next: (p: Person) => Person[]) => {
    const out = new Set<string>([start]), todo = [start];
    while (todo.length) for (const q of next(d.PI[todo.pop()!])) if (!out.has(q.id)) out.add(q.id), todo.push(q.id);
    return out;
  };
  const anc = new Map<string, Set<string>>(), desc = new Map<string, Set<string>>();
  const father = (p: Person) => person(p.famc ? d.FI[p.famc]?.h : null), mother = (p: Person) => person(p.famc ? d.FI[p.famc]?.w : null);
  const parents = (p: Person) => [father(p), mother(p)].filter((x): x is Person => !!x);
  const families = (p: Person) => p.fams.map((f) => d.FI[f]).filter(Boolean);
  const children = (p: Person) => families(p).flatMap((f) => f.ch.map((c) => d.PI[c]).filter(Boolean));
  k = {
    index: new Map(d.P.map((p, i) => [p.id, i])),
    parents, father, mother, children, families,
    ancestors: (id) => anc.get(id) ?? (anc.set(id, d.PI[id] ? walk(id, parents) : new Set()), anc.get(id)!),
    descendants: (id) => desc.get(id) ?? (desc.set(id, d.PI[id] ? walk(id, children) : new Set()), desc.get(id)!),
  };
  kins.set(d, k);
  return k;
}

/** The values of a criterion for everybody, in the order of `Data.P`. */
export interface Field {
  cat?: (string | null)[];
  num?: Float64Array;
  flag?: Uint8Array;
}
let fields = new Map<string, Field>(), fieldsOf = "";
export function field(c: Criterion, d: Data, ref?: string | null, ref2?: string | null): Field {
  // Own data (a research status) and the level of the regions change what some criteria say
  const state = `${dataRev()}|${get().rev}|${get().regionLevel}`;
  if (state !== fieldsOf) (fields = new Map()), (fieldsOf = state);
  const key = `${c.id}|${c.ref ? (ref ?? "") : ""}|${c.two ? (ref2 ?? "") : ""}`;
  let f = fields.get(key);
  if (f) return f;
  const ctx: Ctx = { d, kin: kinOf(d), ref: c.ref && ref ? (d.PI[ref] ?? null) : null, ref2: c.two && ref2 ? (d.PI[ref2] ?? null) : null };
  f = {};
  if (c.kind === "cat") f.cat = d.P.map((p) => c.cat!(p, ctx) || null);
  else if (c.kind === "num") f.num = Float64Array.from(d.P, (p) => c.num!(p, ctx) ?? NaN);
  else f.flag = Uint8Array.from(d.P, (p) => (c.flag!(p, ctx) ? 1 : 0));
  fields.set(key, f);
  return f;
}

/** Whether a condition on a criterion fits the person at `i`, before it is turned round. */
export function holds(c: Criterion, cond: CritCond, d: Data, i: number): boolean {
  const f = field(c, d, cond.ref, cond.ref2);
  if (f.cat) return f.cat[i] === cond.v;
  if (f.num) return Number.isNaN(f.num[i]) ? !!cond.blank : Array.isArray(cond.v) && f.num[i] >= cond.v[0] && f.num[i] <= cond.v[1];
  return f.flag![i] === 1;
}
