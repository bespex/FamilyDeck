// Moves gathered by area (docs/karte.md section 2): place by place, hundreds of ways of one or two
// people hide the stream they belong to ("Germany to America"). Gathered by room, province or country
// the stream is one way, as wide as the people who took it. Pure; read by the map and by the filter
// "who moved this way", so a click finds the people an arrow counted.
import type { Data, Place } from "../data";
import { countryOf, ROOM_KM } from "../moves";
import { get } from "../store";
import type { Arc } from "./model";
import { km, lonLat, wx, wy } from "./project";

export type Bundle = "place" | "room" | "province" | "country";
type Level = Exclude<Bundle, "place">;
const LEVELS: Level[] = ["room", "province", "country"];

/** An area a move starts or ends in. The key says its level, as an end may be known more roughly
 *  than asked ("USA" where provinces are asked). */
export interface Area {
  key: string;
  level: Level;
  name: string;
}

// The province of today, not the one the text names: "Hannover" and "Niedersachsen" are one ground.
// The demo's invented places know one region on every level.
const provinceOf = (pl: Place) => (pl.levels ? pl.levels.province : pl.region);

function areaAt(pl: Place | undefined, level: Level): Area | null {
  if (!pl) return null;
  if (level === "room") return pl.room && pl.levels?.room ? { key: `room:${pl.room}`, level, name: pl.levels.room } : null;
  const country = countryOf(pl);
  if (level === "country") return country ? { key: `country:${country}`, level, name: country } : null;
  const name = provinceOf(pl);
  // Two countries may have a province of one name (Limburg)
  return name ? { key: `province:${name}:${country ?? ""}`, level, name } : null;
}

/** The area of a place at a level, or the next wider one that is known. */
function areaOf(pl: Place | undefined, level: Level): Area | null {
  for (const l of LEVELS.slice(LEVELS.indexOf(level))) {
    const a = areaAt(pl, l);
    if (a) return a;
  }
  return null;
}

/** The two areas of a move; `inside`: it stays within one; `unknown`: the data do not say. Where one
 *  end is known more roughly and the other lies in it ("Germany" and a village in Lower Saxony), the
 *  move may be none: an arrow would claim one. */
export function endsOf(d: Data, from: string, to: string, by: Level): [Area, Area] | "inside" | "unknown" {
  const [p, q] = [d.PLACES[from], d.PLACES[to]];
  const a = areaOf(p, by), b = areaOf(q, by);
  if (!a || !b) return "unknown";
  // A room is a spot on the map: an end known only by its province or country would draw the arrow
  // to the middle of the family's events there, where no place is. Provinces and countries take it
  if (by === "room" && (a.level !== "room" || b.level !== "room")) return "unknown";
  // Two places with one area at the level asked stay within; one shared only at a wider level, as
  // nothing finer is known, says nothing
  if (a.key === b.key) return a.level === by ? "inside" : "unknown";
  if (a.level !== b.level) {
    const [rough, fine] = LEVELS.indexOf(a.level) > LEVELS.indexOf(b.level) ? [a, q] : [b, p];
    const there = areaAt(fine, rough.level);
    if (!there || there.key === rough.key) return "unknown";
  }
  // Rooms have borders too: next door is no move (docs/raeume.md section 6)
  if (by === "room") {
    const x = lonLat(d.PLACES, from), y = lonLat(d.PLACES, to);
    if (x && y && km(x, y) < ROOM_KM[get().roomFine]) return "inside";
  }
  return [a, b];
}

/** Which ways of gathering the open project knows: areas need places as curated, rooms their
 *  coordinates. */
export function bundlesOf(d: Data): Set<Bundle> {
  const out = new Set<Bundle>(["place"]);
  if (d.original) return out;
  for (const l of LEVELS) if (d.places.some((p) => areaAt(p, l))) out.add(l);
  return out;
}
/** The level the map gathers by: the one chosen, or by place where the project does not know it. */
export const bundleNow = (d: Data, chosen: Bundle): Bundle => (bundlesOf(d).has(chosen) ? chosen : "place");

/** Where areas are marked: a room at its main place, a province or country in the middle of the
 *  family's events there, or, where none of its places has coordinates, in its own middle. Over the
 *  whole project, so that an arrow stays where it is while the selection changes. */
