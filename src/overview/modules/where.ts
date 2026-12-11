// Where: the places with the most events, the migrations between regions, and the regions one after
// the other. Circles and arcs need coordinates; without them the places stand as bars.

import type { Data } from "../../data";
import { regionPath } from "../../demo/select";
import type { Build, Part, Sentence, Target } from "../model";
import { counted, MIN_MOVE, year } from "../model";
import { regionSequence, type Epoch } from "../regions";

export interface WherePic {
  /** Places with their events, most first. */
  places: { id: string; n: number }[];
  /** Moves between places with coordinates, by number of people. */
  arcs: { from: string; to: string; n: number }[];
  epochs: Epoch[];
  /** Places have coordinates: a map can be drawn. */
  coords: boolean;
}

/** People per migration from one region to another, each person once. */
export function migrations(d: Data, people: { id: string }[]): { from: string; to: string; ids: string[] }[] {
  const by: Record<string, string[]> = {};
  people.forEach((p) => {
    const path = regionPath(d.PI[p.id]);
    new Set(path.slice(1).map((r, i) => `${path[i]}\t${r}`)).forEach((k) => (by[k] ??= []).push(p.id));
  });
  return Object.entries(by).map(([k, ids]) => ({ from: k.split("\t")[0], to: k.split("\t")[1], ids })).sort((a, b) => b.ids.length - a.ids.length);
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
  basis.push({ key: "A migration: stations on record in one region and later in another, for at least {n} people. The band shows the most frequent region of each generation ({g} years)." , values: { n: MIN_MOVE, g: 30 } });
  if (!c.coords) basis.push({ key: "The map follows once places have coordinates (E5)." });

  const top = places[0];
  if (!top) return { id: "where", head: { key: "The file names no places" }, say: [], basis, pic };
  const place: Part = { v: d.PLACES[top.id]?.name ?? "?", to: { view, sel: { place: top.id } } };
  const move = migrations(d, s.people)[0];
  if (!move || move.ids.length < MIN_MOVE) {
    const head: Sentence = { key: "Most frequent place: {place}", values: { place } };
    return { id: "where", head, say: [{ key: "{events} name it.", values: { events: counted(top.n, "event") } }], basis, pic };
  }

  const to: Target = { view, sel: { move: [move.from, move.to] } };
  // When they went: the first station on record in the new region
  const years = move.ids.flatMap((id) => {
    const p = d.PI[id];
    let seen = false;
    for (const e of p.ev) {
      const r = e.pl && e.y != null ? d.PLACES[e.pl]?.region : undefined;
      if (r === move.from) seen = true;
      else if (seen && r === move.to) return [e.y!];
    }
    return [];
  });
  const say: Sentence[] = [];
  if (years.length) say.push({ key: "{people} between {a} and {b}.", values: { people: counted(move.ids.length, "person", "people", to), a: year(Math.min(...years)), b: year(Math.max(...years)) } });
  say.push({ key: "Most frequent place: {place} ({events}).", values: { place, events: counted(top.n, "event") } });
  const head: Sentence = { key: "Largest migration: {from} → {to}", values: { from: { v: move.from, to }, to: { v: move.to, to } } };
  return { id: "where", head, say, basis, pic };
};
