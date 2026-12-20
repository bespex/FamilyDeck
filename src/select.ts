// The shared selection over the demo people (P2 in docs/konzept.md): what matches, how a condition
// reads, the figures of a group, and the gestures every number offers (P3): click narrows, Shift+click
// also shows the people, the right button opens a menu.

import type { MouseEvent } from "react";
import { fmt, LOCALE, t, tError } from "./i18n";
import { get, toast, update, type CritCond, type CtxItem, type NoteDraft, type Sel, type SelFx, type SelKey, type SelOrigin, type View } from "./store";
import * as be from "./backend";
import { openMap, type MapService } from "./backend";
import { shownTwice } from "./tree/model";
import { PLACE_FACTS } from "./map/facts";
import { areaName, endsOf } from "./map/bundle";
import { km, lonLat } from "./map/project";
import { age, marriageAge } from "./age";
import { criterion, holds, kinOf } from "./criteria/model";
import { farMove, relocation } from "./moves";
import { lineOf, lines } from "./lines";
import { data, dataRev, defaultStart, jobTitles, NO_REGION, regionAt, stations, THIS_YEAR, type Ev, type Family, type Person, type Quality, type RegionLevel } from "./data";

// ---- Matching ----

let ancestors: Record<string, Set<string>> = {};
let ancestorsOf = -1;
/** A person and everybody it descends from. The person counts: in the tree the line then runs from it upwards. */
function anc(id: string): Set<string> {
  if (ancestorsOf !== dataRev()) [ancestors, ancestorsOf] = [{}, dataRev()];
  if (ancestors[id]) return ancestors[id];
  const { PI, FI } = data();
  const s = new Set<string>([id]), todo = [id];
  while (todo.length) {
    const f = FI[PI[todo.pop()!]?.famc ?? ""];
    for (const q of [f?.h, f?.w]) if (q && PI[q] && !s.has(q)) (s.add(q), todo.push(q));
  }
  return (ancestors[id] = s);
}

let descendants: Record<string, Set<string>> = {};
let descendantsOf = -1;
function desc(id: string): Set<string> {
  // Worked out per project: another project has other people behind the same ids
  if (descendantsOf !== dataRev()) [descendants, descendantsOf] = [{}, dataRev()];
  if (descendants[id]) return descendants[id];
  const { PI, FI } = data();
  const s = new Set<string>();
  const go = (pid: string) =>
    PI[pid]?.fams.forEach((fid) =>
      FI[fid]?.ch.forEach((c) => {
        if (!s.has(c)) {
          s.add(c);
          go(c);
        }
      }),
    );
  go(id);
  return (descendants[id] = s);
}

/** The years a person lived, as far as the file lets one tell; `null` if nothing in it has a year. */
export function years(p: Person): [number, number] | null {
  // Without a birth: sixty years before the death, or a generation before the first dated event
  const first = p.ev.find((e) => e.y != null)?.y;
  const from = p.by ?? (p.dy != null ? p.dy - 60 : first != null ? first - 25 : null);
  if (from == null) return null;
  // Without a date of death a life is taken as 60 years: enough to place it in time
  return [from, p.dy ?? (p.living ? THIS_YEAR : from + 60)];
}

/** The regions of a life in the order of its stations, on the level the views ask; a region counts
 *  once while the person stays, and a station without a region on that level is left out: a move
 *  between regions needs both to be known (docs/orte.md section 5). */
export function regionPath(p: Person): string[] {
  const { PLACES } = data();
  const path: string[] = [];
  stations(p, PLACES).forEach((e) => {
    const r = PLACES[e.pl!]?.region;
    if (r && r !== NO_REGION && path[path.length - 1] !== r) path.push(r);
  });
  return path;
}

/** A region as the views name it: "without Gegend" for places that name none on that level. */
export function regionName(r: string, level: RegionLevel = get().regionLevel): string {
  return r === NO_REGION ? t("without {level}", { level: t(LEVEL_NAME[level]) }) : r;
}
export const LEVEL_NAME: Record<RegionLevel, string> = { room: "Area", region: "District", land: "Province" };
/** A region on the level the views ask now, as a condition keeps it. */
export const atLevel = (r: string): [RegionLevel, string] => [get().regionLevel, r];
/** A region condition as stored; groups saved before T39 hold the name alone, read on the land. */
export const regionCond = (v: Sel["region"] | string): [RegionLevel, string] => (typeof v === "string" ? ["land", v] : v!);

