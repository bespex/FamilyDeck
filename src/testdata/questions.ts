// Fifty-five questions about the demo family in one's own words, and the filter each should become (T135).
// Invented like the family. `ok` looks at what the filter means, `miss` says that a part cannot be asked.

import { age } from "../age";
import { criterion, field, kinOf } from "../criteria/model";
import { data, type Person } from "../data";
import type { Built } from "../ai/filter";
import { match, startPerson } from "../select";
import type { CritCond, Sel } from "../store";

export interface Question {
  q: string;
  ok: (b: Built) => boolean;
}

const place = (name: string) => data().places.find((p) => p.name === name)!.id;
/** Exactly these conditions and no word about a part left out. */
const is = (sel: Sel, more: { crit?: Record<string, CritCond | ((v: [number, number]) => boolean)>; miss?: boolean } = {}) => (b: Built): boolean => {
  const { crit, not, ...rest } = b.sel, { crit: _, not: wantNot, ...want } = sel;
  const same = (a: unknown, c: unknown) => JSON.stringify(a) === JSON.stringify(c);
  const sorted = (o: object) => Object.entries(o).sort(([a], [c]) => (a < c ? -1 : 1));
  const ids = Object.keys(crit ?? {}).sort();
  return (
    same(sorted(rest), sorted(want)) &&
    same([...(not ?? [])].sort(), [...(wantNot ?? [])].sort()) &&
    same(ids, Object.keys(more.crit ?? {}).sort()) &&
    ids.every((id) => {
      const w = more.crit![id], c = crit![id];
      return !!criterion(id) && (typeof w === "function" ? Array.isArray(c.v) && !c.not && w(c.v) : same(sorted(c), sorted(w)));
    }) &&
    !!more.miss === b.misses.length > 0
  );
};
const yes: CritCond = { v: true };
const me = () => startPerson()!.id;
/** Decided when asked: the ids belong to the project that is open. */
const later = (f: () => (b: Built) => boolean) => (b: Built) => f()(b);
const born = (from: number, to: number) => (b: Built) => !!b.sel.born && (from ? b.sel.born[0] === from : b.sel.born[0] < 1700) && (to ? b.sel.born[1] === to : b.sel.born[1] > 1990) && Object.keys(b.sel).length === 1 && !b.misses.length;

/** Exactly these people, however the answer got there. */
const found = (who: (p: Person) => boolean, more: { miss?: boolean } = {}) => (b: Built): boolean => {
  if (!Object.keys(b.sel).length || !!more.miss !== b.misses.length > 0) return false;
  return data().P.every((p) => match(p, b.sel) === who(p));
};
const kin = () => kinOf(data());
const has = (occ: string) => (p: Person) => match(p, { occ });
const north = (s: string) => (p: Person) => match(p, { region: ["land", s] });
const inRuhr = (id: string) => { const p = data().PLACES[id]; return p.lat! > 51.2 && p.lat! < 51.8 && p.lon! > 6.4 && p.lon! < 8; };
const top = (id: string, n: number, of: (p: Person) => boolean = () => true) => {
  const f = field(criterion(id)!, data()).num!, rank = data().P.map((p, i) => [p, f[i]] as const).filter(([p, v]) => of(p) && !Number.isNaN(v)).sort((a, b) => b[1] - a[1]);
  const last = rank[n - 1][1], ids = new Set(rank.filter(([, v]) => v >= last).map(([p]) => p.id));
  return (p: Person) => ids.has(p.id);
};

