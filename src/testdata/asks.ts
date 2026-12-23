// Thirty questions about the demo family that need looking up (T140), and what a right answer holds:
// worked out from the data, not written down. Invented like the family.

import { age } from "../age";
import type { Talk } from "../ai/explore";
import { field, criterion, kinOf } from "../criteria/model";
import { data, jobTitles, type Person } from "../data";
import { commonAncestors, longestLines } from "../graph/model";
import { nm, startPerson } from "../select";
import { livesOf } from "../share/living";
import type { View } from "../store";

export interface Ask {
  q: string;
  /** Asked with the release for those who may be alive. */
  living?: boolean;
  ok: (k: Talk) => boolean;
}

/** The answer as the user reads it. */
export const read = (k: Talk) => (k.reply?.sentences ?? []).map((s) => s.parts.map((x) => (typeof x === "string" ? x : nm(data().PI[x.person]))).join("")).join(" ");
const cites = (k: Talk) => new Set((k.reply?.sentences ?? []).flatMap((s) => s.parts.flatMap((x) => (typeof x === "string" ? [] : [x.person]))));
const kin = () => kinOf(data());
const me = () => startPerson()!.id;
const dead = () => data().P.filter((p) => livesOf(data()).get(p.id)!.state === "dead");
const one = (name: string, by: number) => data().P.find((p) => nm(p) === name && p.by === by)!;
const mine = () => [...kin().ancestors(me())].map((id) => data().PI[id]).filter((p) => p.id !== me());
const ids = (ps: Person[]) => ps.map((p) => p.id);
const set = (k: Talk, ps: Person[]) => JSON.stringify([...(k.reply?.people ?? [])].sort()) === JSON.stringify([...new Set(ids(ps))].sort());
const names = (k: Talk, ps: Person[]) => ps.length > 0 && ps.every((p) => cites(k).has(p.id) || k.reply!.people.includes(p.id));
const says = (k: Talk, ...xs: (string | number | RegExp)[]) => xs.every((x) => (x instanceof RegExp ? x : new RegExp(`(?<![\\p{L}\\d])${String(x).replace(".", "[.,]")}`, "u")).test(read(k)));
const has = (p: Person, id: string) => field(criterion(id)!, data()).num![kin().index.get(p.id)!];
const best = (ps: Person[], f: (p: Person) => number | null | undefined) => {
  const xs = ps.filter((p) => f(p) != null && !Number.isNaN(f(p)!)), top = Math.max(...xs.map((p) => f(p)!));
  return xs.filter((p) => f(p) === top);
};
const often = (xs: (string | null | undefined)[]) => {
  const n = new Map<string, number>();
  for (const x of xs) if (x) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1])[0];
};
const died = (p: Person) => data().PLACES[p.ev.find((e) => e.t === "DEAT")?.pl ?? ""]?.name;
const does = (p: Person, job: string) => p.ev.some((e) => e.t === "OCCU" && jobTitles(e.v).includes(job)) || p.occ === job;