const middles = new WeakMap<Data, Map<string, { x: number; y: number }>>();
function middlesOf(d: Data) {
  let out = middles.get(d);
  if (out) return out;
  const sum = new Map<string, [number, number, number]>(), n = new Map<string, number>();
  for (const p of d.P) for (const e of p.ev) if (e.pl) n.set(e.pl, (n.get(e.pl) ?? 0) + 1);
  for (const [id, w] of n) {
    const c = lonLat(d.PLACES, id);
    if (!c) continue;
    for (const l of LEVELS) {
      const a = areaAt(d.PLACES[id], l);
      if (!a) continue;
      const s = sum.get(a.key) ?? sum.set(a.key, [0, 0, 0]).get(a.key)!;
      (s[0] += wx(c[0]) * w), (s[1] += wy(c[1]) * w), (s[2] += w);
    }
  }
  out = new Map([...sum].map(([k, [x, y, w]]) => [k, { x: x / w, y: y / w }]));
  for (const key of out.keys()) {
    const main = key.startsWith("room:") ? lonLat(d.PLACES, key.slice(5)) : null;
    if (main) out.set(key, { x: wx(main[0]), y: wy(main[1]) });
  }
  middles.set(d, out);
  return out;
}
function middleOf(d: Data, a: Area) {
  const at = middlesOf(d).get(a.key);
  if (at) return at;
  const c = d.centres?.[`${a.level}:${a.name}`];
  return c ? { x: wx(c[1]), y: wy(c[0]) } : null;
}

/** An end of a drawn way. */
export interface End {
  id: string;
  name: string;
  x: number;
  y: number;
}
export interface Ways {
  ends: End[];
  arcs: Arc[];
  /** Per place its end, for the arrows of the place under the pointer. */
  endOf: (place: string) => number;
  /** People whose moves are not drawn: within one area, not known well enough, nowhere to draw. */
  inside: number;
  unknown: number;
  /** Moves not drawn, for the footer: the people above say why. */
  hidden: number;
}

export function bundled(d: Data, ids: Set<string>, by: Level, ask: { window: [number, number] | null; stations?: boolean }): Ways {
  const ends: End[] = [], at = new Map<string, number>(), arcs = new Map<string, Arc>(), who = new Map<string, Set<string>>();
  const inside = new Set<string>(), unknown = new Set<string>();
  let hidden = 0;
  const end = (a: Area): number => {
    const had = at.get(a.key);
    if (had != null) return had;
    const m = middleOf(d, a), i = m ? ends.push({ id: a.key, name: a.name, ...m }) - 1 : -1;
    at.set(a.key, i);
    return i;
  };
  for (const m of ask.stations ? d.TRIPS : d.MOVES) {
    if (!ids.has(m.p) || (ask.window && (m.y < ask.window[0] || m.y > ask.window[1]))) continue;
    const e = endsOf(d, m.from, m.to, by);
    if (e === "inside") inside.add(m.p), hidden++;
    else if (e === "unknown") unknown.add(m.p), hidden++;
    else {
      const a = end(e[0]), b = end(e[1]);
      if (a < 0 || b < 0) {
        unknown.add(m.p);
        hidden++;
        continue;
      }
      const key = `${a}>${b}`, arc = arcs.get(key);
      if (arc) arc.moves++;
      else arcs.set(key, { from: a, to: b, n: 0, moves: 1 });
      (who.get(key) ?? who.set(key, new Set()).get(key)!).add(m.p);
    }
  }
  for (const [key, arc] of arcs) arc.n = who.get(key)!.size;
  return {
    ends, arcs: [...arcs.values()], inside: inside.size, unknown: unknown.size, hidden,
    endOf: (place) => {
      const a = areaOf(d.PLACES[place], by);
      return (a && at.get(a.key)) ?? -1;
    },
  };
}

/** An area's name by its key, for the chip of a filter. */
export function areaName(d: Data, key: string): string {
  const [level, name] = key.split(":");
  return level === "room" ? (d.places.find((p) => p.room === name)?.levels?.room ?? "?") : (name ?? "?");
}
