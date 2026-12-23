// What may leave the project, as a list of facts (T122, D58, D59): the base of the family book and
// of every request to an AI (docs/ki.md section 6). A positive list: only what is copied here can get
// out. Notes, sources, media, tags, file numbers and the ids of the project are not; people and facts
// get new ids (`p1`, `e1`), and `ref` leads back to the real ones inside the app only.
//
// What can be worked out is worked out here (ages, number of children) and carries the facts it rests
// on: an AI never calculates. Whoever may not come in leaves no trace either: a wedding with them is
// missing, and with a child of theirs missing no number of children is given. Pure.

import { age, marriageAge, yearsLived } from "../age";
import { jobTitles, NO_REGION, type Data, type Ev, type Person, type Quality, type Sex } from "../data";
import { THIS_YEAR } from "../demo/data";
import type { Life } from "./living";

/** Kinds of events that say nothing beyond themselves; "other" kinds may name anything. */
const KINDS = new Set(["BIRT", "baptism", "confirmation", "MARR", "divorce", "RESI", "OCCU", "education", "graduation", "military", "emigration", "immigration", "arrival", "departure", "naturalization", "retirement", "DEAT", "burial", "cremation", "funeral"]);
/** Of these a person has one, whatever the file repeats. */
const ONCE = new Set(["BIRT", "DEAT"]);

/** Worked out from other facts. */
export type DerivedKind = "ageAtDeath" | "ageAtMarriage" | "ageAtParentDeath" | "children" | "ageAtBirth";

export interface Fact {
  id: string;
  /** Whom it is about, first of all the person it is listed at. */
  who: string[];
  kind: string;
  year?: number;
  /** How the year reads; "exact" is left out. */
  about?: Exclude<Quality, "exact" | "none">;
  /** Day and month. */
  day?: [number, number];
  place?: string;
  region?: string;
  value?: string;
  /** A number worked out here; `around` when only years were known, so it may be one less. */
  n?: number;
  around?: boolean;
  /** The facts a derived one rests on. */
  from?: string[];
  /** The dates of this life contradict each other: not to be told as certain. */
  doubt?: boolean;
}

export interface FactPerson {
  id: string;
  given: string;
  surname: string;
  sex: Sex;
  father?: string;
  mother?: string;
  /** Those in the list only: never to be taken for all. */
  partners: string[];
  children: string[];
}

export interface FactList {
  people: FactPerson[];
  facts: Fact[];
  /** New id of a person → the real one. Stays in the app. */
  ref: Record<string, string>;
  /** Real ids of everybody in the list who is not certainly dead: only with the release for the living. */
  living: string[];
  /** Real ids left out for not being certainly dead: of those asked for, their partners and children. */
  withheld: string[];
}

export interface FactOptions {
  /** The release for the living was given (D59). Never for the family book (D58). */
  living?: boolean;
}

