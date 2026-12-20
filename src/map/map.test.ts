import { beforeEach, expect, test } from "vitest";
import { setData } from "../data";
import { count } from "../select";
import { update } from "../store";
import { grown } from "../testdata/families";
import { PLACE_FACTS, placeCtx, tonesOf } from "./facts";
import { arcLook, arcShown, arcStep, arcTop, frame, mapData, mapDecades } from "./model";
import { km, latOf, lonLat, lonOf, MapView, wx, wy } from "./project";

// The test family knows no coordinates: its places get invented ones, all but one, which stays off the map
const d = grown();
d.places.forEach((p, i) => i > 0 && Object.assign(p, { lon: 8 + (i % 7) * 0.4, lat: 52 + Math.floor(i / 7) * 0.3 }));
beforeEach(() => {
  setData(d);
  update({ sel: {}, hist: [] });
});

test("the projection goes there and back, north is up, and distances are those of the globe", () => {
  expect(lonOf(wx(13.4))).toBeCloseTo(13.4, 6);
  expect(latOf(wy(52.5))).toBeCloseTo(52.5, 6);
  expect(wy(60)).toBeLessThan(wy(50));
  // Berlin to Hamburg, as the crow flies
  expect(km([13.405, 52.52], [9.993, 53.551])).toBeGreaterThan(250);
  expect(km([13.405, 52.52], [9.993, 53.551])).toBeLessThan(260);
});

test("zooming keeps the point under the pointer where it is", () => {
  const v = new MapView();
  (v.w = 800), (v.h = 600);
  const x = v.worldX(200), y = v.worldY(150);
  v.zoomAt(200, 150, 3);
  expect(v.sx(x)).toBeCloseTo(200, 3);
  expect(v.sy(y)).toBeCloseTo(150, 3);
});

test("the map counts every event with a place once, on the map or off it", () => {
  const all = mapData(d, d.P, { kinds: null, window: null });
  const events = d.P.reduce((n, p) => n + p.ev.filter((e) => e.pl && e.t !== "OCCU").length, 0);
  expect(all.withPlace).toBe(events);
  expect(all.spots.reduce((n, s) => n + s.n, 0)).toBe(all.onMap);
  expect(all.onMap + all.off.reduce((n, o) => n + o.n, 0)).toBe(events);
  expect(all.kinds.reduce((n, k) => n + k[1], 0)).toBe(events);
  // A way counts its people, each once: never more than the moves on it
  expect(all.arcs.every((a) => a.n >= 1 && a.n <= a.moves)).toBe(true);
  // One kind of event, a window of years: fewer, and only those
  const births = mapData(d, d.P, { kinds: new Set(["BIRT"]), window: null });
  expect(births.withPlace).toBe(d.P.reduce((n, p) => n + p.ev.filter((e) => e.pl && e.t === "BIRT").length, 0));
  const [y0] = all.years!;
  const early = mapData(d, d.P, { kinds: null, window: [y0, y0 + 30] });
  expect(early.withPlace).toBeLessThan(all.withPlace);
  expect(early.years![1]).toBeLessThanOrEqual(y0 + 30);
  // Moves end at places the map shows
  for (const a of all.arcs) expect(a.from !== a.to && all.spots[a.from] && all.spots[a.to]).toBeTruthy();
});

test("coloured by a property, the events of a place are shared out among its values", () => {
  const cat = Uint8Array.from(d.P, (p) => (p.sex === "F" ? 1 : 0));
  const m = mapData(d, d.P, { kinds: null, window: null, cat, cats: 2 });
  for (const s of m.spots) expect(s.cats![0] + s.cats![1]).toBe(s.n);
});

test("the frame holds most of the events and leaves a far outlier aside", () => {
  const all = mapData(d, d.P, { kinds: null, window: null });
  const box = frame(all.spots)!;
  const inside = all.spots.filter((s) => s.x >= box[0] && s.x <= box[2] && s.y >= box[1] && s.y <= box[3]).reduce((n, s) => n + s.n, 0);
  expect(inside / all.onMap).toBeGreaterThanOrEqual(0.8);
  const far = [...all.spots, { ...all.spots[0], id: "far", x: 0.01, y: 0.9, n: 1 }];
  expect(frame(far)![0]).toBeGreaterThan(0.01);
});

