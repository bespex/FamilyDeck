// Who is certainly dead (T121, D58, D59, docs/familienbuch.md section 5.1): the rule for everything
// that leaves the project, be it a book, an archive or a request to an AI. The burden of proof is
// reversed: whoever is not certainly dead may be alive. `living` in data.ts answers another question
// (how to show a person) and misses everybody without a year of birth.
//
// Without a year of birth, relatives narrow it down. Everybody gets a latest and an earliest possible
// year of birth; both only follow from limits that hold without exception (PARENT and MARRY_HARD in
// age.ts, a child is born at the latest in the year after its father's death). Where the two
// contradict each other one of the dates is wrong, perhaps by a century: nobody is taken for dead by
// it, and nothing is concluded from such a person for others. Pure.

import { MARRY_HARD, MAX_AGE, PARENT } from "../age";
import type { ReviewState } from "../backend";
import type { Data, Ev, Person } from "../data";
import { THIS_YEAR } from "../demo/data";

/** Born at least so many years ago counts as certainly dead without any record of a death. */
export const DEAD_AFTER = 110;
/** What "about" may be off, in years. */
const ABOUT = 5;
/** Contradicted by their relatives by more than this, a year of birth may be wrong by a century. */
const SLIP = 30;

export type LifeState = "dead" | "living" | "unclear";
/** Dead: a death on record, born long enough ago, by the relatives' dates, or by the user's word.
 *  Living (perhaps): born within the last 110 years. Unclear: nothing says when, or
 *  their dates or those of close relatives contradict each other. */
export type LifeReason = "death" | "age" | "relatives" | "confirmed" | "recent" | "undated" | "conflict";
export interface Life {
  state: LifeState;
  reason: LifeReason;
}

const DEAD = new Set(["DEAT", "burial", "cremation", "funeral", "cause-of-death"]);
/** Events that happen to the living only; an ordinance, a probate or an unknown kind may come later. */
const ALIVE = new Set(["MARR", "RESI", "OCCU", "census", "confirmation", "engagement", "divorce", "emigration", "immigration", "arrival", "departure", "naturalization", "education", "graduation", "retirement"]);

type Source = Pick<Data, "P" | "PI" | "FI"> & { reviewStates?: ReviewState[] };

interface Span {
  lo: number;
  hi: number;
}
/** The years a dated statement leaves open. */
function years(y: number | null | undefined, q: string | undefined): Span | null {
  if (y == null || y > THIS_YEAR || q === "none") return null;
  if (q === "abt") return { lo: y - ABOUT, hi: y + ABOUT };
  if (q === "bef") return { lo: -Infinity, hi: y };
  if (q === "aft") return { lo: y, hi: Infinity };
  return { lo: y, hi: y };
}

/** What a person's own record says about their year of birth. */
function own(p: Person): Span {
  const out: Span = years(p.by, p.bq) ?? { lo: -Infinity, hi: Infinity };
  for (const e of p.ev) {
    const s = years(e.y, e.q);
    if (!s || e.t === "BIRT") continue;
    out.hi = Math.min(out.hi, e.t === "MARR" ? s.hi - MARRY_HARD : s.hi);
    if (ALIVE.has(e.t)) out.lo = Math.max(out.lo, s.lo - MAX_AGE);
  }
  return out;
}

const parentsOf = (d: Source, p: Person) => {
  const f = p.famc ? d.FI[p.famc] : undefined;
  return f ? [f.h, f.w].map((id) => (id ? d.PI[id] : undefined)).filter((x): x is Person => !!x) : [];
};

/** Everybody with their parents, and who stands in a circle of descent (their own ancestor, or
 *  between two circles): a mistake that would push the years further back with every round. */
function order(d: Source): { up: Map<string, Person[]>; down: Person[]; circle: Set<string> } {
  const up = new Map(d.P.map((p) => [p.id, parentsOf(d, p)]));
  const kids = new Map<string, Person[]>();
  up.forEach((ps, id) => ps.forEach((q) => kids.set(q.id, [...(kids.get(q.id) ?? []), d.PI[id]])));
  const peel = (next: (id: string) => Person[], before: (id: string) => number) => {
    const open = new Map(d.P.map((p) => [p.id, before(p.id)]));
    const out = d.P.filter((p) => open.get(p.id) === 0);
    for (let i = 0; i < out.length; i++)
      for (const q of next(out[i].id)) {
        const n = open.get(q.id)! - 1;
        open.set(q.id, n);
        if (n === 0) out.push(q);
      }
    return out;
  };
  // Parents before children; who is reached neither from above nor from below is in a circle
  const down = peel((id) => kids.get(id) ?? [], (id) => up.get(id)!.length);
  if (down.length === d.P.length) return { up, down, circle: new Set() };
  const reached = new Set([...down, ...peel((id) => up.get(id)!, (id) => (kids.get(id) ?? []).length)].map((p) => p.id));
  const circle = new Set(d.P.filter((p) => !reached.has(p.id)).map((p) => p.id));
  // Below a circle the order from above never arrives: these come last, their order hardly matters
  const known = new Set(down.map((p) => p.id));
  return { up, down: [...down, ...d.P.filter((p) => !known.has(p.id))], circle };
}

