// What looks wrong in a project's data (view "Prüfen", the count in the side bar, the property
// "Findings of the review"). Rules that speak only where the file is exact enough to prove
// something: every item names whom it concerns, its kind, and the sentence that says it.
import { MARRY_HARD, MARRY_SOFT, MAX_AGE, parentAgeIs, yearsAtMarriage, yearsLived } from "./age";
import type { Fix, FixInput, ReviewState } from "./backend";
import { data, dataRev, THIS_YEAR, type Data, type Person, type Quality } from "./data";
import { t } from "./i18n";
import { km, lonLat } from "./map/project";

/** The areas of the Review view (D56, docs/pruefen-konsolidieren.md). */
export type ReviewAreaId = "places" | "dates" | "family" | "import" | "gaps";
/** The areas that hold rule-based findings from `reviewOf`. */
export type RuleArea = "places" | "dates" | "family";

/** Version of the review rules: bumped when a rule changes meaning, so cleared findings resurface. */
export const REVIEW_RULE_VERSION = 1;

/** Something in the data that looks wrong: whom it concerns, of which kind it is, and the sentence
 *  that says it (a key for `t()` with its values). Carries a stable `ruleId` and deterministic
 *  `findingKey` so decisions in `usr_review_state` survive re-runs and re-imports (D56). */