const has = (ids: Set<string>, id: string | null) => id != null && ids.has(id);

/** One test per condition; `match` turns those in `not` round. */
// Who made which move, read once per project: asked for everybody at every change of the selection
const tripsOf = new Map<string, { moves: unknown; out: Map<string, Set<string>> }>();
function trips(by: "place" | "room" | "province" | "country") {
  // The arcs the map draws now: the moves of the generations, or the stations of a life
  const MOVES = get().map.stations ? data().TRIPS : data().MOVES;
  let had = tripsOf.get(by);
  if (had?.moves !== MOVES) {
    const d = data();
    const out = new Map<string, Set<string>>();
    for (const m of MOVES) {
      const ends = by === "place" ? null : endsOf(d, m.from, m.to, by);
      if (typeof ends === "string") continue;
      const key = ends ? `${ends[0].key}>${ends[1].key}` : `${m.from}>${m.to}`;
      if (!out.has(key)) out.set(key, new Set());
      out.get(key)!.add(m.p);
    }
    tripsOf.set(by, (had = { moves: MOVES, out }));
  }
  return had.out;
}

const TESTS: { [K in SelKey]-?: (p: Person, v: NonNullable<Sel[K]>) => boolean } = {
  range: (p, [a, b]) => {
    const lived = years(p);
    return !!lived && lived[0] <= b && lived[1] >= a;
  },
  surname: (p, v) => p.sur === v,
  region: (p, v) => {
    const [level, name] = regionCond(v);
    const { PLACES } = data();
    return [...p.places].some((id) => regionAt(PLACES[id], level) === name);
  },
  // A place in either view: a curated place holds for each of its texts, a text for its curated place
  place: (p, v) => {
    const { curatedOf = {} } = data();
    const c = curatedOf[v] ?? v;
    return [...p.places].some((x) => x === v || (curatedOf[x] ?? x) === c);
  },
  sex: (p, v) => p.sex === v,
  tag: (p, v) => p.tags.includes(v),
  status: (p, v) => p.status === v,
  branch: (p, v) => desc(v).has(p.id),
  anc: (p, v) => anc(v).has(p.id),
  // Any occupation the person had, not only the most frequent one
  occ: (p, v) => p.occ === v || p.ev.some((e) => e.t === "OCCU" && jobTitles(e.v).includes(v)),
  quality: (p, v) => (v === "nobirth" ? p.bq === "none" : !p.bp),
  // A fact of the drawing, not of the file: who the tree shows at more than one place
  tree: (p) => twice().has(p.id),
  born: (p, [a, b]) => p.by != null && p.bq !== "none" && p.by >= a && p.by <= b,
  trip: (p, [from, to, by]) => !!trips(by ?? "place").get(`${from}>${to}`)?.has(p.id),
  area: (p, [w, s, e, n]) => {
    const { PLACES } = data();
    return [...p.places].some((id) => {
      const c = lonLat(PLACES, id);
      return !!c && c[0] >= w && c[0] <= e && c[1] >= s && c[1] <= n;
    });
  },
  spots: (p, [, , ids]) => ids.some((id) => p.places.has(id)),
  near: (p, [place, dist]) => {
    const { PLACES } = data(), o = lonLat(PLACES, place);
    return !!o && [...p.places].some((id) => {
      const c = lonLat(PLACES, id);
      return !!c && km(o, c) <= dist;
    });
  },
  // A move as the overview counts it: the centre of the life from one region to the other
  line: (p, v) => lineOf(data(), p.id) === v,
  // Far: by province, abroad: to a country, whatever the province of the start (src/moves.ts)
  move: (p, [a, b, kind]) => {
    if (kind) {
      const f = farMove(p, data());
      return !!f && f.kind === kind && (kind === "abroad" ? f.to === b : kind === "in" ? f.from === a : f.from === a && f.to === b);
    }
    const r = relocation(p, data());
    return r?.from === a && r.to === b;
  },
};

/** Who stands in the tree at more than one place: married into a distant branch, or a child of two families. */
export const twice = () => shownTwice(data(), dataRev(), startPerson()?.id ?? null);

/** Region conditions rest while the places are the texts as written: the texts have no regions
 *  (docs/orte.md section 10). They stay in the selection, greyed, and hold again in "Curated". */
export const resting = (k: SelKey) => !!data().original && (k === "region" || k === "move");

