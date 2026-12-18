// Where: the places with the most events, the migrations between regions, and the regions one after
// the other. Circles and arcs need coordinates; without them the places stand as bars.

import { farFlows, flows, FAR_KM, type Flow } from "../../moves";
import { lines, MIN_LINE, telling, type Line } from "../../lines";
import { t } from "../../i18n";
import type { Build, Part, Sentence, Target } from "../model";
import { counted, MIN_MOVE, year } from "../model";

/** Far moves are rarer than those next door: from this many people they make a sentence. */
const MIN_FAR = 3;
import { regionSequence, type Epoch } from "../regions";

export type MoveKind = "abroad" | "in" | "far" | "near" | "line";
/** A move for the map: its names, the places of start and end, and its people. */
export interface PicMove {
  kind: MoveKind;
  from: string;
  to: string;
  n: number;
  a: string[];
  b: string[];
  people: string[];
  /** A line's way: its stretches, each where its events lie, in order. */
  way?: { label: string; at: [number, number] }[];
}

export interface WherePic {
  /** Places with their events, most first. */
  places: { id: string; n: number }[];
  /** Moves between places with coordinates, by number of people. */
  arcs: { from: string; to: string; n: number }[];
  epochs: Epoch[];
  /** Places have coordinates: a map can be drawn. */
  coords: boolean;
  /** The moves the sentences name, the head's first, for the map to show one of them. */
  moves?: PicMove[];
}

/** Up to this many stretches a line's way stands in the sentence in full; a longer one by its first
 *  and last stretch, the full way in the tooltip of the line (finding 5: a sentence that names every
 *  station of a way of eight is no longer read). */
const WAY_IN_FULL = 3;

/** A line's way in words: its stretches, detours in brackets, emigrants at the end. Composed of
 *  translated pieces, as the number of stretches varies. */
function wayText(l: Line): string {
  const parts: string[] = [];
  let last: string | null = null;
  for (const w of l.way) {
    if (w.detour && parts.length) {
      parts[parts.length - 1] += ` (${t("detour to {x}", { x: w.region })})`;
      continue;
    }
    // Back from a detour: the same stretch goes on
    if (w.region === last) continue;
    parts.push(w.y0 != null ? `${w.region} (${t("from {y}", { y: w.y0 })})` : w.region);
    last = w.region;
  }
  let s = parts.join(" → ");
  if (l.abroad.length) s += `; ${l.abroad.map((a) => t("{n} to {state}", { n: a.n, state: a.to })).join(", ")}`;
  return s;
}

/** The way short: in full while it is short, else first and last stretch with the number between;
 *  emigrants as one number with the country most went to. */
export function wayShort(l: Line): string {
  // As wayText counts them: detours left out, the way back from one goes on in the same stretch
  const stretches: Line["way"] = [];
  for (const w of l.way) if (!w.detour && w.region !== stretches[stretches.length - 1]?.region) stretches.push(w);
  const named = (w: Line["way"][number]) => (w.y0 != null ? `${w.region} (${t("from {y}", { y: w.y0 })})` : w.region);
  let s =
    stretches.length <= WAY_IN_FULL
      ? wayText({ ...l, abroad: [] })
      : t("{first} → {n} more → {last}", { first: named(stretches[0]), n: stretches.length - 2, last: named(stretches[stretches.length - 1]) });
  if (l.abroad.length === 1) s += `; ${t("{n} to {state}", { n: l.abroad[0].n, state: l.abroad[0].to })}`;
  else if (l.abroad.length > 1) {
    const most = [...l.abroad].sort((a, b) => b.n - a.n)[0];
    s += `; ${t("{n} abroad, most to {state}", { n: l.abroad.reduce((n, a) => n + a.n, 0), state: most.to })}`;
  }
  return s;
}