export interface ReviewItem {
  p: string;
  /** The place a finding doubts the position of (the findings about where). */
  place?: string;
  /** The family involved, where a rule is about a marriage or parent-child link. */
  family?: string;
  kind: string;
  /** Stable kebab-case rule identifier (`REVIEW_RULE_ID`). */
  ruleId: string;
  /** Deterministic key identifying this specific hit within its rule. */
  findingKey: string;
  /** Which area of the Review view this finding belongs to. */
  area: RuleArea;
  /** Purely soft hints (e.g. over 100 years, link without source) kept out of the error denominator. */
  softOnly?: boolean;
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
/** Soft hints that do not count in the actionable error denominator (D56). */
export const SOFT_ONLY = new Set(["Older than 100 years", "Link without a source"]);
/** Stable rule IDs for all 19 review kinds. */
export const REVIEW_RULE_ID: Record<string, string> = {
  "Death before birth": "death-before-birth",
  "Year in the future": "year-in-future",
  "Born before the mother": "born-before-mother",
  "Age of the mother at the birth": "mother-age-at-birth",
  "Born before the father": "born-before-father",
  "Age of the father at the birth": "father-age-at-birth",
  "Age at marriage": "age-at-marriage",
  "Married after death": "married-after-death",
  [TOO_LONG]: "life-span-over-120",
  "Older than 100 years": "older-than-100",
  "Born after a parent's death": "born-after-parent-death",
  "Births too close together": "births-too-close",
  "Sex does not fit the role": "sex-does-not-fit-role",
  "Own ancestor": "own-ancestor",
  "Link without a source": "link-without-source",
  "Detour to a far place": "detour-far-place",
  "Born far from the siblings": "born-far-from-siblings",
  "Born far from the parents": "born-far-from-parents",
  "Back and forth over long distances": "back-and-forth",
};
/** Which area of the Review view each rule belongs to. */
export const REVIEW_AREA_OF: Record<string, RuleArea> = {
  "Death before birth": "dates",
  "Year in the future": "dates",
  "Age of the mother at the birth": "dates",
  "Age of the father at the birth": "dates",
  "Age at marriage": "dates",
  "Married after death": "dates",
  [TOO_LONG]: "dates",
  "Older than 100 years": "dates",
  "Born before the mother": "family",
  "Born before the father": "family",
  "Born after a parent's death": "family",
  "Births too close together": "family",
  "Sex does not fit the role": "family",
  "Own ancestor": "family",
  "Link without a source": "family",
  "Detour to a far place": "places",
  "Born far from the siblings": "places",
  "Born far from the parents": "places",
  "Back and forth over long distances": "places",
};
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
  const out: Omit<ReviewItem, "sev" | "ruleId" | "findingKey" | "area" | "softOnly">[] = [];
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
        if (a < 0) out.push({ p: c, family: f.id, kind: says.kinds[0], key: says.before, values: { n: -a } });
        else if (how) out.push({ p: c, family: f.id, kind: says.kinds[1], key: says[how], values: { a } });
      });
    }
    // Age at the marriage, and a marriage after the own death
    if (f.y == null) return;
    for (const id of [f.h, f.w]) {
      const q = id != null ? PI[id] : undefined;
      const a = yearsAtMarriage(q, f.y);
      if (!q) continue;
      if (a != null && a < 0) out.push({ p: q.id, family: f.id, kind: "Age at marriage", key: "Married {n} years before the own birth", values: { n: -a } });
      else if (a != null && a < MARRY_HARD) out.push({ p: q.id, family: f.id, kind: "Age at marriage", key: "Married at {a}: one of the dates is wrong?", values: { a } });
      else if (a != null && a < MARRY_SOFT) out.push({ p: q.id, family: f.id, kind: "Age at marriage", key: "Married at {a}", values: { a } });
      if (q.dy != null && q.dq !== "none" && f.y > q.dy + 1) out.push({ p: q.id, family: f.id, kind: "Married after death", key: "Married {n} years after the own death", values: { n: f.y - q.dy } });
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
      if (md != null && born > md) out.push({ p: c.id, family: f.id, kind: "Born after a parent's death", key: "Born {n} years after the mother's death", values: { n: born - md } });
      // A father may die before the birth, but not more than a year before
      else if (fd != null && born > fd + 1) out.push({ p: c.id, family: f.id, kind: "Born after a parent's death", key: "Born {n} years after the father's death", values: { n: born - fd } });
    }
    // Two births of one mother need nine months between them; a day apart at most are twins
    const dated = kids.map((c) => [c, day(c)] as const).filter((x): x is readonly [Person, number] => x[1] != null).sort((a, b) => a[1] - b[1]);
    for (let i = 1; w && i < dated.length; i++) {
      const gap = dated[i][1] - dated[i - 1][1];
      if (gap > 2 && gap < 240) out.push({ p: dated[i][0].id, family: f.id, kind: "Births too close together", key: "Born {n} months after a sibling", values: { n: Math.max(1, Math.round(gap / 30.44)) } });
    }
    // Entered as the husband but a woman, as the wife but a man. Two of one sex are a couple, not a slip
    if (h && w ? h.sex === "F" && w.sex === "M" : (h?.sex === "F" && !w) || (w?.sex === "M" && !h)) for (const q of [h, w]) if (q) out.push({ p: q.id, family: f.id, kind: "Sex does not fit the role", key: q === h ? "Entered as the husband, but female" : "Entered as the wife, but male", values: {} });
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
  // Attach stable ruleId, area, softOnly, severity and deterministic findingKey (disambiguated when
  // the same person/family/place triggers a rule twice, e.g. two far detours in one life).
  const seen = new Map<string, number>();
  return out.map((r) => {
    const ruleId = REVIEW_RULE_ID[r.kind] ?? r.kind.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const base = [ruleId, r.p, r.family ?? "", r.place ?? "", r.values.y ?? ""].filter(Boolean).join(":");
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    const findingKey = n === 0 ? base : `${base}#${n}`;
    return {
      ...r,
      ruleId,
      findingKey,
      area: REVIEW_AREA_OF[r.kind] ?? "dates",
      ...(SOFT_ONLY.has(r.kind) ? { softOnly: true } : {}),
      sev: severityOf(r.kind, r.key),
    };
  });
}

/** Deterministic fingerprint of the input values that triggered a finding: if the underlying data
 *  change on a re-import, a previously cleared review state no longer hides the finding (D56). */
export function fingerprintOf(item: Pick<ReviewItem, "key" | "values">): string {
  const vals = Object.keys(item.values)
    .sort()
    .map((k) => `${k}=${item.values[k]}`)
    .join("|");
  return `${item.key}|${vals}`;
}

export interface FixOption {
  id: string;
  label: string;
  entity: string;
  targetKind: FixInput["targetKind"];
  targetKey: string;
  field: FixInput["field"];
  originalValue: string;
  inputKind: "text" | "sex";
  defaultReason: string;
}