export function match(p: Person, sel: Sel): boolean {
  for (const k of keys(sel)) {
    if (resting(k)) continue;
    const test = TESTS[k] as (p: Person, v: unknown) => boolean;
    if (test(p, sel[k]) === isNot(sel, k)) return false;
  }
  if (sel.crit) {
    const d = data(), i = kinOf(d).index.get(p.id);
    for (const id in sel.crit) {
      // A saved selection may name a criterion this version does not know: it narrows nothing
      const c = criterion(id), cond = sel.crit[id];
      if (c && i != null && holds(c, cond, d, i) === !!cond.not) return false;
    }
  }
  return true;
}
/** Whether a selection narrows at all. */
export const narrows = (sel: Sel) => keys(sel).length > 0 || (!!sel.crit && Object.keys(sel.crit).length > 0);

/** The conditions of a selection, without the list of those turned round. */
export const keys = (sel: Sel) => (Object.keys(sel) as (keyof Sel)[]).filter((k): k is SelKey => k !== "not" && k !== "crit" && sel[k] != null);
export const isNot = (sel: Sel, k: SelKey) => !!sel.not?.includes(k);

export interface Selected {
  people: Person[];
  ids: Set<string>;
  families: Family[];
}

let last: { sel: Sel; rev: number; data: number; out: Selected } | null = null;

/** The people of a selection; the current one is kept, as every view asks for it. */
export function selected(sel: Sel = get().sel): Selected {
  // `rev` counts changes to own data (a research status): they can change who matches
  if (last?.sel === sel && last.rev === get().rev && last.data === dataRev()) return last.out;
  const { P, F } = data();
  const people = P.filter((p) => match(p, sel));
  const ids = new Set(people.map((p) => p.id));
  const out = { people, ids, families: F.filter((f) => has(ids, f.h) || has(ids, f.w)) };
  if (sel === get().sel) last = { sel, rev: get().rev, data: dataRev(), out };
  return out;
}

export const count = (sel: Sel) => data().P.filter((p) => match(p, sel)).length;

// ---- Words ----

/** A person's name; a file may leave either part out, or both. */
export const nm = (p: Person) => `${p.given} ${p.sur}`.trim() || t("(no name)");
export const STATUS: Record<string, string> = { documented: "documented", open: "open", unclear: "unclear" };
export const EVENT: Record<string, string> = { BIRT: "Birth", MARR: "Marriage", RESI: "Residence", DEAT: "Death", OCCU: "Occupation" };
export const EVENT_COLOR: Record<string, string> = { BIRT: "var(--birth)", MARR: "var(--marr)", RESI: "var(--resi)", DEAT: "var(--death)", OCCU: "var(--sx-ink-3)" };
/** The kinds of the core beyond those five (`model::EventKind`). */
const KIND: Record<string, string> = {
  baptism: "Baptism", confirmation: "Confirmation", "cause-of-death": "Cause of death", funeral: "Funeral", burial: "Burial", cremation: "Cremation",
  adoption: "Adoption", engagement: "Engagement", divorce: "Divorce", education: "Education", graduation: "Graduation", military: "Military service",
  emigration: "Emigration", immigration: "Immigration", arrival: "Arrival", departure: "Departure", naturalization: "Naturalization", census: "Census",
  probate: "Probate", will: "Will", retirement: "Retirement", religion: "Religion", nationality: "Nationality", title: "Title", ordinance: "Ordinance",
};
/** What an event is called; one FamilyDeck has no kind for keeps the name the file gives it. */
export function evName(e: { t: string; label?: string }): string {
  const known = EVENT[e.t] ?? KIND[e.t];
  return known ? t(known) : (e.label ?? t("Event"));
}
export const evColor = (kind: string) => EVENT_COLOR[kind] ?? (kind === "burial" || kind === "funeral" || kind === "cremation" || kind === "cause-of-death" ? "var(--death)" : kind === "baptism" ? "var(--birth)" : "var(--sx-ink-3)");

/** A year as the file knows it: exact with day and month, "c. 1850", "before 1850", or "?". */
export function dateLabel(y: number | null, q?: Quality, d?: [number, number]): string {
  if (q === "none" || y == null) return "?";
  if (q === "abt") return t("c. {y}", { y });
  if (q === "bef") return t("before {y}", { y });
  if (q === "aft") return t("after {y}", { y });
  if (!d) return String(y);
  const [dd, mm] = d.map((n) => String(n).padStart(2, "0"));
  return LOCALE.startsWith("de") ? `${dd}.${mm}.${y}` : `${dd}/${mm}/${y}`;
}
/** The date of an event; a span or a phrase reads as the file wrote it. */
export const evDate = (e: Ev) => e.text ?? dateLabel(e.y, e.q, e.d);

