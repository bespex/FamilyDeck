// Moves (docs/orte.md section 5): who changed the centre of their life from one region to another.
// Read by the overview (module "where") and by the filter "move", so a click finds the people a
// sentence counted.
import type { Data, Person, Place } from "./data";
import { NO_REGION, stations } from "./data";
import { wayOf } from "./centre";
import { km, lonLat } from "./map/project";
import { get } from "./store";
import type { RoomFine } from "./backend";

/** The radius of a room by its size, as the core groups them (places/rooms.rs). */
export const ROOM_KM: Record<RoomFine, number> = { tight: 6, mid: 10, wide: 18 };

/** From here on a move is far: it is told by province (or country), not by the room it went to. */
export const FAR_KM = 50;

/** What the moves read of a project: people, families and places. */
type Kin = Pick<Data, "PI" | "FI" | "PLACES">;

/** Where a generation started and where it arrived (src/centre.ts, D44): from the centre of the
 *  parents' life, or the person's own birth, to the centre of the person's own life. A wedding
 *  elsewhere makes no move. */
interface Journey {
  start: { pl: string; y: number | null };
  end: { pl: string; y: number | null };
  km: number | null;
}
// Kept per data set (by its index of people): the module "where", the view "Over time" and the
// filter "move" ask for the same journeys several times each (finding 13). A journey reads only
// people, families and the places' coordinates, which stay with the data set. A person whose events
// were replaced (only tests do that) is worked out again
const journeys = new WeakMap<object, Map<string, { ev: Person["ev"]; j: Journey | null }>>();
function journey(p: Person, d: Kin): Journey | null {
  let known = journeys.get(d.PI);
  if (!known) journeys.set(d.PI, (known = new Map()));
  const had = known.get(p.id);
  if (had && had.ev === p.ev) return had.j;
  const w = wayOf(p, d.PI, d.FI, d.PLACES);
  const [ca, cb] = w ? [lonLat(d.PLACES, w.from.pl), lonLat(d.PLACES, w.to.pl)] : [null, null];
  const j = w ? { start: w.from, end: { pl: w.to.pl, y: w.to.y }, km: ca && cb ? km(ca, cb) : null } : null;
  known.set(p.id, { ev: p.ev, j });
  return j;
}

/** A person who lived in another region than the parents did (or, without parents, than the one
 *  of the person's birth). A wedding in the next parish with a return home is no move. */
export interface Relocation {
  p: string;
  from: string;
  to: string;
  /** The places of the start and the end. */
  a: string;
  b: string;
  /** Kilometres from the place of the start to that of the end, where both lie on the map. */
  km: number | null;
  /** The year of the first station in the new region. */
  y: number | null;
  /** The countries of start and end, where the places name them. */
  states: [string | undefined, string | undefined];
}

export function relocation(p: Person, d: Kin): Relocation | null {
  const { PLACES } = d;
  const j = journey(p, d);
  if (!j) return null;
  const [a, b] = [PLACES[j.start.pl], PLACES[j.end.pl]];
  const [from, to] = [a?.region, b?.region];
  if (!from || !to || from === NO_REGION || to === NO_REGION || from === to) return null;
  // Rooms have borders too: two places nearer than the radius of a room, each in its own, are next
  // door, not a move (docs/raeume.md section 6)
  const s = get();
  if (s.regionLevel === "room" && j.km != null && j.km < ROOM_KM[s.roomFine]) return null;
  // The first station in the new region; the start's year is the parents' at times, so any later
  const arrived = stations(p, PLACES).find((e) => e.y != null && e.y >= (j.start.y ?? -Infinity) && PLACES[e.pl!]?.region === to);
  return { p: p.id, from, to, a: j.start.pl, b: j.end.pl, km: j.km, y: arrived?.y ?? j.end.y ?? null, states: [a.levels?.state, b.levels?.state] };
}

/** The country a place lies in today: where a gazetteer found it, else the state its text names if
 *  that still exists (the core decides, `levels.country`). A former state (Oldenburg) is none. */
export const countryOf = (pl: Place | undefined) => pl?.levels?.country;