const fullName = (p: Person) => `${p.given} ${p.sur}`.trim() || t("(no name)");
const dateOf = (p: Person | undefined, type: string) => {
  const ev = p?.ev.find((e) => e.t === type);
  return ev?.text ?? (ev?.y != null ? String(ev.y) : "?");
};

/** Determines which concrete field(s) can be corrected for a review finding (T114). Pure so tests
 *  can verify that contradictions offer explicit field choice and never invent a target value. */
export function fixOptionsFor(item: ReviewItem, d: Data): FixOption[] {
  const p = d.PI[item.p];
  if (!p) return [];
  const f = item.family ? d.FI[item.family] : undefined;
  const out: FixOption[] = [];

  switch (item.ruleId) {
    case "death-before-birth":
    case "life-span-over-120":
      out.push(
        { id: "birt", label: t("Birth date of {name}", { name: fullName(p) }), entity: p.id, targetKind: "event", targetKey: "birth:0", field: "date", originalValue: dateOf(p, "BIRT"), inputKind: "text", defaultReason: "typo" },
        { id: "deat", label: t("Death date of {name}", { name: fullName(p) }), entity: p.id, targetKind: "event", targetKey: "death:0", field: "date", originalValue: dateOf(p, "DEAT"), inputKind: "text", defaultReason: "typo" },
      );
      break;
    case "year-in-future": {
      const ev = p.ev.find((e) => e.y != null && String(e.y) === String(item.values.y));
      const kind = ev?.t === "BIRT" ? "birth" : ev?.t === "DEAT" ? "death" : ev?.t ?? "birth";
      out.push({ id: "future", label: t("Date of the event ({y})", { y: item.values.y ?? "" }), entity: p.id, targetKind: "event", targetKey: `${kind}:0`, field: "date", originalValue: ev?.text ?? String(item.values.y ?? ""), inputKind: "text", defaultReason: "typo" });
      break;
    }
    case "age-at-marriage":
    case "married-after-death":
      if (f) {
        out.push({ id: "marr", label: t("Marriage date"), entity: f.id, targetKind: "family_event", targetKey: "marriage:0", field: "date", originalValue: f.y != null ? String(f.y) : "?", inputKind: "text", defaultReason: "typo" });
      }
      if (item.ruleId === "married-after-death") {
        out.push({ id: "deat", label: t("Death date of {name}", { name: fullName(p) }), entity: p.id, targetKind: "event", targetKey: "death:0", field: "date", originalValue: dateOf(p, "DEAT"), inputKind: "text", defaultReason: "typo" });
      } else {
        out.push({ id: "birt", label: t("Birth date of {name}", { name: fullName(p) }), entity: p.id, targetKind: "event", targetKey: "birth:0", field: "date", originalValue: dateOf(p, "BIRT"), inputKind: "text", defaultReason: "typo" });
      }
      break;
    case "born-before-mother":
    case "mother-age-at-birth":
    case "born-before-father":
    case "father-age-at-birth":
    case "born-after-parent-death": {
      out.push({ id: "child-birt", label: t("Birth date of {name}", { name: fullName(p) }), entity: p.id, targetKind: "event", targetKey: "birth:0", field: "date", originalValue: dateOf(p, "BIRT"), inputKind: "text", defaultReason: "typo" });
      const mother = f?.w ? d.PI[f.w] : undefined;
      const father = f?.h ? d.PI[f.h] : undefined;
      const parent = item.ruleId.includes("mother") || item.key.includes("mother") ? mother : father;
      if (parent) {
        const isDeath = item.ruleId === "born-after-parent-death";
        out.push({
          id: "parent-date",
          label: isDeath ? t("Death date of {name}", { name: fullName(parent) }) : t("Birth date of {name}", { name: fullName(parent) }),
          entity: parent.id,
          targetKind: "event",
          targetKey: isDeath ? "death:0" : "birth:0",
          field: "date",
          originalValue: dateOf(parent, isDeath ? "DEAT" : "BIRT"),
          inputKind: "text",
          defaultReason: "typo",
        });
      }
      break;
    }
    case "births-too-close":
      out.push({ id: "birt", label: t("Birth date of {name}", { name: fullName(p) }), entity: p.id, targetKind: "event", targetKey: "birth:0", field: "date", originalValue: dateOf(p, "BIRT"), inputKind: "text", defaultReason: "typo" });
      break;
    case "sex-does-not-fit-role":
      out.push({ id: "sex", label: t("Sex of {name}", { name: fullName(p) }), entity: p.id, targetKind: "person_field", targetKey: "", field: "sex", originalValue: p.sex, inputKind: "sex", defaultReason: "swapped_roles" });
      break;
    default:
      if (item.place && d.PLACES[item.place]) {
        out.push({
          id: "place-name",
          label: t("Place name"),
          entity: item.place,
          targetKind: "place",
          targetKey: "",
          field: "corrected",
          originalValue: d.PLACES[item.place].full ?? d.PLACES[item.place].name,
          inputKind: "text",
          defaultReason: "wrong_place",
        });
      }
      break;
  }
  return out;
}

