// Map & time (docs/karte.md): the places of the people as circles, their moves as bows, on a map
// that comes with FamilyDeck. The map shows the selection and can be coloured and filtered like the
// tree: the same panel, the same properties. On top of that it filters by where: a place, a circle
// of kilometres around one, a box drawn on the map.

import { CalendarDays, ChevronDown, ChevronRight, Filter, Layers, MapPin, Minus, Pause, Play, Plus, Route, SquareDashedMousePointer, X } from "lucide-react";
import { freshLook } from "../looks/open";
import { useEffect, useMemo, useRef, useState } from "react";
import { PersonFind } from "../components/PersonFind";
import { criterion, holds, kinOf } from "../criteria/model";
import { data, dataRev } from "../data";
import { addFilter, contextMenu, evName, mapServiceItems, openPerson, openPlace, selected } from "../select";
import { fmt, t } from "../i18n";
import { PLACE_FACTS, placeCtx, tonesOf } from "../map/facts";
import { runColour, splitColour } from "../canvas/scale";
import { openTiles, TILES_CREDIT, type TileColors, type Tiles } from "../map/tiles";
import { reviewItems } from "../review";
import { bundled, bundleNow, bundlesOf, type Bundle } from "../map/bundle";
import { ARC_STEPS, frame, mapData } from "../map/model";
import { latOf, lonLat, lonOf, wx, wy } from "../map/project";
import { MapRenderer } from "../map/render";
import { loadWorld } from "../map/world";
import { get, toast, update, useApp, type MapState } from "../store";
import { css, mix } from "../canvas/color";
import { useShow } from "../canvas/useShow";
import { BareBack, Bars, CANVAS_KEYS, ColourToggle, escapeCanvas, FilterToggle, keyIsFree, PanelTools, PlaceSettings, QGroup, QRow, QSeg, Quick, RoomSize, Tool } from "../canvas/frame";
import { ColourPanel, FilterPanel, PanelGroup } from "../canvas/Panel";

// The outlines are read once, however often the view is opened

const KM = [10, 25, 50, 100];
// Whole sentences: a language bends the word for the level
const INSIDE: Record<Bundle, string> = { place: "", room: "{n} people moved within an area", province: "{n} people moved within a province", country: "{n} people moved within a country" };
const UNKNOWN: Record<Bundle, string> = { place: "", room: "{n}: area unknown", province: "{n}: province unknown", country: "{n}: country unknown" };
/** What the floating panels cover of the window: left, the margin, right. */
function covered(): [number, number, number] {
  const st = get();
  const bare = st.canvasBare;
  return [st.canvasFilter && !bare ? 340 : 0, 70, (st.canvasInsp ? 350 : 0) + (st.canvasColour && !bare ? 330 : 0)];
}

