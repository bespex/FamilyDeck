// Filters in one's own words (T135, D59, docs/ki.md section 7): the AI turns a question into the
// conditions FamilyDeck knows. It learns the question and the names of the conditions, nothing of the
// project: names of people are replaced before (`mask`), and which person, place or occupation is
// meant is looked up here (`build`). What no condition says comes back as a sentence, never as a
// filter that means something else. Pure, but for the home person and the level of the regions.

import type { Took } from "../looks/model";
import { criteria, criterion, field, kinOf, type Criterion } from "../criteria/model";
import { data, jobTitles, NO_REGION, regionAt, THIS_YEAR, type Data, type Person, type RegionLevel } from "../data";
import { t } from "../i18n";
import { countryOf, relocation } from "../moves";
import { life, match, nm, selText, startPerson } from "../select";
import { get, type CritCond, type Sel, type SelKey } from "../store";
import type { Draft, Part } from "./release";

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
  const exact = (p: Person) => low(p.given) === given.join(" ");
  return all.sort((a, b) => +own(b) - +own(a) || +exact(b) - +exact(a) || (b.by ?? 0) - (a.by ?? 0));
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
  ["deathplace", "text: died there; a village, town, region, state or country"],
  ["moved", "text and to_text, from/to: moved from text to to_text, in the years from–to; each may be left out"],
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

/** How a step gets from people to other people. */
const RELATIONS = ["children", "parents", "father", "mother", "siblings", "partners", "ancestors", "descendants"] as const;
type Relation = (typeof RELATIONS)[number];

/** The steps and their conditions: the same words for a filter and for looking things up (explore.ts). */
export const STEPS = `Steps (op):
- filter: the people of step "of" (left out: everybody) whom all "conditions" fit; with any: true, whom at least one fits.
- person: the one person in "person".
- relatives: the "relation" (${RELATIONS.join(", ")}) of the people of step "of". Sons are children, then a filter by sex. Uncles and aunts of a person are the siblings of its parents, so those of my father: me, father, parents, siblings; cousins are their children; grandchildren the children of the children.
- union, minus: the people of step "of" and of step "with" together; those of "of" without those of "with".
- most, least: of the people of step "of" (left out: everybody) the "n" (left out: 1) with the highest or lowest figure "by", a condition with from/to.
Use as few steps as possible. Most questions are one filter step: all conditions that hold together go into it, never into steps one after the other. Use only the conditions listed; add nothing the question does not say. Write only fields that say something, no nulls.
In conditions:
- from, to: whole numbers, both included; leave out an open end. "before 1800" is to 1799, "after 1850" is from 1851, "in the 1870s" is 1870 to 1879, "more than 5" is from 6, "18th century" is 1700 to 1799. "around 1850" is 1845 to 1855.
- not: true turns a condition round ("who did not", "without").
- text: the word of the question in its basic form (nominative, singular), without prepositions. also: always the other names the same thing may be written with in the records: the German and the English name, for a country its official and its short name (Amerika: USA, Vereinigte Staaten), a synonym of an occupation; no other things. to_also: the same for to_text.
- box: always for a region, landscape, state or country, also in "moved", its rough bounds in degrees as [west, south, east, north]; not for towns.
- person: a placeholder such as N1, or "me" for the user ("my ancestors" is ancestors with person "me").
- Placeholders such as N1 stand for names; what each is stands below. Use them as text or person, never guess the name. Every name in the project is a placeholder already: a plural word without one, such as "Schmieden", is an occupation, never a surname. If one may be two things, decide by the question; where it fits both, a plural group ("N1 who died") is the occupation.
"Emigrated" alone is the condition "emigrated"; with a destination or a year it is "moved" with to_text, from and to. "Lived in", "in X" or "from X" is "place", "born in X" is "birthplace". "Oldest" is by age, "earliest" by born; "died young" is died-child. Ancestors and descendants of one person are conditions, not steps.`;