/** Page slice for large finding lists (T99): keeps rendering fast even with 26,000+ findings. */
export const REVIEW_PAGE_SIZE = 50;
export function paginate<T>(items: T[], page: number, size = REVIEW_PAGE_SIZE): { slice: T[]; page: number; pages: number; from: number; to: number } {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const clamped = Math.max(0, Math.min(page, pages - 1));
  const start = clamped * size;
  const slice = items.slice(start, start + size);
  return { slice, page: clamped, pages, from: items.length ? start + 1 : 0, to: start + slice.length };
}

let review: { rev: number; out: ReviewItem[] } | null = null;
/** What looks wrong in the open project (view Review, the count in the side bar). */
export function reviewItems(): ReviewItem[] {
  if (review?.rev !== dataRev()) review = { rev: dataRev(), out: reviewOf(data()) };
  return review.out;
}

// ---- Clearance progress & status model (P4, T115, D56, docs/pruefen-konsolidieren.md section 10) ----

/** Clearance status tier per area and overall. Measures how many recognised, actionable findings
 *  have been decided — never historical truth or completeness of research. */
export type ProgressTier = "unrated" | "open" | "working" | "mostly" | "good";

export const PROGRESS_TIER_WORD: Record<ProgressTier, string> = {
  unrated: "Not rated",
  open: "Open",
  working: "In progress",
  mostly: "Mostly cleared",
  good: "Well cleared",
};

/** Reverse lookup from stable `ruleId` to its review area. */
export const AREA_BY_RULE_ID: Record<string, RuleArea> = Object.fromEntries(
  Object.entries(REVIEW_RULE_ID).map(([kind, id]) => [id, REVIEW_AREA_OF[kind] ?? "dates"]),
);

/** Documented, configuration-independent clearance tier thresholds (section 10):
 *  < 50 % Open · 50–79 % In progress · 80–94 % Mostly cleared · >= 95 % Well cleared. */
export function tierOf(cleared: number, total: number): ProgressTier {
  if (total <= 0) return "unrated";
  const pct = (cleared / total) * 100;
  if (pct >= 95) return "good";
  if (pct >= 80) return "mostly";
  if (pct >= 50) return "working";
  return "open";
}

/** How a stored `usr_review_state` relates to a current finding. */
export type FindingChange = "none" | "input_changed" | "rule_changed";

/** Evaluates a single `ReviewItem` against its stored `ReviewState` (if any). */
export function findingStatusOf(
  item: Pick<ReviewItem, "findingKey" | "key" | "values">,
  stateByKey: Map<string, ReviewState>,
): { status: "open" | "cleared" | "deferred"; change: FindingChange } {
  const st = stateByKey.get(item.findingKey);
  if (!st) return { status: "open", change: "none" };
  if (st.ruleVersion !== REVIEW_RULE_VERSION) return { status: "open", change: "rule_changed" };
  if (st.inputFingerprint !== fingerprintOf(item)) return { status: "open", change: "input_changed" };
  if (st.state === "cleared") return { status: "cleared", change: "none" };
  if (st.state === "deferred") return { status: "deferred", change: "none" };
  return { status: "open", change: "none" };
}

