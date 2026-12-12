// Makes src/map/world.json: the outlines the map draws under the places, so that it needs no tiles
// and nothing leaves the computer. From Natural Earth 1:50m (public domain, naturalearthdata.com):
// countries (coast and today's borders), lakes and rivers. Run when the outlines should change:
//   node tools/outlines.mjs
// Coordinates are hundredths of a degree, each ring as differences to the point before: a third of
// the size of plain numbers, and exact enough for a map of places.
import { writeFileSync } from "node:fs";

const BASE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/";
const load = async (name) => {
  const res = await fetch(BASE + name);
  if (!res.ok) throw new Error(`${name}: ${res.status}`);
  return (await res.json()).features;
};

/** A line of points as differences, in hundredths of a degree; points that fall together are dropped. */
function pack(line) {
  const out = [];
  let px = 0, py = 0, first = true;
  for (const [lon, lat] of line) {
    const x = Math.round(lon * 100), y = Math.round(lat * 100);
    if (!first && x === px && y === py) continue;
    out.push(x - px, y - py);
    (px = x), (py = y), (first = false);
  }
  return out;
}
const rings = (g) => (g.type === "Polygon" ? g.coordinates : g.type === "MultiPolygon" ? g.coordinates.flat() : []);
const lines = (g) => (g.type === "LineString" ? [g.coordinates] : g.type === "MultiLineString" ? g.coordinates : []);
// A ring of three points is no area any more
const kept = (packed, min) => packed.filter((r) => r.length >= min * 2);

const countries = await load("ne_50m_admin_0_countries.geojson");
const lakes = await load("ne_50m_lakes.geojson");
const rivers = await load("ne_50m_rivers_lake_centerlines.geojson");
const world = {
  source: "Natural Earth 1:50m, public domain",
  land: kept(countries.filter((f) => f.properties.NAME !== "Antarctica").flatMap((f) => rings(f.geometry)).map(pack), 4),
  lakes: kept(lakes.flatMap((f) => rings(f.geometry)).map(pack), 4),
  rivers: kept(rivers.flatMap((f) => lines(f.geometry)).map(pack), 2),
};
const text = JSON.stringify(world);
writeFileSync(new URL("../src/map/world.json", import.meta.url), text);
console.log(`land ${world.land.length} rings, lakes ${world.lakes.length}, rivers ${world.rivers.length}, ${(text.length / 1024).toFixed(0)} KiB`);
