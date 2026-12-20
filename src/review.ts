// What looks wrong in a project's data (view "Prüfen", the count in the side bar, the property
// "Findings of the review"). Rules that speak only where the file is exact enough to prove
// something: every item names whom it concerns, its kind, and the sentence that says it.
import { MARRY_HARD, MARRY_SOFT, MAX_AGE, parentAgeIs, yearsAtMarriage, yearsLived } from "./age";
import { data, dataRev, THIS_YEAR, type Data, type Person, type Quality } from "./data";
import { km, lonLat } from "./map/project";

/** Something in the data that looks wrong: whom it concerns, of which kind it is, and the sentence
 *  that says it (a key for `t()` with its values). */
export interface ReviewItem {
  p: string;
  /** The place a finding doubts the position of (the findings about where). */
  place?: string;
  kind: string;
  key: string;
  values: Record<string, number | string>;
  /** How grave: sure to be wrong, likely wrong, or only unusual (`severityOf`). */
  sev: Severity;
}
/** Gravest first. */
export const SEVERITIES = ["wrong", "likely", "odd"] as const;
export type Severity = (typeof SEVERITIES)[number];
export const SEVERITY_WORD: Record<Severity, string> = { wrong: "surely wrong", likely: "likely wrong", odd: "unusual" };
/** A life no one has lived: the figures leave it out and lead here. */
export const TOO_LONG = "Life span over 120 years";
/** What cannot be true at all, whatever the dates were meant to say. */
const SURE = new Set(["Death before birth", "Year in the future", "Born before the mother", "Born before the father", "Married after death", "Own ancestor", "Born after a parent's death"]);
/** What can hardly be true: a date is wrong or two people are one. */
const LIKELY = new Set([TOO_LONG, "Births too close together", "Sex does not fit the role"]);
/** How grave a finding is. A kind can hold all three (an age at marriage before the own birth, at
 *  11, at 14), so the sentence decides where the kind does not. */
export function severityOf(kind: string, key: string): Severity {
  if (SURE.has(kind) || key.includes("before the own birth")) return "wrong";
  if (LIKELY.has(kind) || key.includes("one of the dates is wrong")) return "likely";
  return "odd";
}
/** The kinds of review items, in the order the review lists them. */
export const REVIEW_KINDS = ["Death before birth", "Year in the future", "Born before the mother", "Age of the mother at the birth", "Born before the father", "Age of the father at the birth", "Age at marriage", "Married after death", TOO_LONG, "Older than 100 years", "Born after a parent's death", "Births too close together", "Sex does not fit the role", "Own ancestor", "Link without a source", "Detour to a far place", "Born far from the siblings", "Born far from the parents", "Back and forth over long distances"];

/** What each rule looks for, in a sentence: the tooltip of a kind says it before the click. */
export const REVIEW_HELP: Record<string, string> = {
  "Death before birth": "The date of death lies before the date of birth; often digits are swapped.",
  "Born before the mother": "A child is born before its mother.",
  "Year in the future": "An event lies in a year still to come. It dates nothing and counts in no figure.",
  "Age of the mother at the birth": "The mother was under 15 or over 46 at the birth. Under 13 or over 55 cannot be true: no figure counts such an age.",
  "Born before the father": "A child is born before its father.",
  "Age of the father at the birth": "The father was over 60 at the birth. Under 13 or over 75 cannot be true: no figure counts such an age.",
  "Age at marriage": "Married under 15. Under 12, or before the own birth, cannot be true: no figure counts such an age.",
  "Married after death": "The marriage lies more than a year after the own death.",
  [TOO_LONG]: "By the dates the person lived to more than 120: one of the dates is wrong, or two people are mixed up. No average and no chart counts such a life.",
  "Older than 100 years": "By the dates the person lived to more than 100.",
  "Born after a parent's death": "Born after the mother's death, or more than a year after the father's.",
  "Births too close together": "Two children of one mother born less than eight months apart, and not as twins.",
  "Sex does not fit the role": "Entered as the husband but female, or as the wife but male.",
  "Own ancestor": "The person stands among their own ancestors: the links run in a circle.",
  "Link without a source": "The link to the parents has no source, and at least ten ancestors hang on it.",
  "Detour to a far place": "One event lies 300 km or more from where the life went on before and after: perhaps the wrong place of that name.",
  "Born far from the siblings": "Born 300 km or more from where the siblings before and after were born.",
  "Born far from the parents": "Born 300 km or more from where a parent lived before and after.",
  "Back and forth over long distances": "Three or more leaps of over 300 km between the places of one life.",
};