export function life(p: Person): string {
  const born = dateLabel(p.by, p.bq);
  const died = p.living ? "" : dateLabel(p.dy ?? null, p.dq);
  return `${born} – ${died}`;
}

/** A condition as a chip reads it: a bold word and its value. */
export function chip<K extends SelKey>(k: K, v: NonNullable<Sel[K]>): [string, string] {
  const { PLACES, PI } = data();
  switch (k) {
    case "range":
      return [t("lived"), `${(v as [number, number])[0]}–${(v as [number, number])[1]}`];
    case "born":
      return [t("born"), `${(v as [number, number])[0]}–${(v as [number, number])[1]}`];
    case "line":
      return [t("Line"), lines(data()).find((l) => l.id === v)?.name ?? "?"];
    case "move": {
      const [a, b, kind] = v as [string, string, string?];
      if (kind === "abroad") return [t("Moved abroad"), b];
      if (kind === "in") return [t("Came from"), a];
      return [t(kind === "far" ? "Moved far" : "Moved"), `${a} → ${b}`];
    }
    case "place":
      return [t("Place"), PLACES[v as string]?.name ?? "?"];
    case "trip":
    {
      const [from, to, by] = v as NonNullable<Sel["trip"]>;
      return [t("Moved"), [from, to].map((id) => (by ? areaName(data(), id) : (PLACES[id]?.name ?? "?"))).join(" → ")];
    }
    case "area": {
      const [w, s, e, n] = v as [number, number, number, number];
      // Whole degrees say where the box lies; nobody reads more from a chip
      return [t("Area of the map"), `${Math.round(s)}–${Math.round(n)}° N, ${Math.round(w)}–${Math.round(e)}° E`];
    }
    case "spots": {
      const [fact, step, ids] = v as [string, string, string[]];
      return [t(PLACE_FACTS.find((f) => f.id === fact)?.name ?? "Places"), `${step} · ${t("{n} places", { n: ids.length })}`];
    }
    case "near":
      return [t("Within {km} km of", { km: (v as [string, number])[1] }), PLACES[(v as [string, number])[0]]?.name ?? "?"];
    case "sex":
      return [v === "M" ? t("Men") : v === "F" ? t("Women") : t("Sex not given"), ""];
    case "branch":
      // A saved selection may name someone a later import no longer has
      return [t("Descendants of"), PI[v as string] ? nm(PI[v as string]) : "?"];
    case "anc":
      return [t("Ancestors of"), PI[v as string] ? nm(PI[v as string]) : "?"];
    case "quality":
      return [v === "nobirth" ? t("without date of birth") : t("without place of birth"), ""];
    case "tree":
      return [t("twice in the tree"), ""];
    case "status":
      return [t("Status"), t(STATUS[v as string])];
    case "surname":
      return [t("Name"), v as string];
    case "region": {
      const [level, name] = regionCond(v as Sel["region"]);
      // "~ X" says its level itself
      if (level === "room" && name !== NO_REGION) return [regionName(name, level), ""];
      return [t(LEVEL_NAME[level]), regionName(name, level)];
    }
    case "tag":
      return [t("Tag"), v as string];
    default:
      return [t("Occupation"), v as string];
  }
}