/** Earliest and latest possible birth of everybody, and whose dates contradict each other, with the
 *  earliest birth the relatives allowed them. */
function births(d: Source): { span: Map<string, Span>; bad: Map<string, number> } {
  const { up, down, circle } = order(d);
  const bad = new Map([...circle].map((id) => [id, -Infinity]));
  // A contradiction found spoils what was concluded through it: start over without that person
  for (;;) {
    const span = new Map(d.P.map((p) => [p.id, own(p)]));
    const link = (child: Person, parent: Person): boolean => {
      if (bad.has(child.id) || bad.has(parent.id)) return false;
      const c = span.get(child.id)!, q = span.get(parent.id)!;
      const [min, max] = parent.sex === "F" ? PARENT.mother.hard : PARENT.father.hard;
      const died = years(parent.dy, parent.dq)?.hi ?? Infinity;
      const cHi = Math.min(c.hi, q.hi + max, died + (parent.sex === "F" ? 0 : 1)), cLo = Math.max(c.lo, q.lo + min);
      const qHi = Math.min(q.hi, c.hi - min), qLo = Math.max(q.lo, c.lo - max);
      const changed = cHi < c.hi || cLo > c.lo || qHi < q.hi || qLo > q.lo;
      Object.assign(c, { hi: cHi, lo: cLo });
      Object.assign(q, { hi: qHi, lo: qLo });
      return changed;
    };
    // Up and down in turn: each run carries a year through all generations. Few runs settle it;
    // stopping early only leaves more people unclear, never too few.
    for (let run = 0, changed = true; changed && run < 8; run++) {
      changed = false;
      const list = run % 2 ? down : [...down].reverse();
      for (const p of list) for (const q of up.get(p.id)!) changed = link(p, q) || changed;
    }
    const found = d.P.filter((p) => !bad.has(p.id) && span.get(p.id)!.lo > span.get(p.id)!.hi);
    if (!found.length) return { span, bad };
    found.forEach((p) => bad.set(p.id, span.get(p.id)!.lo));
  }
}

// ---------------------------------------------------------------------- the user's own word

export const DECEASED_RULE = "deceased";
export const DECEASED_VERSION = 1;
export const deceasedKey = (id: string) => `${DECEASED_RULE}:${id}`;
/** What the user saw when they confirmed: when an import changes it, the question comes back. */
export function deceasedFingerprint(p: Person): string {
  const one = (e: Ev) => `${e.t}${e.y ?? ""}${e.q ?? ""}`;
  return `${p.given}|${p.sur}|${p.by ?? ""}${p.bq}|${p.ev.map(one).sort().join(",")}`;
}

/** Everybody with whether they are certainly dead, and why. Ask it with `fullData()`: a time window
 *  hides the relatives a conclusion may rest on. */
export function lives(d: Source): Map<string, Life> {
  const word = new Map((d.reviewStates ?? []).filter((s) => s.ruleId === DECEASED_RULE && s.ruleVersion === DECEASED_VERSION && s.state === "cleared").map((s) => [s.findingKey, s.inputFingerprint]));
  const { span, bad } = births(d);
  const line = THIS_YEAR - DEAD_AFTER;
  return new Map(
    d.P.map((p): [string, Life] => {
      if (p.ev.some((e) => DEAD.has(e.t))) return [p.id, { state: "dead", reason: "death" }];
      if (word.get(deceasedKey(p.id)) === deceasedFingerprint(p)) return [p.id, { state: "dead", reason: "confirmed" }];
      const mine = own(p);
      if (bad.has(p.id)) {
        // A father of six in 1790 is dead all the same; one of 1685 with a child of 2010 may not be
        const least = bad.get(p.id)!;
        if (mine.hi <= line && mine.lo <= mine.hi && least <= line && least - mine.hi <= SLIP) return [p.id, { state: "dead", reason: "age" }];
        return [p.id, mine.lo > line ? { state: "living", reason: "recent" } : { state: "unclear", reason: "conflict" }];
      }
      const s = span.get(p.id)!;
      if (s.hi <= line) return [p.id, { state: "dead", reason: mine.hi <= line ? "age" : "relatives" }];
      return [p.id, s.lo > line ? { state: "living", reason: "recent" } : { state: "unclear", reason: "undated" }];
    }),
  );
}

let last: { d: Source; out: Map<string, Life> } | null = null;
/** The same, worked out once for each state of the data. */
export function livesOf(d: Source): Map<string, Life> {
  if (last?.d !== d) last = { d, out: lives(d) };
  return last.out;
}

/** Whether a person may leave the project without the release for the living. */
export const surelyDead = (life: Map<string, Life>, id: string) => life.get(id)?.state === "dead";