export interface PlaceFindingCounts {
  /** Actionable place findings (doubts, unsure locations, grave/likely PlaceWhy). */
  actionable: number;
  /** Hard place contradictions (`why === "contradicted"`). */
  hard: number;
  /** Soft place hints kept out of the denominator (`bare`, `beside`, `district`, `approx`, `unplaced`). */
  soft: number;
}

/** Shared place-finding summary for a set of people (used by Overview and Review). */
export function placeFindingCounts(d: Pick<Data, "PLACES">, people: Person[]): PlaceFindingCounts {
  const seen = new Set<string>();
  for (const p of people) p.places.forEach((pid) => seen.add(pid));
  let actionable = 0, hard = 0, soft = 0;
  for (const pid of seen) {
    const pl = d.PLACES[pid];
    if (!pl) continue;
    if (pl.unsure) actionable++;
    else if (pl.why === "contradicted") {
      actionable++;
      hard++;
    } else if (pl.why === "far") actionable++;
    else if (pl.approx || pl.why === "bare" || pl.why === "beside" || pl.why === "district") soft++;
  }
  return { actionable, hard, soft };
}

export interface AreaProgress {
  area: ReviewAreaId;
  /** Only `places`, `dates`, `family` participate in the actionable clearance denominator. */
  rated: boolean;
  /** Actionable cases in the denominator (`open + deferred + cleared`). */
  total: number;
  /** Decided as cleared (`usr_review_state = cleared` or resolved by `usr_fix`). */
  cleared: number;
  /** Deferred for later (`usr_review_state = deferred`); stays in `total`, never improves `cleared`. */
  deferred: number;
  /** Undecided actionable cases (`total - cleared - deferred`). */
  open: number;
  /** Hard contradictions (`sev === "wrong"`) still open or deferred. */
  hardOpen: number;
  /** Soft hints / gaps kept strictly outside the denominator. */
  soft: number;
  /** Findings that resurfaced because input data or rule version changed. */
  resurfaced: number;
  /** Re-import conflicts (`usr_fix.status === "conflict"`). */
  conflicts: number;
  pct: number | null;
  tier: ProgressTier;
}

export interface ReviewProgress {
  byArea: Record<ReviewAreaId, AreaProgress>;
  total: number;
  cleared: number;
  deferred: number;
  open: number;
  hardOpen: number;
  soft: number;
  /** Findings resurfaced due to changed input data (e.g. re-import). */
  inputChanged: number;
  /** Findings resurfaced due to a rule version bump (makes trend non-comparable). */
  ruleChanged: number;
  /** Total resurfaced findings (`inputChanged + ruleChanged`). */
  resurfaced: number;
  /** Fixes marked `conflict` after a re-import. */
  conflicts: number;
  /** False when stored decisions come from an older rule version: do not claim a trend (T115). */
  comparable: boolean;
  pct: number | null;
  tier: ProgressTier;
}

function emptyArea(area: ReviewAreaId, rated: boolean): AreaProgress {
  return { area, rated, total: 0, cleared: 0, deferred: 0, open: 0, hardOpen: 0, soft: 0, resurfaced: 0, conflicts: 0, pct: null, tier: "unrated" };
}

/** Pure clearance progress calculation across all review areas (T115, D56).
 *  - Soft hints (`Older than 100`, `Link without a source`, soft place hints) and `gaps` stay out of the denominator.
 *  - Deferred (`Later`) stays in the denominator and is tracked separately so deferring never inflates progress.
 *  - Active/resolved `usr_fix` records that resolved a finding count as cleared without double-counting open hits. */
