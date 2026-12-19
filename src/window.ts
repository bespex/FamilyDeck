// The time window of a project (T111, D49, docs/ungewoehnliche-daten.md section 5): who was born
// before a chosen year stays out of every view but "Prüfen". Works on the data as the core sends it,
// before anything is worked out from it. Pure.

import type { Dataset } from "./backend";
import { THIS_YEAR } from "./demo/data";

type Raw = Pick<Dataset, "people" | "families">;
type RawPerson = Dataset["people"][number];

/** The steps the dialogs offer; `null` shows everything. */
export const STEPS: (number | null)[] = [null, 1, 500, 1000, 1500];
/** The window is offered when the earliest hundredth of the births spans more than this share of all years. */
export const OFFER_SHARE = 0.25;

const BIRTH = ["birth", "baptism", "christening"];

/** The year of birth, else of baptism; a year to come dates nothing (D49). */
export function bornYear(p: RawPerson): number | null {
  for (const kind of BIRTH) for (const e of p.events) if (e.kind === kind && e.year != null && e.year <= THIS_YEAR) return e.year;
  return null;
}

/** Years of birth of everyone with one, sorted. */
export function births(raw: Raw): number[] {
  return raw.people.map(bornYear).filter((y): y is number => y != null).sort((a, b) => a - b);
}

/** Who lies before `from`: born before it, or without an own date and the nearest dated parent or
 *  grandparent was born before it. */
export function hiddenBefore(raw: Raw, from: number): Set<string> {
  const people = new Map(raw.people.map((p) => [p.id, p]));
  const fams = new Map(raw.families.map((f) => [f.id, f]));
  const year = new Map(raw.people.map((p) => [p.id, bornYear(p)]));
  const parents = (p: RawPerson) => p.childOf.flatMap((f) => fams.get(f)?.partners.map(([id]) => id) ?? []);
  const out = new Set<string>();
  for (const p of raw.people) {
    const y = year.get(p.id);
    if (y != null) {
      if (y < from) out.add(p.id);
      continue;
    }
    // Nearest dated generation above: parents, else grandparents
    let gen = parents(p);
    for (let g = 0; g < 2 && gen.length; g++) {
      const dated = gen.map((id) => year.get(id)).filter((x): x is number => x != null);
      if (dated.length) {
        if (Math.max(...dated) < from) out.add(p.id);
        break;
      }
      gen = gen.flatMap((id) => (people.get(id) ? parents(people.get(id)!) : []));
    }
  }
  return out;
}

/** The data without who lies before `from`; families keep who is left, and go when no one is. */
export function windowed<T extends Raw>(raw: T, from: number | null): T {
  if (from == null) return raw;
  const hide = hiddenBefore(raw, from);
  if (!hide.size) return raw;
  const families = raw.families
    .map((f) => ({ ...f, partners: f.partners.filter(([id]) => !hide.has(id)), children: f.children.filter((id) => !hide.has(id)) }))
    .filter((f) => f.partners.length || f.children.length);
  const kept = new Set(families.map((f) => f.id));
  const people = raw.people.filter((p) => !hide.has(p.id)).map((p) => ({ ...p, childOf: p.childOf.filter((f) => kept.has(f)), partnerIn: p.partnerIn.filter((f) => kept.has(f)) }));
  return { ...raw, people, families };
}

/** How many people each step hides. */
export function stepCounts(raw: Raw): { from: number | null; hidden: number }[] {
  return STEPS.map((from) => ({ from, hidden: from == null ? 0 : hiddenBefore(raw, from).size }));
}

/** Whether the file has early data enough to ask: births before our era, or the earliest hundredth
 *  of the births spans more than a quarter of all their years. */
export function offer(raw: Raw): boolean {
  const ys = births(raw);
  if (ys.length < 2) return false;
  if (ys[0] < 1) return true;
  const all = ys[ys.length - 1] - ys[0];
  const rest = ys[ys.length - 1] - ys[Math.floor(ys.length / 100)];
  return all > 0 && (all - rest) / all > OFFER_SHARE;
}

/** Births per century, for the small chart of the dialog. */
export function perCentury(raw: Raw): { c: number; n: number }[] {
  const m = new Map<number, number>();
  for (const y of births(raw)) {
    const c = Math.floor(y / 100) * 100;
    m.set(c, (m.get(c) ?? 0) + 1);
  }
  return [...m].sort((a, b) => a[0] - b[0]).map(([c, n]) => ({ c, n }));
}
