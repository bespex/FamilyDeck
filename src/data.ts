// The people every view works on (D15): the invented family of the demo project, or what the core
// read from the database of a real project. Both have the same shape, so the views do not know which
// they show. A real file leaves gaps the invented one never has: no year of birth, one parent only,
// no sex, no coordinates; the types say so.

import type { Dataset, DatasetEvent, Fix, PlaceOption, ReviewState, RoomState } from "./backend";
import { t } from "./i18n";
import { get } from "./store";
import { demo, THIS_YEAR, type Status } from "./demo/data";
import { genMoves, type GenMove } from "./centre";
import { placeholder } from "./age";
import { windowed } from "./window";

export { FLIGHT, THIS_YEAR, type Status } from "./demo/data";

export type Sex = "M" | "F" | "U";
/** How a date reads: on the day or in the year, about then, before, after, or not given. */
export type Quality = "exact" | "abt" | "bef" | "aft" | "none";
/** `BIRT`, `MARR`, `RESI`, `DEAT`, `OCCU`, or the core's word for any other kind (`baptism` …). */
export type EventType = string;

/** Why a place lies where it lies, where its texts and the directories leave it open: at the
 *  neighbour its text names, in the middle or town of its district, land or district fitting no
 *  place of its name, far from the places naming its landscape, of unknown district, a bare name
 *  fitting only places far from the family (no location), a bare name only a hamlet carries. */
export type PlaceWhy = "beside" | "district" | "contradicted" | "landscape" | "unknown_district" | "far" | "bare";

export interface Place {
  id: string;
  /** The smallest part: the village or town. */
  name: string;
  /** As written in the file, when that is more than the name. */
  full?: string;
  /** Every spelling the file uses for it, the fullest first; more than one when they were merged. */
  texts?: string[];
  /** Only a region is named ("Ostfriesland, Deutschland"): an unsharp statement, not a place. */
  vague?: boolean;
  /** A part was found by a near name only: a typing error, shown in "Prüfen". */
  approx?: boolean;
  /** What it lies in, by level (docs/orte.md section 5); the demo's places have `region` only. */
  levels?: Partial<Record<RegionLevel | "state" | "country" | "province", string>>;
  region: string;
  /** Where it lies: from the shipped gazetteer or the user's choice (docs/orte.md section 10). */
  lat: number | null;
  lon: number | null;
  /** Several places of the gazetteer fit: the nearest is taken, the user settles it in "Prüfen". */
  unsure?: boolean;
  options?: PlaceOption[];
  /** Missing in the gazetteer (a hamlet): it lies at this place its text names next. */
  near?: string;
  /** Why it lies where it lies, where the data leave it open: a finding in "Prüfen" (`PlaceWhy`). */
  why?: PlaceWhy;
  /** The main place of the room it lies in, at the size asked now (docs/raeume.md). */
  room?: string;
  /** Existence years `[from, to]` of written levels (`region`, `land`, `state`) from `place-levels.tsv` (T73). */
  levelYears?: Partial<Record<"region" | "land" | "state", [number | null, number | null]>>;
}

export interface Ev {
  t: EventType;
  y: number | null;
  q?: Quality;
  /** Day and month, where the date is exact. */
  d?: [number, number];
  pl?: string | null;
  /** The family of a marriage. */
  f?: string;
  note?: string;
  /** The value: an occupation, a cause of death. */
  v?: string;
  /** What the file calls an event FamilyDeck has no kind for. */
  label?: string;
  /** The date as written, when it says more than a year can. */
  text?: string;
  /** A word in place of the date that says something: died, died young (docs/ungewoehnliche-daten.md). */
  says?: "dead" | "young" | "unknown" | "status";
  /** True when a user correction (`usr_fix`, T71) modified this event in the "Berichtigt" reading. */
  fixed?: boolean;
}

export interface Person {
  id: string;
  xref: string;
  sex: Sex;
  sur: string;
  given: string;
  famc: string | null;
  fams: string[];
  tags: string[];
  by: number | null;
  bp: string | null;
  bq: Quality;
  bd?: [number, number];
  dy?: number;
  dq?: Quality;
  dd?: [number, number];
  living?: boolean;
  /** Died young by the file's word, without a date ("young", "infant", "stillborn"). */
  young?: boolean;
  occ: string;
  ev: Ev[];
  places: Set<string>;
  regions: Set<string>;
  emig: boolean;
  status: Status;
  /** Media and citations at the person, where the file was read (citations also invented in the demo). */
  media?: number;
  cites?: number;
  /** Fields corrected by the user in the "Berichtigt" reading (T71). */
  fixed?: string[];
}