/** A condition on a criterion of the register as a chip reads it. */
export function critChip(id: string, cond: CritCond): [string, string] {
  const c = criterion(id), { PI } = data();
  if (!c) return [id, ""];
  const who = [cond.ref, cond.ref2].filter(Boolean).map((id) => (PI[id!] ? nm(PI[id!]) : "?")).join(" ↔ ");
  const value = cond.v === true ? "" : Array.isArray(cond.v) ? `${cond.v[0]}–${cond.v[1]}${cond.blank ? ` ${t("or not given")}` : ""}` : c.label ? c.label(cond.v) : cond.v;
  return [t(c.name), [value, who].filter(Boolean).join(" · ")];
}
/** One condition of a selection. `c`: it is on a criterion of the register, `k` then says nothing. */
export interface Chip {
  k: SelKey;
  c?: string;
  not: boolean;
  parts: [string, string];
}
export const chips = (sel: Sel): Chip[] => [
  ...keys(sel).map((k) => ({ k, not: isNot(sel, k), parts: chip(k, sel[k] as never) })),
  ...Object.entries(sel.crit ?? {}).map(([c, cond]) => ({ k: "tag" as SelKey, c, not: !!cond.not, parts: critChip(c, cond) })),
];
/** Narrows by a criterion of the register: by the condition the other views know, where there is one. */
export function addCrit(id: string, v: CritCond["v"], ref?: string, more?: Pick<CritCond, "ref2" | "blank">) {
  // The conditions the other views know say nothing of a second person or of "not given"
  const fixed = more?.ref2 || more?.blank ? null : criterion(id)?.fixed?.(v, ref);
  if (fixed) {
    const [k, value] = Object.entries(fixed)[0] as [SelKey, never];
    return addFilter(k, value);
  }
  setSel({ ...get().sel, crit: { ...get().sel.crit, [id]: { v, ...(ref ? { ref } : {}), ...more } } });
}
export function removeCrit(id: string) {
  const crit = { ...get().sel.crit };
  delete crit[id];
  const next: Sel = { ...get().sel, crit };
  if (!Object.keys(crit).length) delete next.crit;
  setSel(next);
}
export function toggleCritNot(id: string) {
  const cond = get().sel.crit?.[id];
  if (!cond) return;
  const flipped: CritCond = { ...cond };
  if (cond.not) delete flipped.not;
  else flipped.not = true;
  setSel({ ...get().sel, crit: { ...get().sel.crit, [id]: flipped } });
}
/** Takes a condition away, or turns it round, whichever kind it is. */
export const dropCond = (c: Chip) => (c.c ? removeCrit(c.c) : removeFilter(c.k));
export const flipCond = (c: Chip) => (c.c ? toggleCritNot(c.c) : toggleNot(c.k));
const chipText = (c: Chip) => `${c.not ? `${t("not")} ` : ""}${c.parts.filter(Boolean).join(" ")}`;
export const selText = (sel: Sel) => chips(sel).map(chipText).join(" · ") || t("All people");

// ---- Changing the selection ----

/** Sets the selection and, with `view`, opens that view. Leaving a view is part of the step: Back
 *  takes the selection back and returns (docs/uebersicht.md, section 5). */
export function setSel(next: Sel, view?: View) {
  const fx = changeOf(get().sel, next, Object.keys(next).length ? origin : "reset");
  update((s) => {
    const leaves = view != null && view !== s.view;
    return { hist: [...s.hist, { sel: s.sel, ...(leaves ? { view: s.view } : {}) }], sel: next, ...(view ? { view, viewer: null } : {}), selFx: fx };
  });
}

// ---- The answer to a change of the filter (docs/filter-rueckmeldung.md) ----
let origin: SelOrigin = "outside";
let fxN = 0;
/** Runs a change of the filter made at `o`: the filter itself, a group, the time bar. Anything else is
 *  "outside", the case the answer is for. */
export function from<T>(o: SelOrigin, run: () => T): T {
  const was = origin;
  origin = o;
  try {
    return run();
  } finally {
    origin = was;
  }
}
function changeOf(prev: Sel, next: Sel, o: SelOrigin): SelFx | null {
  if (!get().people) return null;
  const crit = Object.keys(next.crit ?? {}).find((id) => JSON.stringify(next.crit?.[id]) !== JSON.stringify(prev.crit?.[id])) ?? null;
  const key = crit ? null : ((keys(next).find((k) => JSON.stringify(next[k]) !== JSON.stringify(prev[k])) as SelKey | undefined) ?? null);
  return { n: ++fxN, at: Date.now(), origin: o, before: selected(prev).people.length, after: selected(next).people.length, key, crit };
}

/** How a view follows the filter (docs/filter-rueckmeldung.md, B4): it counts only the filtered
 *  people, shows them as a list, greys the others, takes them as group A, suggests from them, or
 *  shows everybody whatever the filter. A new view brings its line here. */