test("a box and a circle on the map are conditions of the selection", () => {
  const all = mapData(d, d.P, { kinds: null, window: null });
  const big = [...all.spots].sort((a, b) => b.n - a.n)[0];
  const here = count({ place: big.id });
  expect(here).toBeGreaterThan(0);
  const box = count({ area: [big.lon - 0.01, big.lat - 0.01, big.lon + 0.01, big.lat + 0.01] });
  expect(box).toBeGreaterThanOrEqual(here);
  const near = count({ near: [big.id, 1] }), wide = count({ near: [big.id, 20000] });
  expect(near).toBeGreaterThanOrEqual(here);
  expect(wide).toBe(d.P.filter((p) => [...p.places].some((id) => lonLat(d.PLACES, id))).length);
  expect(count({ area: [-170, -80, -169, -79] })).toBe(0);
});

test("a move on the map is a condition: those who went from the one place to the other", () => {
  const all = mapData(d, d.P, { kinds: null, window: null });
  expect(all.arcs.length).toBeGreaterThan(0);
  const a = [...all.arcs].sort((x, y) => y.n - x.n)[0], from = all.spots[a.from].id, to = all.spots[a.to].id;
  const who = new Set(d.MOVES.filter((m) => m.from === from && m.to === to).map((m) => m.p));
  expect(count({ trip: [from, to] })).toBe(who.size);
  expect(who.size).toBeLessThanOrEqual(a.n);
  expect(count({ trip: [to, "nowhere"] })).toBe(0);
});

test("a fact about the places gives every place on the map one step of its legend", () => {
  const md = mapData(d, d.P, { kinds: null, window: null });
  const c = placeCtx(d, d.P, md, null, null);
  const words = { yes: "yes", no: "no", none: "none", other: "other" };
  for (const fact of PLACE_FACTS) {
    const { tone, tones } = tonesOf(fact, c, words);
    expect(tone.length).toBe(md.spots.length);
    // Every place stands in exactly one step, and the steps count them all
    expect([...tone].every((k) => k >= 0 && k < tones.length)).toBe(true);
    expect(tones.reduce((n, x) => n + x.n, 0)).toBe(md.spots.length);
  }
  // Moves in and out balance over the whole map
  expect(c.arrivals.reduce((a, b) => a + b, 0)).toBe(c.departures.reduce((a, b) => a + b, 0));
  // The first year is never after the last, and a window of years holds both
  md.spots.forEach((_, i) => Number.isFinite(c.first[i]) && expect(c.first[i]).toBeLessThanOrEqual(c.last[i]));
  const [y0] = md.years!;
  const early = mapData(d, d.P, { kinds: null, window: [y0, y0 + 30] });
  const ce = placeCtx(d, d.P, early, [y0, y0 + 30], null);
  early.spots.forEach((_, i) => Number.isFinite(ce.last[i]) && expect(ce.last[i]).toBeLessThanOrEqual(y0 + 30));
});

test("a step of the legend is a condition: the people with an event at its places", () => {
  const md = mapData(d, d.P, { kinds: null, window: null });
  const fact = PLACE_FACTS.find((f) => f.id === "people")!;
  const { tone, tones } = tonesOf(fact, placeCtx(d, d.P, md, null, null), { yes: "yes", no: "no", none: "none", other: "other" });
  const ids = md.spots.filter((_, i) => tone[i] === 0).map((s) => s.id);
  const here = d.P.filter((p) => ids.some((id) => p.places.has(id))).length;
  expect(here).toBeGreaterThan(0);
  expect(count({ spots: [fact.id, tones[0].label, ids] })).toBe(here);
});

test("arrows are measured by the people who took the way, in four steps", () => {
  // One person is a single case, five people a pattern the statistics count
  expect([1, 2, 4, 5].map((n) => arcStep(n))).toEqual([0, 1, 1, 2]);
  // The strongest tenth of the ways from five people; equal numbers share their step
  const arcs = [40, 30, 30, 12, 9, 8, 7, 6, 6, 5, 5, 1, 1, 1].map((n) => ({ n }));
  const top = arcTop(arcs);
  expect(top).toBe(30);
  expect([40, 30, 12, 1].map((n) => arcStep(n, top))).toEqual([3, 3, 2, 0]);
});

