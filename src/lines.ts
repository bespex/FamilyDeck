// Lines (docs/raeume.md section 5, D39): a family over the generations, one descent and one surname,
// and the way it went from room to room. Read by the overview ("Where"), the view "Over time" and the
// filter "line". Pure apart from the data handed in; kept per data set, as a level or a size of room
// makes a data set of its own.

import type { Data, Person } from "./data";
import { NO_REGION } from "./data";
import { km, lonLat } from "./map/project";
import { farMove } from "./moves";

/** A line needs this many people to be one of the project's lines. */
export const MIN_LINE = 10;
/** A stay of at most this many generations somewhere else, with a return, is a detour. */
const DETOUR = 2;
/** A second room with at least this share of a generation's events: the line spread. */
const SPREAD = 1 / 3;

/** A stretch of a line's way: one region over one or more generations. */
export interface Stretch {
  region: string;
  /** Generations of the line, counted from 1 at its earliest ancestor. */
  g0: number;
  g1: number;
  /** The years of those generations: from the start of the middle half of the births of the first
   *  to the end of that of the last. */
  y0: number | null;
  y1: number | null;
  /** The middle of the events there, for the distance to the next stretch and the map. */
  at: [number, number] | null;
  /** A stay with a return to the region before: told as a detour, not as two moves. */
  detour?: boolean;
}

export interface Line {
  /** The earliest ancestor of the line: its key. */
  id: string;
  surname: string;
  /** The surname, with the first region where another line has the same one. */
  name: string;
  people: string[];
  generations: number;
  way: Stretch[];
  /** Generations that lived in two rooms or more, each with a third of the events. */
  spread: number[];
  /** Members whose life ended in another country than the one it began in, at home. */
  abroad: { to: string; n: number; y0: number | null; y1: number | null }[];
  /** Kilometres of the moves of the line, detours left out: how far it went. */
  km: number;
}

const key = (s: string) => s.trim().toLowerCase();

/** Which line every person belongs to (the id of its earliest ancestor), and the depth in it. */
function descent(d: Data): { root: Map<string, string>; depth: Map<string, number> } {
  // A child belongs to the line of the parent whose surname it carries, the father first
  const up = new Map<string, string>();
  d.P.forEach((p) => {
    if (!p.famc || !p.sur) return;
    const f = d.FI[p.famc];
    if (!f) return;
    const pick = [f.h, f.w].find((id) => id && d.PI[id] && key(d.PI[id].sur) === key(p.sur));
    if (pick) up.set(p.id, pick);
  });
  const root = new Map<string, string>(), depth = new Map<string, number>();
  const walk = (id: string): [string, number] => {
    const known = root.get(id);
    if (known != null) return [known, depth.get(id)!];
    // Iterative climb: real trees reach thirty generations
    const chain: string[] = [];
    let at = id;
    const seen = new Set<string>();
    while (up.has(at) && !root.has(at) && !seen.has(at)) {
      seen.add(at);
      chain.push(at);
      at = up.get(at)!;
    }
    const [r, d0] = root.has(at) ? [root.get(at)!, depth.get(at)!] : [at, 1];
    if (!root.has(at)) (root.set(at, r), depth.set(at, d0));
    chain.reverse().forEach((c, i) => (root.set(c, r), depth.set(c, d0 + i + 1)));
    return [r, depth.get(id)!];
  };
  d.P.forEach((p) => walk(p.id));
  return { root, depth };
}

/** The middle half of some years: the generation's time without its stragglers. */
function middle(ys: number[]): [number, number] | null {
  if (!ys.length) return null;
  const s = [...ys].sort((a, b) => a - b);
  return [s[Math.floor((s.length - 1) * 0.25)], s[Math.ceil((s.length - 1) * 0.75)]];
}

const cache = new WeakMap<Data, { lines: Line[]; of: Map<string, string> }>();

/** The lines of the project with at least MIN_LINE people, most people first. */
export function lines(d: Data): Line[] {
  return built(d).lines;
}
/** The line a person belongs to, if it is one of the project's lines. */
export function lineOf(d: Data, id: string): string | undefined {
  return built(d).of.get(id);
}

function built(d: Data) {
  const had = cache.get(d);
  if (had) return had;
  const { root, depth } = descent(d);
  const groups = new Map<string, Person[]>();
  d.P.forEach((p) => {
    const r = root.get(p.id)!;
    const g = groups.get(r);
    if (g) g.push(p);
    else groups.set(r, [p]);
  });
  const out: Line[] = [];
  for (const [id, people] of groups) {
    if (people.length < MIN_LINE) continue;
    out.push(line(d, id, people, depth));
  }
  // Two lines of one name are told apart by where each began
  const bySur = new Map<string, number>();
  out.forEach((l) => bySur.set(key(l.surname), (bySur.get(key(l.surname)) ?? 0) + 1));
  out.forEach((l) => {
    const first = l.way[0]?.region;
    l.name = (bySur.get(key(l.surname)) ?? 0) > 1 && first ? `${l.surname} (${first})` : l.surname;
  });
  out.sort((a, b) => b.people.length - a.people.length);
  const of = new Map<string, string>();
  out.forEach((l) => l.people.forEach((p) => of.set(p, l.id)));
  const res = { lines: out, of };
  cache.set(d, res);
  return res;
}