export const INSTRUCTION = `Turn the user's question about the people of a family tree into steps that find them. The app takes the steps; you see no data. Each step gives a set of people; the last step is the answer. Later steps name earlier ones by number, the first is 1.
${STEPS}
unmet: for every part of the question the steps cannot say, a few words in the language of the question that name this part. Never replace it by something that means something else. Do not list what is only a nuance of the wording. A question that asks for no people at all: no steps, and say so in unmet.
Examples:
"Sons of N1 who were smiths": [{"op":"person","person":"N1"},{"op":"relatives","of":1,"relation":"children"},{"op":"filter","of":2,"conditions":[{"field":"sex","value":"M"},{"field":"occupation","text":"Schmied","also":["smith"]}]}]
"Teachers and their wives": [{"op":"filter","conditions":[{"field":"occupation","text":"Lehrer","also":["teacher"]}]},{"op":"relatives","of":1,"relation":"partners"},{"op":"union","of":1,"with":2}]
"Farmers without daughters": [{"op":"filter","conditions":[{"field":"occupation","text":"Bauer","also":["farmer"]}]},{"op":"relatives","of":1,"relation":"children"},{"op":"filter","of":2,"conditions":[{"field":"sex","value":"F"}]},{"op":"relatives","of":3,"relation":"parents"},{"op":"minus","of":1,"with":4}]
"Women born before 1800": [{"op":"filter","conditions":[{"field":"sex","value":"F"},{"field":"born","to":1799}]}]`;

/** The conditions a step may use, a line each. */
export const conditionList = () => [...OWN.map(([id, how]) => `${id}: ${how}`), ...offered().map(say)].join("\n");

/** The question without its names, and what the placeholders in it are. */
export function askedOf(m: Masked): Part[] {
  const names = Object.entries(m.names).map(([id, x]) => `${id}: ${kindOf(x)}`).join("\n");
  return [{ name: "question", text: m.text }, ...(names ? [{ name: "placeholders", text: names }] : [])];
}

/** The names of a question that goes on from others: the same name keeps its placeholder, a new one
 *  gets the next number. */
export function maskOn(old: Masked, question: string, d: Data): Masked {
  const m = mask(question, d), names = { ...old.names }, to: Record<string, string> = {};
  let n = Math.max(0, ...Object.keys(names).map((id) => +id.slice(1)));
  for (const [id, x] of Object.entries(m.names)) {
    const had = Object.entries(names).find(([, y]) => low(y.typed) === low(x.typed))?.[0];
    to[id] = had ?? `N${++n}`;
    names[to[id]] ??= x;
  }
  return { text: m.text.replace(/\bN\d+\b/g, (id) => to[id] ?? id), names };
}

/** The form of the steps; `more` are ops only the asking helper knows. */
export function stepSchema(more: string[] = []): object {
  const word = { type: ["string", "null"] }, number = { type: ["integer", "null"] }, yes = { type: ["boolean", "null"] };
  const words = { type: ["array", "null"], items: { type: "string" } };
  return {
    type: "array",
    maxItems: 12,
    items: {
      type: "object",
      required: ["op"],
      properties: {
        op: { type: "string", enum: ["filter", "person", "relatives", "union", "minus", "most", "least", ...more] },
        of: number, with: number, n: number, person: word, ...(more.length ? { person2: word } : {}), any: yes,
        relation: { type: ["string", "null"], enum: [...RELATIONS, null] },
        by: word,
        conditions: {
          type: ["array", "null"],
          items: {
            type: "object",
            required: ["field"],
            properties: {
              field: { type: "string", enum: [...OWN.map(([id]) => id), ...offered().map((c) => c.id)] },
              not: yes, text: word, to_text: word, value: word, person: word, person2: word,
              from: number, to: number, km: number,
              also: words, to_also: words,
              box: { type: ["array", "null"], items: { type: "number" } },
            },
          },
        },
      },
    },
  };
}

/** A question before this one, without its names, and the steps it became. */
export interface Earlier {
  text: string;
  steps: Step[];
}
const GOES_ON = `The question goes on from these earlier ones, the latest last, each with the steps it became. "Of them", "only the men", "their children" mean the people of the latest one. Nothing is kept from before, so write all steps anew: start with every step and every condition the latest question became, leave none out, change only what the new question takes back, and add what it asks. "And their children" asks for the children alone, never for both together. Mere conditions ("born in X", "who died young") narrow the latest one further, in addition to all of its conditions. Only a question that names a new group of people itself ("women who were teachers") stands alone. Example: after "smiths", then "only those who died young", the question "who were born in X" becomes one filter with three conditions: occupation, died-child, birthplace.`;

