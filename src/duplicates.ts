// Probable duplicate-person detection for "Consolidate › Duplicates" (docs/konsolidierung.md §4.5,
// TODO T62). Pure & fast (buckets by surname phonetic key so even 100k+ files stay quick).
// Explicitly excludes necronyms ("nachbenannte Kinder"): two children of the same parents where the
// older child died before the younger child was born are historical naming practice, not duplicates.

import type { Data, Person } from "./data";
import { phoneticKey } from "./names";

export interface DuplicateCandidate {
  /** Stable pair key (`a < b`). */
  key: string;
  a: string;
  b: string;
  score: number;
  reasons: string[];
}

export interface DuplicateDecision {
  key: string;
  a: string;
  b: string;
  /** "same": treat as the same person (D31); "different": not duplicates, do not propose again. */
  decision: "same" | "different";
  /** Optional output mode chosen by the user for "same" (D31). */
  mode?: "note" | "worklist" | "merge";
}

function firstGiven(p: Person): string {
  return p.given.trim().split(/\s+/)[0]?.toLowerCase() ?? "";
}

function isNecronym(a: Person, b: Person): boolean {
  if (!a.famc || a.famc !== b.famc) return false;
  if (a.by == null || b.by == null) return false;
  const [older, younger] = a.by <= b.by ? [a, b] : [b, a];
  // Older sibling died before (or in the same year as) the younger sibling was born
  return older.dy != null && older.dy <= younger.by!;
}

/** Finds probable duplicate people in `d`. Pairs are bucketed by surname phonetic key + birth
 *  decade so complexity stays near-linear even on large trees. */
export function findDuplicates(d: Pick<Data, "P" | "PLACES">): DuplicateCandidate[] {
  const buckets = new Map<string, Person[]>();
  for (const p of d.P) {
    if (!p.sur.trim() || !p.given.trim()) continue;
    const sk = phoneticKey(p.sur);
    if (!sk) continue;
    // Bucket by phonetic surname; also split into 10-year birth windows (with overlap via +-1)
    if (p.by == null) continue;
    const dec = Math.floor(p.by / 10);
    for (const k of [`${sk}:${dec}`, `${sk}:${dec - 1}`]) {
      let arr = buckets.get(k);
      if (!arr) buckets.set(k, (arr = []));
      arr.push(p);
    }
  }

  const seen = new Set<string>();
  const out: DuplicateCandidate[] = [];

  for (const list of buckets.values()) {
    if (list.length < 2 || list.length > 400) continue;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      const ga = firstGiven(a);
      if (!ga) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (a.id === b.id) continue;
        const key = a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`;
        if (seen.has(key)) continue;

        // Sex must not contradict
        if (a.sex !== "U" && b.sex !== "U" && a.sex !== b.sex) continue;

        // Birth years within 2 years (or exact same year)
        const yDiff = Math.abs(a.by! - b.by!);
        if (yDiff > 2) continue;

        // First given name must match (exact or same phonetic key)
        const gb = firstGiven(b);
        if (!gb) continue;
        const givenExact = ga === gb;
        const givenPhon = !givenExact && phoneticKey(ga) === phoneticKey(gb) && phoneticKey(ga).length >= 2;
        if (!givenExact && !givenPhon) continue;

        // Never flag necronyms (older sibling died before younger was born)
        if (isNecronym(a, b)) continue;

        let score = 45;
        const reasons: string[] = [];
        if (a.sur.toLowerCase() === b.sur.toLowerCase()) {
          score += 15;
          reasons.push("same surname");
        } else {
          score += 8;
          reasons.push("similar surname");
        }
        if (givenExact) {
          score += 15;
          reasons.push("same given name");
        } else {
          score += 8;
          reasons.push("similar given name");
        }
        if (yDiff === 0) {
          score += 15;
          reasons.push("same birth year");
        } else {
          score += 6;
          reasons.push("birth year within 2 years");
        }
        if (a.bp && b.bp && a.bp === b.bp) {
          score += 10;
          reasons.push("same birth place");
        }
        if (a.dy != null && b.dy != null) {
          if (Math.abs(a.dy - b.dy) <= 1) {
            score += 10;
            reasons.push("same death year");
          } else if (Math.abs(a.dy - b.dy) > 5) {
            score -= 25;
          }
        }

        if (score >= 70) {
          seen.add(key);
          const [p1, p2] = a.id < b.id ? [a.id, b.id] : [b.id, a.id];
          out.push({ key, a: p1, b: p2, score: Math.min(100, score), reasons });
        }
      }
    }
  }

  return out.sort((x, y) => y.score - x.score || x.key.localeCompare(y.key));
}

/** Concrete differences between two people for the side-by-side comparison banner. */
export function personDifferences(a: Person, b: Person, places: Data["PLACES"]): string[] {
  const diffs: string[] = [];
  if (a.sur.trim() !== b.sur.trim()) diffs.push(`surname: ${a.sur || "?"} / ${b.sur || "?"}`);
  if (a.given.trim() !== b.given.trim()) diffs.push(`given name: ${a.given || "?"} / ${b.given || "?"}`);
  if (a.sex !== b.sex) diffs.push(`sex: ${a.sex} / ${b.sex}`);
  if (a.by != null && b.by != null && a.by !== b.by) diffs.push(`birth year: ${a.by} / ${b.by}`);
  else if ((a.by == null) !== (b.by == null)) diffs.push(`birth year: ${a.by ?? "?"} / ${b.by ?? "?"}`);
  if (a.dy != null && b.dy != null && a.dy !== b.dy) diffs.push(`death year: ${a.dy} / ${b.dy}`);
  else if ((a.dy == null) !== (b.dy == null)) diffs.push(`death year: ${a.dy ?? "?"} / ${b.dy ?? "?"}`);
  if (a.bp && b.bp && a.bp !== b.bp) {
    diffs.push(`birth place: ${places[a.bp]?.name ?? "?"} / ${places[b.bp]?.name ?? "?"}`);
  } else if ((a.bp != null) !== (b.bp != null)) {
    diffs.push(`birth place: ${a.bp ? (places[a.bp]?.name ?? "?") : "?"} / ${b.bp ? (places[b.bp]?.name ?? "?") : "?"}`);
  }
  if (a.famc && b.famc && a.famc !== b.famc) diffs.push("different parents");
  if (a.occ && b.occ && a.occ.toLowerCase() !== b.occ.toLowerCase()) diffs.push(`occupation: ${a.occ} / ${b.occ}`);
  return diffs;
}
