// Other readings of a date that would settle a finding of the review (T145, docs/ki-ansichten.md
// section 5): two digits swapped, one misread, the wrong century. Worked out here, so that neither the
// user nor an AI has to invent a value: a reading counts only when the finding is gone with it and no
// new one appears around the person. It says what would fit, never what is true. Pure.

import type { Data, Family, Person } from "./data";
import { fixOptionsFor, reviewOf, type FixOption, type ReviewItem } from "./review";

export interface Reading {
  /** The field it is about, as the correction dialog offers it. */
  option: FixOption;
  /** What would be entered there. */
  value: string;
  year?: number;
  slip: "swapped" | "digit" | "century" | "sex";
  /** How many other findings around it would go as well. */
  also: number;
}

/** Readings per field: more than that help nobody to decide. */
const EACH = 3;
/** Digits that look alike in old hands and in print. */
const ALIKE = new Set(["17", "14", "27", "38", "35", "58", "56", "68", "06", "08", "09", "49", "79", "47", "23"]);
const alike = (a: string, b: string) => ALIKE.has(a < b ? a + b : b + a);

/** Years one slip away, the likeliest slip first. */
export function slips(year: number): { year: number; slip: Exclude<Reading["slip"], "sex"> }[] {
  const s = String(year);
  if (s.length !== 4) return [];
  const out: ReturnType<typeof slips> = [];
  const add = (x: string, slip: (typeof out)[number]["slip"]) => {
    const y = +x;
    if (x[0] !== "0" && y !== year && !out.some((o) => o.year === y)) out.push({ year: y, slip });
  };
  const swap = (i: number, j: number) => {
    const c = [...s];
    [c[i], c[j]] = [c[j], c[i]];
    return c.join("");
  };
  add(swap(2, 3), "swapped"), add(swap(1, 2), "swapped");
  add(String(year - 100), "century"), add(String(year + 100), "century");
  // The last digits first: a slip in the century is one of its own
  for (const near of [false, true])
    for (const i of [2, 3])
      for (let n = 0; n < 10; n++) {
        const c = String(n), one = Math.abs(n - +s[i]) === 1;
        if (c !== s[i] && (near ? one && !alike(c, s[i]) : alike(c, s[i]))) add(s.slice(0, i) + c + s.slice(i + 1), "digit");
      }
  return out;
}

/** The families of these people with everybody in them: all the rules about dates look at. */
function around(d: Data, ids: string[]): Data {
  const fams = new Set(ids.flatMap((id) => [d.PI[id]?.famc, ...(d.PI[id]?.fams ?? [])]).filter((x): x is string => !!x && !!d.FI[x]));
  const people = new Set([...ids, ...[...fams].flatMap((f) => [d.FI[f].h, d.FI[f].w, ...d.FI[f].ch])].filter((x): x is string => !!x && !!d.PI[x]));
  return within(d, [...people].map((id) => d.PI[id]), [...fams].map((f) => d.FI[f]));
}
const within = (d: Data, P: Person[], F: Family[]): Data => ({
  ...d, P, F, PI: Object.fromEntries(P.map((p) => [p.id, p])), FI: Object.fromEntries(F.map((f) => [f.id, f])),
  anomalies: P.filter((p) => p.by != null && p.dy != null && p.dy < p.by).map((p) => ({ p: p.id, died: p.dy!, born: p.by! })),
});

/** The same with another year in the field the option names. */
function read(d: Data, o: FixOption, year: number): Data {
  const kind = o.targetKey.startsWith("birth") ? "BIRT" : o.targetKey.startsWith("death") ? "DEAT" : null;
  return within(
    d,
    d.P.map((p) => {
      if (o.targetKind === "family_event") return p.fams.includes(o.entity) ? { ...p, ev: p.ev.map((e) => (e.t === "MARR" && e.f === o.entity ? { ...e, y: year } : e)) } : p;
      if (p.id !== o.entity || !kind) return p;
      const at = p.ev.findIndex((e) => e.t === kind);
      // An uncertain date no rule would look at: here both ends of the life have to fit each other
      const sure = (q: Person["bq"] | undefined) => (q == null || q === "none" ? "exact" : q);
      return { ...p, ...(kind === "BIRT" ? { by: year } : { dy: year }), bq: sure(p.bq), dq: sure(p.dq), ev: p.ev.map((e, i) => (i === at ? { ...e, y: year } : e)) };
    }),
    d.F.map((f) => (o.targetKind === "family_event" && f.id === o.entity ? { ...f, y: year } : f)),
  );
}

/** What this rule still says there. Its key says nothing about the figures, so a finding that is only
 *  smaller afterwards is still there. The places are another matter. */
const dated = (d: Data) => reviewOf(d).filter((x) => x.area !== "places" && x.ruleId !== "link-without-source");

export function readingsOf(item: ReviewItem, d: Data): Reading[] {
  const out: Reading[] = [];
  const options = fixOptionsFor(item, d);
  for (const option of options) {
    if (option.inputKind === "sex") {
      const f = item.family ? d.FI[item.family] : undefined, other = f && d.PI[(f.h === option.entity ? f.w : f.h) ?? ""];
      const value = option.originalValue === "M" ? "F" : "M";
      // Both of a couple in the wrong role: then they stand the wrong way round, and nobody's sex is wrong
      if (!other || other.sex !== value) out.push({ option, value, slip: "sex", also: 0 });
      continue;
    }
    if (option.field !== "date") continue;
    const year = /\b\d{4}\b/.exec(option.originalValue)?.[0];
    if (!year) continue;
    const ids = option.targetKind === "family_event" ? [d.FI[option.entity]?.h, d.FI[option.entity]?.w].filter((x): x is string => !!x) : [option.entity];
    const near = around(d, [...new Set([item.p, ...ids])]), before = new Map(dated(near).map((x) => [x.findingKey, x]));
    const fits: Reading[] = [];
    for (const s of slips(+year)) {
      const after = dated(read(near, option, s.year));
      if (after.some((x) => x.findingKey === item.findingKey || !before.has(x.findingKey))) continue;
      fits.push({ option, value: option.originalValue.replace(year, String(s.year)), year: s.year, slip: s.slip, also: before.size - 1 - after.length });
    }
    // One that settles more at once comes first; the sort keeps the order of the slips
    out.push(...fits.sort((a, b) => b.also - a.also).slice(0, EACH));
  }
  return out;
}