export const where: Build<WherePic> = (d, s, c) => {
  // Without a map the people are where a place leads to
  const view = c.coords ? "map" : "people";
  const events: Record<string, number> = {};
  s.people.forEach((p) => p.ev.forEach((e) => e.pl && (events[e.pl] = (events[e.pl] ?? 0) + 1)));
  const places = Object.entries(events).map(([id, n]) => ({ id, n })).sort((a, b) => b.n - a.n);

  const arcsBy: Record<string, number> = {};
  if (c.coords) d.MOVES.forEach((m) => s.ids.has(m.p) && (arcsBy[`${m.from}\t${m.to}`] = (arcsBy[`${m.from}\t${m.to}`] ?? 0) + 1));
  const arcs = Object.entries(arcsBy).map(([k, n]) => ({ from: k.split("\t")[0], to: k.split("\t")[1], n })).sort((a, b) => b.n - a.n).slice(0, 14);
  const pic: WherePic = { places: places.slice(0, c.coords ? 60 : 8), arcs, epochs: regionSequence(s.people, d), coords: c.coords };

  const basis: Sentence[] = [{ key: "{events} with a place, at {places}.", values: { events: counted(places.reduce((n, x) => n + x.n, 0), "event"), places: counted(places.length, "place") } }];
  basis.push({ key: "A move: the centre of a life lies in another region than that of the parents (or, without parents, than the birthplace), at least {n} people. The centre is where the children were born, else where the person lived, died or was buried; a wedding elsewhere makes no move. Far: more than {km} km, told by province, from {f} people; abroad from one. The head names the most telling: most people times kilometres.", values: { n: MIN_MOVE, km: FAR_KM, f: MIN_FAR } });
  basis.push({ key: "The band shows the most frequent region of each generation ({g} years).", values: { g: 30 } });
  if (!c.coords) basis.push({ key: "Events per place. A map needs places with coordinates." });

  const top = places[0];
  if (!top) return { id: "where", head: { key: "The file names no places" }, say: [], basis, pic };
  const place: Part = { v: d.PLACES[top.id]?.name ?? "?", to: { place: top.id } };
  const say: Sentence[] = [];
  const span = (f: Flow) => {
    const ys = f.moves.map((m) => m.y).filter((y): y is number => y != null);
    return ys.length ? { a: year(Math.min(...ys)), b: year(Math.max(...ys)) } : null;
  };
  const people = (f: Flow, to: Target) => counted(f.moves.length, "person", "people", to);

  // Four kinds of moves, each with its most frequent: emigration (by country), coming in from
  // another country of today, far within a country (by province), next door (rooms or districts).
  // The head takes the most telling, measured as people times kilometres: a short hop of many is
  // less of a story than a few going 600 km
  const far = farFlows(d, s.people);
  const found: [MoveKind, Flow][] = [];
  const abroad = far.find((f) => f.kind === "abroad");
  const into = far.find((f) => f.kind === "in" && f.moves.length >= MIN_FAR);
  const within = far.find((f) => f.kind === "far" && f.moves.length >= MIN_FAR);
  const near = flows(d, s.people).find((f) => f.moves.length >= MIN_MOVE);
  if (abroad) found.push(["abroad", abroad]);
  if (into) found.push(["in", into]);
  if (within) found.push(["far", within]);
  if (near) found.push(["near", near]);
  const abroadAll = far.filter((f) => f.kind === "abroad").reduce((n, f) => n + f.moves.length, 0);

  // Abroad mostly lies beyond the map (no coordinates overseas): it counts as a thousand kilometres
  const tell = (k: MoveKind, f: Flow) => f.moves.length * (k === "abroad" ? Math.max(f.km ?? 0, 1000) : (f.km ?? 1));
  const toOf = (k: MoveKind, f: Flow): Target => ({ view, sel: { move: k === "near" ? [f.from, f.to] : k === "abroad" ? ["", f.to, "abroad"] : k === "in" ? [f.from, "", "in"] : [f.from, f.to, "far"] } });
  // A single emigrant is a sentence, not the head
  const ranked = found.filter(([k, f]) => k !== "abroad" || f.moves.length >= MIN_FAR).sort((a, b) => tell(b[0], b[1]) - tell(a[0], a[1]));
  const lead = ranked[0];

  // The lines whose way tells most (docs/raeume.md section 5): two sentences, a tab each
  const told = lines(d)
    .map((l) => ({ l, here: l.people.filter((id) => s.ids.has(id)).length }))
    .filter((x) => x.here >= MIN_LINE && telling(x.l) > 0)
    // Larger lines first among those that tell as much: a small branch going far is less of the story
    .sort((a, b) => telling(b.l) * Math.sqrt(b.here) - telling(a.l) * Math.sqrt(a.here))
    .slice(0, 2)
    .map((x) => x.l);
  const lineSay = (): Sentence[] => told.map((l) => ({ key: "Line {line}: {way}.", values: { line: { v: l.name, to: { view, sel: { line: l.id } }, tip: wayText(l) }, way: wayShort(l) } }));
  if (!lead) {
    const head: Sentence = { key: "Most frequent place: {place}", values: { place } };
    say.push({ key: "{events} name it.", values: { events: counted(top.n, "event") } }, ...lineSay());
    return { id: "where", head, say, basis, pic };
  }
  const [lk, lf] = lead;
  const lt = toOf(lk, lf);
  const head: Sentence =
    lk === "abroad"
      ? { key: "Emigration: {people} to {state}", values: { people: people(lf, lt), state: { v: lf.to, to: lt } } }
      : lk === "in"
        ? { key: "Came from today's {state}: {people}", values: { state: { v: lf.from, to: lt }, people: people(lf, lt) } }
        : lk === "far"
          ? { key: "Far move: {from} → {to}", values: { from: { v: lf.from, to: lt }, to: { v: lf.to, to: lt } } }
          : { key: "Most frequent move: {from} → {to}", values: { from: { v: lf.from, to: lt }, to: { v: lf.to, to: lt } } };
  const years = span(lf);
  if (years) {
    if (lk === "abroad") say.push({ key: "Between {a} and {b}; {all} abroad in all.", values: { ...years, all: counted(abroadAll, "person", "people") } });
    else if (lf.km != null && lk !== "near") say.push({ key: "{people} between {a} and {b}, about {km} km.", values: { people: people(lf, lt), ...years, km: Math.round(lf.km) } });
    else say.push({ key: "{people} between {a} and {b}.", values: { people: people(lf, lt), ...years } });
  }
  // The other kinds below, the most telling first
  for (const [k, f] of [...found].sort((a, b) => tell(b[0], b[1]) - tell(a[0], a[1]))) {
    if (k === lk) continue;
    const to = toOf(k, f);
    // One entry per sentence, on the number of people: places named beside it lead to the same
    // people, and a sentence where every word is a link is no longer read (finding 5)
    if (k === "near") say.push({ key: "Next door, most often: {from} → {to}, {people}.", values: { from: f.from, to: f.to, people: people(f, to) } });
    if (k === "far") say.push({ key: "Far: {from} → {to}, about {km} km, {people}.", values: { from: f.from, to: f.to, km: Math.round(f.km ?? 0), people: people(f, to) } });
    if (k === "in") say.push({ key: "From today's {state}: {people}.", values: { state: f.from, people: people(f, to) } });
    if (k === "abroad") say.push({ key: "Abroad: {people}, most to {state} ({n}).", values: { people: counted(abroadAll, "person", "people"), state: f.to, n: { v: f.moves.length, to } } });
  }
  say.push(...lineSay());
  // Every kind for the map to show, the head's first
  const moves: PicMove[] = [lead, ...found.filter((x) => x !== lead)].map(([k, f]) => ({
    kind: k,
    from: f.from,
    to: f.to,
    n: f.moves.length,
    a: f.moves.map((m) => m.a),
    b: f.moves.map((m) => m.b),
    people: f.moves.map((m) => m.p),
  }));
  for (const l of told)
    moves.push({
      kind: "line",
      from: l.name,
      to: "",
      n: l.people.length,
      a: [],
      b: [],
      people: l.people,
      way: l.way.filter((w) => w.at).map((w) => ({ label: `${w.region}${w.y0 != null ? ` ${w.y0}` : ""}`, at: w.at! })),
    });
  return { id: "where", head, say, basis, pic: { ...pic, moves } };
};