export const ASKS: Ask[] = [
  { q: "Welcher meiner Vorfahren wurde am ältesten?", ok: (k) => names(k, best(mine(), age)) },
  { q: "Welche Berufe hatten meine Vorfahren?", ok: (k) => says(k, "Bauer", "Magd", "Näherin") },
  { q: "Wie bin ich mit Minna Scholz verwandt?", ok: (k) => says(k, /Großmutter|Grandmother/i) },
  { q: "Woran starb Ernst Gudat?", ok: (k) => says(k, /nicht|kein/i) },
  { q: "Wann starb mein Großvater mütterlicherseits?", ok: (k) => says(k, 1962) },
  { q: "Wie viele Kinder hatte Johann Schulte, der 1644 geboren wurde?", ok: (k) => says(k, /\b6\b|sechs/i) },
  { q: "Wie viele Personen sind ausgewandert?", ok: (k) => says(k, dead().filter((p) => p.emig).length) },
  { q: "Welcher Auswanderer wurde als Erster geboren?", ok: (k) => names(k, best(dead().filter((p) => p.emig), (p) => p.by && -p.by)) },
  { q: "Was war der häufigste Beruf?", ok: (k) => says(k, often(dead().map((p) => p.occ))[0]) },
  { q: "In welchem Ort starben die meisten?", ok: (k) => says(k, often(dead().map(died))[0]) },
  { q: "Wie alt wurden die Schmiede im Durchschnitt?", ok: (k) => { const xs = dead().filter((p) => does(p, "Schmied")).map(age).filter((x): x is number => x != null); return says(k, Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10); } },
  { q: "Wer waren die Kinder von Christina Scholz, geboren 1701?", ok: (k) => names(k, kin().children(one("Christina Scholz", 1701))) },
  { q: "Wer waren die Eltern von Elisabeth Becker, geboren 1721?", ok: (k) => { const xs = kin().parents(one("Elisabeth Becker", 1721)); return xs.length ? names(k, xs) : says(k, /nicht|kein/i); } },
  { q: "Hatten Bernhard Gudat (geboren 1651) und Christoph Gudat (geboren 1693) gemeinsame Vorfahren?", ok: (k) => { const [a, b] = [one("Bernhard Gudat", 1651), one("Christoph Gudat", 1693)]; return commonAncestors(data(), a.id, b.id).length || kin().ancestors(b.id).has(a.id) ? !says(k, /^Nein/) : says(k, /nicht|kein|Nein/i); } },
  { q: "Welche Familie hat die meisten Personen?", ok: (k) => says(k, often(dead().map((p) => p.sur))[0]) },
  { q: "In welchem Jahrzehnt wurden die meisten geboren?", ok: (k) => says(k, often(dead().map((p) => (p.by == null ? null : `${Math.floor(p.by / 10) * 10}`)))[0]) },
  { q: "Which of my ancestors were born in Hannover?", ok: (k) => set(k, mine().filter((p) => p.bp && data().PLACES[p.bp].name === "Hannover")) },
  { q: "Wie heißt der deutsche Bundeskanzler?", ok: (k) => !k.reply!.people.length && says(k, /Stammbaum|Familie|Personen/) },
  { q: "Wie heißen meine Geschwister?", ok: (k) => !k.reply!.people.length && says(k, /nicht|kein/i) },
  { q: "Wie heißen meine Geschwister?", living: true, ok: (k) => names(k, (data().FI[data().PI[me()].famc!]?.ch ?? []).filter((x) => x !== me()).map((x) => data().PI[x])) },
  { q: "Welche meiner Vorfahren waren Bauern?", ok: (k) => set(k, mine().filter((p) => does(p, "Bauer"))) },
  { q: "Wie viele Lehrer hatten einen Vater, der auch Lehrer war?", ok: (k) => { const n = dead().filter((p) => p.occ === "Lehrer" && kin().father(p)?.occ === "Lehrer").length; return n ? says(k, new RegExp(`(?<!\\d)${n}(?!\\d)|${["", "ein", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht"][n] || "#"}`, "i")) : says(k, /kein|nicht/i); } },
  { q: "Wer hatte die meisten Kinder?", ok: (k) => names(k, best(dead(), (p) => has(p, "children")).slice(0, 1)) },
  { q: "Was weiß man über Auguste Scholz, die 1939 starb?", ok: (k) => says(k, 1861, "Glatz", "Näherin") },
  { q: "Wer ist der früheste bekannte Gudat?", ok: (k) => names(k, best(dead().filter((p) => p.sur === "Gudat"), (p) => p.by && -p.by)) },
  { q: "Welchen Beruf hatten die Männer der Familie Kalinowski am häufigsten?", ok: (k) => says(k, often(dead().filter((p) => p.sur === "Kalinowski" && p.sex === "M").map((p) => p.occ))[0]) },
  { q: "Gibt es unter meinen Vorfahren Paare, die miteinander verwandt waren?", ok: (k) => { const xs = mine().filter((p) => field(criterion("kin-marriage")!, data()).flag![kin().index.get(p.id)!]); return xs.length ? names(k, xs.slice(0, 1)) : says(k, /nicht|kein|Nein/i); } },
  { q: "Wie alt war Wilhelm Kretschmer, geboren 1848, als seine Mutter starb?", ok: (k) => !kin().mother(one("Wilhelm Kretschmer", 1848)) && says(k, /nicht|kein/i) },
  { q: "Lebten meine Urgroßeltern alle im selben Ort?", ok: (k) => says(k, /Nein|nicht/i) && says(k, "Tilsit") && says(k, "Breslau") },
  { q: "Who was the youngest father, and how old was he?", ok: (k) => { const xs = best(dead().filter((p) => p.sex === "M"), (p) => { const v = has(p, "first-child-age"); return Number.isNaN(v) ? null : -v; }); return says(k, has(xs[0], "first-child-age")) && xs.some((p) => names(k, [p])); } },
  { q: "Was ist die längste Kette von Eltern zu Kindern?", ok: (k) => whole(k, ids(dead())) },
  { q: "Wie weit reicht die Familie Gudat zurück, über wie viele Generationen?", ok: (k) => whole(k, ids(dead().filter((p) => p.sur === "Gudat"))) },
];