export interface Family {
  id: string;
  h: string | null;
  w: string | null;
  /** Year and place of the marriage. */
  y: number | null;
  place: string | null;
  ch: string[];
  flight?: string;
}

export interface Move {
  p: string;
  from: string;
  to: string;
  y: number;
}

export interface Data {
  P: Person[];
  F: Family[];
  PI: Record<string, Person>;
  FI: Record<string, Family>;
  PLACES: Record<string, Place>;
  places: Place[];
  regions: string[];
  /** The moves of the generations (src/centre.ts, D44): from the parents' centre of life to the
   *  person's own, one per person at most. The map's arcs, the overview, trend and filter read them. */
  MOVES: GenMove[];
  /** The same by person. */
  MOVE_OF: Record<string, GenMove>;
  /** Every change of place between two stations of a life, a wedding not counted: the map's arcs.
   *  A wedding at the bride's place, often the only one there, made a way there and back for nothing. */
  TRIPS: Move[];
  /** The middle of provinces and countries, by "province:X" and "country:X" (latitude, longitude). */
  centres?: Record<string, [number, number]>;
  /** Deaths before birth: mistakes real trees have (the demo puts some in on purpose). */
  anomalies: { p: string; died: number; born: number }[];
  /** Places whose text fits several others (docs/orte.md section 4), with the places it could be. */
  placeDoubts?: { place: string; candidates: string[] }[];
  /** The places are the texts as written (docs/orte.md section 10): no regions, no merging. */
  original?: boolean;
  /** Place text → the curated place it belongs to; a place condition holds in both views. */
  curatedOf?: Record<string, string>;
  /** Every place text with its curated place, for "Prüfen" to show side by side. */
  placeTexts?: { id: string; text: string; place: string; name: string }[];
  /** How far the places are curated (docs/orte.md section 10). */
  placeStage?: number;
  /** Place texts whose lost letters were found again in the place directories. */
  placeMended?: number;
  /** Whether the rooms are computed and the places changed since (docs/raeume.md). */
  rooms?: RoomState;
  /** Active user corrections (`usr_fix`, T71) loaded with the dataset. */
  fixes?: Fix[];
  /** Non-destructive review decisions (`usr_review_state`, T71) loaded with the dataset. */
  reviewStates?: ReviewState[];
}

let real: Data | null = null;
let rev = 0;

/** The data of the open project. */
export function data(): Data {
  return real ?? demo();
}
/** Counts every change of project, so that what was worked out for one is not used for the next. */
export const dataRev = () => rev;
/** A real project's data, or `null` for the demo project. */
export function setData(next: Data | null) {
  real = next;
  rev++;
}

let span: { rev: number; out: [number, number] } | null = null;
/** The years the time bar shows: from the first births to this decade. */
export function timeSpan(): [number, number] {
  if (span?.rev === rev) return span.out;
  const years = data().P.filter((p) => p.by != null && p.bq !== "none").map((p) => p.by!).sort((a, b) => a - b);
  // One mistyped year (185 for 1850) must not stretch the bar over a thousand years
  const first = years[Math.floor(years.length * 0.005)] ?? THIS_YEAR - 200;
  const out: [number, number] = [Math.floor(first / 10) * 10, Math.ceil((THIS_YEAR + 1) / 10) * 10];
  span = { rev, out };
  return out;
}

/** Where a project starts while the user has named nobody: the centre of the tree. Whoever researches
 *  from themselves records both their father's and their mother's ancestors widely; their children and
 *  grandchildren have more ancestors in all, but on the side of the partner who married in hardly any,
 *  their parents only half as many on each side. So the measure is the smaller of the two sides; among
 *  siblings, who has more descendants recorded. A file with hardly any ancestors on both sides falls
 *  back to the youngest person with parents: from there the ancestors can be shown at all. */
