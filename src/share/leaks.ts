// The second safeguard (T122, D58, D59): searches any finished text for people who are not certainly
// dead: a book with its mail templates and script data, a request to an AI with the user's own words,
// an answer. Knows nothing of how the text came about; whatever facts.ts or a template got wrong shows
// here. It finds names, numbers and years, not descriptions ("her daughter in Cologne"). Pure.

import type { Data, Person } from "../data";
import type { Life } from "./living";

export interface Leak {
  /** The person's real id. */
  person: string;
  kind: "name" | "id" | "year" | "given";
  /** Somebody who may be named is called the same: worth a look, no reason to stop. */
  namesake: boolean;
}

export interface LeakOptions {
  /** Real ids of those the text may name. */
  allowed?: Iterable<string>;
  /** Real ids left out of this very text (`FactList.withheld`): here the given name alone tells. */
  near?: Iterable<string>;
}

const ENTITY: Record<string, string> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " };

/** The text as a reader could get it: entities, percent and script escapes undone, pictures left
 *  out; once with the markup (attributes count) and once without (a name may be split by a tag). */
function readable(text: string): string {
  const plain = text
    .replace(/data:[a-z]+\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+/gi, " ")
    .replace(/\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/(?:%[0-9a-f]{2})+/gi, (m) => {
      try {
        return decodeURIComponent(m);
      } catch {
        return m;
      }
    })
    .replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z]+));/gi, (m, dec, hex, name) => (dec ? String.fromCodePoint(Math.min(+dec, 0x10ffff)) : hex ? String.fromCodePoint(Math.min(parseInt(hex, 16), 0x10ffff)) : (ENTITY[name.toLowerCase()] ?? m)));
  return `${plain} \n ${plain.replace(/<[^>]*>/g, " ")}`.normalize("NFC").toLowerCase().replace(/[ \t\r\n+]+/g, " ");
}

const words = (s: string) => s.normalize("NFC").toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? [];
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const any = (xs: Iterable<string>) => `(?:${[...xs].map(esc).join("|")})`;
/** Word borders that know umlauts. */
const whole = (body: string) => new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${body}(?![\\p{L}\\p{M}\\p{N}])`, "u");

/** Everybody not certainly dead whom `text` gives away, except those it may name. */
export function leaks(text: string, d: Pick<Data, "P" | "PI" | "FI">, life: Map<string, Life>, opt: LeakOptions = {}): Leak[] {
  const allowed = new Set(opt.allowed), near = new Set(opt.near);
  const all = readable(text);
  const has = new Set(words(all));
  /** A person's given names, and the surnames they may go by: their own and their partners'. */
  const names = (p: Person) => ({
    given: words(p.given).filter((w) => w.length > 1),
    sur: [p.sur, ...p.fams.flatMap((f) => [d.FI[f]?.h, d.FI[f]?.w]).map((x) => (x && x !== p.id ? (d.PI[x]?.sur ?? "") : ""))].map((s) => s.normalize("NFC").toLowerCase().trim()).filter(Boolean),
  });
  const named = new Set<string>(), given = new Set<string>(), dated = new Set<string>();
  for (const id of allowed) {
    const p = d.PI[id];
    if (!p) continue;
    const n = names(p);
    for (const g of n.given) {
      given.add(g);
      if (p.by != null) dated.add(`${g}|${p.by}`);
      for (const s of n.sur) named.add(`${g}|${s}`);
    }
  }
  /** A given name with the year of birth, where nobody who may be named has both. */
  const tells = (p: Person, g: string[]) => {
    const mine = g.filter((x) => !dated.has(`${x}|${p.by}`));
    return p.by != null && mine.length > 0 && whole(`${any(mine)}[^.]{0,20}(?<!\\d)${p.by}`).test(all);
  };
  const out: Leak[] = [];
  for (const p of d.P) {
    if (allowed.has(p.id) || life.get(p.id)?.state === "dead") continue;
    const found = (kind: Leak["kind"], namesake = false) => out.push({ person: p.id, kind, namesake });
    // The new ids of a list look like "p12": only longer ones can be the project's own
    const own = !/^p\d+$/.test(p.id) && all.includes(p.id.toLowerCase()) && whole(esc(p.id.toLowerCase())).test(all);
    if (own || (p.xref && all.includes(p.xref.toLowerCase()))) found("id");
    const n = names(p), g = n.given.filter((w) => has.has(w));
    if (!g.length) continue;
    const s = n.sur.filter((x) => words(x).every((w) => has.has(w)));
    // "Anna Maria Muster", "Anna M. Muster", "Muster, Anna"
    const hits = g.flatMap((x) => s.filter((y) => whole(`${esc(x)}(?:[ -][\\p{L}\\p{M}.]+){0,3} ${esc(y)}`).test(all) || whole(`${esc(y)},? ${esc(x)}`).test(all)).map((y) => `${x}|${y}`));
    if (hits.length) found("name", hits.every((h) => named.has(h)));
    else if (tells(p, g)) found("year");
    else if (near.has(p.id) && g.some((x) => !given.has(x))) found("given");
  }
  return out;
}

/** Those that must stop the text from going out. */
export const grave = (xs: Leak[]) => xs.filter((x) => !x.namesake);