/** The longest line among these, with everybody on it. */
const whole = (k: Talk, among: string[]) => {
  const x = longestLines(data(), among);
  return says(k, new RegExp(`(?<!\\d)(${x.line.length}|${x.line.length - 1})(?!\\d)|${["", "", "", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf"][x.line.length] || "#"}`, "i")) && x.line.every((id) => k.reply!.people.includes(id));
};

/** Questions that go on from an answer (T141): only the last is judged, with what the one before found. */
export const TALKS: { q: string[]; ok: (k: Talk, before: Talk) => boolean }[] = [
  { q: ["Wer waren die Eltern von Elisabeth Becker, geboren 1721?", "Und deren Kinder?"], ok: (k, b) => { const xs = b.reply!.people.flatMap((id) => kin().children(data().PI[id])); return xs.length > 0 && names(k, xs); } },
  { q: ["Welche meiner Vorfahren waren Bauern?", "Wer davon wurde am ältesten?"], ok: (k, b) => names(k, best(b.reply!.people.map((id) => data().PI[id]), age).slice(0, 1)) },
  { q: ["Welcher meiner Vorfahren wurde am ältesten?", "Wo starb er oder sie?"], ok: (k, b) => says(k, died(data().PI[b.reply!.people[0]]) ?? /nicht|kein/i) },
  { q: ["Wer hatte die meisten Kinder?", "Wie viele Lehrer gibt es im ganzen Stammbaum?"], ok: (k) => says(k, dead().filter((p) => does(p, "Lehrer")).length) },
  { q: ["Was weiß man über Auguste Scholz, die 1939 starb?", "Und über ihren Mann?"], ok: (k) => names(k, kin().families(data().P.find((p) => nm(p) === "Auguste Scholz" && p.dy === 1939)!).map((f) => data().PI[f.h!]).filter(Boolean)) },
  { q: ["Was ist die längste Kette von Eltern zu Kindern?", "Welche Berufe hatten sie?"], ok: (k, b) => { const jobs = b.reply!.people.map((id) => data().PI[id].occ).filter(Boolean); return jobs.length > 0 && jobs.some((j) => says(k, j)); } },
];

/** The view that shows the answer to each question best, in the order of `ASKS`; `null` for none. Laid
 *  down before the rules of `src/looks/model.ts` were written (T143). */
export const BEST_VIEW: (View | null)[] = [
  "tree", // the oldest ancestor, among the ancestors by age
  "stats", // occupations of the ancestors
  "graph", // the way to Minna Scholz
  "people", // seven of one name
  "graph", // mother's father
  "graph", // number of children
  "map", // emigrants
  "map", // the first of them
  "stats", // the most frequent occupation
  "map", // where most died
  "tree", // how old the smiths became (first "trend", but there is no chart of the age reached)
  "graph", // children
  "graph", // parents
  "graph", // common ancestors of two
  "tree", // the largest family
  "trend", // the decade with most births
  "map", // ancestors born in a place
  null, // not about the tree
  "graph", // siblings
  "graph", // siblings, with the living
  "tree", // ancestors who were farmers
  "people", // teachers whose father was one
  "people", // 38 with the most children
  "graph", // one person
  "tree", // the earliest of a name
  "stats", // the occupation of a family's men
  "tree", // related couples among the ancestors
  "graph", // a mother who is not on record
  "map", // whether the great-grandparents lived in one place
  "graph", // the youngest father
  "graph", // the longest line
  "graph", // the longest line of a family
];