/** Everything in a project's data that looks wrong. */
export function reviewOf(d: Data): ReviewItem[] {
  const { P, F, PI, anomalies } = d;
  const out: Omit<ReviewItem, "sev">[] = [];
  anomalies.forEach((a) => out.push({ p: a.p, kind: "Death before birth", key: "Death ({d}) before birth ({b}): digits swapped?", values: { d: a.died, b: a.born } }));
  // A year still to come dates nothing (src/data.ts leaves it out): once per person
  P.forEach((p) => {
    const e = p.ev.find((x) => x.y != null && x.y > THIS_YEAR);
    if (e) out.push({ p: p.id, kind: "Year in the future", key: "{y} lies in the future", values: { y: e.y! } });
  });
  // Ages of the parents at a birth: impossible ages are said to be so, unusual ones only named
  const PARENT_SAYS = {
    mother: { before: "Born {n} years before the mother", hard: "Mother {a} years old at the birth: one of the dates is wrong?", soft: "Mother {a} years old at the birth", kinds: ["Born before the mother", "Age of the mother at the birth"] },
    father: { before: "Born {n} years before the father", hard: "Father {a} years old at the birth: one of the dates is wrong?", soft: "Father {a} years old at the birth", kinds: ["Born before the father", "Age of the father at the birth"] },
  } as const;
  F.forEach((f) => {
    for (const [id, role, other] of [[f.w, "mother", "M"], [f.h, "father", "F"]] as const) {
      const q = id != null ? PI[id] : undefined;
      if (!q || q.sex === other || q.by == null || q.bq === "none") continue;
      const says = PARENT_SAYS[role];
      f.ch.forEach((c) => {
        const child = PI[c];
        if (child?.by == null || child.bq === "none") return;
        const a = child.by - q.by!;
        const how = a < 0 ? null : parentAgeIs(a, role);
        if (a < 0) out.push({ p: c, kind: says.kinds[0], key: says.before, values: { n: -a } });
        else if (how) out.push({ p: c, kind: says.kinds[1], key: says[how], values: { a } });
      });
    }
    // Age at the marriage, and a marriage after the own death
    if (f.y == null) return;
    for (const id of [f.h, f.w]) {
      const q = id != null ? PI[id] : undefined;
      const a = yearsAtMarriage(q, f.y);
      if (!q) continue;
      if (a != null && a < 0) out.push({ p: q.id, kind: "Age at marriage", key: "Married {n} years before the own birth", values: { n: -a } });
      else if (a != null && a < MARRY_HARD) out.push({ p: q.id, kind: "Age at marriage", key: "Married at {a}: one of the dates is wrong?", values: { a } });
      else if (a != null && a < MARRY_SOFT) out.push({ p: q.id, kind: "Age at marriage", key: "Married at {a}", values: { a } });
      if (q.dy != null && q.dq !== "none" && f.y > q.dy + 1) out.push({ p: q.id, kind: "Married after death", key: "Married {n} years after the own death", values: { n: f.y - q.dy } });
    }
  });
  P.forEach((p) => {
    const a = yearsLived(p);
    if (a != null && a > MAX_AGE) out.push({ p: p.id, kind: TOO_LONG, key: "{a} years between birth and death: a wrong date, or two people in one?", values: { a } });
    else if (a != null && a > 100) out.push({ p: p.id, kind: "Older than 100 years", key: "Lived to the age of {a}", values: { a } });
  });
  // The rules below speak only where the dates are exact: a year that is "about" proves nothing
  const exact = (y: number | null | undefined, q: Quality | undefined) => (y != null && (q ?? "exact") === "exact" ? y : null);
  // A day as a number to subtract, where month and day are given
  const day = (p: Person) => (exact(p.by, p.bq) != null && p.bd && p.bd[0] > 0 && p.bd[1] > 0 ? Math.round(p.by! * 365.25 + (p.bd[0] - 1) * 30.44 + p.bd[1]) : null);
  F.forEach((f) => {
    const h = f.h != null ? PI[f.h] : undefined, w = f.w != null ? PI[f.w] : undefined;
    const kids = f.ch.map((c) => PI[c]).filter(Boolean);
    for (const c of kids) {
      const born = exact(c.by, c.bq);
      if (born == null) continue;
      const md = w ? exact(w.dy, w.dq) : null, fd = h ? exact(h.dy, h.dq) : null;
      if (md != null && born > md) out.push({ p: c.id, kind: "Born after a parent's death", key: "Born {n} years after the mother's death", values: { n: born - md } });
      // A father may die before the birth, but not more than a year before
      else if (fd != null && born > fd + 1) out.push({ p: c.id, kind: "Born after a parent's death", key: "Born {n} years after the father's death", values: { n: born - fd } });
    }
    // Two births of one mother need nine months between them; a day apart at most are twins
    const dated = kids.map((c) => [c, day(c)] as const).filter((x): x is readonly [Person, number] => x[1] != null).sort((a, b) => a[1] - b[1]);
    for (let i = 1; w && i < dated.length; i++) {
      const gap = dated[i][1] - dated[i - 1][1];
      if (gap > 2 && gap < 240) out.push({ p: dated[i][0].id, kind: "Births too close together", key: "Born {n} months after a sibling", values: { n: Math.max(1, Math.round(gap / 30.44)) } });
    }
    // Entered as the husband but a woman, as the wife but a man. Two of one sex are a couple, not a slip
    if (h && w ? h.sex === "F" && w.sex === "M" : (h?.sex === "F" && !w) || (w?.sex === "M" && !h)) for (const q of [h, w]) if (q) out.push({ p: q.id, kind: "Sex does not fit the role", key: q === h ? "Entered as the husband, but female" : "Entered as the wife, but male", values: {} });
  });
  // Somebody among the own ancestors: a loop no family can have
  const parents = (p: Person) => {
    const f = p.famc ? d.FI[p.famc] : null;
    return f ? [f.h, f.w].map((x) => (x ? PI[x] : undefined)).filter((x): x is Person => !!x) : [];
  };
  const clean = new Set<string>();
  P.forEach((p) => {
    const seen = new Set<string>(), todo = parents(p);
    let loop = false;
    while (todo.length && !loop) {
      const q = todo.pop()!;
      if (q === p) loop = true;
      else if (!seen.has(q.id) && !clean.has(q.id)) seen.add(q.id), todo.push(...parents(q));
    }
    if (loop) out.push({ p: p.id, kind: "Own ancestor", key: "Stands among the own ancestors", values: {} });
    else clean.add(p.id);
  });
  // Whose parents are named without a single source, with many ancestors hanging on that: where
  // checking pays most. Only in a file that cites at all, or everybody would be listed
  const cited = P.filter((p) => (p.cites ?? 0) > 0).length;
  if (cited * 5 >= P.length) {
    const up = new Map<string, number>();
    const count = (p: Person, depth: number): number => {
      if (up.has(p.id)) return up.get(p.id)!;
      up.set(p.id, 0);
      const n = depth > 60 ? 0 : parents(p).reduce((a, q) => a + 1 + count(q, depth + 1), 0);
      up.set(p.id, n);
      return n;
    };
    P.forEach((p) => {
      const n = p.cites === 0 && p.famc ? count(p, 0) : 0;
      if (n >= 10) out.push({ p: p.id, kind: "Link without a source", key: "No source, and {n} ancestors hang on the link to the parents", values: { n } });
    });
  }
  // ---- Where: a place hundreds of kilometres from where the life went on before and after. Mostly
  // not a journey but the wrong one of several places of one name (docs/karte.md section 6) ----
  const HOME = 50, FAR = 300;
  const name = (id: string) => d.PLACES[id]?.name ?? "?";
  // The dated events with a place on the map, in the order of the life; a stay is one stop
  type Stop = { id: string; at: [number, number]; y: number };
  const stopsOf = new Map<string, Stop[]>();
  P.forEach((p) => {
    const stops: Stop[] = [];
    for (const e of p.ev) {
      const at = e.pl && e.y != null && e.t !== "OCCU" ? lonLat(d.PLACES, e.pl) : null;
      if (at && stops[stops.length - 1]?.id !== e.pl) stops.push({ id: e.pl!, at, y: e.y! });
    }
    stopsOf.set(p.id, stops);
    for (let i = 1; i + 1 < stops.length; i++) {
      const a = stops[i - 1], b = stops[i], c = stops[i + 1], far = Math.min(km(a.at, b.at), km(b.at, c.at));
      if (km(a.at, c.at) <= HOME && far >= FAR && c.y - a.y <= 5) out.push({ p: p.id, place: b.id, kind: "Detour to a far place", key: "{y}: an event in {place}, {km} km from where the life went on before and after. The wrong place of that name?", values: { y: b.y, place: name(b.id), km: Math.round(far) } });
    }
    // Hundreds of kilometres there, back and there again: one who emigrates leaps once, one who
    // returns twice. More leaps are mostly two places of one name mixed up, or two people in one
    let leaps = 0;
    for (let i = 1; i < stops.length; i++) if (km(stops[i - 1].at, stops[i].at) >= FAR) leaps++;
    if (leaps >= 3) out.push({ p: p.id, kind: "Back and forth over long distances", key: "{n} leaps of more than {km} km between the places of this life", values: { n: leaps, km: FAR } });
  });
  F.forEach((f) => {
    const born = f.ch.map((c) => PI[c]).filter((c) => c && exact(c.by, c.bq) != null && lonLat(d.PLACES, c.bp)).map((c) => ({ c, at: lonLat(d.PLACES, c.bp)!, y: c.by! })).sort((a, b) => a.y - b.y);
    for (let i = 1; i + 1 < born.length; i++) {
      const a = born[i - 1], b = born[i], c = born[i + 1], far = Math.min(km(a.at, b.at), km(b.at, c.at));
      if (km(a.at, c.at) <= HOME && far >= FAR && c.y - a.y <= 8) out.push({ p: b.c.id, place: b.c.bp!, kind: "Born far from the siblings", key: "Born in {place}, {km} km from where the siblings before and after were born. The wrong place of that name?", values: { place: name(b.c.bp!), km: Math.round(far) } });
    }
    // A child born far from where a parent was just before and just after, while the parent did
    // not move: no move explains it. Unless the other parent is on record near the birth
    const parents = [f.h, f.w].map((id) => (id ? (stopsOf.get(id) ?? []) : []));
    for (const b of born) {
      const around = (stops: Stop[]) => {
        const before = [...stops].reverse().find((s) => s.y <= b.y), after = stops.find((s) => s.y >= b.y);
        return before && after && after.y - before.y <= 10 && km(before.at, after.at) <= HOME ? before : null;
      };
      const there = parents.some((stops) => stops.some((s) => Math.abs(s.y - b.y) <= 5 && km(s.at, b.at) <= HOME));
      const home = parents.map(around).find((s) => s && km(s.at, b.at) >= FAR);
      if (home && !there && !out.some((r) => r.p === b.c.id && r.kind === "Born far from the siblings")) out.push({ p: b.c.id, place: b.c.bp!, kind: "Born far from the parents", key: "Born in {place}, {km} km from where a parent was before and after, in {home}. The wrong place of that name?", values: { place: name(b.c.bp!), km: Math.round(km(home.at, b.at)), home: name(home.id) } });
    }
  });
  return out.map((r) => ({ ...r, sev: severityOf(r.kind, r.key) }));
}

let review: { rev: number; out: ReviewItem[] } | null = null;
/** What looks wrong in the open project (view Review, the count in the side bar). */
export function reviewItems(): ReviewItem[] {
  if (review?.rev !== dataRev()) review = { rev: dataRev(), out: reviewOf(data()) };
  return review.out;
}