test("each level of moves adds the next weaker step, and the stronger stand out more", () => {
  expect([0, 1, 2, 3].filter((st) => arcShown(st, 1))).toEqual([3]);
  expect([0, 1, 2, 3].filter((st) => arcShown(st, 3))).toEqual([1, 2, 3]);
  expect([0, 1, 2, 3].filter((st) => arcShown(st, 0))).toEqual([]);
  // Alone, the strongest are faint; with all the others they are the strongest drawn
  expect(arcLook(3, 1).alpha).toBeLessThan(arcLook(3, 4).alpha);
  expect(arcLook(0, 4).alpha).toBe(arcLook(3, 1).alpha);
});

test("map of each decade: one pass gives what one map per decade gives", () => {
  const ys = d.P.flatMap((p) => p.ev.map((e) => e.y)).filter((y): y is number => y != null);
  const first = Math.floor(Math.min(...ys) / 10) * 10, last = Math.floor(Math.max(...ys) / 10) * 10;
  const decades = Array.from({ length: (last - first) / 10 + 1 }, (_, i) => first + i * 10);
  const fast = mapDecades(d, d.P, decades, 10);
  const shape = (m: ReturnType<typeof mapData>) => ({
    spots: m.spots.map((s) => `${s.id}:${s.n}:${s.people}`).sort(),
    arcs: m.arcs.map((a) => `${m.spots[a.from].id}>${m.spots[a.to].id}:${a.n}:${a.moves}`).sort(),
    withPlace: m.withPlace, onMap: m.onMap, years: m.years,
  });
  // The decades of "Verlauf" draw the moves of the generations (D44), the map the stations (D52)
  decades.forEach((y, i) => expect(shape(fast[i])).toEqual(shape(mapData(d, d.P, { kinds: null, window: [y, y + 9], moves: d.MOVES }))));
  // Some decade has moves, or the comparison says little
  expect(fast.some((m) => m.arcs.length)).toBe(true);
});

// A bow across the ocean is thousands of pixels long: a click anywhere on it finds it, not only near
// a few points along it
test("a long bow is met wherever it is clicked", async () => {
  // Without a window: only what the pick reads, not the canvas
  const { MapRenderer } = await import("./render");
  const spot = (id: string, lon: number, lat: number) => ({ id, name: id, lon, lat, x: wx(lon), y: wy(lat), n: 1 });
  const arcs = [{ from: 0, to: 1, n: 5, moves: 5 }];
  const v = Object.assign(new MapView(), { w: 3000, h: 1000 });
  const r = Object.create(MapRenderer.prototype) as InstanceType<typeof MapRenderer>;
  Object.assign(r, { view: v, arcs, ends: [spot("a", 8, 53), spot("b", -90, 41)], arcLevel: 3, topArc: arcTop(arcs) });
  v.cam = { cx: (wx(8) + wx(-90)) / 2, cy: (wy(53) + wy(41)) / 2, s: 2600 / (wx(8) - wx(-90)) };
  const [x0, y0, x1, y1] = [v.sx(wx(8)), v.sy(wy(53)), v.sx(wx(-90)), v.sy(wy(41))];
  const cx = (x0 + x1) / 2 + (y1 - y0) * 0.18, cy = (y0 + y1) / 2 - (x1 - x0) * 0.18;
  // Halfway between two of the 24 points the pick used to test
  const u = 10.5 / 24, w = 1 - u;
  expect(r.pickArc(w * w * x0 + 2 * w * u * cx + u * u * x1, w * w * y0 + 2 * w * u * cy + u * u * y1)).toBe(0);
  expect(r.pickArc((x0 + x1) / 2, (y0 + y1) / 2 + 300)).toBe(-1);
});

// A long bow, zoomed in far, ended hundreds of pixels before its place: its head now stands at the rim
test("the head of a long bow stands at the rim of its place", async () => {
  const { backTo } = await import("./render");
  const x0 = -40000, y0 = 25000, x1 = 0, y1 = 0, cx = (x0 + x1) / 2 + (y1 - y0) * 0.18, cy = (y0 + y1) / 2 - (x1 - x0) * 0.18;
  const bx = (u: number) => (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * cx + u * u * x1;
  const by = (u: number) => (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * cy + u * u * y1;
  for (const d of [6, 20, 40]) {
    const u = backTo(bx, by, x1, y1, d);
    expect(Math.abs(Math.hypot(bx(u) - x1, by(u) - y1) - d)).toBeLessThan(0.5);
  }
});