/** The request for a question whose names are gone already. */
export function draftOf(m: Masked, earlier: Earlier[] = []): Draft {
  return {
    purpose: "Filter in your own words",
    level: 0,
    instruction: `${INSTRUCTION}\nThis year is ${THIS_YEAR}.\n\nConditions:\n${conditionList()}`,
    input: [...askedOf(m), ...(earlier.length ? [{ name: "earlier", text: `${GOES_ON}\n${earlier.map((x) => `${x.text} -> ${JSON.stringify(x.steps, (_, v) => v ?? undefined)}`).join("\n")}` }] : [])],
    schema: {
      type: "object",
      required: ["steps", "unmet"],
      properties: {
        steps: stepSchema(),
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
export interface Step {
  op: string;
  /** Numbers of earlier steps, from 1. */
  of?: number | null;
  with?: number | null;
  conditions?: Cond[] | null;
  any?: boolean | null;
  relation?: string | null;
  person?: string | null;
  /** Only where two are looked at (explore.ts). */
  person2?: string | null;
  by?: string | null;
  n?: number | null;
}
export interface FilterAnswer {
  steps: Step[];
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
  /** The way through the tree, where conditions alone do not say it: each step and how many it found. */
  trail: [string, number][];
  /** Parts of the question the filter does not hold, each a sentence. */
  misses: string[];
  /** What the filter says a little differently than the question. */
  notes: string[];
  choices: Choice[];
  /** The steps, for the looks; none where a part could not be taken. */
  took: Took[];
}

const MAX_CHOICES = 40;

export interface Reader {
  misses: string[];
  notes: string[];
  choices: Choice[];
  plain: (s: string) => string;
  personOf: (s: string | null | undefined) => string | null;
  /** One condition: as the selection says it, or as a test where the selection has no word for it. */
  read: (c: Cond) => { sel: Sel } | { test: (p: Person) => boolean; text: string } | null;
}

/** Looks up what an answer names, in the project. `may`: whom a name can mean, left out for everybody. */
export function reader(names: Record<string, Named>, picks: Record<string, string>, d: Data, may: (id: string) => boolean = () => true): Reader {
  const out = { misses: [] as string[], notes: [] as string[], choices: [] as Choice[] };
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
    const id = choose(`person:${s}`, x?.typed ?? s, found.filter((p) => may(p.id)).map((p): [string, string] => [p.id, [nm(p), life(p)].filter(Boolean).join(" ")]));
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
  const inside = (w: Where): ((id: string | null | undefined) => boolean) => {
    if ("place" in w) return (id) => !!id && ((d.curatedOf ?? {})[id] ?? id) === ((d.curatedOf ?? {})[w.place] ?? w.place);
    if ("region" in w) return (id) => !!id && regionAt(d.PLACES[id], w.region[0]) === w.region[1];
    if ("spots" in w) return (id) => !!id && w.spots[2].includes(id);
    const [west, south, east, north] = w.area;
    return (id) => {
      const at = id ? d.PLACES[id] : null;
      return at?.lat != null && at.lon != null && at.lon >= west && at.lon <= east && at.lat >= south && at.lat <= north;
    };
  };
  const areaNote = (w: Where | null) => w && "area" in w && note(t("“{name}” is no region of this project: the filter takes a rectangle on the map.", { name: w.name }));
  const unread = () => (miss(t("A part of the answer could not be read.")), null);

  const read: Reader["read"] = (c) => {
    const text = c.text?.trim() ?? "", not = c.not ? true : undefined;
    const sel = <K extends SelKey>(k: K, v: NonNullable<Sel[K]>) => ({ sel: { [k]: v, ...(not ? { not: [k] } : {}) } as Sel });
    const crit = (id: string, cond: CritCond) => ({ sel: { crit: { [id]: { ...cond, ...(not ? { not } : {}) } } } as Sel });
    const own = (test: (p: Person) => boolean, words: string) => ({ test: not ? (p: Person) => !test(p) : test, text: not ? `${t("not")} ${words}` : words });
    if (["surname", "place", "near", "birthplace", "deathplace", "occupation"].includes(c.field) && !text) return unread();
    switch (c.field) {
      case "lived": {
        const [lo, hi] = span(d.P.map((p) => p.by)), v = between(c, lo, Math.max(hi, THIS_YEAR));
        return v ? sel("range", v) : unread();
      }
      case "surname": {
        const x = named(text), hit = x?.surname ?? wordsOf(text, c.also).map((w) => lex.sur.get(low(w))).find(Boolean);
        return hit ? sel("surname", hit) : (miss(t("Nobody called “{name}” is in this project.", { name: x?.typed ?? text })), null);
      }
      case "occupation": {
        const hit = named(text)?.occ ?? wordsOf(text, c.also).map((w) => lex.occ.get(low(w))).find(Boolean);
        return hit ? sel("occ", hit) : (miss(t("Nobody in this project has the occupation “{name}”.", { name: named(text)?.typed ?? text })), null);
      }
      case "place": {
        const w = whereOf(text, c.also, c.box);
        areaNote(w);
        return !w ? null : "place" in w ? sel("place", w.place) : "region" in w ? sel("region", w.region) : "spots" in w ? sel("spots", w.spots) : sel("area", w.area);
      }
      case "near": {
        const w = whereOf(text, c.also);
        if (w && "place" in w && d.PLACES[w.place]?.lat != null) return sel("near", [w.place, c.km && c.km > 0 ? c.km : 25]);
        if (w) miss(t("“{name}” has no point on the map to measure from.", { name: plain(text) }));
        return null;
      }
      case "birthplace":
      case "deathplace": {
        const birth = c.field === "birthplace", w = whereOf(text, c.also, c.box);
        if (!w) return null;
        areaNote(w);
        if ("place" in w) return crit(birth ? "birth-place" : "death-place", { v: d.PLACES[w.place].name });
        if (birth && "region" in w && w.region[0] === get().regionLevel) return crit("birth-region", { v: w.region[1] });
        const at = inside(w);
        return own((p) => at(birth ? p.bp : p.ev.find((e) => e.t === "DEAT")?.pl), t(birth ? "born in {name}" : "died in {name}", { name: plain(text) }));
      }
      case "moved": {
        const to = c.to_text?.trim(), a = text ? whereOf(text, c.also, c.to_text ? null : c.box) : null, b = to ? whereOf(to, c.to_also, c.box) : null;
        if ((text && !a) || (to && !b)) return null;
        const dated = c.from != null || c.to != null;
        if (!a && !b && !dated) return unread();
        areaNote(a), areaNote(b);
        const label = (w: Where) => ("region" in w ? w.region[1] : "place" in w ? regionAt(d.PLACES[w.place], get().regionLevel) : null);
        // From region to region the selection counts moves itself, by the centre of a life
        if (a && b && !dated && "region" in a && "region" in b && d.P.some((p) => { const r = relocation(p, d); return r?.from === label(a) && r.to === label(b); })) return sel("move", [label(a)!, label(b)!]);
        const [from, into] = [a && inside(a), b && inside(b)];
        const who = new Set(d.TRIPS.filter((m) => (from ? from(m.from) : !into?.(m.from)) && (into ? into(m.to) : !from?.(m.to)) && (c.from == null || m.y >= c.from) && (c.to == null || m.y <= c.to)).map((m) => m.p));
        note(t("A move is a change between two dated places of a life; its year is that of the first record at the new one."));
        const years = !dated ? "" : c.from == null ? t("until {y}", { y: c.to! }) : c.to == null ? t("from {y} on", { y: c.from }) : `${c.from}–${c.to}`;
        return own((p) => who.has(p.id), [t("moved"), [a && plain(text), b && plain(to!)].some(Boolean) ? `${a ? plain(text) : "…"} → ${b ? plain(to!) : "…"}` : "", years].filter(Boolean).join(" "));
      }
      default: {
        const k = criterion(c.field);
        if (!k || !offered().includes(k)) return unread();
        const ref = k.ref ? personOf(c.person) : null, ref2 = k.two ? personOf(c.person2) : null;
        if ((k.ref && !ref) || (k.two && !ref2)) return null;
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
          if (!first) return miss(t("Nobody called “{name}” is in this project.", { name: x?.typed ?? text })), null;
          v = first;
        } else if (k.kind === "cat") v = VALUES[k.id].find((x) => x === (c.value ?? c.text)?.trim()) ?? null;
        if (v == null) return unread();
        const fixed = ref2 ? null : k.fixed?.(v, ref ?? undefined), pair = fixed && (Object.entries(fixed)[0] as [SelKey, never]);
        return pair ? sel(pair[0], pair[1]) : crit(k.id, { v, ...(ref ? { ref } : {}), ...(ref2 ? { ref2 } : {}) });
      }
    }
  };
  return { ...out, plain, personOf, read };
}

/** Conditions side by side in one selection, or `null` where two are of one kind. */
function together(sels: Sel[]): Sel | null {
  const out: Sel = {};
  for (const s of sels) {
    const { not, crit, ...rest } = s;
    for (const k of Object.keys(rest) as SelKey[]) {
      if (out[k] != null) {
        if (JSON.stringify(out[k]) === JSON.stringify(rest[k]) && !!out.not?.includes(k) === !!not?.includes(k)) continue;
        return null;
      }
      Object.assign(out, { [k]: rest[k] });
      if (not?.includes(k)) out.not = [...(out.not ?? []), k];
    }
    for (const id in crit) {
      if (out.crit?.[id] && JSON.stringify(out.crit[id]) !== JSON.stringify(crit[id])) return null;
      out.crit = { ...out.crit, [id]: crit[id] };
    }
  }
  return out;
}

/** Whom a relation leads to, once each. */
function relatives(d: Data, people: Set<string>, relation: Relation): Set<string> {
  const kin = kinOf(d), out = new Set<string>();
  const add = (xs: Iterable<string | null | undefined>, me?: string) => {
    for (const x of xs) if (x && x !== me && d.PI[x]) out.add(x);
  };
  for (const id of people) {
    const p = d.PI[id];
    if (relation === "children") add(kin.children(p).map((x) => x.id));
    else if (relation === "parents") add(kin.parents(p).map((x) => x.id));
    else if (relation === "father" || relation === "mother") add([kin[relation](p)?.id]);
    else if (relation === "siblings") add(p.famc ? (d.FI[p.famc]?.ch ?? []) : [], id);
    else if (relation === "partners") add(kin.families(p).flatMap((f) => [f.h, f.w]), id);
    else add(kin[relation](id), id);
  }
  return out;
}
const RELATION: Record<Relation, string> = { children: "their children", parents: "their parents", father: "their fathers", mother: "their mothers", siblings: "their siblings", partners: "their partners", ancestors: "their ancestors", descendants: "their descendants" };

export interface Walked {
  /** The people of each step; `null` where one could not be taken. */
  sets: (Set<string> | null)[];
  trail: [string, number][];
  /** The whole plan as conditions, if it is that simple. */
  sel: Sel | null;
}

/** Takes the steps, one after the other. A step that cannot be taken ends the way: what follows it
 *  would mean something else. `all`: who may be met on the way; `before`: the people of earlier steps. */
export function walk(steps: Step[], r: Reader, d: Data, opt: { all?: Iterable<string>; before?: (Set<string> | null)[] } = {}): Walked {
  const out: Walked = { sets: [...(opt.before ?? [])], trail: [], sel: null };
  const everybody = new Set(opt.all ?? d.P.map((p) => p.id));
  const at = (n: number | null | undefined) => (n == null ? null : (out.sets[n - 1] ?? null));
  const lost = (say = true) => {
    if (say) {
      const s = t("A part of the answer could not be read.");
      if (!r.misses.includes(s)) r.misses.push(s);
    }
    out.sets.push(null);
    return out;
  };
  for (const s of steps) {
    const of = s.of == null ? everybody : at(s.of);
    if (!of) return lost();
    let set: Set<string>, text: string;
    if (s.op === "person") {
      const id = r.personOf(s.person);
      // The user is a place to start from, also where those who may be alive are left out
      if (!id || (!everybody.has(id) && id !== startPerson()?.id)) return lost(!!id);
      (set = new Set([id])), (text = nm(d.PI[id]));
    } else if (s.op === "filter") {
      const read = (s.conditions ?? []).map(r.read);
      // One that means nothing here is told; the others still hold, unless any of them was enough
      const good = read.filter((x) => x != null);
      if (!good.length || (s.any && good.length < read.length)) return lost(!read.length);
      const tests = good.map((x) => ("sel" in x ? (p: Person) => match(p, x.sel) : x.test));
      set = new Set([...of].filter((id) => (s.any ? tests.some((f) => f(d.PI[id])) : tests.every((f) => f(d.PI[id])))));
      const words = good.map((x) => ("sel" in x ? selText(x.sel) : x.text)).join(s.any ? ` ${t("or")} ` : " · ");
      text = s.of == null ? words : t("of these: {what}", { what: words });
      if (steps.length === 1 && !s.any && good.every((x) => "sel" in x)) out.sel = together(good.map((x) => (x as { sel: Sel }).sel));
    } else if (s.op === "relatives" && RELATIONS.includes(s.relation as Relation) && (s.of != null || s.person)) {
      // Also straight from a person, without a step for it
      const id = s.of == null ? r.personOf(s.person) : null;
      if (s.of == null && (!id || (!everybody.has(id) && id !== startPerson()?.id))) return lost(!!id);
      set = new Set([...relatives(d, id ? new Set([id]) : of, s.relation as Relation)].filter((id) => everybody.has(id)));
      text = id ? `${nm(d.PI[id])}: ${t(RELATION[s.relation as Relation])}` : t(RELATION[s.relation as Relation]);
    } else if (s.op === "union" || s.op === "minus") {
      const other = at(s.with);
      if (!other || s.of == null) return lost();
      set = s.op === "union" ? new Set([...of, ...other]) : new Set([...of].filter((id) => !other.has(id)));
      text = s.op === "union" ? t("both together") : t("without these");
    } else if (s.op === "most" || s.op === "least") {
      const k = criterion(s.by ?? "");
      if (k?.kind !== "num" || k.ref || !offered().includes(k)) return lost();
      const f = field(k, d).num!, index = kinOf(d).index;
      const rank = [...of].map((id): [string, number] => [id, f[index.get(id)!]]).filter(([, v]) => !Number.isNaN(v)).sort((a, b) => (s.op === "most" ? b[1] - a[1] : a[1] - b[1]));
      // Whoever has the same figure as the last one belongs to them
      const last = rank[Math.min(Math.max(1, s.n ?? 1), rank.length) - 1]?.[1];
      set = new Set(rank.filter(([, v]) => last != null && (s.op === "most" ? v >= last : v <= last)).map(([id]) => id));
      text = `${t(s.op === "most" ? "highest: {what}" : "lowest: {what}", { what: t(k.name) })}${last == null ? "" : ` (${last})`}`;
    } else return lost();
    out.sets.push(set);
    out.trail.push([text, set.size]);
  }
  return out;
}

/** A step as the looks read it (src/looks/model.ts). */
export function tookOf(s: Step, r: Reader, set: Set<string> | null, text: string): Took {
  const known = r.misses.length;
  const person = (x: string | null | undefined) => (x ? r.personOf(x) : null);
  const conds = s.op === "filter" ? (s.conditions ?? []) : [];
  const refs = s.op === "between" ? [person(s.person), person(s.person2)] : conds.flatMap((c) => (criterion(c.field)?.ref ? [person(c.person), person(c.person2)] : []));
  const took = { op: s.op, by: s.by, relation: s.relation, fields: conds.map((c) => c.field), refs: refs.filter((x): x is string => !!x), of: s.of == null ? null : s.of - 1, person: s.op === "relatives" && s.of == null ? person(s.person) : null, set: set && [...set], text };
  // Only read again: what is missing was told the first time
  r.misses.length = known;
  return took;
}

/** The filter an answer means. `picks`: the user's choices, by `Choice.key`; `asked`: the question as
 *  typed, which names a list of people no conditions describe. */
export function build(a: FilterAnswer, names: Record<string, Named>, picks: Record<string, string> = {}, asked = "", d: Data = data()): Built {
  const r = reader(names, picks, d);
  const w = walk(a.steps, r, d);
  const last = w.sets.at(-1);
  const sel: Sel = w.sel ?? (last ? { list: [asked || t("In your own words"), [...last]] } : {});
  a.unmet.map((s) => r.plain(s).trim()).filter(Boolean).forEach((s) => r.misses.includes(s) || r.misses.push(s));
  return { sel, trail: w.sel || !last ? [] : w.trail, misses: r.misses, notes: r.notes, choices: r.choices, took: last ? a.steps.map((s, i) => tookOf(s, r, w.sets[i], w.trail[i]?.[0] ?? "")) : [] };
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
