// Surname clustering, German phonetic grouping (Cologne phonetics) and name-form checks for
// "Consolidate › Names" (docs/konsolidierung.md §4.4). Pure so tests can verify every rule.

import type { Person } from "./data";

/** Compact Cologne phonetics (Kölner Phonetik) for grouping German surname spelling variants
 *  like Meyer / Meier / Maier / Mayer, Müller / Mueller / Miller, Schmidt / Schmitt / Schmid. */
export function phoneticKey(raw: string): string {
  const s = raw
    .trim()
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z]/g, "");
  if (!s) return "";

  const codes: string[] = [];
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    const prev = i > 0 ? s[i - 1] : "";
    const next = i + 1 < s.length ? s[i + 1] : "";
    let code = "";

    if ("aeioujy".includes(c)) code = "0";
    else if (c === "h") code = "";
    else if (c === "b") code = "1";
    else if (c === "p") code = next === "h" ? "3" : "1";
    else if ("dt".includes(c)) code = "csz".includes(next) ? "8" : "2";
    else if ("fvw".includes(c)) code = "3";
    else if ("gkq".includes(c)) code = "4";
    else if (c === "c") {
      if (i === 0) code = "ahkloqrux".includes(next) ? "4" : "8";
      else if ("sz".includes(prev)) code = "8";
      else code = "ahkoqux".includes(next) ? "4" : "8";
    } else if (c === "x") code = "ckq".includes(prev) ? "8" : "48";
    else if (c === "l") code = "5";
    else if ("mn".includes(c)) code = "6";
    else if (c === "r") code = "7";
    else if ("sz".includes(c)) code = "8";

    if (code) codes.push(code);
  }

  // Collapse adjacent duplicate digits, then drop all '0' except at position 0
  let dedup = "";
  for (const ch of codes.join("")) {
    if (ch !== dedup[dedup.length - 1]) dedup += ch;
  }
  if (!dedup) return "";
  return dedup[0] + dedup.slice(1).replace(/0/g, "");
}

/** Detects ALL-CAPS surnames (e.g. "MEYER") and suggests title case ("Meyer"). */
export function isAllCapsName(s: string): boolean {
  const letters = s.replace(/[^A-Za-zÄÖÜäöüß]/g, "");
  return letters.length >= 2 && letters === letters.toUpperCase() && letters !== letters.toLowerCase();
}

export function toTitleCaseName(s: string): string {
  return s
    .trim()
    .split(/([\s-]+)/)
    .map((part) => (/^[\s-]+$/.test(part) ? part : part.charAt(0).toUpperCase() + part.slice(1).toLowerCase()))
    .join("");
}

export interface SurnameVariant {
  spelling: string;
  people: string[];
  minYear: number | null;
  maxYear: number | null;
  allCaps: boolean;
}

export interface SurnameGroup {
  key: string;
  /** Most frequent spelling in the file (default lead form unless overridden by user). */
  main: string;
  /** User-chosen lead form if set. */
  lead: string | null;
  variants: SurnameVariant[];
  totalPeople: number;
  minYear: number | null;
  maxYear: number | null;
  hasVariants: boolean;
  hasFormIssue: boolean;
}

/** Groups all recorded surnames by phonetic key, counts people and year spans, and flags variants
 *  and ALL-CAPS form issues (docs/konsolidierung.md §4.4). */
export function surnameGroups(people: Person[], leads: Record<string, string> = {}): SurnameGroup[] {
  const bySpelling = new Map<string, { people: string[]; years: number[] }>();
  for (const p of people) {
    const s = p.sur.trim();
    if (!s) continue;
    let entry = bySpelling.get(s);
    if (!entry) bySpelling.set(s, (entry = { people: [], years: [] }));
    entry.people.push(p.id);
    if (p.by != null) entry.years.push(p.by);
  }

  const byKey = new Map<string, SurnameVariant[]>();
  for (const [spelling, info] of bySpelling) {
    const key = phoneticKey(spelling) || spelling.toLowerCase();
    let list = byKey.get(key);
    if (!list) byKey.set(key, (list = []));
    list.push({
      spelling,
      people: info.people,
      minYear: info.years.length ? Math.min(...info.years) : null,
      maxYear: info.years.length ? Math.max(...info.years) : null,
      allCaps: isAllCapsName(spelling),
    });
  }

  const groups: SurnameGroup[] = [];
  for (const [key, vars] of byKey) {
    vars.sort((a, b) => b.people.length - a.people.length || a.spelling.localeCompare(b.spelling));
    const totalPeople = vars.reduce((s, v) => s + v.people.length, 0);
    const mins = vars.map((v) => v.minYear).filter((y): y is number => y != null);
    const maxs = vars.map((v) => v.maxYear).filter((y): y is number => y != null);
    const main = vars[0].spelling;
    groups.push({
      key,
      main,
      lead: leads[key] ?? null,
      variants: vars,
      totalPeople,
      minYear: mins.length ? Math.min(...mins) : null,
      maxYear: maxs.length ? Math.max(...maxs) : null,
      hasVariants: vars.length > 1,
      hasFormIssue: vars.some((v) => v.allCaps),
    });
  }

  return groups.sort(
    (a, b) =>
      Number(b.hasVariants || b.hasFormIssue) - Number(a.hasVariants || a.hasFormIssue) ||
      b.totalPeople - a.totalPeople ||
      a.main.localeCompare(b.main),
  );
}