export const QUESTIONS: Question[] = [
  { q: "Wer wurde vor 1800 geboren?", ok: born(0, 1799) },
  { q: "geboren nach 1900", ok: born(1901, 0) },
  { q: "Frauen, die in den 1870ern geboren wurden", ok: is({ sex: "F", born: [1870, 1879] }) },
  { q: "Wer lebte 1850?", ok: is({ range: [1850, 1850] }) },
  { q: "alle Schmiede", ok: is({ occ: "Schmied" }) },
  { q: "Lehrer aus Westfalen", ok: is({ occ: "Lehrer", region: ["land", "Westfalen"] }) },
  { q: "Wer ist ausgewandert?", ok: is({}, { crit: { emigrated: yes } }) },
  { q: "in Königsberg geboren", ok: is({}, { crit: { "birth-place": { v: "Königsberg" } } }) },
  { q: "Wer ist in Münster geboren und in Berlin gestorben?", ok: is({}, { crit: { "birth-place": { v: "Münster" }, "death-place": { v: "Berlin" } } }) },
  { q: "Leute mit dem Nachnamen Hölscher", ok: is({ surname: "Hölscher" }) },
  { q: "Kalinowskis, die im 18. Jahrhundert geboren wurden", ok: is({ surname: "Kalinowski", born: [1700, 1799] }) },
  { q: "alle Annas", ok: is({}, { crit: { given: { v: "Anna" } } }) },
  { q: "meine Vorfahren", ok: later(() => is({ anc: me() })) },
  { q: "Meine Vorfahren aus Ostpreußen", ok: later(() => is({ anc: me(), region: ["land", "Ostpreußen"] })) },
  { q: "Nachkommen von Heinrich Hölscher", ok: (b) => !!b.sel.branch && /Heinrich/.test(data().PI[b.sel.branch].given) && b.choices.length === 1 && Object.keys(b.sel).length === 1 && !b.misses.length },
  { q: "Wer hatte mehr als acht Kinder?", ok: is({}, { crit: { children: (v) => v[0] === 9 } }) },
  { q: "Frauen, die vor dem 20. Geburtstag geheiratet haben", ok: is({ sex: "F" }, { crit: { "marriage-age": (v) => v[1] === 19 } }) },
  { q: "Männer, die mehr als einmal verheiratet waren", ok: (b) => b.sel.sex === "M" && !b.misses.length && (!!b.sel.crit?.remarried || (b.sel.crit?.marriages?.v as number[])?.[0] === 2) && Object.keys(b.sel.crit!).length === 1 },
  { q: "Wer wurde älter als 90?", ok: is({}, { crit: { age: (v) => v[0] === 91 } }) },
  { q: "als Kind gestorben", ok: is({}, { crit: { "died-child": yes } }) },
  { q: "Zwillinge", ok: is({}, { crit: { twins: yes } }) },
  { q: "Personen ohne Geburtsdatum", ok: is({ quality: "nobirth" }) },
  { q: "Bei wem fehlt der Vater, aber nicht die Mutter?", ok: is({}, { crit: { "no-father": yes, "no-mother": { v: true, not: true } } }) },
  { q: "Wer hat keine Quellenbelege?", ok: is({}, { crit: { "no-citation": yes } }) },
  { q: "von Schlesien nach Westfalen gezogen", ok: (b) => JSON.stringify(b.sel.move) === '["Schlesien","Westfalen"]' && Object.keys(b.sel).length === 1 && !b.misses.length },
  { q: "nach 1850 ins Ruhrgebiet gezogen", ok: later(() => found((p) => data().TRIPS.some((m) => m.p === p.id && m.y > 1850 && inRuhr(m.to) && !inRuhr(m.from)))) },
  { q: "Wer lebte im Umkreis von 50 km um Kassel?", ok: later(() => is({ near: [place("Kassel"), 50] })) },
  { q: "nach Amerika ausgewandert", ok: later(() => found((p) => data().TRIPS.some((m) => m.p === p.id && data().PLACES[m.to].region === "USA" && data().PLACES[m.from].region !== "USA"))) },
  { q: "Bauern, die nicht aus Hessen kommen", ok: is({ occ: "Bauer", region: ["land", "Hessen"], not: ["region"] }) },
  { q: "Wer starb im selben Ort, in dem er geboren wurde?", ok: is({}, { crit: { stayed: yes } }) },
  { q: "Halbwaisen: wer hat vor dem zehnten Geburtstag einen Elternteil verloren?", ok: is({}, { crit: { "orphan-age": (v) => v[1] === 9 } }) },
  { q: "Paare mit mehr als 15 Jahren Altersunterschied", ok: is({}, { crit: { "partner-gap": (v) => v[0] === 16 } }) },
  { q: "Blutsverwandte von mir, die 1900 lebten", ok: later(() => is({ range: [1900, 1900] }, { crit: { blood: { v: true, ref: me() } } })) },
  { q: "die mütterliche Seite meiner Familie", ok: later(() => is({}, { crit: { side: { v: "mother", ref: me() } } })) },
  { q: "Wer ist der reichste Vorfahre?", ok: (b) => b.misses.length > 0 && Object.keys(b.sel).every((k) => k === "anc") },
  { q: "Müller, die vor 1800 gestorben sind", ok: (b) => (b.sel.occ === "Müller" || b.sel.surname === "Müller") && (b.sel.crit?.died?.v as number[])?.[1] === 1799 && Object.keys(b.sel.crit!).length === 1 && !b.misses.length },
  { q: "Wie wird das Wetter morgen?", ok: is({}, { miss: true }) },
  { q: "women born in East Prussia who married before they were 25", ok: (b) => b.sel.sex === "F" && (b.sel.crit?.["marriage-age"]?.v as number[])?.[1] === 24 && (b.sel.crit?.["birth-region"]?.v === "Ostpreußen" || (b.sel.region?.[1] === "Ostpreußen" && b.notes.length > 0)) && !b.misses.length },
  { q: "blacksmiths and their wives", ok: later(() => found((p) => has("Schmied")(p) || kin().families(p).some((f) => [f.h, f.w].some((x) => x && x !== p.id && has("Schmied")(data().PI[x]))))) },
  { q: "people without children who lived in Hamburg", ok: later(() => is({ place: place("Hamburg") }, { crit: { childless: yes } })) },
  // Ways through the tree, which no conditions say
  { q: "Söhne von Lehrern", ok: later(() => found((p) => p.sex === "M" && kin().parents(p).some(has("Lehrer")))) },
  { q: "Bauern oder Knechte in Warendorf", ok: later(() => found((p) => (has("Bauer")(p) || has("Knecht")(p)) && match(p, { place: place("Warendorf") }))) },
  { q: "Wer hatte die meisten Kinder?", ok: later(() => found(top("children", 1))) },
  { q: "die fünf ältesten Frauen", ok: later(() => found(top("age", 5, (p) => p.sex === "F"))) },
  { q: "Geschwister meiner Mutter", ok: later(() => found((p) => { const m = kin().mother(data().PI[me()]); return !!m && p.id !== m.id && !!p.famc && p.famc === m.famc; })) },
  { q: "Kinder von Schmieden, die selbst Schmied wurden", ok: later(() => found((p) => has("Schmied")(p) && kin().parents(p).some(has("Schmied")))) },
  { q: "Ehemänner von Näherinnen", ok: later(() => found((p) => p.sex === "M" && kin().families(p).some((f) => [f.h, f.w].some((x) => x && x !== p.id && has("Näherin")(data().PI[x]))))) },
  { q: "Meine Großeltern", ok: later(() => found((p) => kin().parents(data().PI[me()]).some((q) => kin().parents(q).some((r) => r.id === p.id)))) },
  { q: "Wer zog zwischen 1880 und 1910 weg aus Ostpreußen?", ok: later(() => found((p) => data().TRIPS.some((m) => m.p === p.id && m.y >= 1880 && m.y <= 1910 && data().PLACES[m.from].region === "Ostpreußen" && data().PLACES[m.to].region !== "Ostpreußen"))) },
  { q: "in Hessen geboren und in Westfalen gestorben", ok: later(() => found((p) => data().PLACES[p.bp ?? ""]?.region === "Hessen" && data().PLACES[p.ev.find((e) => e.t === "DEAT")?.pl ?? ""]?.region === "Westfalen")) },
  { q: "Lehrer, deren Vater aus Hessen kam", ok: later(() => found((p) => has("Lehrer")(p) && !!kin().father(p) && north("Hessen")(kin().father(p)!))) },
  { q: "Mütter, die jünger als 20 waren, und ihre Kinder", ok: later(() => { const young = (p: Person) => p.sex === "F" && match(p, { crit: { "first-child-age": { v: [0, 19] } } }); return found((p) => young(p) || kin().parents(p).some(young)); }) },
  { q: "Who emigrated or was born in Hamburg?", ok: later(() => found((p) => p.emig || p.bp === place("Hamburg"))) },
  { q: "children of my ancestors who died young", ok: later(() => found((p) => (p.young || (age(p) ?? 99) < 15) && kin().parents(p).some((q) => q.id !== me() && kin().ancestors(me()).has(q.id)))) },
  { q: "Welche Bauern hatten Söhne, die Lehrer wurden?", ok: later(() => found((p) => has("Bauer")(p) && kin().children(p).some((c) => c.sex === "M" && has("Lehrer")(c)))) },
];
