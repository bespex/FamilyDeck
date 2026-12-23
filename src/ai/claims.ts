// Every sentence of a text by an AI against the facts it names (T137, docs/ki-werkstatt.md section 3):
// do they exist, and do its names, figures and places stand in them? It does not understand the
// sentence: a wrong reason ("so he left") or a mood nobody recorded passes. Pure.

import type { Data } from "../data";
import type { Fact, FactList } from "../share/facts";

export interface Claim {
  /** People are written as `[p3:Hedwigs]`: the number binds the name, so that it can be checked. */
  text: string;
  /** `fact`: rests on the facts named. `guess`: said as likely. `background`: general history, out of the model. */
  kind: "fact" | "guess" | "background";
  /** Facts (`e4`), and people (`p3`) for a kinship. */
  facts?: string[] | null;
}
export interface Flaw {
  why: "no evidence" | "unknown evidence" | "figure" | "name" | "place" | "event" | "family in the background";
  what: string;
}

const MARK = /\[(p\d+):([^\]]*)\]/g;
/** The text as it is read. */
export const spoken = (text: string) => text.replace(MARK, "$2");

const low = (s: string) => s.normalize("NFC").toLowerCase();
const wordsOf = (s: string) => s.normalize("NFC").match(/[\p{L}\p{M}]+/gu) ?? [];
const bare = (w: string) => w.replace(/s$/, "");

