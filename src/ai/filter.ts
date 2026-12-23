// Filters in one's own words (T135, D59, docs/ki.md section 7): the AI turns a question into the
// conditions FamilyDeck knows. It learns the question and the names of the conditions, nothing of the
// project: names of people are replaced before (`mask`), and which person, place or occupation is
// meant is looked up here (`build`). What no condition says comes back as a sentence, never as a
// filter that means something else. Pure, but for the home person and the level of the regions.

import { criteria, criterion, field, type Criterion } from "../criteria/model";
import { data, jobTitles, NO_REGION, regionAt, THIS_YEAR, type Data, type Person, type RegionLevel } from "../data";
import { t } from "../i18n";
import { countryOf, farMove, relocation } from "../moves";
import { life, nm, startPerson } from "../select";
import { get, type CritCond, type Sel, type SelKey } from "../store";
import type { Draft } from "./release";

// ---- What goes out: the question without the names ----

/** What a placeholder stands for. Stays in the app. */
export interface Named {
  /** As typed. */
  typed: string;
  /** People it can be: set for a full name; a given name alone is looked up when it is used so. */
  people?: string[];
  surname?: string;
  given?: string;
  occ?: string;
  place?: boolean;
}
export interface Masked {
  text: string;
  names: Record<string, Named>;
}

const low = (s: string) => s.normalize("NFC").toLowerCase();
/** Words that are surnames too, but here mostly mean themselves when written small or at the start. */
const PLAIN = new Set("alle alles als alt alte am an auch auf aus bei beim bis das dem den der des die durch ein eine einem einen einer er es frau frei frauen für groß große hat haben hatte hatten herr ich ihr im in ist jung junge kein keine kind kinder klein kleine kurz lang lange leute mann männer mehr mein meine meinen meiner menschen mit mutter nach neu nicht nie nur oder ohne personen schwarz sein sich sie sind so sohn spät starb starben tochter tot über um und unter vater viel viele vom von vor war waren weiß welche welcher wer wie wo wurde wurden zeig zeige zu zum zur zwei all and any are as at before born by child children did died from had has have her his how i long man many married me men more my no not of old on only or people show small than that the their they to under was were who whose with without woman women year years young".split(" "));