/** The country most events of the project lie in. Abroad is any other. Kept per data set. */
const homes = new WeakMap<Data, string | undefined>();
export function homeState(d: Data): string | undefined {
  if (homes.has(d)) return homes.get(d);
  const n: Record<string, number> = {};
  d.P.forEach((p) => p.ev.forEach((e) => {
    const st = e.pl ? countryOf(d.PLACES[e.pl]) : undefined;
    if (st) n[st] = (n[st] ?? 0) + 1;
  }));
  const home = Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0];
  homes.set(d, home);
  return home;
}

/** Far moves, each told by what makes it a story (docs/raeume.md section 6):
 *  - `abroad`: born in the home country, the life ends in another (emigration); needs no
 *    coordinates, as the shipped places hold none overseas;
 *  - `in`: born in another country of today, ending at home (Silesia, today Poland, to Friesland);
 *  - `far`: more than FAR_KM within a country, by province.
 *  Rooms and districts are too fine for them: each far move would be a pair of its own (measured on
 *  real files: one or two people per pair). */
export type FarKind = "abroad" | "in" | "far";
export function farMove(p: Person, d: Data): (Relocation & { kind: FarKind }) | null {
  const { PLACES } = d;
  const j = journey(p, d);
  if (!j) return null;
  const [a, b] = [PLACES[j.start.pl], PLACES[j.end.pl]];
  const [sa, sb] = [countryOf(a), countryOf(b)];
  const home = homeState(d);
  const base = { p: p.id, a: j.start.pl, b: j.end.pl, km: j.km, y: j.end.y ?? null, states: [sa, sb] as [string | undefined, string | undefined] };
  if (sa && sb && sa === home && sb !== home) return { ...base, from: sa, to: sb, kind: "abroad" };
  if (sa && sb && sa !== home && sb === home) return { ...base, from: sa, to: b?.levels?.land ?? sb, kind: "in" };
  if (j.km == null || j.km < FAR_KM) return null;
  const [from, to] = [a?.levels?.land ?? sa, b?.levels?.land ?? sb];
  if (!from || !to || from === to) return null;
  return { ...base, from, to, kind: "far" };
}

/** The moves of a selection by pair of regions, most people first; distance as the median. */
export interface Flow {
  from: string;
  to: string;
  moves: Relocation[];
  km: number | null;
}
export function flows(d: Data, people: Person[]): Flow[] {
  const by: Record<string, Relocation[]> = {};
  people.forEach((p) => {
    const r = relocation(p, d);
    if (r) (by[`${r.from}\t${r.to}`] ??= []).push(r);
  });
  return Object.values(by).map((moves) => {
    const ks = moves.map((m) => m.km).filter((x): x is number => x != null).sort((a, b) => a - b);
    return { from: moves[0].from, to: moves[0].to, moves, km: ks.length ? ks[Math.floor(ks.length / 2)] : null };
  }).sort((a, b) => b.moves.length - a.moves.length);
}


/** Far moves of a selection by province (or country) of start and end, most people first. */
/** Far moves of a selection grouped by what tells them: abroad by the country they went to, in by
 *  the country they came from, far by the provinces of start and end; most people first. */
export function farFlows(d: Data, people: Person[]): (Flow & { kind: FarKind })[] {
  const by: Record<string, (Relocation & { kind: FarKind })[]> = {};
  people.forEach((p) => {
    const r = farMove(p, d);
    if (r) (by[r.kind === "abroad" ? `a\t${r.to}` : r.kind === "in" ? `i\t${r.from}` : `f\t${r.from}\t${r.to}`] ??= []).push(r);
  });
  return Object.values(by).map((moves) => {
    const ks = moves.map((m) => m.km).filter((x): x is number => x != null).sort((a, b) => a - b);
    return { from: moves[0].from, to: moves[0].to, moves, km: ks.length ? ks[Math.floor(ks.length / 2)] : null, kind: moves[0].kind };
  }).sort((a, b) => b.moves.length - a.moves.length || (b.km ?? 0) - (a.km ?? 0));
}