// Figures written as words: "achtundsiebzig", "seventy-eight". One is an article and says nothing.
const ONES: Record<string, number> = { ein: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwölf: 12, dreizehn: 13, vierzehn: 14, fünfzehn: 15, sechzehn: 16, siebzehn: 17, achtzehn: 18, neunzehn: 19, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS: Record<string, number> = { zwanzig: 20, dreißig: 30, vierzig: 40, fünfzig: 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
function spelled(w: string): number | null {
  if (Object.hasOwn(ONES, w)) return ONES[w] > 1 ? ONES[w] : null;
  if (Object.hasOwn(TENS, w)) return TENS[w];
  const de = /^(\p{L}+)und(\p{L}+)$/u.exec(w), en = /^(\p{L}+)-(\p{L}+)$/u.exec(w);
  const [one, ten] = de ? [de[1], de[2]] : en ? [en[2], en[1]] : ["", ""];
  return Object.hasOwn(ONES, one) && Object.hasOwn(TENS, ten) ? ONES[one] + TENS[ten] : null;
}

const MONTHS = ["januar|january", "februar|february", "märz|march", "april", "mai|may", "juni|june", "juli|july", "august", "september", "oktober|october", "november", "dezember|december"].map((m) => m.split("|"));

/** After a number: a span of time, which nobody may work out. */
export const SPAN = "(?:volle[rn]?\\s+|ganze[rn]?\\s+|full\\s+)?(?:jahr|monat|woche|tag|year|month|week|day)";

/** A person may be called by the kinship, also inside the brackets. */
const KIN = /^(?:ur|groß|schwieger|stief|halb|zwillings|ehe|grand|great)*-?(?:vaters?|mutter|mütter|eltern|sohn(?:e?s)?|söhnen?|tochter|töchtern?|kind(?:e?s|ern?)?|bruders?|brüdern?|schwestern?|geschwistern?|mann(?:e?s)?|frau(?:en)?|partner(?:in|s)?|braut|bräutigams?|witwe[rn]?|paare?s?|person(?:en)?|father|mother|parents?|son|daughter|child|children|brother|sister|husband|wife|widow)$/iu;
/** Stands before a surname or a verb and is no name. */
const NO_NAME = new Set("er sie es wer man die der das den dem ein eine familie nachname nachnamen familienname familiennamen eheleute geschwister herr frau witwe name namen linie beide alle dort dann danach später möglicherweise eventuell denkbar zuvor damals dabei wohl vermutlich wahrscheinlich vielleicht hier auch so zuletzt zunächst seine ihre sein ihr dies dieser diese dieses mr und von mit he she they who the family mr mrs widow".split(" "));
const DOES = new Set("starb heiratete lebte wohnte arbeitete wurde war kam überlebte died was married lived worked".split(" "));

/** What a verb says happened. */
const EVENTS: [RegExp, string[]][] = [
  [/(?<!\p{L})(?:geboren|geburt|born|birth)(?!\p{L})/iu, ["BIRT", "baptism"]],
  [/(?<!\p{L})(?:starb|starben|gestorben|verstarb|verstorben|tod|died|death)(?!\p{L})/iu, ["DEAT", "burial", "cremation", "funeral", "ageAtDeath", "ageAtParentDeath"]],
  [/(?<!\p{L})(?:heiratete|heirateten|heirat|hochzeit|geheiratet|married|wedding)(?!\p{L})/iu, ["MARR", "ageAtMarriage"]],
];

/** Every name of the project, collected once for each state of the data. */
let names: { d: object; given: Set<string>; sur: Set<string>; places: Set<string> } | null = null;
function namesOf(d: Pick<Data, "P" | "PLACES">) {
  if (names?.d === d) return names;
  const given = new Set<string>(), sur = new Set<string>(), places = new Set<string>();
  for (const p of d.P) wordsOf(p.given).forEach((w) => given.add(low(w))), sur.add(low(p.sur));
  for (const p of Object.values(d.PLACES)) for (const n of [p.name, p.region]) if (n) places.add(low(n));
  return (names = { d, given, sur, places });
}

/** All that is wrong with a sentence as far as words and figures tell. */
export function flaws(c: Claim, list: FactList, d: Pick<Data, "P" | "PLACES">): Flaw[] {
  const out: Flaw[] = [];
  const add = (why: Flaw["why"], what: string) => void (out.some((f) => f.why === why && f.what === what) || out.push({ why, what }));
  const byId = new Map(list.facts.map((f) => [f.id, f]));
  const cited: Fact[] = [];
  const people = new Map(list.people.map((p) => [p.id, p]));
  const who = new Set<string>();
  for (const id of new Set(c.facts ?? [])) {
    const f = byId.get(id);
    if (people.has(id)) who.add(id);
    else if (!f) add("unknown evidence", id);
    else cited.push(f, ...(f.from ?? []).flatMap((x) => byId.get(x) ?? []));
  }
  // Names with a number: they have to be that person's, and the facts have to be about them or their kin
  const marked = [...c.text.matchAll(MARK)];
  /** The rest: a name in it stands for nobody certain. */
  const text = c.text.replace(MARK, " § ").replace(/\s+/g, " "), words = wordsOf(text);
  const { given, sur, places } = namesOf(d);
  /** A word in a list, also with the "s" of the genitive. */
  const known = (set: Set<string>, w: string) => (/^\p{Lu}/u.test(w) ? (set.has(low(w)) ? low(w) : set.has(bare(low(w))) ? bare(low(w)) : null) : null);

  if (c.kind === "background") {
    // General history names nobody of the family; a name that is a word too ("Müller") may stand there
    if (marked.length) add("family in the background", marked[0][2]);
    for (let i = 1; i < words.length; i++) if (known(given, words[i - 1]) && known(sur, words[i])) add("family in the background", `${words[i - 1]} ${words[i]}`);
    return out;
  }
  if (!cited.length && !who.size) add("no evidence", "");

  for (const f of cited) for (const p of f.who) who.add(p);
  const kin = new Set([...who].flatMap((id) => {
    const p = people.get(id);
    return p ? [p.father, p.mother, ...p.partners, ...p.children] : [];
  }));
  for (const [, id, name] of marked) {
    const p = people.get(id);
    if (!p) add("name", name);
    else {
      const own = new Set([...wordsOf(p.given), ...wordsOf(p.surname)].map(low));
      // A wife may go by her husband's name
      for (const q of p.partners) for (const w of wordsOf(people.get(q)?.surname ?? "")) own.add(low(w));
      for (const w of wordsOf(name)) if (/^\p{Lu}/u.test(w) && !own.has(low(w)) && !own.has(bare(low(w))) && (!KIN.test(w) || known(given, w))) add("name", w);
      if (!who.has(id) && !kin.has(id)) add("name", name);
    }
  }
  const mine = [...who].map((id) => people.get(id)).filter((p) => !!p);
  // Without a number only names of those the facts are about may stand
  const okGiven = new Set(mine.flatMap((p) => wordsOf(p.given).map(low)));
  const okSur = new Set(mine.map((p) => low(p.surname)));
  const okPlace = new Set(cited.flatMap((f) => [f.place, f.region]).filter((x): x is string => !!x).map(low));
  const jobs = new Set(cited.flatMap((f) => wordsOf(f.value ?? "").map(low)));
  words.forEach((w, i) => {
    const g = known(given, w), s = known(sur, w), p = known(places, w);
    if (g && okGiven.has(g)) return;
    if (MONTHS.flat().includes(low(w)) || jobs.has(low(w)) || jobs.has(bare(low(w)))) return;
    if ((g && !okSur.has(g) && !okPlace.has(g)) || (s && !okSur.has(s) && !okPlace.has(s))) add("name", w);
    if (p && !g && !s && !okPlace.has(p)) add("place", w);
    // "Kunibert starb", "Kunibert Kretschmer": nobody of the project, but clearly a name
    const next = words[i + 1];
    if (next && /^\p{Lu}\p{Ll}/u.test(w) && !NO_NAME.has(low(w)) && !KIN.test(w) && !p && text.includes(`${w} ${next}`) && (known(sur, next) || (i === 0 && DOES.has(low(next))))) add("name", w);
  });

  // "Ihr Vater Kunibert", "Kunibert und [p4:Anna]": the same beside somebody who is one
  for (const m of text.matchAll(/(?<!\p{L})(\p{L}+)(?= (?:(?:war|hieß|was) )?(\p{Lu}\p{Ll}+)(?:[\s,.;]|$))|(\p{Lu}\p{Ll}+) (?:und|and) §|§(?:,| und| and) (?:die |der |den |dem )?(\p{Lu}\p{Ll}+)/gu)) {
    const w = m[3] ?? m[4] ?? (KIN.test(m[1]) ? m[2] : null);
    if (w && !KIN.test(w) && !NO_NAME.has(low(w)) && !okGiven.has(low(w)) && !okSur.has(low(w)) && !jobs.has(low(w)) && !okPlace.has(low(w)) && !MONTHS.flat().includes(low(w))) add("name", w);
  }

  // Figures: those of the facts, and nothing worked out from them
  const figures = new Set<number>();
  for (const f of cited) {
    for (const n of [f.year, f.n, f.around ? f.n! - 1 : undefined, f.day?.[0]]) if (n != null) figures.add(n);
    for (const m of `${f.value ?? ""} ${f.place ?? ""}`.match(/\d+/g) ?? []) figures.add(+m);
  }
  for (const m of text.replace(/(\d{1,2})\.\s?(\d{1,2})\.\s?(?=\d{3,4})/g, "$1 ").matchAll(/\d+/g)) {
    const n = +m[0], after = m.input.slice(m.index + m[0].length);
    const decade = n % 10 === 0 && /^(?:er\b|s\b)/.test(after) && [...figures].some((x) => x >= n && x < n + 10);
    const century = /^(?:\.|st|nd|rd|th)\s*(?:Jahrhundert|century)/i.test(after) && [...figures].some((x) => Math.ceil(x / 100) === n);
    if (!figures.has(n) && !decade && !century) add("figure", m[0]);
  }
  for (const w of text.toLowerCase().match(/[\p{L}\p{M}]+(?:-[\p{L}\p{M}]+)?/gu) ?? []) {
    const n = spelled(w);
    // "The three sisters": as many as are named in the sentence
    const counts = !new RegExp(`(?<!\\p{L})${w}\\s+${SPAN}`, "iu").test(text) && (n === new Set(marked.map((m) => m[1])).size || n === who.size);
    if (n != null && !figures.has(n) && !counts) add("figure", w);
  }
  const months = new Set(cited.flatMap((f) => (f.day ? MONTHS[f.day[1] - 1] : [])));
  for (const w of words) if (/^\p{Lu}/u.test(w) && MONTHS.flat().includes(low(w)) && !months.has(low(w)) && !okGiven.has(low(w))) add("figure", w);

  // A verb needs a fact of its kind, and a year beside it in the same clause has to be of that kind
  for (const part of text.split(/[,;:–]|\s(?:und|and)\s/)) {
    const said = EVENTS.filter(([rx]) => rx.test(part));
    for (const [rx, kinds] of said) if (!cited.some((f) => kinds.includes(f.kind))) add("event", rx.exec(part)![0]);
    const years = [...new Set([...part.matchAll(/(?<!\d)(?:1\d|20)\d\d(?!\d)/g)].map((m) => +m[0]))];
    if (years.length !== 1 || said.length !== 1) continue;
    const at = cited.filter((f) => f.year === years[0]);
    if (at.length && !at.some((f) => said[0][1].includes(f.kind))) add("event", String(years[0]));
  }
  return out;
}