function line(d: Data, id: string, people: Person[], depth: Map<string, number>): Line {
  const gens = Math.max(...people.map((p) => depth.get(p.id) ?? 1));
  // The events that tell where a generation lived: births of all, deaths of the men and of the women
  // who did not marry (a married woman's later life counts for her husband's line, not here)
  const at: { region: string; c: [number, number] | null }[][] = Array.from({ length: gens + 1 }, () => []);
  const births: number[][] = Array.from({ length: gens + 1 }, () => []);
  for (const p of people) {
    const g = depth.get(p.id) ?? 1;
    if (p.by != null && p.bq !== "none") births[g].push(p.by);
    const own = p.ev.filter((e) => e.pl && (e.t === "BIRT" || e.t === "baptism" || ((e.t === "DEAT" || e.t === "burial") && (p.sex !== "F" || !p.fams.length))));
    for (const e of own) {
      const region = d.PLACES[e.pl!]?.region;
      if (region && region !== NO_REGION) at[g].push({ region, c: lonLat(d.PLACES, e.pl) });
    }
  }
  // The room of each generation, and whether it lived in more than one
  const rooms: (string | null)[] = [];
  const spread: number[] = [];
  for (let g = 1; g <= gens; g++) {
    const n: Record<string, number> = {};
    at[g].forEach((x) => (n[x.region] = (n[x.region] ?? 0) + 1));
    const ranked = Object.entries(n).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    rooms[g] = ranked[0]?.[0] ?? null;
    if (ranked.length > 1 && ranked[1][1] >= SPREAD * at[g].length && at[g].length >= 3) spread.push(g);
  }
  // Generations without a place say nothing: they belong to the stretch around them
  const way: Stretch[] = [];
  for (let g = 1; g <= gens; g++) {
    const r = rooms[g];
    if (!r) continue;
    const last = way[way.length - 1];
    if (last && last.region === r) last.g1 = g;
    else way.push({ region: r, g0: g, g1: g, y0: null, y1: null, at: null });
  }
  for (const s of way) {
    const ys = births.slice(s.g0, s.g1 + 1).flat();
    const span = middle(ys);
    [s.y0, s.y1] = span ?? [null, null];
    const cs = at.slice(s.g0, s.g1 + 1).flat().filter((x) => x.region === s.region && x.c).map((x) => x.c!);
    s.at = cs.length ? [cs.reduce((a, c) => a + c[0], 0) / cs.length, cs.reduce((a, c) => a + c[1], 0) / cs.length] : null;
  }
  // A short stay with a return: a detour
  for (let i = 1; i < way.length - 1; i++) {
    if (way[i - 1].region === way[i + 1].region && way[i].g1 - way[i].g0 + 1 <= DETOUR) way[i].detour = true;
  }
  let dist = 0;
  const firm = way.filter((s) => !s.detour);
  for (let i = 1; i < firm.length; i++) if (firm[i].region !== firm[i - 1].region && firm[i].at && firm[i - 1].at) dist += km(firm[i - 1].at!, firm[i].at!);

  // Emigrants of the line, by the country they went to
  const ab: Record<string, { n: number; ys: number[] }> = {};
  for (const p of people) {
    const f = farMove(p, d);
    if (f?.kind !== "abroad") continue;
    const x = (ab[f.to] ??= { n: 0, ys: [] });
    x.n++;
    if (f.y != null) x.ys.push(f.y);
  }
  const abroad = Object.entries(ab).map(([to, x]) => ({ to, n: x.n, y0: x.ys.length ? Math.min(...x.ys) : null, y1: x.ys.length ? Math.max(...x.ys) : null })).sort((a, b) => b.n - a.n);
  const root = d.PI[id];
  return { id, surname: root?.sur || "?", name: root?.sur || "?", people: people.map((p) => p.id), generations: gens, way, spread, abroad, km: dist };
}

/** How much a line's way tells: each move from room to room (detours left out), the kilometres it
 *  went, and its emigrants, up to three. Measured on real files: emigrants weighed by a thousand
 *  kilometres each crowded out every line that moved within its own country. Lines that never left
 *  their room tell nothing. */
export const telling = (l: Line) => {
  const firm = l.way.filter((s) => !s.detour);
  const moves = firm.filter((s, i) => i > 0 && s.region !== firm[i - 1].region).length;
  const emigrants = Math.min(3, l.abroad.reduce((n, a) => n + a.n, 0));
  return moves * 100 + l.km + emigrants * 200;
};