export type FilterUse = "only" | "list" | "grey" | "a" | "suggest" | "none";
export const VIEW_FILTER: Record<View, [FilterUse, string]> = {
  dash: ["only", "counts only the filtered people"],
  trend: ["only", "counts only the filtered people"],
  people: ["list", "lists them"],
  media: ["only", "only media of these people"],
  stats: ["only", "counts only the filtered people"],
  compare: ["a", "the filtered people are group A"],
  graph: ["suggest", "suggests people from the filter; the graph itself shows everybody"],
  map: ["only", "only their events and moves"],
  tree: ["grey", "shows everybody, the others grey"],
  review: ["none", "always shows everybody: mistakes must not hide behind a filter"],
  consolidate: ["none", "always shows everybody: mistakes must not hide behind a filter"],
  notes: ["none", "shows every annotation"],
};
export const followsFilter = (v: View) => VIEW_FILTER[v][0] !== "none";
/** A condition with a new value fits again: a turned-round one with the same key is no longer. */
export function addFilter<K extends SelKey>(k: K, v: Sel[K], view?: View) {
  setSel(withNot({ ...get().sel, [k]: v }, k, false), view);
}
export function removeFilter(k: SelKey) {
  const next = withNot({ ...get().sel }, k, false);
  delete next[k];
  setSel(next);
}
/** Everyone but those the condition fits. */
export function excludeFilter<K extends SelKey>(k: K, v: Sel[K]) {
  setSel(withNot({ ...get().sel, [k]: v }, k, true));
}
/** Turns a condition round: the people it does not fit. */
export function toggleNot(k: SelKey) {
  const sel = get().sel;
  setSel(withNot({ ...sel }, k, !isNot(sel, k)));
}
function withNot(sel: Sel, k: SelKey, on: boolean): Sel {
  const not = (sel.not ?? []).filter((x) => x !== k).concat(on ? [k] : []);
  if (not.length) sel.not = not;
  else delete sel.not;
  return sel;
}
export function undo() {
  const { hist } = get();
  if (!hist.length) return toast(t("Nothing to take back"));
  const step = hist[hist.length - 1];
  const fx = changeOf(get().sel, step.sel, "undo");
  update({ sel: step.sel, hist: hist.slice(0, -1), ...(step.view ? { view: step.view, viewer: null } : {}), selFx: fx });
}
export const sameSel = (a: Sel, b: Sel) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());

export function saveGroup() {
  const { sel } = get();
  if (!Object.keys(sel).length) return toast(t("Set a filter first, then save it"));
  update({
    ask: {
      title: t("Save the filter as a group"),
      text: t("A group is a saved filter: call it up again or compare with it."),
      input: { label: t("Name of the group"), value: selText(sel) },
      options: [
        {
          label: t("Save"),
          primary: true,
          run: (name) => {
            update({ ask: null });
            const add = (id?: string) => {
              update((s) => ({ groups: [...s.groups, { id, name: name.trim(), sel }] }));
              toast(t("Group saved"));
            };
            // A real project keeps its groups (usr_view); the demo project keeps nothing
            if (get().demo) add();
            else be.saveGroup(name.trim(), sel).then((g) => add(g.id), (e) => toast(tError(String(e))));
          },
        },
      ],
    },
  });
}

export function deleteGroup(index: number) {
  const g = get().groups[index];
  if (!g) return;
  const drop = () => update((s) => ({ groups: s.groups.filter((x) => x !== g) }));
  if (g.id) be.deleteGroup(g.id).then(drop, (e) => toast(tError(String(e))));
  else drop();
}

// ---- Details and annotations ----

/** What only the demo project does so far, and when a real project gets it. Annotations and the map
 *  are not offered in a real project until they are kept (E3) or have coordinates (E5). */
export const later = (stage: string) => (get().demo ? undefined : stage);

export const openPerson = (id: string) => update({ inspect: { type: "person", id }, inspOpen: true, canvasInsp: true });
export const openPlace = (id: string) => update({ inspect: { type: "place", id }, inspOpen: true, canvasInsp: true });
export const annotate = (draft: NoteDraft) => update({ inspect: { type: "note", draft }, inspOpen: true, canvasInsp: true });
export function showAncestors(id: string) {
  update({ focus: id, view: "graph", viewer: null, inspect: { type: "person", id }, inspOpen: true });
}


// ---- The start person ----

let fallback: { rev: number; id: string | null } | null = null;
/** The person the project starts from: the one the user named, else the centre of the tree (`chosen` says which).
 *  A named person a later import no longer has counts as not named. */
export function startPerson(): { id: string; chosen: boolean } | null {
  const { start } = get();
  if (start && data().PI[start]) return { id: start, chosen: true };
  if (fallback?.rev !== dataRev()) fallback = { rev: dataRev(), id: defaultStart(data()) };
  return fallback.id ? { id: fallback.id, chosen: false } : null;
}