export function reviewProgress(input: {
  items: ReviewItem[];
  placeCounts?: PlaceFindingCounts;
  reviewStates: ReviewState[];
  fixes: Fix[];
  /** Whether the current dataset is in the "corrected" reading (where `usr_fix` removes resolved anomalies). */
  correctedReading?: boolean;
  /** Optional person-ID filter when the user toggled "only filtered" in Review. */
  filterIds?: Set<string> | null;
  /** Optional counts for info-only areas (`gaps`, `import`). */
  gapCount?: number;
  importCount?: number;
}): ReviewProgress {
  const { items, placeCounts, reviewStates, fixes, correctedReading = false, filterIds = null, gapCount = 0, importCount = 0 } = input;
  const byArea: Record<ReviewAreaId, AreaProgress> = {
    places: emptyArea("places", true),
    dates: emptyArea("dates", true),
    family: emptyArea("family", true),
    import: emptyArea("import", false),
    gaps: emptyArea("gaps", false),
  };
  byArea.gaps.soft = gapCount;
  byArea.import.soft = importCount;

  const stateByKey = new Map<string, ReviewState>();
  for (const st of reviewStates) stateByKey.set(st.findingKey, st);

  // Track which (ruleId, entity) pairs are still open so we never double-count a fix that did not resolve its finding
  const openRuleEntities = new Set<string>();
  let inputChanged = 0;
  let ruleChanged = 0;

  for (const item of items) {
    if (filterIds && !filterIds.has(item.p)) continue;
    const ap = byArea[item.area];
    if (item.softOnly) {
      ap.soft++;
      continue;
    }
    ap.total++;
    const { status, change } = findingStatusOf(item, stateByKey);
    if (change === "input_changed") {
      ap.resurfaced++;
      inputChanged++;
    } else if (change === "rule_changed") {
      ap.resurfaced++;
      ruleChanged++;
    }
    if (status === "cleared") {
      ap.cleared++;
    } else if (status === "deferred") {
      ap.deferred++;
      if (item.sev === "wrong") ap.hardOpen++;
    } else {
      ap.open++;
      if (item.sev === "wrong") ap.hardOpen++;
      openRuleEntities.add(`${item.ruleId}:${item.p}`);
    }
  }

  // Open place determination findings (from geo.rs / curate.rs)
  if (placeCounts) {
    byArea.places.total += placeCounts.actionable;
    byArea.places.open += placeCounts.actionable;
    byArea.places.hardOpen += placeCounts.hard;
    byArea.places.soft += placeCounts.soft;
  }

  // Account for user corrections (`usr_fix`) and re-import conflicts
  for (const f of fixes) {
    if (f.status === "reverted") continue;
    if (filterIds && f.targetKind !== "place" && f.targetKind !== "place_text" && !filterIds.has(f.entity)) continue;
    const isPlace = f.targetKind === "place" || f.targetKind === "place_text";
    const area: RuleArea = isPlace ? "places" : (f.ruleId && AREA_BY_RULE_ID[f.ruleId]) || "dates";
    const ap = byArea[area];

    if (f.status === "conflict") {
      ap.conflicts++;
      ap.total++;
      ap.open++;
      continue;
    }
    if (f.status !== "active" && f.status !== "resolved") continue;

    // Place decisions (`usr_place` mirrored in `usr_fix`) remove the doubt/unsure immediately in all readings.
    // Data fixes (`event`, `family_event`, `person_field`) remove the finding in the "corrected" reading (or when resolved on re-import).
    const resolvedHere = isPlace || f.status === "resolved" || (correctedReading && (!f.ruleId || !openRuleEntities.has(`${f.ruleId}:${f.entity}`)));
    if (resolvedHere) {
      ap.total++;
      ap.cleared++;
    }
  }

  // Finalise per-area percentages & tiers, and aggregate across rated areas only
  let total = 0;
  let cleared = 0;
  let deferred = 0;
  let open = 0;
  let hardOpen = 0;
  let soft = 0;
  let resurfaced = 0;
  let conflicts = 0;

  for (const id of ["places", "dates", "family"] as const) {
    const ap = byArea[id];
    ap.pct = ap.total > 0 ? Math.round((ap.cleared / ap.total) * 100) : null;
    ap.tier = tierOf(ap.cleared, ap.total);
    total += ap.total;
    cleared += ap.cleared;
    deferred += ap.deferred;
    open += ap.open;
    hardOpen += ap.hardOpen;
    soft += ap.soft;
    resurfaced += ap.resurfaced;
    conflicts += ap.conflicts;
  }

  return {
    byArea,
    total,
    cleared,
    deferred,
    open,
    hardOpen,
    soft,
    inputChanged,
    ruleChanged,
    resurfaced,
    conflicts,
    comparable: ruleChanged === 0,
    pct: total > 0 ? Math.round((cleared / total) * 100) : null,
    tier: tierOf(cleared, total),
  };
}