interface Lexicon {
  sur: Map<string, string>;
  given: Map<string, string>;
  occ: Map<string, string>;
  places: Set<string>;
}
let lexicon: { d: Data; x: Lexicon } | null = null;
function lexiconOf(d: Data): Lexicon {
  if (lexicon?.d === d) return lexicon.x;
  const x: Lexicon = { sur: new Map(), given: new Map(), occ: new Map(), places: new Set() };
  for (const p of d.P) {
    if (p.sur) x.sur.set(low(p.sur), p.sur);
    p.given.split(/[^\p{L}\p{M}'-]+/u).forEach((g) => g.length > 1 && x.given.set(low(g), g));
    for (const e of p.ev) if (e.t === "OCCU") jobTitles(e.v).forEach((j) => x.occ.set(low(j), j));
    if (p.occ) x.occ.set(low(p.occ), p.occ);
  }
  for (const p of d.places) x.places.add(low(p.name));
  lexicon = { d, x };
  return x;
}

/** The question with every name of the project's people as a placeholder. */
export function mask(question: string, d: Data): Masked {
  const lex = lexiconOf(d);
  const words = [...question.normalize("NFC").matchAll(/[\p{L}\p{M}][\p{L}\p{M}'’-]*/gu)].map((m) => ({ w: m[0], at: m.index, end: m.index + m[0].length }));
  /** The word in a list of names, also with the "s" of the genitive. */
  const known = (list: Map<string, string>, i: number) => {
    const w = words[i], l = low(w.w), small = w.w === l;
    if (PLAIN.has(l) && (small || i === 0)) return undefined;
    return list.get(l) ?? list.get(l.replace(/['’]?s$/, ""));
  };
  const joined = (i: number, n: number) => (i + n <= words.length && words.slice(i + 1, i + n).every((w, k) => question.slice(words[i + k].end, w.at) === " ") ? low(question.slice(words[i].at, words[i + n - 1].end)) : "");
  /** A surname from word `i` on ("von der Heide" is three), and how many words it takes. */
  const surname = (i: number): [string, number] | null => {
    for (const n of [4, 3, 2]) {
      const s = joined(i, n), hit = s && (lex.sur.get(s) ?? lex.sur.get(s.replace(/['’]?s$/, "")));
      if (hit) return [hit, n];
    }
    const one = i < words.length ? known(lex.sur, i) : undefined;
    return one ? [one, 1] : null;
  };
  const names: Record<string, Named> = {};
  let text = "", from = 0, n = 0;
  const put = (i: number, len: number, x: Omit<Named, "typed">) => {
    const typed = question.normalize("NFC").slice(words[i].at, words[i + len - 1].end);
    const had = Object.entries(names).find(([, v]) => low(v.typed) === low(typed));
    const id = had?.[0] ?? `N${++n}`;
    names[id] ??= { typed, ...x };
    text += question.normalize("NFC").slice(from, words[i].at) + id;
    from = words[i + len - 1].end;
  };
  for (let i = 0; i < words.length; i++) {
    // "Anna Maria Muster"
    let g = 0;
    const gives: string[] = [];
    while (i + g < words.length) {
      const x = known(lex.given, i + g);
      if (!x || (g && question.slice(words[i + g - 1].end, words[i + g].at) !== " ")) break;
      gives.push(low(x)), g++;
    }
    // The last given name may be the surname ("Anna Peter")
    let full: [string, number] | null = null;
    for (; g > 0 && !(full = question.slice(words[i + g - 1].end, words[i + g]?.at) === " " ? surname(i + g) : null); g--) gives.pop();
    if (full) {
      put(i, g + full[1], { people: peopleOf(d, gives, full[0]).map((p) => p.id) });
      i += g + full[1] - 1;
      continue;
    }
    const sur = surname(i), given = known(lex.given, i);
    if (!sur && !given) continue;
    const l = low(words[i].w), occ = sur?.[1] === 1 ? lex.occ.get(l) : undefined;
    put(i, sur?.[1] ?? 1, { ...(sur ? { surname: sur[0] } : {}), ...(given ? { given } : {}), ...(occ ? { occ } : {}), ...(lex.places.has(l) ? { place: true } : {}) });
    i += (sur?.[1] ?? 1) - 1;
  }
  return { text: text + question.normalize("NFC").slice(from), names };
}

/** Everybody with these given names and this surname, their own or a partner's. */
function peopleOf(d: Data, given: string[], sur: string): Person[] {
  const own = (p: Person) => p.sur === sur;
  const all = d.P.filter((p) => {
    const has = low(p.given).split(/[^\p{L}\p{M}'-]+/u);
    return given.every((g) => has.includes(g)) && (own(p) || p.fams.some((f) => [d.FI[f]?.h, d.FI[f]?.w].some((x) => x && x !== p.id && d.PI[x]?.sur === sur)));
  });
  return all.sort((a, b) => +own(b) - +own(a) || (b.by ?? 0) - (a.by ?? 0));
}

/** What the AI is told a placeholder is. */
function kindOf(x: Named): string {
  if (x.people) return "a person";
  const kinds = [x.surname && "a surname", x.given && "a given name", x.occ && "an occupation", x.place && "a place"].filter(Boolean);
  return kinds.join(" or ");
}

// ---- The conditions ----

/** Conditions said by a word, and how. The rest comes from the register of criteria. */
const OWN: [string, string][] = [
  ["lived", "years: was alive at some time in them"],
  ["surname", "text: a surname"],
  ["place", "text: had any event of the life there; a village, town, region, state or country"],
  ["near", "text and km: had an event within so many kilometres of a place"],
  ["birthplace", "text: born there; a village, town, region, state or country"],
  ["deathplace", "text: died there; a village or town"],
  ["moved", "text and to_text: the centre of life moved from text to to_text; either may be left out"],
  ["occupation", "text: an occupation, in the singular, male form unless the question says otherwise"],
];
/** Said by the words above, about the drawing of the tree, or with values out of the project. */
const SKIP = new Set(["surname", "occupation", "birth-region", "birth-place", "death-place", "review", "island", "bridge", "twice"]);
const VALUES: Record<string, string[]> = {
  sex: ["M", "F"], status: ["documented", "open", "unclear"], side: ["father", "mother", "both"],
  "birth-date-quality": ["exact", "abt", "bef", "aft", "none"], "review-severity": ["wrong", "likely", "odd"],
  direction: ["to the east", "to the west", "to the north", "to the south", "stayed within 25 km"],
};
const offered = () => criteria().filter((c) => !c.drawn && !SKIP.has(c.id) && (c.kind !== "cat" || c.id === "given" || VALUES[c.id]));

function say(c: Criterion): string {
  const how = c.kind === "flag" ? "yes" : c.kind === "num" ? "from/to" : VALUES[c.id] ? `value: ${VALUES[c.id].join(" | ")}` : "text";
  return `${c.id}: ${c.name}${c.two ? " person and person2" : c.ref ? " person" : ""} (${how})`;
}

export const INSTRUCTION = `Turn the user's question about the people of a family tree into conditions of a filter. All conditions hold together (and).
Use only the conditions listed. Give the fewest that say what was asked; add nothing the question does not say.
- from, to: whole numbers, both included; leave out an open end. "before 1800" is to 1799, "after 1850" is from 1851, "in the 1870s" is 1870 to 1879, "more than 5" is from 6, "18th century" is 1700 to 1799. "around 1850" is 1845 to 1855.
- not: true turns a condition round ("who did not", "without").
- text: the word of the question in its basic form (nominative, singular), without prepositions. also: always the other names the same thing may be written with in the records: the German and the English name, for a country its official and its short name (Amerika: USA, Vereinigte Staaten), a synonym of an occupation; no other things. to_also: the same for to_text.
- box: always for a region, landscape, state or country, also in "moved", its rough bounds in degrees as [west, south, east, north]; not for towns.
- person: a placeholder such as N1, or "me" for the user ("my ancestors" is ancestors with person "me"). Relatives other than those a condition names cannot be asked.
- Placeholders such as N1 stand for names; what each is stands below. Use them as text or person, never guess the name. If one may be two things, decide by the question; where it fits both, a plural group ("N1 who died") is the occupation.
- unmet: for every part of the question no condition can say (also "or" between different conditions, orders, counts, "most", the year of a move), a few words in the language of the question that name this part. Never replace it by a condition that means something else. A question that asks for no people at all: no conditions, and say so in unmet.
Emigrated alone is the condition "emigrated"; with a destination it is "moved" with to_text. "Moved to X" is "moved" with to_text, "from X to Y" both. "Lived in", "in X" or "from X" is "place", "born in X" is "birthplace". Children, sons or daughters of a person cannot be asked, descendants can.`;

/** The request for a question whose names are gone already. */
export function draftOf(m: Masked): Draft {
  const list = offered();
  const conditions = [...OWN.map(([id, how]) => `${id}: ${how}`), ...list.map(say)].join("\n");
  const names = Object.entries(m.names).map(([id, x]) => `${id}: ${kindOf(x)}`).join("\n");
  const word = { type: ["string", "null"] }, number = { type: ["integer", "null"] };
  return {
    purpose: "Filter in your own words",
    level: 0,
    instruction: `${INSTRUCTION}\nThis year is ${THIS_YEAR}.\n\nConditions:\n${conditions}`,
    input: [{ name: "question", text: m.text }, ...(names ? [{ name: "placeholders", text: names }] : [])],
    schema: {
      type: "object",
      required: ["conditions", "unmet"],
      properties: {
        conditions: {
          type: "array",
          maxItems: 10,
          items: {
            type: "object",
            required: ["field"],
            properties: {
              field: { type: "string", enum: [...OWN.map(([id]) => id), ...list.map((c) => c.id)] },
              not: { type: ["boolean", "null"] },
              text: word, to_text: word, value: word, person: word, person2: word,
              from: number, to: number, km: number,
              also: { type: ["array", "null"], items: { type: "string" } },
              to_also: { type: ["array", "null"], items: { type: "string" } },
              box: { type: ["array", "null"], items: { type: "number" } },
            },
          },
        },
        unmet: { type: "array", items: { type: "string" } },
      },
    },
  };
}

// ---- What comes back ----

export interface Cond {
  field: string;
  not?: boolean | null;
  text?: string | null;
  to_text?: string | null;
  value?: string | null;
  person?: string | null;
  person2?: string | null;
  from?: number | null;
  to?: number | null;
  km?: number | null;
  also?: string[] | null;
  to_also?: string[] | null;
  box?: number[] | null;
}
export interface FilterAnswer {
  conditions: Cond[];
  unmet: string[];
}
/** Several people or places fit a name: the first is taken, the user may choose another. */
export interface Choice {
  key: string;
  typed: string;
  options: [string, string][];
  picked: string;
}
export interface Built {
  sel: Sel;
  /** Parts of the question the filter does not hold, each a sentence. */
  misses: string[];
  /** What the filter says a little differently than the question. */
  notes: string[];
  choices: Choice[];
}

const MAX_CHOICES = 40;

/** The filter an answer means. `picks`: the user's choices, by `Choice.key`. */
export function build(a: FilterAnswer, names: Record<string, Named>, picks: Record<string, string> = {}, d: Data = data()): Built {
  const out: Built = { sel: {}, misses: [], notes: [], choices: [] };
  const lex = lexiconOf(d);
  const plain = (s: string) => s.replace(/\bN\d+\b/g, (id) => names[id]?.typed ?? id);
  const miss = (s: string) => void (out.misses.includes(s) || out.misses.push(s));
  const note = (s: string) => void (out.notes.includes(s) || out.notes.push(s));
  const named = (s: string | null | undefined) => (s ? names[s.trim()] : undefined);
  /** One of several, as the user chose or the first. */
  const choose = (key: string, typed: string, options: [string, string][]): string | null => {
    if (!options.length) return null;
    const picked = options.some(([id]) => id === picks[key]) ? picks[key] : options[0][0];
    if (options.length > 1 && !out.choices.some((c) => c.key === key)) out.choices.push({ key, typed, options: options.slice(0, MAX_CHOICES), picked });
    return picked;
  };

  const personOf = (s: string | null | undefined): string | null => {
    if (!s) return miss(t("It is not said whose relatives are meant.")), null;
    if (/^(me|ich|i)$/i.test(s.trim())) return startPerson()?.id ?? null;
    const x = named(s);
    const found = x?.people ? x.people.map((id) => d.PI[id]).filter(Boolean) : x?.given || x?.surname ? d.P.filter((p) => (x.given && low(p.given).split(/[^\p{L}\p{M}'-]+/u).includes(low(x.given))) || (x.surname && p.sur === x.surname)) : [];
    const id = choose(`person:${s}`, x?.typed ?? s, found.map((p): [string, string] => [p.id, [nm(p), life(p)].filter(Boolean).join(" ")]));
    if (!id) miss(t("Nobody called “{name}” is in this project.", { name: x?.typed ?? s }));
    return id;
  };

  type Where = { place: string } | { region: [RegionLevel, string] } | { spots: [string, string, string[]] } | { area: [number, number, number, number]; name: string };
  const wordsOf = (text: string, also?: string[] | null) => [named(text)?.typed ?? plain(text), ...(also ?? []).map(plain)].map((s) => s.trim()).filter(Boolean);
  const whereOf = (text: string, also?: string[] | null, box?: number[] | null, say = true): Where | null => {
    const words = wordsOf(text, also);
    for (const w of words) {
      const l = low(w), used = new Map<string, number>();
      const here = d.places.filter((p) => low(p.name) === l && !p.vague);
      if (here.length) {
        if (here.length > 1) for (const p of d.P) for (const id of p.places) used.set(id, (used.get(id) ?? 0) + 1);
        here.sort((x, y) => (used.get(y.id) ?? 0) - (used.get(x.id) ?? 0));
        return { place: choose(`place:${l}`, w, here.map((p): [string, string] => [p.id, [p.name, p.region !== NO_REGION && p.region !== p.name ? p.region : ""].filter(Boolean).join(", ")]))! };
      }
      for (const level of [get().regionLevel, "land", "region", "room"] as RegionLevel[]) {
        const r = d.places.map((p) => regionAt(p, level)).find((x) => x !== NO_REGION && low(x.replace(/^~ /, "")) === l);
        if (r) return { region: [level, r] };
      }
      const lands = d.places.filter((p) => [countryOf(p), p.levels?.state, p.levels?.province].some((x) => x && low(x) === l));
      if (lands.length) return { spots: ["state", w, lands.map((p) => p.id)] };
    }
    if (box?.length === 4 && box[0] < box[2] && box[1] < box[3] && box[0] >= -180 && box[2] <= 180 && box[1] >= -90 && box[3] <= 90) return { area: box as [number, number, number, number], name: words[0] };
    if (say) miss(t("No place “{name}” is in this project.", { name: words[0] ?? text }));
    return null;
  };
  /** One condition of a kind can hold: a second one is said, not dropped in silence. */
  const put = <K extends SelKey>(k: K, v: NonNullable<Sel[K]>, not?: boolean | null) => {
    if (out.sel[k] != null && JSON.stringify(out.sel[k]) !== JSON.stringify(v)) return miss(t("Only one condition of the same kind can hold at a time."));
    out.sel[k] = v;
    if (not) out.sel.not = [...new Set([...(out.sel.not ?? []), k])];
  };
  const putCrit = (id: string, cond: CritCond, not?: boolean | null) => {
    const had = out.sel.crit?.[id];
    if (had && JSON.stringify({ ...had, not: undefined }) !== JSON.stringify({ ...cond, not: undefined })) return miss(t("Only one condition of the same kind can hold at a time."));
    out.sel.crit = { ...out.sel.crit, [id]: { ...cond, ...(not ? { not: true as const } : {}) } };
  };
  const putWhere = (w: Where, not?: boolean | null) => {
    if ("place" in w) put("place", w.place, not);
    else if ("region" in w) put("region", w.region, not);
    else if ("spots" in w) put("spots", w.spots, not);
    else put("area", w.area, not), note(t("“{name}” is no region of this project: the filter takes a rectangle on the map.", { name: w.name }));
  };

  for (const c of a.conditions) {
    const text = c.text?.trim() ?? "";
    if (["surname", "place", "near", "birthplace", "deathplace", "occupation"].includes(c.field) && !text) {
      miss(t("A part of the answer could not be read."));
      continue;
    }
    switch (c.field) {
      case "lived": {
        const [lo, hi] = span(d.P.map((p) => p.by));
        const v = between(c, lo, Math.max(hi, THIS_YEAR));
        if (v) put("range", v, c.not);
        else miss(t("A part of the answer could not be read."));
        break;
      }
      case "surname": {
        const x = named(text), hit = x?.surname ?? wordsOf(text, c.also).map((w) => lex.sur.get(low(w))).find(Boolean);
        if (hit) put("surname", hit, c.not);
        else miss(t("Nobody called “{name}” is in this project.", { name: x?.typed ?? text }));
        break;
      }
      case "occupation": {
        const hit = named(text)?.occ ?? wordsOf(text, c.also).map((w) => lex.occ.get(low(w))).find(Boolean);
        if (hit) put("occ", hit, c.not);
        else miss(t("Nobody in this project has the occupation “{name}”.", { name: named(text)?.typed ?? text }));
        break;
      }
      case "place": {
        const w = whereOf(text, c.also, c.box);
        if (w) putWhere(w, c.not);
        break;
      }
      case "near": {
        const w = whereOf(text, c.also);
        if (w && "place" in w && d.PLACES[w.place]?.lat != null) put("near", [w.place, c.km && c.km > 0 ? c.km : 25], c.not);
        else if (w) miss(t("“{name}” has no point on the map to measure from.", { name: plain(text) }));
        break;
      }
      case "birthplace":
      case "deathplace": {
        const birth = c.field === "birthplace", w = whereOf(text, c.also, c.box);
        if (!w) break;
        if ("place" in w) putCrit(birth ? "birth-place" : "death-place", { v: d.PLACES[w.place].name }, c.not);
        else if (birth && "region" in w && w.region[0] === get().regionLevel) putCrit("birth-region", { v: w.region[1] }, c.not);
        // Anywhere in the life is wider than born there; turned round it would be narrower, and wrong
        else if (c.not) miss(t("Being born or dying in “{name}” cannot be asked, only whether an event took place there.", { name: plain(text) }));
        else putWhere(w), note(t("The filter shows everybody with an event in “{name}”, not only births or deaths.", { name: plain(text) }));
        break;
      }
      case "moved": {
        const to = c.to_text?.trim(), a = text ? whereOf(text, c.also, to ? null : c.box) : null, b = to ? whereOf(to, c.to_also, text ? null : c.box) : null;
        if ((text && !a) || (to && !b)) break;
        const label = (w: Where) => ("region" in w ? w.region[1] : "place" in w ? regionAt(d.PLACES[w.place], get().regionLevel) : "spots" in w ? w.spots[1] : w.name);
        if (a && b) {
          if ("place" in a && "place" in b && d.TRIPS.some((m) => m.from === a.place && m.to === b.place)) put("trip", [a.place, b.place], c.not);
          else if (d.P.some((p) => { const r = relocation(p, d); return r?.from === label(a) && r.to === label(b); })) put("move", [label(a), label(b)], c.not);
          else miss(t("Nobody moved from “{a}” to “{b}”, as far as this project knows.", { a: plain(text), b: plain(to!) }));
          break;
        }
        const w = a ?? b;
        if (!w) {
          miss(t("A part of the answer could not be read."));
          break;
        }
        // To another country, or from one: the filter knows these with one end only
        const kind = b ? "abroad" : "in", name = low(label(w));
        const far = d.P.map((p) => farMove(p, d)).find((m) => m?.kind === kind && low(kind === "abroad" ? m.to : m.from) === name);
        if (far) put("move", kind === "abroad" ? [far.from, far.to, "abroad"] : [far.from, far.to, "in"], c.not);
        else if (c.not) miss(t("A move with only one end can not be turned round."));
        else putWhere(w), note(t("The filter knows moves only with both ends: it shows everybody with an event in “{name}”.", { name: plain(to || text) }));
        break;
      }
      default: {
        const k = criterion(c.field);
        if (!k || !offered().includes(k)) {
          miss(t("A part of the answer could not be read."));
          break;
        }
        const ref = k.ref ? personOf(c.person) : null, ref2 = k.two ? personOf(c.person2) : null;
        if ((k.ref && !ref) || (k.two && !ref2)) break;
        let v: CritCond["v"] | null = true;
        if (k.kind === "num") {
          const all = field(k, d, ref, ref2).num!, [lo, hi] = span([...all]);
          const years = ["born", "died", "first-year"].includes(k.id);
          // Dates that contradict each other give ages below zero: no open end reaches down there
          v = between(c, years ? lo : Math.max(0, lo), hi);
          if (v && v[0] > hi) note(t("“{name}”: the highest value in this project is {n}.", { name: t(k.name), n: hi }));
        } else if (k.id === "given") {
          const x = named(text || c.value), w = x?.given ?? wordsOf(text || c.value || "", c.also).map((s) => lex.given.get(low(s))).find(Boolean);
          // The criterion reads the first given name
          const first = w && d.P.map((p) => p.given.split(" ")[0]).find((g) => low(g) === low(w));
          if (!first) {
            miss(t("Nobody called “{name}” is in this project.", { name: x?.typed ?? text }));
            break;
          }
          v = first;
        } else if (k.kind === "cat") v = VALUES[k.id].find((x) => x === (c.value ?? c.text)?.trim()) ?? null;
        if (v == null) {
          miss(t("A part of the answer could not be read."));
          break;
        }
        const fixed = ref2 ? null : k.fixed?.(v, ref ?? undefined), pair = fixed && (Object.entries(fixed)[0] as [SelKey, never]);
        // Two gaps at once share one place in the selection: the second holds as a criterion
        if (pair && (out.sel[pair[0]] == null || k.kind !== "flag" || k.ref)) put(pair[0], pair[1], c.not);
        else putCrit(k.id, { v, ...(ref ? { ref } : {}), ...(ref2 ? { ref2 } : {}) }, c.not);
      }
    }
  }
  a.unmet.map((s) => plain(s).trim()).filter(Boolean).forEach(miss);
  return out;
}

const span = (xs: (number | null | undefined)[]): [number, number] => {
  let lo = Infinity, hi = -Infinity;
  for (const x of xs) if (x != null && !Number.isNaN(x)) (lo = Math.min(lo, x)), (hi = Math.max(hi, x));
  return lo <= hi ? [lo, hi] : [0, 0];
};
/** From–to with an open end filled from what the project holds, so the condition reads as a span. */
function between(c: Cond, lo: number, hi: number): [number, number] | null {
  if (c.from == null && c.to == null) return null;
  const v: [number, number] = [c.from ?? Math.min(lo, c.to!), c.to ?? Math.max(hi, c.from!)];
  return v[0] <= v[1] ? v : null;
}