/** Names the start person and keeps it with the project; `null` goes back to the centre of the tree. */
export function setStart(id: string | null) {
  const before = get().start;
  update({ start: id });
  if (id) toast(t("{name} is the home person", { name: nm(data().PI[id]) }));
  be.setProjectValue("start", id).catch((e) => {
    update({ start: before });
    toast(tError(String(e)));
  });
}

// ---- Gestures (P3) ----

function menu(e: MouseEvent, items: CtxItem[]) {
  e.preventDefault();
  e.stopPropagation();
  update({ ctx: { x: e.clientX, y: e.clientY, items }, menu: null });
}

/** What makes a bar, a row or a figure an entry: put it on the element with `{...filter("region", r)}`. */
export function filter<K extends SelKey>(k: K, v: NonNullable<Sel[K]>) {
  const label = chip(k, v).filter(Boolean).join(" ");
  return {
    onClick: (e: MouseEvent) => {
      e.stopPropagation();
      addFilter(k, v, e.shiftKey ? "people" : undefined);
    },
    onContextMenu: (e: MouseEvent) =>
      menu(e, [
        { head: label },
        { label: t("Narrow down"), hint: t("Click"), run: () => addFilter(k, v) },
        { label: t("Narrow down and show the people"), hint: t("Shift+click"), run: () => addFilter(k, v, "people") },
        { label: t("Narrow down and show on the map"), run: () => addFilter(k, v, "map") },
        { label: t("Everyone but these"), run: () => excludeFilter(k, v) },
        { label: t("Compare with the filtered people"), run: () => update({ cmpB: { [k]: v }, view: "compare" }) },
        { hr: true },
        { label: t("Annotate …"), plan: later("E3"), run: () => annotate({ kind: "Figure", label }) },
      ]),
  };
}

/** The names of the views, as the side bar shows them. */
export const VIEW_NAME: Record<View, string> = { dash: "Overview", trend: "Over time", people: "People", media: "Media", stats: "Statistics", map: "Map & time", compare: "Compare", graph: "Graph", tree: "Tree", review: "Review", consolidate: "Consolidate", notes: "Annotations" };

/** What makes an element of the overview a jump: a click narrows the selection and opens the view
 *  the element belongs to, Back returns in one step. Several conditions narrow together. */
/** A tooltip in one pattern everywhere: what it is (what · when · how many) first, the hint what a
 *  click does on a line of its own and once. */
export function tip(what: string, hint?: string): string {
  return hint ? (what ? `${what}\n${hint}` : hint) : what;
}

/** An element's own description with the click hint of a jump or leap. The title of a jump starts
 *  with the condition (the same "what" in the words of the chips); an element that says what it is
 *  itself keeps only the hint, so nothing is said twice. */
export function tipWith(own: string, title?: string): string {
  return tip(own, title?.split("\n").pop());
}

export function jump(view: View, cond: Sel) {
  const label = chips(cond).map(chipText).join(" · ");
  const narrow = (to?: View) => setSel({ ...get().sel, ...cond }, to);
  return {
    title: tip(label, t("Click for more details in {view}", { view: t(VIEW_NAME[view]) })),
    onClick: (e: MouseEvent) => {
      e.stopPropagation();
      narrow(e.shiftKey ? "people" : view);
    },
    onContextMenu: (e: MouseEvent) =>
      menu(e, [
        { head: label },
        { label: t("Narrow down and open {view}", { view: t(VIEW_NAME[view]) }), hint: t("Click"), run: () => narrow(view) },
        { label: t("Narrow down and show the people"), hint: t("Shift+click"), run: () => narrow("people") },
        { label: t("Only narrow down"), run: () => narrow() },
        { label: t("Narrow down and show on the map"), run: () => narrow("map") },
        { label: t("Compare with the filtered people"), run: () => update({ cmpB: cond, view: "compare" }) },
        { hr: true },
        { label: t("Annotate …"), plan: later("E3"), run: () => annotate({ kind: "Figure", label }) },
      ]),
  };
}

/** A person's name anywhere: click shows the details, the right button offers where to go from here. */
export function person(id: string) {
  return {
    onClick: (e: MouseEvent) => {
      e.stopPropagation();
      openPerson(id);
    },
    onContextMenu: (e: MouseEvent) => {
      const p = data().PI[id];
      menu(e, [
        { head: nm(p) },
        { label: t("Details"), run: () => openPerson(id) },
        { label: t("Ancestors as a graph"), run: () => showAncestors(id) },
        { hr: true },
        { label: t("Narrow down: ancestors"), run: () => addFilter("anc", id) },
        { label: t("Narrow down: descendants"), run: () => addFilter("branch", id) },
        { hr: true },
        get().start === id ? { label: t("No longer home person"), run: () => setStart(null) } : { label: t("As home person"), run: () => setStart(id) },
        { hr: true },
        { label: t("Annotate …"), plan: later("E3"), run: () => annotate({ kind: "Person", label: nm(p), ref: id }) },
      ]);
    },
  };
}