export function defaultStart(d: Data): string | null {
  const { P, PI, FI } = d;
  const parentsOf = (p: Person) => (p.famc && FI[p.famc] ? [FI[p.famc].h, FI[p.famc].w] : [null, null]);
  const anc = new Map<string, Set<string>>();
  const ancestors = (id: string): Set<string> => {
    const known = anc.get(id);
    if (known) return known;
    const out = new Set<string>();
    anc.set(id, out); // a loop in a broken file ends here
    for (const q of parentsOf(PI[id])) if (q && PI[q]) [q, ...ancestors(q)].forEach((x) => out.add(x));
    return out;
  };
  const side = (id: string | null) => (id && PI[id] ? 1 + ancestors(id).size : 0);
  const descendants = (p: Person) => {
    const seen = new Set<string>();
    const walk = (q: Person) => q.fams.forEach((f) => FI[f]?.ch.forEach((c) => !seen.has(c) && PI[c] && (seen.add(c), walk(PI[c]))));
    walk(p);
    return seen.size;
  };
  let best: { p: Person; min: number; sum: number; desc: number } | null = null;
  for (const p of P) {
    const [a, b] = parentsOf(p).map(side);
    const min = Math.min(a, b);
    if (min < 3 || (best && min < best.min)) continue;
    const cand = { p, min, sum: a + b, desc: descendants(p) };
    const better = !best || min > best.min || cand.desc > best.desc || (cand.desc === best.desc && (cand.sum > best.sum || (cand.sum === best.sum && (p.by ?? 0) > (best.p.by ?? 0))));
    if (better) best = cand;
  }
  if (best) return best.p.id;
  const dated = P.filter((p) => p.by != null && p.bq !== "none");
  const youngest = (ps: Person[]) => ps.reduce<Person | null>((a, p) => (!a || p.by! > a.by! ? p : a), null);
  const first = youngest(dated);
  if (first?.famc) return first.id;
  return (youngest(dated.filter((p) => p.famc)) ?? first ?? P.find((p) => p.famc) ?? P[0])?.id ?? null;
}

// ---- From the core ----

/** The core's word for the five kinds the views know by their GEDCOM tag. */
/** The occupations an occupation text names, for counting: files carry remarks in the same text
 *  ("Farmer,year estimated (age 20)", "Owner / cottager in X No. 56", "Engineer, Company"). Only the
 *  title counts: cut at the first comma, bracket or " in ", and a slash names two. The full text stays
 *  in the event; a cut that goes wrong ("Farmer, innkeeper") is put right in consolidating (E10). */
