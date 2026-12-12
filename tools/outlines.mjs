// Makes src/map/world.json: the outlines the map draws under the places, so that it needs no tiles
// and nothing leaves the computer. From Natural Earth 1:10m (public domain, naturalearthdata.com):
// countries (coast and today's borders), lakes and rivers, with the finer rivers and lakes Natural
// Earth adds for Europe and North America. Run when the outlines should change:
//   node tools/outlines.mjs
// Coordinates are two-hundredths of a degree (about half a kilometre, what the source holds), each
// ring as differences to the
// point before: a third of the size of plain numbers.
import { writeFileSync } from "node:fs";

const BASE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/";
const load = async (name) => {
  const res = await fetch(BASE + name);
  if (!res.ok) throw new Error(`${name}: ${res.status}`);
  return (await res.json()).features;
};

const K = 200;
/** A line of points as differences, in steps of 1/K degree; points that fall together are dropped. */
function pack(line) {
  const out = [];
  let px = 0, py = 0, first = true;
  for (const [lon, lat] of line) {
    const x = Math.round(lon * K), y = Math.round(lat * K);
    if (!first && x === px && y === py) continue;
    out.push(x - px, y - py);
    (px = x), (py = y), (first = false);
  }
  return out;
}
const rings = (g) => (g?.type === "Polygon" ? g.coordinates : g?.type === "MultiPolygon" ? g.coordinates.flat() : []);
const lines = (g) => (g?.type === "LineString" ? [g.coordinates] : g?.type === "MultiLineString" ? g.coordinates : []);
// A ring of three points is no area any more
const kept = (packed, min) => packed.filter((r) => r.length >= min * 2);

const countries = await load("ne_10m_admin_0_countries.geojson");
const lakes = [...(await load("ne_10m_lakes.geojson")), ...(await load("ne_10m_lakes_europe.geojson")), ...(await load("ne_10m_lakes_north_america.geojson"))];
const main = await load("ne_10m_rivers_lake_centerlines.geojson");
const fine = [...(await load("ne_10m_rivers_europe.geojson")), ...(await load("ne_10m_rivers_north_america.geojson"))];
// The great rivers show from far out, the others only once the map is near enough for them to help
const great = (f) => (f.properties.scalerank ?? 99) <= 6;
const world = {
  source: "Natural Earth 1:10m, public domain",
  k: K,
  land: kept(countries.filter((f) => f.properties.NAME !== "Antarctica").flatMap((f) => rings(f.geometry)).map(pack), 4),
  lakes: kept(lakes.flatMap((f) => rings(f.geometry)).map(pack), 4),
  rivers: kept(main.filter(great).flatMap((f) => lines(f.geometry)).map(pack), 2),
  streams: kept([...main.filter((f) => !great(f)), ...fine].flatMap((f) => lines(f.geometry)).map(pack), 2),
};
const text = JSON.stringify(world);
writeFileSync(new URL("../src/map/world.json", import.meta.url), text);
console.log(`land ${world.land.length} rings, lakes ${world.lakes.length}, rivers ${world.rivers.length}, streams ${world.streams.length}, ${(text.length / 1024).toFixed(0)} KiB`);