export { menu as contextMenu };

// ---- Figures ----

export const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
export const pct = (x: number | null) => (x == null ? "–" : `${Math.round(x * 100)} %`);
export const one = (x: number | null) => (x == null ? "–" : x.toLocaleString(LOCALE, { maximumFractionDigits: 1, minimumFractionDigits: 1 }));

/** How often each key occurs, most frequent first. A key function may give several keys (regions, tags). */
export function tally<T>(items: T[], key: (x: T) => string | string[] | Iterable<string>): [string, number][] {
  const m: Record<string, number> = {};
  items.forEach((x) => {
    const k = key(x);
    (typeof k === "string" ? [k] : [...k]).forEach((v) => {
      if (v) m[v] = (m[v] ?? 0) + 1;
    });
  });
  return Object.entries(m).sort((a, b) => b[1] - a[1]);
}

export interface Metrics {
  n: number;
  fam: number;
  life: number | null;
  infant: number | null;
  marrM: number | null;
  marrF: number | null;
  kids: number | null;
  moved: number | null;
  emig: number | null;
  names: string;
  occ: string;
}

/** A partner's age at the marriage, where it can be true (`src/age.ts`). */
const marriedAt = (f: Family, id: string | null) => marriageAge(id != null ? data().PI[id] : undefined, f.y);
const known = <T,>(x: T | null): x is T => x != null;

export function metrics(ps: Person[]): Metrics {
  const { F } = data();
  const set = new Set(ps.map((p) => p.id));
  const fs = F.filter((f) => has(set, f.h) || has(set, f.w));
  const ages = ps.map(age).filter(known);
  // Whose end is known: died at a known age, or alive
  const fates = ps.filter((p) => p.by != null && p.bq !== "none" && (age(p) != null || p.living));
  return {
    n: ps.length,
    fam: fs.length,
    // Life span only of those who reached five: child mortality is a figure of its own (P6)
    life: avg(ages.filter((a) => a >= 5)),
    infant: fates.length ? fates.filter((p) => (age(p) ?? 5) < 5).length / fates.length : null,
    marrM: avg(fs.filter((f) => has(set, f.h)).map((f) => marriedAt(f, f.h)).filter(known)),
    marrF: avg(fs.filter((f) => has(set, f.w)).map((f) => marriedAt(f, f.w)).filter(known)),
    kids: avg(fs.map((f) => f.ch.length)),
    moved: ps.length ? ps.filter((p) => p.places.size > 1).length / ps.length : null,
    emig: ps.length ? ps.filter((p) => p.emig).length / ps.length : null,
    names: tally(ps, (p) => p.given).slice(0, 3).map((x) => x[0]).join(", "),
    occ: tally(ps, (p) => p.occ).slice(0, 3).map((x) => x[0]).join(", "),
  };
}

/** People by year of birth in steps of `step` years; steps with fewer than four people say too little. */
export function byBucket(ps: Person[], step: number, fn: (group: Person[]) => number | null) {
  const m: Record<number, Person[]> = {};
  ps.forEach((p) => {
    if (p.bq === "none" || p.by == null) return;
    const b = Math.floor(p.by / step) * step;
    (m[b] ??= []).push(p);
  });
  return Object.keys(m).map(Number).sort((a, b) => a - b).filter((b) => m[b].length >= 4).map((b) => ({ b, v: fn(m[b]), n: m[b].length }));
}

export const lifeSpan = (group: Person[]) => avg(group.map(age).filter(known).filter((a) => a >= 5));

export const fmtN = fmt;

/** Menu entries that open a spot at a map service in the browser (`[lon, lat]`). Where a place
 *  really lies and what is around it, the own map cannot say. */
export function mapServiceItems(at: [number, number]) {
  const open = (service: MapService) => () => void openMap(service, at[1], at[0]).catch((e) => toast(String(e)));
  return [
    { label: t("Open in OpenStreetMap"), run: open("osm") },
    { label: t("Open in Google Maps"), run: open("google") },
  ];
}