export function jobTitles(v: string | undefined | null): string[] {
  if (!v) return [];
  const out = v
    .split("/")
    .map((s) => s.split(/[,(]| in /)[0].trim().replace(/[.;:]+$/, ""))
    .filter(Boolean);
  return [...new Set(out)];
}

export const TYPE: Record<string, string> = { birth: "BIRT", death: "DEAT", marriage: "MARR", residence: "RESI", occupation: "OCCU" };
/** Kinds that say a person has died, dated or not. */
const DEATH = new Set(["DEAT", "burial", "cremation", "funeral", "cause-of-death", "probate"]);
const MOVE = new Set(["emigration", "immigration", "arrival", "departure"]);

// ---- Regions (docs/orte.md section 5) ----

/** The level the views ask regions on: the district or landscape (Gegend), or the land. */
export type RegionLevel = "room" | "region" | "land";
/** The region of a place that names nothing on the level asked: "without {level}", visible and
 *  clickable, never the next level up. */
export const NO_REGION = "∅";

/** The region of a place on a level. The demo's invented places know one region on every level. */
export function regionAt(pl: Place | undefined, level: RegionLevel): string {
  if (!pl) return NO_REGION;
  if (!pl.levels) return pl.region || NO_REGION;
  return pl.levels[level] ?? NO_REGION;
}

/** Whether a place that names only a region (`vague`) says the same as a place beside it: it
 *  contradicts it only where both name a level and name it differently. */
function contains(vague: Place, pl: Place): boolean {
  const lv = vague.levels ?? {};
  return (Object.keys(lv) as (keyof typeof lv)[]).every((k) => !pl.levels?.[k] || pl.levels[k]!.toLowerCase() === lv[k]!.toLowerCase());
}

/** The stations of a life: dated events with a place, in the order of the life (docs/orte.md
 *  section 5). Another spelling of the same place is the same place already (T38); a place that
 *  names only a region is no station where it agrees with the station before or after it. */
export function stations(p: Person, PLACES: Record<string, Place>): Ev[] {
  const dated = p.ev.filter((e) => e.pl && e.y != null);
  return dated.filter((e, i) => {
    const pl = PLACES[e.pl!];
    if (!pl?.vague) return true;
    const near = [dated[i - 1], dated[i + 1]].map((x) => x && PLACES[x.pl!]).filter((x): x is Place => !!x && !x.vague);
    return !near.some((n) => contains(pl, n));
  });
}

export type PlaceMode = "original" | "curated" | "corrected";

/** Parses a corrected date string entered by the user (e.g. "1774", "12.03.1774", "1774-03-12", "abt 1774"). */
function parseCorrectedDate(raw: string): { y: number | null; q: Quality; d?: [number, number]; text?: string } {
  const s = raw.trim();
  const q: Quality = /^(ca\.?|um|abt\.?|about|~)\s*/i.test(s)
    ? "abt"
    : /^(vor|bef\.?|before|<)\s*/i.test(s)
      ? "bef"
      : /^(nach|aft\.?|after|>)\s*/i.test(s)
        ? "aft"
        : "exact";
  const body = s.replace(/^(ca\.?|um|abt\.?|about|vor|bef\.?|before|nach|aft\.?|after|~|<|>)\s*/i, "").trim();
  const dmy = /^(\d{1,2})\.(\d{1,2})\.(-?\d{1,4})$/.exec(body);
  if (dmy) return { y: Number(dmy[3]), q, d: [Number(dmy[1]), Number(dmy[2])] };
  const iso = /^(-?\d{1,4})-(\d{1,2})-(\d{1,2})$/.exec(body);
  if (iso) return { y: Number(iso[1]), q, d: [Number(iso[3]), Number(iso[2])] };
  const yr = /(-?\d{3,4})/.exec(body);
  return yr ? { y: Number(yr[1]), q, ...(body !== yr[1] ? { text: s } : {}) } : { y: null, q: "none", text: s };
}

/** Applies active user corrections (`usr_fix`, T71) onto people, families and places in the
 *  "Berichtigt" reading. Pure so tests can verify the exact effect of every fix. */
export function applyFixes(PI: Record<string, Person>, FI: Record<string, Family>, PLACES: Record<string, Place>, fixes: Fix[]) {
  for (const f of fixes) {
    if (f.status !== "active") continue;
    if (f.targetKind === "person_field" || f.targetKind === "name") {
      const p = PI[f.entity];
      if (!p) continue;
      if (f.field === "given") p.given = f.newValue;
      else if (f.field === "surname") p.sur = f.newValue;
      else if (f.field === "sex" && (f.newValue === "M" || f.newValue === "F" || f.newValue === "U")) p.sex = f.newValue;
      else continue;
      (p.fixed ??= []).push(f.field);
    } else if (f.targetKind === "event") {
      const p = PI[f.entity];
      if (!p) continue;
      const [kindPart, idxPart] = f.targetKey.split(":");
      const wantType = TYPE[kindPart] ?? kindPart;
      const idx = idxPart != null && idxPart !== "" ? Number(idxPart) : 0;
      const matches = p.ev.filter((e) => e.t === wantType);
      const ev = matches[idx] ?? matches[0];
      if (!ev) continue;
      if (f.field === "date") {
        const parsed = parseCorrectedDate(f.newValue);
        ev.y = parsed.y;
        ev.q = parsed.q;
        ev.d = parsed.d;
        ev.text = parsed.text;
        ev.fixed = true;
        (p.fixed ??= []).push(`${wantType}.date`);
      } else if (f.field === "place" && PLACES[f.newValue]) {
        ev.pl = f.newValue;
        ev.fixed = true;
        (p.fixed ??= []).push(`${wantType}.place`);
      } else if (f.field === "value") {
        ev.v = f.newValue;
        ev.fixed = true;
        (p.fixed ??= []).push(`${wantType}.value`);
      }
    } else if (f.targetKind === "family_event") {
      const fam = FI[f.entity];
      if (!fam) continue;
      if (f.field === "date") {
        const parsed = parseCorrectedDate(f.newValue);
        fam.y = parsed.y != null && parsed.y <= THIS_YEAR ? parsed.y : null;
        for (const pid of [fam.h, fam.w]) {
          const ev = pid ? PI[pid]?.ev.find((e) => e.f === fam.id && e.t === "MARR") : undefined;
          if (ev) {
            ev.y = parsed.y;
            ev.q = parsed.q;
            ev.d = parsed.d;
            ev.text = parsed.text;
            ev.fixed = true;
            (PI[pid!]!.fixed ??= []).push("MARR.date");
          }
        }
      }
    } else if (f.targetKind === "place" && f.field === "corrected") {
      const pl = PLACES[f.entity];
      if (pl && f.newValue) pl.name = f.newValue;
    }
  }
}

// The time window (T111, D49): who was born before `windowFrom` stays out of the data every view
// works on. "Prüfen" alone reads all (`fullData`).
let windowFrom: number | null = null;
let windowHidden = 0;
/** The year the open project's data start from, and how many people lie before it; `null` without a window. */
export const timeWindow = (): { from: number; hidden: number } | null => (windowFrom != null && real ? { from: windowFrom, hidden: windowHidden } : null);
/** Sets the window; with a project open its data are worked out anew, unless `rebuild` is false
 *  (a project is about to load). */
export function setWindow(from: number | null, rebuild = true) {
  windowFrom = from;
  if (rebuild && rawData) setData(fromCore(rawData, get().regionLevel));
}
/** The open project's data as the core sent them, without the window; `null` for the demo. */
export const projectRaw = () => (real ? rawData : null);
let full: { rev: number; out: Data } | null = null;
/** The open project's data without the time window, for "Prüfen"; the same as `data()` without one. */
export function fullData(): Data {
  if (windowFrom == null || !rawData || !real) return data();
  if (full?.rev !== dataRev()) {
    const keep = rawData;
    const out = fromCore(keep, get().regionLevel, get().placeMode, true);
    full = { rev: dataRev(), out };
  }
  return full.out;
}

/** Rebuilds the open project's data for another region level or place view; the demo keeps its own. */
let rawData: Dataset | null = null;
export function setRegionLevel(level: RegionLevel) {
  if (rawData) setData(fromCore(rawData, level));
}
/** Rebuilds the open project's data for another size of room, or after the rooms were computed anew. */
export function setRooms(raw?: Dataset) {
  if (raw ?? rawData) setData(fromCore(raw ?? rawData!, get().regionLevel));
}
export function setPlaceMode(mode: PlaceMode) {
  if (rawData) setData(fromCore(rawData, get().regionLevel, mode));
}

function eventOf(e: DatasetEvent): Ev {
  return {
    t: TYPE[e.kind] ?? e.kind,
    y: e.year,
    q: e.quality,
    d: e.day ?? undefined,
    pl: e.place,
    v: e.value ?? undefined,
    label: e.label ?? undefined,
    text: e.text ?? undefined,
    says: e.says,
  };
}

/** Events in the order of a life; those without a year stay where the file put them. */
function inOrder(ev: Ev[]): Ev[] {
  let last = -1e8;
  const keyed = ev.map((e, i) => {
    const key = e.y ?? (e.t === "BIRT" ? -1e9 : DEATH.has(e.t) ? 1e9 : last);
    if (e.y != null) last = e.y;
    return { e, key, i };
  });
  return keyed.sort((a, b) => a.key - b.key || a.i - b.i).map((k) => k.e);
}

export function fromCore(raw: Dataset, level: RegionLevel = get().regionLevel, mode: PlaceMode = get().placeMode, all = false): Data {
  rawData = raw;
  if (!all && windowFrom != null) {
    const within = windowed(raw, windowFrom);
    windowHidden = raw.people.length - within.people.length;
    raw = within;
  }
  // "Original" needs the texts; a project read before they came has curated places only
  const original = mode === "original" && !!raw.placeTexts?.length;
  const PLACES: Record<string, Place> = {};
  const curatedName: Record<string, string> = {};
  raw.places.forEach((p) => (curatedName[p.id] = p.parts.find((x) => x) ?? p.name));
  const curatedOf: Record<string, string> = {};
  (raw.placeTexts ?? []).forEach((x) => (curatedOf[x.id] = x.place));
  // Each text a place of its own, as the file says: no levels, so no region
  if (original)
    raw.placeTexts!.forEach((x) => {
      const name = x.parts.find((y) => y) ?? x.text;
      // Where its curated place lies: a text as written is still somewhere
      const c = raw.places.find((p) => p.id === x.place);
      PLACES[x.id] = { id: x.id, name, full: x.text === name ? undefined : x.text, region: NO_REGION, lat: c?.lat ?? null, lon: c?.lon ?? null, levels: {} };
    });
  const event = (e: DatasetEvent): Ev => ({ ...eventOf(e), pl: original ? (e.placeText ?? null) : e.place });
  // A room is named after its main place (docs/raeume.md): "~ X", at the size asked now
  const fine = get().roomFine;
  // Rooms are computed on demand; places changed since (one split in two, say) can leave a room
  // whose main place is gone. Its id must never stand as a name: the room takes the name of its
  // place with the most events, and the menu says the rooms are out of date
  const lost = new Set(raw.places.map((p) => p.rooms?.[fine]).filter((m): m is string => !!m && !(m in curatedName)));
  if (lost.size) {
    const uses: Record<string, number> = {};
    for (const x of [...raw.people, ...raw.families]) for (const e of x.events) if (e.place) uses[e.place] = (uses[e.place] ?? 0) + 1;
    const best: Record<string, string> = {};
    for (const p of raw.places) {
      const m = p.rooms?.[fine];
      if (m && lost.has(m) && (!best[m] || (uses[p.id] ?? 0) > (uses[best[m]] ?? 0))) best[m] = p.id;
    }
    for (const m of lost) curatedName[m] = curatedName[best[m]] ?? "?";
  }
  if (!original) raw.places.forEach((p) => {
    const name = p.parts.find((x) => x) ?? p.name;
    const main = p.rooms?.[fine];
    const levels: Place["levels"] = { ...(p.levels ?? {}), ...(main ? { room: t("~ {place}", { place: curatedName[main] ?? main }) } : {}) };
    PLACES[p.id] = {
      id: p.id,
      name,
      full: p.name === name ? undefined : p.name,
      texts: p.texts && p.texts.length > 1 ? p.texts : undefined,
      vague: p.kind === "region" || undefined,
      approx: p.approx || undefined,
      levels,
      region: levels[level] ?? NO_REGION,
      room: main,
      lat: p.lat ?? null,
      lon: p.lon ?? null,
      unsure: (p.lat != null && !p.sure) || undefined,
      options: p.options ?? undefined,
      near: p.near ?? undefined,
      why: (p.why ?? undefined) as PlaceWhy | undefined,
      levelYears: p.levelYears,
    };
  });

  const PI: Record<string, Person> = {};
  const P: Person[] = raw.people.map((r) => {
    const p: Person = {
      // "Unknown", "NN", "Mrs." stand in for a name the file does not know: none (D49)
      id: r.id, xref: r.xref, sex: r.sex, sur: placeholder(r.surname) ? "" : r.surname, given: placeholder(r.given) ? "" : r.given, famc: r.childOf[0] ?? null, fams: r.partnerIn, tags: r.tags,
      by: null, bp: null, bq: "none", occ: "", ev: r.events.map(event), places: new Set(), regions: new Set(), emig: false, status: "open",
      media: r.media, cites: r.citations + r.events.reduce((n, e) => n + e.citations, 0),
    };
    PI[p.id] = p;
    return p;
  });

  const FI: Record<string, Family> = {};
  const F: Family[] = raw.families.map((r) => {
    // Husband and wife as the file names them; a second partner of the same role takes the free place
    let h = r.partners.find((x) => x[1] === "husband")?.[0] ?? null;
    let w = r.partners.find((x) => x[1] === "wife")?.[0] ?? null;
    r.partners.forEach(([id]) => {
      if (id === h || id === w) return;
      if (!h) h = id;
      else if (!w) w = id;
    });
    const ev = r.events.map(event);
    // A year in the future cannot be true: it dates nothing, "Prüfen" names it (D49)
    const marr = ev.find((e) => e.t === "MARR" && e.y != null && e.y <= THIS_YEAR) ?? ev.find((e) => e.t === "MARR");
    const f: Family = { id: r.id, h, w, y: marr?.y != null && marr.y <= THIS_YEAR ? marr.y : null, place: marr?.pl ?? null, ch: r.children };
    FI[f.id] = f;
    // What happened to the couple happened to each of them
    [h, w].forEach((id) => id && PI[id]?.ev.push(...ev.map((e) => ({ ...e, f: f.id }))));
    return f;
  });

  const TRIPS: Move[] = [];
  const anomalies: Data["anomalies"] = [];
  if (mode === "corrected" && raw.fixes?.length) applyFixes(PI, FI, PLACES, raw.fixes);
  P.forEach((p) => {
    p.ev = inOrder(p.ev);
    // A year in the future cannot be true: it dates nothing, "Prüfen" names it (D49)
    const dated = (types: string[]) => p.ev.find((e) => types.includes(e.t) && e.y != null && e.y <= THIS_YEAR);
    const birth = dated(["BIRT"]) ?? p.ev.find((e) => e.t === "BIRT");
    // Without a birth, a baptism says roughly when
    const baptism = birth?.y == null || birth.y > THIS_YEAR ? dated(["baptism"]) : undefined;
    if (birth?.y != null && birth.y <= THIS_YEAR) Object.assign(p, { by: birth.y, bq: birth.q ?? "exact", bd: birth.d });
    else if (baptism) Object.assign(p, { by: baptism.y, bq: "abt" });
    p.bp = birth?.pl ?? baptism?.pl ?? null;

    const death = dated(["DEAT"]);
    const burial = death ? undefined : dated(["burial", "cremation", "funeral"]);
    if (death) Object.assign(p, { dy: death.y, dq: death.q ?? "exact", dd: death.d });
    else if (burial) Object.assign(p, { dy: burial.y, dq: "abt" });
    const dead = p.ev.some((e) => DEATH.has(e.t));
    if (p.ev.some((e) => DEATH.has(e.t) && e.says === "young")) p.young = true;
    // Nobody says who is alive: no death on record and born within the last hundred years
    p.living = !dead && p.by != null && p.by > THIS_YEAR - 100;

    const jobs: Record<string, number> = {};
    p.ev.forEach((e) => {
      if (e.t === "OCCU") jobTitles(e.v).forEach((j) => (jobs[j] = (jobs[j] ?? 0) + 1));
    });
    p.occ = Object.entries(jobs).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
    p.places = new Set(p.ev.filter((e) => e.pl).map((e) => e.pl!));
    p.regions = new Set([...p.places].map((id) => regionAt(PLACES[id], level)));
    p.emig = p.ev.some((e) => MOVE.has(e.t));
    if (p.by != null && p.dy != null && p.dy < p.by) anomalies.push({ p: p.id, died: p.dy, born: p.by });

    let prev: Ev | null = null;
    stations(p, PLACES).forEach((e) => {
      if (e.t === "MARR") return;
      if (prev && prev.pl !== e.pl) TRIPS.push({ p: p.id, from: prev.pl!, to: e.pl!, y: e.y! });
      prev = e;
    });
  });
  const MOVES = genMoves(P, PI, FI, PLACES);
  const MOVE_OF = Object.fromEntries(MOVES.map((m) => [m.p, m]));

  const count: Record<string, number> = {};
  // The named regions; places without one on this level count as "without", but are no region
  P.forEach((p) => p.regions.forEach((r) => r !== NO_REGION && (count[r] = (count[r] ?? 0) + 1)));
  const regions = Object.keys(count).sort((a, b) => count[b] - count[a]);
  const placeTexts = (raw.placeTexts ?? []).map((x) => ({ id: x.id, text: x.text, place: x.place, name: curatedName[x.place] ?? "?" }));
  return { P, F, PI, FI, PLACES, places: Object.values(PLACES), regions, MOVES, MOVE_OF, TRIPS, anomalies, placeDoubts: raw.placeDoubts ?? [], original, curatedOf, placeTexts, placeStage: raw.placeStage, placeMended: raw.placeMended, rooms: raw.rooms, centres: raw.centres, fixes: raw.fixes ?? [], reviewStates: raw.reviewStates ?? [] };
}