/** The facts about `ids`, in the order given; the same people give the same ids. */
export function factsOf(d: Pick<Data, "PI" | "FI" | "PLACES">, life: Map<string, Life>, ids: Iterable<string>, opt: FactOptions = {}): FactList {
  const dead = (id: string) => life.get(id)?.state === "dead";
  const may = (id: string) => opt.living || dead(id);
  const asked = [...new Set(ids)].filter((id) => d.PI[id]);
  const chosen = asked.filter(may);
  const nr = new Map(chosen.map((id, i) => [id, `p${i + 1}`]));
  const out: FactList = { people: [], facts: [], ref: Object.fromEntries([...nr].map(([a, b]) => [b, a])), living: chosen.filter((id) => !dead(id)), withheld: [] };
  const near = new Set(asked);
  const known = (xs: (string | null | undefined)[]) => [...new Set(xs.map((x) => (x ? nr.get(x) : undefined)).filter((x): x is string => !!x))];
  const add = (f: Omit<Fact, "id">): string => {
    const id = `e${out.facts.length + 1}`;
    out.facts.push({ id, ...f });
    return id;
  };
  /** Birth and death of the people in the list, for what is worked out from them. */
  const born = new Map<string, string>(), died = new Map<string, string>();
  const weddings = new Map<string, string>();

  for (const id of chosen) {
    const p = d.PI[id], me = nr.get(id)!;
    const fams = p.fams.map((f) => d.FI[f]).filter(Boolean);
    const up = p.famc ? d.FI[p.famc] : undefined;
    for (const f of fams) for (const x of [f.h, f.w, ...f.ch]) if (x && d.PI[x]) near.add(x);
    const person: FactPerson = { id: me, given: p.given, surname: p.sur, sex: p.sex, partners: known(fams.flatMap((f) => [f.h, f.w]).filter((x) => x !== id)), children: known(fams.flatMap((f) => f.ch)) };
    const [father, mother] = [up?.h, up?.w].map((x) => (x ? nr.get(x) : undefined));
    if (father) person.father = father;
    if (mother) person.mother = mother;
    out.people.push(person);

    const lived = yearsLived(p), doubt = lived != null && age(p) == null;
    const seen = new Set<string>();
    for (const e of p.ev) {
      if (!KINDS.has(e.t) || (e.y != null && e.y > THIS_YEAR)) continue;
      const fam = e.f ? d.FI[e.f] : undefined;
      const couple = fam ? [fam.h, fam.w].filter((x): x is string => !!x && !!d.PI[x]) : [];
      // With somebody who may not come in, what happened to the two of them stays out as well
      if (!couple.every(may)) continue;
      if (ONCE.has(e.t)) {
        const best = p.ev.find((x) => x.t === e.t && x.y != null && x.y === (e.t === "BIRT" ? p.by : p.dy)) ?? p.ev.find((x) => x.t === e.t);
        if (e !== best) continue;
      }
      const year = e.y != null && e.q !== "none" ? e.y : undefined;
      const pl = e.pl ? d.PLACES[e.pl] : undefined;
      const value = e.t === "OCCU" ? jobTitles(e.v).join(", ") || undefined : undefined;
      if (year == null && !pl && !value && e.t !== "DEAT") continue;
      const key = e.f ? `${e.t}|${e.f}|${year}|${e.pl}` : `${e.t}|${year}|${e.pl}|${value}`;
      if (seen.has(key)) continue;
      seen.add(key);
      // A wedding is one fact of both: told once, at whoever comes first
      const shared = e.f ? weddings.get(key) : undefined;
      const fid = shared ?? add(trim({ who: [me, ...known(couple).filter((x) => x !== me)], kind: e.t, year, about: year != null ? inexact(e) : undefined, day: year != null && inexact(e) == null ? e.d : undefined, place: pl?.name, region: pl && pl.region !== NO_REGION && pl.region !== pl.name ? pl.region || undefined : undefined, value, doubt: (doubt && ONCE.has(e.t)) || undefined }));
      if (e.f) weddings.set(key, fid);
      if (e.t === "BIRT" && year != null) born.set(id, fid);
      if (e.t === "DEAT" && year != null) died.set(id, fid);
      // The age at the wedding, for each of the two
      if (e.t === "MARR" && year != null && born.has(id) && marriageAge(p, year) != null) add(trim({ who: [me], kind: "ageAtMarriage", ...aged(p, e), from: [born.get(id)!, fid] }));
    }
    const end = p.ev.find((e) => e.t === "DEAT" && e.y === p.dy);
    if (end && born.has(id) && died.has(id) && age(p) != null) add(trim({ who: [me], kind: "ageAtDeath", ...aged(p, end), from: [born.get(id)!, died.get(id)!] }));
    const kids = [...new Set(fams.flatMap((f) => f.ch))].filter((x) => d.PI[x]);
    if (kids.length && kids.every(may)) add({ who: [me], kind: "children", n: kids.length });
  }

  // Needs both lives, so it comes last: how old a child was when a parent died
  for (const id of chosen) {
    const p = d.PI[id], up = p.famc ? d.FI[p.famc] : undefined;
    if (!born.has(id)) continue;
    for (const q of [up?.h, up?.w]) {
      if (!q || !nr.has(q) || !died.has(q)) continue;
      const end = d.PI[q].ev.find((e) => e.t === "DEAT" && e.y === d.PI[q].dy);
      // Only as far as the child lived to see it
      if (!end || end.y! < p.by! || age(d.PI[q]) == null || (p.dy != null && p.dy < end.y!)) continue;
      add(trim({ who: [nr.get(id)!, nr.get(q)!], kind: "ageAtParentDeath", ...aged(p, end), from: [born.get(id)!, died.get(q)!] }));
    }
  }
  out.withheld = [...near].filter((id) => !dead(id) && !nr.has(id));
  return out;
}

const inexact = (e: Ev) => (e.q === "abt" || e.q === "bef" || e.q === "aft" ? e.q : undefined);

/** The age at an event: to the day where both dates have one, else by the years alone. */
function aged(p: Person, e: Ev): { n: number; around?: boolean } {
  const n = e.y! - p.by!;
  if (p.bq === "exact" && p.bd && e.d && inexact(e) == null) {
    const before = e.d[1] < p.bd[1] || (e.d[1] === p.bd[1] && e.d[0] < p.bd[0]);
    return { n: before ? n - 1 : n };
  }
  return { n, around: true };
}

/** Without the fields that say nothing. */
function trim<T extends object>(x: T): T {
  return Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined)) as T;
}