export function MapCanvas() {
  const s = useApp();
  const d = data(), rev = dataRev(), m = s.map;
  const { roles, narrowed, within, shown, fixed, live, setLive } = useShow();
  const cv = useRef<HTMLCanvasElement>(null), R = useRef<MapRenderer | null>(null), tip = useRef<HTMLDivElement>(null);
  const tl = useRef<HTMLDivElement>(null), tiles = useRef<Tiles | null>(null);
  const [hover, setHover] = useState(-1);
  const [hoverArc, setHoverArc] = useState(-1);
  const [rect, setRect] = useState(false);
  const rectMode = useRef(false);
  const findBox = useRef<HTMLInputElement>(null);
  rectMode.current = rect;
  const set = (patch: Partial<MapState>) => update((st) => ({ map: { ...st.map, ...patch } }));

  // ---- Who is shown: the selection, and while the pointer is on a value in the panel, those alone ----
  const people = useMemo(() => {
    const base = selected(s.sel).people, c = live && criterion(live.id);
    if (!c) return base;
    const index = kinOf(d).index;
    return base.filter((p) => holds(c, live!, d, index.get(p.id)!));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rev, s.sel, live, s.regionLevel, s.rev]);

  // ---- What the map shows of them ----
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const all = useMemo(() => mapData(d, people, { kinds: null, window: null }), [rev, people]);
  const span: [number, number] = all.years ?? [1800, 1900];
  const y = Math.max(span[0], Math.min(m.y, Math.max(span[0], span[1] - m.span + 1)));
  const win: [number, number] | null = m.whole ? null : [y, y + m.span - 1];
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const md = useMemo(() => mapData(d, people, { kinds: m.kind === "all" ? null : new Set([m.kind]), window: win, cat: shown.crit ? shown.cat : null, cats: shown.cats.length }), [rev, people, m.kind, m.whole, y, m.span, shown]);
  // ---- A fact about the places instead of a property of the people: the whole circle in one colour ----
  const fact = PLACE_FACTS.find((f) => f.id === m.fact);
  const toneWords = { yes: t("applies"), no: t("the others"), none: t("not given"), other: t("other values") };
  const factCtx = () => placeCtx(d, people, md, win, m.kind === "all" ? null : new Set([m.kind]), reviewItems().map((r) => r.place));
  const toned = useMemo(() => {
    if (!fact) return null;
    const out = tonesOf(fact, factCtx(), toneWords);
    const quiet = mix(roles.bg, roles.ink3, 0.55);
    // The scales of the people's colouring (src/canvas/scale.ts), so both read alike
    const pal = out.tones.map((x) => (x.at == null ? quiet : fact.kind === "cat" ? roles.series[x.at % roles.series.length] : fact.kind === "flag" ? (fact.bad ? roles.danger : roles.warn) : fact.diverging ? splitColour(roles, x.at) : runColour(roles, x.at)));
    return { ...out, pal };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fact, md, roles]);
  // The fact about the places whose values stand open in the filter panel
  const [factPick, setFactPick] = useState<string | null>(null);
  const factVals = useMemo(() => {
    const f = PLACE_FACTS.find((x) => x.id === factPick);
    if (!f) return null;
    const out = tonesOf(f, factCtx(), toneWords);
    return { f, tones: out.tones.map((x, k) => ({ label: x.label, n: x.n, spots: md.spots.filter((_, i) => out.tone[i] === k).map((sp) => sp.id) })).filter((x) => x.spots.length) };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [factPick, md]);
  // ---- The moves, by place or gathered by area (src/map/bundle.ts) ----
  const by = bundleNow(d, m.bundle), can = bundlesOf(d);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const areas = useMemo(() => (by === "place" ? null : bundled(d, new Set(people.map((p) => p.id)), by, { window: win })), [rev, people, by, m.whole, y, m.span]);
  const arcs = areas?.arcs ?? md.arcs, ends = areas?.ends ?? md.spots;
  const moved = arcs.reduce((a, b) => a + b.moves, 0);
  const share = md.withPlace ? Math.round((md.onMap / md.withPlace) * 100) : 100;

  // ---- The canvas ----
  useEffect(() => {
    const r = new MapRenderer(cv.current!);
    R.current = r;
    // The preview only (see main.tsx): the renderer readable from outside, for test scripts
    const kd = (window as { kd?: Record<string, unknown> }).kd;
    if (kd) kd.map = r;
    void loadWorld().then((w) => R.current === r && r.setWorld(w));
    r.onDraw = () => tiles.current?.sync(r.view.cam);
    const ro = new ResizeObserver(() => r.resize());
    ro.observe(cv.current!);
    return () => {
      ro.disconnect();
      r.destroy();
      R.current = null;
    };
  }, []);
  useEffect(() => {
    const r = R.current!;
    r.colors = { bg: roles.bg, sea: mix(roles.bg, roles.info, 0.1), land: mix(roles.bg, roles.ink3, 0.09), shore: mix(roles.bg, roles.ink3, 0.38), water: mix(roles.bg, roles.info, 0.55), ink: roles.ink, ink2: roles.ink2, accent: roles.accent, move: roles.series[1] };
    r.requestRender();
  }, [roles]);
  useEffect(() => {
    const r = R.current!;
    r.pal = shown.cats.map((c) => c.rgb);
    r.skip = s.hideBlank ? shown.cats.findIndex((c) => c.blank) : -1;
    r.tone = toned?.tone ?? null;
    r.tonePal = toned?.pal ?? [];
    r.setData(md.spots, arcs, areas ?? undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [md, areas, shown, toned, s.hideBlank]);
  useEffect(() => {
    const r = R.current!;
    r.showSpots = m.places;
    r.arcLevel = m.arcs;
    r.chosen = s.inspect?.type === "place" ? (md.at.get(s.inspect.id) ?? -1) : -1;
    r.requestRender();
  }, [m.places, m.arcs, s.inspect, md]);
  // A place chosen elsewhere ("On the map"): bring it into view if it is not
  useEffect(() => {
    const r = R.current!;
    const i = s.inspect?.type === "place" ? md.at.get(s.inspect.id) : undefined;
    if (i == null) return;
    const sp = md.spots[i], v = r.view;
    const inView = v.sx(sp.x) > covered()[0] + 20 && v.sx(sp.x) < v.w - covered()[2] - 40 && v.sy(sp.y) > 60 && v.sy(sp.y) < v.h - 80;
    if (!inView) r.flyTo({ cx: sp.x, cy: sp.y, s: Math.max(v.cam.s, 40000) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.inspect]);
  // ---- The way of the chosen person: its stations in the order it lived them ----
  const chosen = s.inspect?.type === "person" ? d.PI[s.inspect.id] : undefined;
  const way = useMemo(() => {
    if (!chosen) return null;
    const out: { x: number; y: number; label: string; id: string }[] = [];
    for (const e of chosen.ev) {
      const c = e.pl && e.t !== "OCCU" ? lonLat(d.PLACES, e.pl) : null;
      if (!c) continue;
      const last = out[out.length - 1], name = d.PLACES[e.pl!].name;
      // Several events at one station are one stop: the years from the first to the last
      if (last?.id === e.pl) last.label = e.y != null && !last.label.includes(`${e.y}`) ? `${last.label.split("–")[0]}–${e.y}` : last.label;
      else out.push({ x: wx(c[0]), y: wy(c[1]), id: e.pl!, label: e.y != null ? `${name} ${e.y}` : name });
    }
    return out.length ? out : null;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rev, chosen]);
  // The map flies to a way only for a person newly chosen: the data worked out anew (size of an area,
  // curated or original places) give the same person a new way, and the window must stay
  const flown = useRef<string | null>(null);
  useEffect(() => {
    const r = R.current!;
    r.path = way;
    const who = chosen?.id ?? null, fresh = who !== flown.current;
    flown.current = who;
    if (way && fresh) {
      // The whole way into view, unless it is there already
      const xs = way.map((p) => p.x), ys = way.map((p) => p.y), v = r.view;
      const seen = way.every((p) => v.sx(p.x) > covered()[0] + 20 && v.sx(p.x) < v.w - covered()[2] - 40 && v.sy(p.y) > 60 && v.sy(p.y) < v.h - 80);
      if (!seen) r.flyTo(v.fit(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), covered()[0], 110, covered()[2]));
    }
    r.requestRender();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [way]);
  // A project opens on where its people lived
  const fit = (fly: boolean) => {
    // A look shows everybody it names, also the few far away
    const r = R.current!, box = frame(all.spots, freshLook() ? 0 : undefined);
    if (!box) return;
    // The panel covers the left of the window: the places are fitted into what is free
    const cam = r.view.fit(...box, ...covered());
    if (fly) r.flyTo(cam);
    else r.jump(cam);
  };
  // Once per project: switching between curated and original places reads the data anew, but the
  // window should stay where it is
  // A change of the conditions leaves the window where it is: one looks at a part of the map and
  // wants to see what the filter does there; "0" brings everybody into view.
  const fitted = useRef<unknown>(null);
  useEffect(() => {
    if (fitted.current === s.project || !all.spots.length) return;
    fitted.current = s.project;
    // After the first layout, when the canvas knows its size
    requestAnimationFrame(() => R.current && (R.current.resize(), fit(false)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rev, all]);

  // A look opened while the map is there already (on a new one the effect above does it)
  const looked = useRef(s.look?.n);
  useEffect(() => {
    if (looked.current === s.look?.n) return;
    looked.current = s.look?.n;
    if (freshLook()) fit(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.look, all]);

  // ---- Time: the window can run through the years ----
  useEffect(() => {
    if (!m.playing) return;
    const by = Math.max(1, Math.round((span[1] - span[0]) / 90));
    const timer = setInterval(() => {
      const cur = get().map;
      if (cur.y + cur.span > span[1]) update({ map: { ...cur, playing: false } });
      else update({ map: { ...cur, y: cur.y + by } });
    }, 160);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.playing, span[0], span[1]]);
  // Leaving the view stops the film
  useEffect(() => () => update((st) => ({ map: { ...st.map, playing: false } })), []);
  const play = () => set(m.playing ? { playing: false } : { playing: true, whole: false, y: y + m.span > span[1] ? span[0] : y });

  // ---- Pointer and keys ----
  const local = (e: { clientX: number; clientY: number }): [number, number] => {
    const b = cv.current!.getBoundingClientRect();
    return [e.clientX - b.left, e.clientY - b.top];
  };
  const drag = useRef<{ x: number; y: number; moved: boolean; band: boolean } | null>(null);
  const point = (i: number, e?: { clientX: number; clientY: number }) => {
    const r = R.current!;
    // A place wins over a move that passes under it
    const arc = i < 0 && e && !rectMode.current ? r.pickArc(...local(e)) : -1;
    if (r.hover !== i || r.hoverArc !== arc) (r.hover = i), (r.hoverArc = arc), r.requestRender(), setHover(i), setHoverArc(arc);
    cv.current!.style.cursor = i >= 0 || arc >= 0 ? "pointer" : "";
    if (e && tip.current) {
      const [x, y0] = local(e);
      tip.current.style.left = `${Math.min(x + 14, r.view.w - 310)}px`;
      tip.current.style.top = `${y0 + 16}px`;
    }
  };
  const down = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const [x, y0] = local(e);
    drag.current = { x, y: y0, moved: false, band: rectMode.current };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    const r = R.current!, g = drag.current, [x, y0] = local(e);
    if (!g) return point(r.pick(x, y0), e);
    if (!g.moved && Math.hypot(x - g.x, y0 - g.y) < 4) return;
    g.moved = true;
    point(-1);
    if (g.band) (r.band = [g.x, g.y, x, y0]), r.requestRender();
    else r.pan(x - g.x, y0 - g.y), (g.x = x), (g.y = y0);
  };
  const up = (e: React.PointerEvent) => {
    const r = R.current!, g = drag.current, [x, y0] = local(e);
    drag.current = null;
    if (!g) return;
    if (g.band) {
      r.band = null;
      r.requestRender();
      setRect(false);
      // The people with an event inside the box, as a condition every view keeps
      if (g.moved && Math.abs(x - g.x) > 6 && Math.abs(y0 - g.y) > 6) {
        const v = r.view, lon = [lonOf(v.worldX(g.x)), lonOf(v.worldX(x))].sort((a, b) => a - b), lat = [latOf(v.worldY(g.y)), latOf(v.worldY(y0))].sort((a, b) => a - b);
        addFilter("area", [lon[0], lat[0], lon[1], lat[1]].map((n) => Math.round(n * 1000) / 1000) as [number, number, number, number]);
      }
    } else if (!g.moved) {
      const i = r.pick(x, y0);
      if (i >= 0) openPlace(md.spots[i].id);
      else if (r.pickArc(x, y0) >= 0) arcMenu(e, r.pickArc(x, y0));
      else if (get().inspect?.type === "place") update({ inspect: null });
    }
  };
  // A move asks who made it: the people who went from the one place to the other
  const arcMenu = (e: React.MouseEvent, i: number) => {
    const a = arcs[i], from = ends[a.from], to = ends[a.to];
    if (by !== "place")
      return contextMenu(e, [
        { head: `${from.name} → ${to.name}` },
        { label: t("Narrow down: the {n} who moved this way", { n: fmt(a.n) }), run: () => addFilter("trip", [from.id, to.id, by]) },
      ]);
    contextMenu(e, [
      { head: `${from.name} → ${to.name}` },
      { label: t("Narrow down: the {n} who moved this way", { n: fmt(a.n) }), run: () => addFilter("trip", [from.id, to.id]) },
      { label: t("Narrow down: people with an event in {place}", { place: from.name }), run: () => addFilter("place", from.id) },
      { label: t("Narrow down: people with an event in {place}", { place: to.name }), run: () => addFilter("place", to.id) },
    ]);
  };
  const menu = (e: React.MouseEvent) => {
    e.preventDefault();
    const r = R.current!, i = r.pick(...local(e));
    if (i < 0 && r.pickArc(...local(e)) >= 0) return arcMenu(e, r.pickArc(...local(e)));
    if (i < 0) return;
    const sp = md.spots[i];
    contextMenu(e, [
      { head: sp.name },
      { label: t("Details"), run: () => openPlace(sp.id) },
      { label: t("All about this place …"), run: () => update({ dialog: "place", sheetPlace: sp.id }) },
      { hr: true },
      { label: t("Narrow down: people with an event here"), run: () => addFilter("place", sp.id) },
      ...KM.map((km) => ({ label: t("Narrow down: within {km} km of here", { km }), run: () => addFilter("near", [sp.id, km]) })),
      { hr: true },
      { label: t("Bring this place to the middle"), run: () => r.flyTo({ cx: sp.x, cy: sp.y, s: Math.max(r.view.cam.s, 40000) }) },
      { hr: true },
      ...mapServiceItems([lonOf(sp.x), latOf(sp.y)]),
    ]);
  };
  // Gathering by province or country leaves the window where it is, like any other change: "0"
  // brings everybody into view
  const gather = (b: Bundle) => set({ bundle: b });
  const act = useMemo(
    () => ({
      in: () => R.current!.zoom(R.current!.view.w / 2, R.current!.view.h / 2, 1.6),
      out: () => R.current!.zoom(R.current!.view.w / 2, R.current!.view.h / 2, 1 / 1.6),
    }),
    [],
  );
  useEffect(() => {
    const el = cv.current!;
    // The wheel must be allowed to stop the page from scrolling: React listens passively
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const b = el.getBoundingClientRect();
      R.current?.zoom(e.clientX - b.left, e.clientY - b.top, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018)));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);
  const keyFit = useRef(fit);
  keyFit.current = fit;
  const keyPlay = useRef(play);
  keyPlay.current = play;
  useEffect(() => {
    const KEYS: Record<string, () => void> = {
      "+": act.in, "=": act.in, "-": act.out,
      // No button for it: the key alone brings the places of the filtered people into view
      "0": () => keyFit.current(true),
      Home: () => keyFit.current(true),
      a: () => setRect((on) => !on),
      f: () => findBox.current?.focus(),
      "/": () => findBox.current?.focus(),
      // Off and back to the level chosen last
      w: () => update((st) => ({ map: { ...st.map, arcs: st.map.arcs ? 0 : st.map.arcsLast } })),
      p: () => keyPlay.current(),
      // Steps the tiles forward and back; never switches them on, that is the user's word in the menu
      m: () => update((st) => (st.mapTiles === "off" ? {} : { mapTiles: st.mapTiles === "clear" ? "back" : "clear" })),
      ...CANVAS_KEYS,
    };
    const keydown = (e: KeyboardEvent) => {
      if (!R.current || !keyIsFree()) return;
      if (e.key === "Escape") {
        if (rectMode.current) setRect(false);
        else escapeCanvas();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const run = KEYS[e.key];
      if (run) e.preventDefault(), run();
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [act]);

  // The layer of tiles: loaded when switched on, in the look of the theme; the own outlines stay
  // until its first picture stands and come back when it goes
  const dark = roles.bg[0] + roles.bg[1] + roles.bg[2] < 384;
  const tilesOn = s.mapTiles !== "off", clear = s.mapTiles === "clear";
  // Kept back, the ground is quiet and the circles carry the names; shown clearly, roads, borders
  // and names of the tiles stand out and the circles go without, or every town would be named twice
  const tileColors = useMemo<TileColors>(() => {
    const m = (a: number, to = roles.ink3) => css(mix(roles.bg, to, a)), k = clear ? 1 : 0.45;
    return {
      land: m(0.09), water: m(0.22, roles.info), river: m(clear ? 0.6 : 0.4, roles.info), green: css(mix(mix(roles.bg, roles.ink3, 0.09), roles.ok, clear ? 0.1 : 0.05)), built: m(clear ? 0.17 : 0.12),
      road: m(0.36 * k), roadMajor: m(0.5 * k, roles.ink2), casing: m(0.26 * k), rail: m(0.4 * k), border: m(clear ? 0.75 : 0.45, roles.ink2),
      name: clear ? css(roles.ink2) : m(0.55), nameStrong: clear ? css(roles.ink) : m(0.7), nameFaint: m(clear ? 1 : 0.4), nameWater: m(clear ? 0.85 : 0.5, roles.info), halo: css(roles.bg),
    };
  }, [roles, clear]);
  const paint = useRef(tileColors);
  paint.current = tileColors;
  useEffect(() => {
    const r = R.current, box = tl.current;
    if (!tilesOn || !r || !box) return;
    let gone = false;
    void openTiles(box, dark, r.view.cam, paint.current).then(
      (x) => {
        if (gone) return x.remove();
        x.paint(paint.current);
        tiles.current = x;
        r.under = true;
        r.requestRender();
      },
      (e) => (gone || (update({ mapTiles: "off" }), toast(t("The map tiles could not be loaded: {why}", { why: String(e?.message ?? e) })))),
    );
    return () => {
      gone = true;
      tiles.current?.remove();
      tiles.current = null;
      r.under = false;
      r.requestRender();
    };
  }, [tilesOn, dark]);
  useEffect(() => {
    tiles.current?.paint(tileColors);
    const r = R.current;
    if (r) (r.names = !clear), r.requestRender();
  }, [tileColors, clear]);

  const hs = hover >= 0 && hover < md.spots.length ? md.spots[hover] : null;
  const ha = !hs && hoverArc >= 0 && hoverArc < arcs.length ? arcs[hoverArc] : null;
  const offTip = md.off.length ? `${t("Not on the map, because no coordinates are known:")}\n${md.off.slice(0, 12).map((o) => `${o.name} (${o.n})`).join("\n")}${md.off.length > 12 ? "\n…" : ""}` : undefined;
  const refId = (s.inspect?.type === "person" ? s.inspect.id : null) ?? s.start ?? null;
  // Filtering on the left: an area drawn on the map, and the facts about the places, whose values
  // narrow down to the people with an event at those places
  const areaRow = (
    <div className="tool">
      <button className={`btn ${rect ? "on" : ""}`} onClick={() => setRect(!rect)} title={`${t("Draw an area: filter the people with an event inside")} (A)`}>
        <SquareDashedMousePointer size={14} />
        {t("Draw an area")}
      </button>
    </div>
  );
  const placeFilter = (open: string | null, toggle: (g: string) => void) => (
    <PanelGroup name="The place itself" open={open === "place"} toggle={() => toggle("place")}>
      {PLACE_FACTS.filter((f) => f.offer?.filter).map((f) => (
        <div key={f.id} className={factPick === f.id ? "picked" : ""}>
          <div role="button" className={`row crit ${factPick === f.id ? "on" : ""}`} onClick={() => setFactPick(factPick === f.id ? null : f.id)} title={`${t(f.name)} · ${t("Click: choose the values")}`}>
            <MapPin size={13} />
            <span className="tx">{t(f.name)}</span>
            {factPick === f.id ? <ChevronDown size={13} className="chev" /> : <ChevronRight size={13} className="chev" />}
          </div>
          {factVals?.f.id === f.id && (
            <div className="vals">
              {factVals.tones.map((x) => (
                <button key={x.label} className="lg" onClick={() => (setFactPick(null), addFilter("spots", [f.id, x.label, x.spots]))} title={t("Only people with an event at these places")}>
                  <span>{x.label}</span>
                  <b>{fmt(x.n)}</b>
                </button>
              ))}
              {!factVals.tones.length && <span className="hint">{t("not given")}</span>}
            </div>
          )}
        </div>
      ))}
    </PanelGroup>
  );
  // Colouring on the right: a fact about the places colours the whole circle, instead of the people
  const placeColour = (open: string | null, toggle: (g: string) => void) => (
    <PanelGroup name="The place itself" open={open === "place"} toggle={() => toggle("place")}>
      {PLACE_FACTS.filter((f) => f.offer?.colour).map((f) => (
        <div key={f.id} role="button" className={`row crit ${m.fact === f.id ? "on" : ""}`} onClick={() => set({ fact: m.fact === f.id ? null : f.id })} title={`${t(f.name)} · ${t("Click: colour by this")}`}>
          <MapPin size={13} />
          <span className="tx">{t(f.name)}</span>
        </div>
      ))}
    </PanelGroup>
  );
  const factLegend =
    fact && toned ? (
      <>
        <div className="row cur">
          <span className="tx">
            <b>{t(fact.name)}</b>
          </span>
          <button className="ib" onClick={() => set({ fact: null })} title={t("Remove")}>
            <X size={13} />
          </button>
        </div>
        {toned.tones.map((x, k) => (
          <div key={x.label} className="lg">
            <i style={{ background: css(toned.pal[k]) }} />
            <span>{x.label}</span>
            <b>{fmt(x.n)}</b>
            <button className="ib" title={t("Only people with an event at these places")} onClick={() => addFilter("spots", [fact.id, x.label, md.spots.filter((_, i) => toned.tone[i] === k).map((sp) => sp.id)])}>
              <Filter size={12} />
            </button>
          </div>
        ))}
        {!toned.tones.length && <div className="hint">{t("not given")}</div>}
      </>
    ) : undefined;
  return (
    <div className={`tree map ${s.canvasBare ? "bare" : ""} ${rect ? "banding" : ""}`}>
      <div className="mtiles" ref={tl} />
      <canvas ref={cv} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => !drag.current && point(-1)} onDoubleClick={(e) => R.current!.zoom(...local(e), e.shiftKey ? 0.4 : 2.5)} onContextMenu={menu} />
      <BareBack />
      <Bars
        // Drawing an area stands in the filter panel (key A); a second button here said the same
        left={<FilterToggle />}
        mid={
          <>
            <Tool k="-" title="Smaller" run={act.out}>
              <Minus size={16} />
            </Tool>
            <Tool k="+" title="Larger" run={act.in}>
              <Plus size={16} />
            </Tool>
            <i />
            <Quick left title="Which events the map shows" label={m.kind === "all" ? "All events" : evName({ t: m.kind })} icon={<CalendarDays size={16} />}>
              <QGroup title="Which events the map shows">
                <QRow on={m.kind === "all"} title="All events" hint="" count={fmt(all.kinds.reduce((sum, [, n]) => sum + n, 0))} run={() => set({ kind: "all" })} />
                {all.kinds.map(([k, n]) => (
                  <QRow key={k} on={m.kind === k} title={evName({ t: k })} hint="" count={fmt(n)} run={() => set({ kind: k })} />
                ))}
              </QGroup>
            </Quick>
            <Quick
              left
              k="W"
              title="Moves between the places"
              label="Moves"
              icon={
                <span className="arclvl">
                  <Route size={16} />
                  <sub>{m.arcs}</sub>
                </span>
              }
            >
              <QGroup title="Moves between the places" note="From the strongest ways down: each step adds the next weaker ones, and the stronger stand out more.">
                <div className="qslide">
                  <input type="range" min={0} max={4} step={1} value={m.arcs} aria-label={t("Moves between the places")} onChange={(e) => { const v = Number(e.target.value) as 0 | 1 | 2 | 3 | 4; set(v ? { arcs: v, arcsLast: v } : { arcs: 0 }); }} />
                  <div className="qticks">
                    {[t("off"), t("strongest"), t("from {n}", { n: ARC_STEPS.mid }), t("from {n}", { n: ARC_STEPS.thin }), t("all")].map((n, i) => (
                      <span key={i} className={m.arcs === i ? "on" : ""} onClick={() => set(i ? { arcs: i as 1, arcsLast: i as 1 } : { arcs: 0 })}>
                        {n}
                      </span>
                    ))}
                  </div>
                </div>
              </QGroup>
              <QGroup title="Gather by" note="Many single moves between small places are often one stream, such as from Germany to America. Gathered, one arrow stands for all of them; the circles stay places.">
                <QSeg
                  value={by}
                  pick={gather}
                  options={[
                    ["place", "Places", "From place to place, as the file says"],
                    ["room", "Areas of places", "From area to area: places close together are one"],
                    ["province", "Provinces", "From province to province, by today's borders"],
                    ["country", "Countries", "From country to country, by today's borders"],
                  ].filter(([k]) => can.has(k as Bundle)) as [Bundle, string, string][]}
                />
              </QGroup>
              {by === "room" && <RoomSize />}
            </Quick>
            <i />
            <PersonFind onPick={(p) => openPerson(d.P[p].id)} box={findBox} />
            <i />
            {/* The ground of the map has a button of its own: it is chosen often, the settings seldom */}
            <Quick title="Ground of the map" icon={<Layers size={16} />}>
              <QGroup title="Ground of the map" note="Tiles are loaded from OpenFreeMap for the parts of the map you look at. Nothing about people goes out. Off again with the next start.">
                <QRow on={s.mapTiles === "off"} title="Own outlines" hint="Coasts, borders and rivers; works without a network" run={() => update({ mapTiles: "off" })} />
                <QRow k="M" on={s.mapTiles === "back"} title="Tiles in the background" hint="A quiet map; the circles carry the names" run={() => update({ mapTiles: "back" })} />
                <QRow k="M" on={clear} title="Tiles shown clearly" hint="Roads and names of the map stand out; the circles go without names" run={() => update({ mapTiles: "clear" })} />
              </QGroup>
            </Quick>
            <PlaceSettings />
            <i />
            <PanelTools />
          </>
        }
        right={<ColourToggle />}
      />
      {s.canvasFilter && <FilterPanel lead="where" plain refId={refId} within={within} before={placeFilter} tools={areaRow} onLive={setLive} />}
      {s.canvasColour && <ColourPanel lead="where" plain shown={fixed} rests={false} refId={refId} within={within} before={placeColour} current={factLegend} onLive={setLive} onTake={() => set({ fact: null })} />}
      <div className="tfloat mtime">
        <button className="ib" onClick={play} title={`${m.playing ? t("Pause") : t("Play")} (P)`}>
          {m.playing ? <Pause size={15} /> : <Play size={15} />}
        </button>
        <b>{win ? `${win[0]}–${win[1]}` : `${span[0]}–${span[1]}`}</b>
        <input type="range" min={span[0]} max={Math.max(span[0], span[1] - m.span + 1)} value={y} disabled={m.whole} aria-label={t("Year")} onChange={(e) => set({ y: Number(e.target.value), playing: false })} />
        <select className="field" value={m.span} onChange={(e) => set({ span: Number(e.target.value) })} disabled={m.whole} title={t("Window")}>
          {[5, 10, 25, 50].map((n) => (
            <option key={n} value={n}>
              {t("{n} years", { n })}
            </option>
          ))}
        </select>
        <label>
          <input type="checkbox" checked={m.whole} onChange={(e) => set({ whole: e.target.checked, playing: false })} /> {t("whole time span")}
        </label>
      </div>
      <div className="tstatus">
        <span>
          {t("{e} events at {p} places · {m} moves", { e: fmt(md.onMap), p: fmt(md.spots.length), m: fmt(moved) })}
          {narrowed && ` · ${t("{n} of {all}", { n: fmt(people.length), all: fmt(d.P.length) })} ${t("people")}`}
        </span>
        {m.arcs > 0 && moved > 0 && (
          <span className="arcsteps" title={t("Width of the arrows: the people who moved this way")}>
            {m.arcs >= 4 && <><i className="arcw w0" /> {t("one person")} </>}
            {m.arcs >= 3 && <><i className="arcw w1" /> {t("{a}–{b}", { a: ARC_STEPS.thin, b: ARC_STEPS.mid - 1 })} </>}
            {m.arcs >= 2 && <><i className="arcw w2" /> {t("from {n} people", { n: ARC_STEPS.mid })} </>}
            <i className="arcw w3" /> {t("the strongest tenth")}
          </span>
        )}
        {/* One short line: the footer shares its row with the time bar; the tooltip says why */}
        {m.arcs > 0 && areas && areas.hidden > 0 && (
          <span
            className="lnk nowrap"
            title={[
              t("Not drawn as arrows: moves within one of them, and moves where the file does not say which one a place lies in"),
              areas.inside && t(INSIDE[by], { n: fmt(areas.inside) }),
              areas.unknown && t(UNKNOWN[by], { n: fmt(areas.unknown) }),
            ].filter(Boolean).join("\n")}
          >
            {t("{n} moves not drawn as arrows", { n: fmt(areas.hidden) })}
          </span>
        )}
        {tilesOn && <span>{t(TILES_CREDIT)}</span>}
        <span className="lnk" title={offTip}>
          {md.off.length ? t("{share} % of the events with a place are on the map · {n} places without coordinates", { share, n: fmt(md.off.length) }) : t("Every event with a place is on the map")}
        </span>
      </div>
      <div ref={tip} className="tip ttip" hidden={!hs && !ha}>
        {ha && (
          <>
            <b>
              {ends[ha.from].name} → {ends[ha.to].name}
            </b>
            <br />
            <span className="dim">{t("{n} people · click: who moved this way", { n: fmt(ha.n) })}</span>
          </>
        )}
        {hs && (
          <>
            <b>{hs.name}</b>
            <br />
            <span className="dim">{t("{e} events of {p} people", { e: fmt(hs.n), p: fmt(hs.people) })}</span>
            {fact && toned && toned.tone[hover] >= 0 && (
              <>
                <br />
                <span className="dim">
                  {t(fact.name)}: {toned.tones[toned.tone[hover]].label}
                </span>
              </>
            )}
            {!fact && hs.cats && shown.crit && (
              <>
                <br />
                <span className="dim">
                  {shown.cats.map((c, k) => (hs.cats![k] ? `${c.label} ${fmt(hs.cats![k])}` : "")).filter(Boolean).slice(0, 6).join(" · ")}
                </span>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
