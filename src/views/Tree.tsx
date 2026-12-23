// The tree canvas (D25, docs/baum-leinwand.md): every person of the project on one canvas, to pan
// and zoom without steps. The view fills the window; program bar, details, colours and the small
// map float above it. Drawing is the renderer's (`src/tree/`); this file feeds it people, colours
// and the shared selection and turns pointer and keys into movements.

import { Maximize, Minus, Plus, Spline, SquareDashedMousePointer, Trees, Undo2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { data, dataRev, type Data, type Person } from "../data";
import { PersonFind } from "../components/PersonFind";
import { PersonTooltipCard } from "../components/PersonTooltip";
import { criterion, field, holds, kinSteps } from "../criteria/model";
import { partNames } from "../tree/parts";
import { addCrit, addFilter, contextMenu, life, nm, openPerson, selected, setStart, startPerson } from "../select";
import { fmt, plural, t } from "../i18n";
import { get, toast, update, useApp, type TreeParts, type Show } from "../store";
import { GEO, PLACE, type TreeModel } from "../tree/layout";
import { TREE_MAX, treeModel } from "../tree/model";
import { freshLook } from "../looks/open";
import { VIEW_ICON } from "../components/Frame";
import { nameForms } from "../tree/name";
import { css, mix } from "../canvas/color";
import { useShow } from "../canvas/useShow";
import { BareBack, Bars, CANVAS_KEYS, ColourToggle, FilterToggle, escapeCanvas, keyIsFree, PanelTools, QGroup, QRow, Quick, Tool } from "../canvas/frame";
import { TreeRenderer, type TreeText } from "../tree/render";
import { ColourPanel, FilterPanel, PanelGroup } from "../canvas/Panel";

const { W, H, PITCH } = GEO;

/** The ways to mark the family trees the tree falls into: name and what it does. */
export const PARTS_NAME: Record<TreeParts, [string, string]> = {
  off: ["Not marked", ""],
  soft: ["Quiet", "A faint area behind each"],
  strong: ["In colour", "A passing look, until you colour by something"],
};

function textOf(d: Data): TreeText {
  const kids = (p: Person) => p.fams.reduce((n, f) => n + (d.FI[f]?.ch.length ?? 0), 0);
  return {
    name: d.P.map((p) => (p.given || p.sur ? nameForms(p.given, p.sur) : [nm(p)])),
    life: d.P.map(life),
    more: d.P.map((p) => [p.bp ? d.PLACES[p.bp]?.name : "", p.occ].filter(Boolean).join(" · ").slice(0, 28)),
    stats: d.P.map((p) => [kids(p) ? plural(kids(p), "child", "children") : "", p.cites ? plural(p.cites, "citation") : ""].filter(Boolean).join(" · ")),
  };
}

const MINI_W = 230, MINI_H = 84;

/** In place of the tree when the file has more people than it can lay out (T98): says why and how
 *  to get it back, instead of freezing the window for minutes. */
export function TreeTooLarge() {
  const Icon = VIEW_ICON.tree;
  return (
    <div className="card" style={{ maxWidth: 720, margin: "4vh auto 0" }}>
      <div className="empty" style={{ textAlign: "left", padding: "22px 10px 16px", display: "flex", alignItems: "center", gap: 12 }}>
        <Icon size={22} />
        <span className="grow">{t("The tree lays out every person of the file at once; with {n} people that would take minutes. It is offered up to {max} people. A time window that hides the early centuries can bring it below that.", { n: fmt(data().P.length), max: fmt(TREE_MAX) })}</span>
        <button className="btn" onClick={() => update({ dialog: "window" })}>
          {t("Time window …")}
        </button>
      </div>
    </div>
  );
}

export function Tree() {
  const s = useApp();
  const rev = dataRev();
  const d = data();
  // The tree is laid out around the start person: its father's side left, its mother's side right
  const start = startPerson()?.id ?? null;
  useEffect(() => {
    // The tree opens with a person in hand: the one looked at last, else the start of the project
    const now = get().inspect;
    if (start && now?.type !== "person") update({ inspect: { type: "person", id: start } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `rev` counts every change of the data
  const model = useMemo<TreeModel>(() => treeModel(d, rev, start, s.treeTwice), [rev, start, s.treeTwice]);
  // Somebody may stand in the tree twice: what is known per person is spread over the places
  const perPlace = <T,>(of: ArrayLike<T>): T[] => Array.from(model.who, (p) => of[p]);
  const text = useMemo((): TreeText => {
    const x = textOf(d);
    return { name: perPlace(x.name), life: perPlace(x.life), more: perPlace(x.more), stats: perPlace(x.stats) };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rev, model]);
  // Family trees in colour are a look at the whole, not a view to work in: while it is on, the
  // people carry one colour, or two meanings of colour would lie on each other. What they were
  // coloured by is kept and comes back with the quiet areas; choosing a colour for the people
  // ends the look.
  const partsInColour = s.treeParts === "strong" && model.parts.n > 0;
  const { roles, within, shown, fixed, live, setLive } = useShow(partsInColour);
  const fill = useMemo(() => ({ cats: shown.cats, cat: Uint8Array.from(model.who, (p) => shown.cat[p]) }), [shown, model]);
  // The family trees the tree falls into: each named after the surname most of its people carry
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const partTitle = useMemo(() => partNames(d, model, t("Family tree")).map((x, k) => (x ? `${x} · ${fmt(model.parts.size[k])}` : "")), [rev, model]);
  const hits = useMemo(() => {
    const c = live && criterion(live.id);
    if (!within && !c) return null;
    return Uint8Array.from(model.who, (p) => ((!within || within[p]) && (!c || holds(c, live!, d, p)) ? 1 : 0));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rev, within, live, model]);
  const hitCount = useMemo(() => (hits ? hits.subarray(0, model.people).reduce((n, x) => n + x, 0) : 0), [hits, model]);
  /** The place last clicked or walked to: of somebody with two places, that one is the chosen one. */
  const lastPlace = useRef(-1);
  const index = useMemo(() => new Map(d.P.map((p, i) => [p.id, i])), [d]);

  const cv = useRef<HTMLCanvasElement>(null);
  const R = useRef<TreeRenderer | null>(null);
  const tip = useRef<HTMLDivElement>(null);
  const band = useRef<HTMLDivElement>(null);
  const mini = useRef<HTMLCanvasElement>(null);
  const miniView = useRef<HTMLDivElement>(null);
  const zoomLabel = useRef<HTMLSpanElement>(null);
  const hud = useRef<HTMLSpanElement>(null);
  const [hover, setHover] = useState(-1);
  const [hoverPart, setHoverPart] = useState(-1);
  const [rect, setRect] = useState(false);
  // The search for one person: it chooses and drives there, it narrows nothing
  const findBox = useRef<HTMLInputElement>(null);
  const rectMode = useRef(false);
  rectMode.current = rect;

  // The renderer lives as long as the view; the canvas follows the size of the window
  useEffect(() => {
    const r = (R.current = new TreeRenderer(cv.current!));
    r.stripRight = MINI_W + 22;
    // The preview only (see main.tsx): the renderer readable from outside, for test scripts
    const kd = (window as { kd?: Record<string, unknown> }).kd;
    if (kd) kd.tree = r;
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
    r.setModel(model, text);
    r.resize();
    r.fitAll(false);
  }, [model, text]);
  useEffect(() => {
    // The lines are mixed from ground and ink, so that they sit back in every theme
    R.current!.setColors({ ...roles, edge: mix(roles.bg, roles.ink3, 0.75), edgeDim: mix(roles.bg, roles.ink3, 0.2), couple: roles.ink2 }, getComputedStyle(document.body).fontFamily);
  }, [roles, model]);
  useEffect(() => {
    const r = R.current!;
    r.setFill(fill.cat, fill.cats.map((c) => c.rgb));
    r.setStroke(new Uint8Array(model.n), [roles.line]);
    r.setMarks(shown.marks ? Uint8Array.from(model.who, (p) => shown.marks![p]) : null, roles.warn);
  }, [fill, shown, roles, model]);
  // Whose lines stand out: those of a relation that is shown (ancestors, a way between two), else
  // the kin of the chosen person as far as asked for
  const chosenId = s.inspect?.type === "person" ? s.inspect.id : null;
  const trace = useMemo(() => {
    const c = shown.crit;
    let on: (p: number) => boolean;
    if (c?.lines && c.kind === "flag") {
      const f = field(c, d, shown.ref, shown.ref2).flag!, a = shown.ref ? index.get(shown.ref) : -1;
      on = (p) => !!f[p] || p === a;
    } else if (chosenId && s.treeKin > 0 && index.has(chosenId)) {
      const near = kinSteps(d, chosenId, s.treeKin >= 99 ? Infinity : s.treeKin);
      on = (p) => near.has(d.P[p].id);
    } else return null;
    return Uint8Array.from(model.who, (p) => (on(p) ? 1 : 0));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rev, shown, chosenId, s.treeKin, model, index]);
  // While something is narrowed, the strip says how many of each family tree are among the hits
  const stripTitle = useMemo(() => {
    if (!hits) return partTitle;
    const n = new Int32Array(model.parts.n);
    for (let p = 0; p < model.people; p++) if (hits[p] && model.part[p] >= 0) n[model.part[p]]++;
    return partTitle.map((x, k) => (x ? `${x.split(" · ")[0]} · ${t("{n} of {all}", { n: fmt(n[k]), all: fmt(model.parts.size[k]) })}` : ""));
  }, [partTitle, hits, model]);
  useEffect(() => {
    R.current!.setAreas(stripTitle, roles.series);
  }, [stripTitle, roles]);
  useEffect(() => {
    const r = R.current!;
    r.match = hits;
    r.trace = trace;
    r.matchLines = !live && !!(s.sel.anc || s.sel.branch || Object.keys(s.sel.crit ?? {}).some((id) => criterion(id)?.group === "kin" && criterion(id)?.kind === "flag"));
    // Where one person stands twice is the question itself: every pair gets its bow
    r.twinLinks = shown.crit?.id === "twice" || shown.crit?.id === "bridge";
    const chosen = s.inspect?.type === "person" ? (index.get(s.inspect.id) ?? -1) : -1;
    r.sel = chosen >= 0 && model.who[lastPlace.current] === chosen ? lastPlace.current : chosen;
    r.lines = s.treeLines;
    r.areas = s.treeParts === "off" ? 0 : s.treeParts === "soft" ? 1 : 2;
    r.view.stretch = s.treeStretch;
    r.view.bands = s.treeBands;
    r.view.clamp();
    r.requestRender();
  }, [hits, trace, shown, live, s.sel, s.inspect, index, s.treeLines, s.treeParts, s.treeStretch, s.treeBands, model]);

  // The small map: every person a mark, the highlighted in full colour
  useEffect(() => {
    const c = mini.current!, ctx = c.getContext("2d")!, dpr = window.devicePixelRatio || 1;
    c.width = MINI_W * dpr;
    c.height = MINI_H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = css(roles.panel);
    ctx.fillRect(0, 0, MINI_W, MINI_H);
    if (!model.n) return;
    const kx = MINI_W / model.width, rh = MINI_H / model.rows, w = Math.max(1, W * kx);
    for (const pass of hits ? [0, 1] : [1])
      for (let r = 0; r < model.rows; r++) {
        const ids = model.rowIds[r], xs = model.rowX[r];
        for (let i = 0; i < ids.length; i++) {
          if (hits && hits[ids[i]] !== pass) continue;
          const rgb = fill.cats[fill.cat[ids[i]]].rgb;
          ctx.fillStyle = css(pass ? rgb : mix(roles.panel, rgb, 0.18));
          ctx.fillRect(xs[i] * kx, r * rh + 1, w, Math.max(1, rh - 2));
        }
      }
  }, [model, fill, hits, roles]);
  // After every frame: where the window is on the small map, and the figures below
  useEffect(() => {
    const r = R.current!;
    let shown = 0;
    r.onFrame = (g) => {
      if (!model.n) return;
      const kx = MINI_W / model.width, ky = MINI_H / (model.rows * PITCH);
      const cl = (x: number, hi: number) => Math.max(0, Math.min(hi, x));
      const x0 = cl((-g.ox / g.s) * kx, MINI_W), x1 = cl(((r.view.w - g.ox) / g.s) * kx, MINI_W);
      const y0 = cl((-g.oy / g.sy) * ky, MINI_H), y1 = cl(((r.view.h - g.oy) / g.sy) * ky, MINI_H);
      const mv = miniView.current;
      if (mv) {
        mv.style.transform = `translate(${x0}px,${y0}px)`;
        mv.style.width = `${Math.max(3, x1 - x0)}px`;
        mv.style.height = `${Math.max(3, y1 - y0)}px`;
      }
      const now = performance.now();
      if (now - shown < 200) return;
      shown = now;
      if (zoomLabel.current) zoomLabel.current.textContent = `${Math.round(g.s * 100)} %`;
      if (hud.current) hud.current.textContent = t("{n} of {all} marks in view · drawn in {ms} ms", { n: fmt(r.stats.visible), all: fmt(model.n), ms: r.stats.ms.toFixed(1) });
    };
    r.requestRender();
  }, [model]);

  // ---- What the buttons and keys do ----
  const act = useMemo(() => {
    const r = () => R.current!;
    const mid = (): [number, number] => [r().view.w / 2, r().view.h / 2];
    return {
      fit: () => (r().remember(), r().fitAll()),
      in: () => r().wheelZoom(...mid(), 1.6),
      out: () => r().wheelZoom(...mid(), 1 / 1.6),
      one: () => {
        const [cx, cy] = r().sel >= 0 ? r().center(r().sel) : [r().view.cam.cx, r().view.cam.cy];
        r().remember();
        r().flyTo({ cx, cy, s: 1 }, 380);
      },
      back: () => r().back(),
      rect: () => setRect((on) => !on),
      /** To a person found by name: chosen, and the window drives there at the size it has. */
      find: (p: number) => {
        lastPlace.current = p;
        openPerson(data().P[p].id);
        const [cx, cy] = r().center(p);
        r().remember();
        r().flyTo({ cx, cy, s: r().view.cam.s }, 520);
      },
      /** From hit to hit, from left to right through the tree. */
      hit: (dir: number) => {
        const m = r().match, tm = r().m;
        if (!m || !tm) return;
        const list: number[] = [];
        for (let p = 0; p < tm.people; p++) if (m[p]) list.push(p);
        if (!list.length) return;
        list.sort((a, b) => tm.X[a] - tm.X[b] || tm.row[a] - tm.row[b]);
        const at = list.indexOf(r().sel < tm.people ? r().sel : tm.who[r().sel]);
        const p = list[at < 0 ? (dir > 0 ? 0 : list.length - 1) : (at + dir + list.length) % list.length];
        lastPlace.current = p;
        openPerson(data().P[p].id);
        const [cx, cy] = r().center(p);
        r().remember();
        r().flyTo({ cx, cy, s: r().view.cam.s }, 420);
      },
      /** To a person: chosen, details open, in the middle at a size to read. */
      goTo: (p: number) => {
        const [cx, cy] = r().center(p);
        r().remember();
        r().flyTo({ cx, cy, s: Math.max(r().view.cam.s, 0.9) }, 380);
      },
      /** The window on everybody the selection highlights. */
      showHits: () => {
        const m = r().match, tm = r().m;
        if (!m || !tm) return;
        let x0 = Infinity, x1 = -Infinity, r0 = Infinity, r1 = -Infinity;
        for (let p = 0; p < tm.n; p++)
          if (m[p]) {
            x0 = Math.min(x0, tm.X[p]);
            x1 = Math.max(x1, tm.X[p] + W);
            r0 = Math.min(r0, tm.row[p]);
            r1 = Math.max(r1, tm.row[p]);
          }
        if (x0 === Infinity) return;
        r().remember();
        r().flyTo(r().view.rectTarget(x0, r0 * PITCH, x1, r1 * PITCH + H, 60), 420);
      },
      measure: async () => {
        const x = await r().measure();
        const f = (n: number) => n.toFixed(1);
        toast(t("Drawing {a} ms (95 % under {b} ms), frames every {c} ms (95 % under {e} ms)", { a: f(x.draw), b: f(x.draw95), c: f(x.frame), e: f(x.frame95) }));
      },
    };
  }, []);

  // A look brings whom it highlights into view, once the canvas knows them and its size
  const looked = useRef(-1);
  useEffect(() => {
    if (!s.look || looked.current === s.look.n) return;
    looked.current = s.look.n;
    if (freshLook() && hits) requestAnimationFrame(() => R.current && act.showHits());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.look, hits]);

  // ---- Pointer ----
  const drag = useRef<{ x: number; y: number; x0: number; y0: number; moved: boolean; rect: boolean } | null>(null);
  const local = (e: { clientX: number; clientY: number }): [number, number] => {
    const b = cv.current!.getBoundingClientRect();
    return [e.clientX - b.left, e.clientY - b.top];
  };
  const point = (p: number, e?: { clientX: number; clientY: number }) => {
    const r = R.current!;
    // On a title in the strip along the lower edge: that family tree alone shows in colour, as long as the pointer stays
    const strip = e && !drag.current ? r.stripAt(...local(e)) : -1;
    if (strip >= 0) p = -1;
    if (strip !== r.soloArea) {
      r.soloArea = strip;
      r.requestRender();
    }
    if (p !== r.hover) {
      r.hover = p;
      r.requestRender();
      setHover(p);
    }
    const tw = p >= 0 && e && !drag.current ? r.twinMarkAt(...local(e)) : -1;
    if (tw !== r.hoverTwin) {
      r.hoverTwin = tw;
      r.requestRender();
    }
    // Beside the people the pointer is on the area of a family tree: its outline answers, the tooltip names it
    const area = strip >= 0 ? strip : p < 0 && e && !drag.current ? r.areaAt(...local(e)) : -1;
    if (area !== r.hoverArea) {
      r.hoverArea = area;
      r.requestRender();
      setHoverPart(area);
    }
    const el = tip.current;
    if (el && e && (p >= 0 || area >= 0)) {
      el.style.left = `${Math.min(e.clientX + 14, window.innerWidth - el.offsetWidth - 8)}px`;
      el.style.top = `${Math.min(e.clientY + 16, window.innerHeight - el.offsetHeight - 8)}px`;
    }
    cv.current!.style.cursor = rectMode.current ? "crosshair" : p >= 0 ? "pointer" : strip >= 0 ? "default" : "grab";
  };
  const down = (e: React.PointerEvent) => {
    if (e.button === 2) return;
    try {
      cv.current!.setPointerCapture(e.pointerId);
    } catch {
      // A pointer that is already gone
    }
    drag.current = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, moved: false, rect: e.button === 0 && (rectMode.current || e.shiftKey) };
    point(-1);
  };
  const move = (e: React.PointerEvent) => {
    const g = drag.current, r = R.current!;
    if (!g) return point(r.pick(...local(e)), e);
    if (!g.moved && Math.hypot(e.clientX - g.x0, e.clientY - g.y0) < 4) return;
    g.moved = true;
    if (g.rect) {
      const b = band.current!;
      b.hidden = false;
      b.style.left = `${Math.min(e.clientX, g.x0)}px`;
      b.style.top = `${Math.min(e.clientY, g.y0)}px`;
      b.style.width = `${Math.abs(e.clientX - g.x0)}px`;
      b.style.height = `${Math.abs(e.clientY - g.y0)}px`;
    } else {
      r.panBy(e.clientX - g.x, e.clientY - g.y);
      cv.current!.style.cursor = "grabbing";
    }
    g.x = e.clientX;
    g.y = e.clientY;
  };
  const up = (e: React.PointerEvent) => {
    const g = drag.current, r = R.current!;
    drag.current = null;
    band.current!.hidden = true;
    if (!g || e.type === "pointercancel") return;
    if (!g.moved) {
      const [lx, ly] = local(e);
      const tw = r.twinMarkAt(lx, ly);
      if (tw >= 0 && model.twin[tw] >= 0) {
        // Clicking the twin-place badge flies straight to the person's counterpart
        const q = model.twin[tw];
        lastPlace.current = q;
        r.sel = q;
        openPerson(d.P[model.who[q]].id);
        const [cx, cy] = r.center(q);
        r.remember();
        r.flyTo({ cx, cy, s: r.view.cam.s }, 380);
        return;
      }
      const p = r.pick(lx, ly);
      lastPlace.current = p;
      if (p >= 0) openPerson(d.P[model.who[p]].id);
      else if (s.inspect?.type === "person") update({ inspect: null });
      return;
    }
    if (g.rect && Math.abs(e.clientX - g.x0) > 8 && Math.abs(e.clientY - g.y0) > 8) {
      const a = local({ clientX: Math.min(e.clientX, g.x0), clientY: Math.min(e.clientY, g.y0) });
      const b = local({ clientX: Math.max(e.clientX, g.x0), clientY: Math.max(e.clientY, g.y0) });
      const [ax, ay] = r.view.worldAt(...a), [bx, by] = r.view.worldAt(...b);
      r.remember();
      r.flyTo(r.view.rectTarget(ax, ay, bx, by, 10), 380);
      setRect(false);
    }
  };
  // The wheel must be allowed to stop the page from scrolling: React listens passively
  useEffect(() => {
    const el = cv.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = R.current!;
      point(-1);
      const line = e.deltaMode === 1 ? 33 : 1;
      if (e.shiftKey && !e.ctrlKey) return r.panBy(-(e.deltaY || e.deltaX) * line, 0);
      // A pinch on the touchpad comes as a wheel with Ctrl and small steps
      r.wheelZoom(...local(e), Math.exp(-e.deltaY * line * (e.ctrlKey ? 0.012 : 0.0022)));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `point` only reads refs
  }, []);

  // ---- Keyboard ----
  useEffect(() => {
    const held = new Set<string>();
    const speed = () => {
      const r = R.current;
      if (!r) return;
      const v = held.has("Shift") ? 2600 : 900;
      r.vel.x = ((held.has("ArrowRight") ? 1 : 0) - (held.has("ArrowLeft") ? 1 : 0)) * v;
      r.vel.y = ((held.has("ArrowDown") ? 1 : 0) - (held.has("ArrowUp") ? 1 : 0)) * v;
      r.requestRender();
    };
    // From the chosen person to a parent, a child, the neighbour in the row
    const walk = (key: string) => {
      const r = R.current!, m = r.m!, p = r.sel;
      if (p < 0) return;
      const ids = m.rowIds[m.row[p]];
      let q = -1;
      if (key === "ArrowUp" && m.famc[p] >= 0) q = m.fam.h[m.famc[p]] >= 0 ? m.fam.h[m.famc[p]] : m.fam.w[m.famc[p]];
      if (key === "ArrowDown") q = m.fams[p].map((f) => m.fam.ch[f][0]).find((c) => c != null) ?? -1;
      if (key === "ArrowLeft") q = ids[m.pos[p] - 1] ?? -1;
      if (key === "ArrowRight") q = ids[m.pos[p] + 1] ?? -1;
      // The other place of somebody who stands in the tree twice
      if (key === "x") q = m.twin[p];
      if (q < 0) return;
      lastPlace.current = q;
      r.sel = q;
      openPerson(data().P[m.who[q]].id);
      const [cx, cy] = r.center(q);
      if (key === "x") r.remember();
      r.flyTo({ cx, cy, s: r.view.cam.s }, key === "x" ? 380 : 180);
    };
    const KEYS: Record<string, () => void> = {
      "+": act.in, "=": act.in, "-": act.out, "0": act.fit, Home: act.fit, "1": act.one, z: act.rect, Backspace: act.back, t: act.showHits,
      h: () => update((st) => ({ treeStretch: !st.treeStretch })),
      l: () => update((st) => ({ treeLines: !st.treeLines })),
      g: () => update((st) => ({ treeBands: !st.treeBands })),
      d: () => update((st) => ({ treeTwice: !st.treeTwice })),
      ...CANVAS_KEYS,
      x: () => walk("x"),
      M: () => void act.measure(),
      n: () => act.hit(1),
      N: () => act.hit(-1),
      "/": () => findBox.current?.focus(),
      f: () => findBox.current?.focus(),
    };
    const keydown = (e: KeyboardEvent) => {
      if (!R.current || !keyIsFree()) return;
      if (e.key === "Escape") {
        if (rectMode.current) setRect(false);
        else escapeCanvas();
        return;
      }
      if (e.key.startsWith("Arrow")) {
        if (e.altKey || e.metaKey) return;
        e.preventDefault();
        if (e.ctrlKey) return walk(e.key);
        held.add(e.key);
        return speed();
      }
      if (e.key === "Shift") return void (held.add("Shift"), speed());
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Enter" && R.current!.sel >= 0) return act.goTo(R.current!.sel);
      const run = KEYS[e.key];
      if (run) {
        e.preventDefault();
        run();
      }
    };
    const keyup = (e: KeyboardEvent) => {
      if (held.delete(e.key)) speed();
    };
    const blur = () => {
      held.clear();
      speed();
    };
    window.addEventListener("keydown", keydown);
    window.addEventListener("keyup", keyup);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("keyup", keyup);
      window.removeEventListener("blur", blur);
    };
  }, [act]);

  // The right button on a person: questions that start from it
  const menu = (e: React.MouseEvent) => {
    e.preventDefault();
    const p = R.current!.pick(...local(e));
    if (p < 0) return;
    const q = d.P[model.who[p]], born = q.bp ? d.PLACES[q.bp]?.name : "";
    // The chosen person is the first of a relation between two
    const other = chosenId && chosenId !== q.id ? d.PI[chosenId] : null;
    // Showing something ends the look at the family trees in colour (D27)
    const look = (show: Show) => update({ show, ...(partsInColour ? { treeParts: "soft" as const } : {}) });
    contextMenu(e, [
      { head: nm(q) },
      { label: t("Details"), run: () => openPerson(q.id) },
      { hr: true },
      // Two kinds of action, each with its word in front: "Narrow down" changes the filter of all
      // views, "Show" only what the tree marks
      { label: t("Narrow down: ancestors"), run: () => addFilter("anc", q.id) },
      { label: t("Narrow down: descendants"), run: () => addFilter("branch", q.id) },
      { label: t("Narrow down: blood relatives"), run: () => addCrit("blood", true, q.id) },
      { hr: true },
      { label: t("Show: father's and mother's side"), run: () => look({ id: "side", ref: q.id }) },
      { label: t("Show: lines to the ancestors"), run: () => look({ id: "ancestors", ref: q.id }) },
      { label: t("Show: how closely related to this person"), run: () => look({ id: "kin-steps", ref: q.id }) },
      ...(other ? [{ hr: true as const }, { label: t("Show: way from {name} to here", { name: nm(other) }), run: () => look({ id: "path", ref: other.id, ref2: q.id }) }, { label: t("Show: common ancestors with {name}", { name: nm(other) }), run: () => look({ id: "common-ancestors", ref: other.id, ref2: q.id }) }] : []),
      { hr: true },
      ...(q.sur ? [{ label: t("Narrow down: surname {v}", { v: q.sur }), run: () => addFilter("surname", q.sur) }] : []),
      ...(born ? [{ label: t("Narrow down: born in {place}", { place: born }), run: () => addCrit("birth-place", born) }] : []),
      ...(q.occ ? [{ label: t("Narrow down: occupation {v}", { v: q.occ }), run: () => addFilter("occ", q.occ) }] : []),
      { hr: true },
      s.start === q.id ? { label: t("No longer home person"), run: () => setStart(null) } : { label: t("As home person"), run: () => setStart(q.id) },
    ]);
  };
  const miniGo = (e: React.PointerEvent) => {
    const b = mini.current!.getBoundingClientRect();
    R.current!.jumpTo(((e.clientX - b.left) / MINI_W) * model.width, ((e.clientY - b.top) / MINI_H) * model.rows * PITCH);
  };
  const hp = hover >= 0 && hover < model.n ? d.P[model.who[hover]] : null;
  const hk = hp ? model.kind[hover] : 0;
  const ownTree = hp && s.treeParts !== "off" && model.part[hover] >= 0 ? partTitle[model.part[hover]] : "";
  const areaTip = useMemo(() => {
    if (hoverPart < 0 || hoverPart >= model.parts.n || !partTitle[hoverPart]) return null;
    const seen = new Set<number>();
    let minY = Infinity, maxY = -Infinity, minG = Infinity, maxG = -Infinity, inFilter = 0;
    const placeCounts = new Map<string, number>();
    const surCounts = new Map<string, number>();
    const bridges: string[] = [];
    const bridgeSeen = new Set<number>();

    for (let i = 0; i < model.n; i++) {
      if (model.part[i] !== hoverPart) continue;
      const wi = model.who[i];
      const p = d.P[wi];
      if (!p) continue;
      if (model.row[i] < minG) minG = model.row[i];
      if (model.row[i] > maxG) maxG = model.row[i];

      // Bridge person joining this family tree to another part
      const tw = model.twin[i];
      if (tw >= 0 && model.part[tw] !== hoverPart && !bridgeSeen.has(wi)) {
        bridgeSeen.add(wi);
        if (bridges.length < 2) bridges.push(nm(p));
      }

      if (seen.has(wi)) continue;
      seen.add(wi);
      if (within && within[wi]) inFilter++;
      if (p.by != null && p.bq !== "none") {
        if (p.by < minY) minY = p.by;
        if (p.by > maxY) maxY = p.by;
      }
      if (p.dy != null && p.dq !== "none" && p.dy > maxY) maxY = p.dy;
      if (p.bp && d.PLACES[p.bp]) {
        const pn = d.PLACES[p.bp].name;
        placeCounts.set(pn, (placeCounts.get(pn) ?? 0) + 1);
      }
      if (p.sur) surCounts.set(p.sur, (surCounts.get(p.sur) ?? 0) + 1);
    }

    const topPlaces = [...placeCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map((x) => x[0]);
    const topSurs = [...surCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => x[0]);
    const gens = minG <= maxG ? maxG - minG + 1 : 0;
    return {
      name: partTitle[hoverPart].split(" · ")[0],
      n: model.parts.size[hoverPart],
      span: minY <= maxY ? `${minY} – ${maxY}` : null,
      gens,
      places: topPlaces.join(", "),
      surnames: topSurs.length > 1 ? topSurs.join(", ") : "",
      bridges: bridges.join(", "),
      inFilter: within ? inFilter : null,
    };
  }, [hoverPart, model, partTitle, d, within]);
  // Somebody with two places joins two family trees: the other one by name
  let otherTree = "";
  if (hp && s.treeParts !== "off")
    for (let q = model.twin[hover], i = 0; q >= 0 && q !== hover && i < 8 && !otherTree; q = model.twin[q], i++)
      if (model.part[q] !== model.part[hover]) otherTree = partTitle[model.part[q]] ?? "";
  const parents = hp?.famc ? [d.FI[hp.famc]?.h, d.FI[hp.famc]?.w].map((id) => (id ? d.PI[id] : null)).filter((p): p is Person => !!p) : [];
  const refId = (s.inspect?.type === "person" ? s.inspect.id : null) ?? start;
  // The family trees in colour are a colouring of their own (D27): the first group of the colour panel
  const [treesOpen, setTreesOpen] = useState(true);
  // Open at first and then as left: its own state, or opening a question would open it again
  const treesColour = () => (
    <PanelGroup name="Family trees" open={treesOpen} toggle={() => setTreesOpen(!treesOpen)}>
      {(Object.keys(PARTS_NAME) as TreeParts[]).map((k) => (
        <div key={k} role="button" className={`row crit ${s.treeParts === k ? "on" : ""}`} onClick={() => update({ treeParts: k })} title={PARTS_NAME[k][1] ? t(PARTS_NAME[k][1]) : undefined}>
          <Trees size={13} />
          <span className="tx">{t(PARTS_NAME[k][0])}</span>
        </div>
      ))}
    </PanelGroup>
  );
  return (
    <div className={`tree ${s.canvasBare ? "bare" : ""}`}>
      <canvas ref={cv} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => !drag.current && point(-1)} onDoubleClick={(e) => (R.current!.remember(), R.current!.wheelZoom(...local(e), e.shiftKey ? 0.4 : 2.5))} onContextMenu={menu} />
      <BareBack />
      <Bars
        left={<FilterToggle />}
        mid={
          <>
            <Tool k="0" title="The whole tree" run={act.fit}>
              <Maximize size={16} />
            </Tool>
            <Tool k="-" title="Smaller" run={act.out}>
              <Minus size={16} />
            </Tool>
            <span className="zoom" ref={zoomLabel} />
            <Tool k="+" title="Larger" run={act.in}>
              <Plus size={16} />
            </Tool>
            <button className="ib txt" onClick={act.one} title={`${t("Size to read")} (1)`}>
              1:1
            </button>
            <Tool k="Z" title="Draw a rectangle and zoom into it; also Shift+drag" on={rect} run={act.rect}>
              <SquareDashedMousePointer size={16} />
            </Tool>
            <Tool k="⌫" title="Previous view" run={act.back}>
              <Undo2 size={16} />
            </Tool>
            <i />
            <Tool k="L" title="Lines; far out they step back by themselves" on={s.treeLines} run={() => update({ treeLines: !s.treeLines })}>
              <Spline size={16} />
            </Tool>
            <i />
            <PersonFind onPick={(p) => act.find(p)} box={findBox} />
            <i />
            <Quick title="How the tree is drawn">
              <QGroup title="Lines of kinship" note="A click on a person makes the lines to its relatives stand out.">
                <label className="qsel">
                  <select value={s.treeKin} onChange={(e) => update({ treeKin: +e.target.value })}>
                    {[0, 1, 2, 3, 4, 6, 99].map((n) => (
                      <option key={n} value={n}>
                        {n === 0 ? t("off") : n === 99 ? t("all relatives") : n === 1 ? t("1 step (parents, siblings, partners, children)") : t("{n} steps", { n })}
                      </option>
                    ))}
                  </select>
                </label>
              </QGroup>
              <QGroup title="Married into another branch">
                <QRow k="D" on={s.treeTwice} title="Show twice" hint="Beside the partner and among the own siblings" run={() => update({ treeTwice: !s.treeTwice })} />
              </QGroup>
              <QGroup title="Zoomed far out">
                <QRow k="H" on={s.treeStretch} title="Fill the window's height" hint="Instead of a thin strip" run={() => update({ treeStretch: !s.treeStretch })} />
                <QRow k="G" on={s.treeBands} title="Men above, women below" hint="One band per generation" run={() => update({ treeBands: !s.treeBands })} />
              </QGroup>
            </Quick>
            <i />
            <PanelTools />
          </>
        }
        right={<ColourToggle />}
      />
      {s.canvasFilter && <FilterPanel refId={refId} within={within} onLive={setLive} />}
      {s.canvasColour && <ColourPanel shown={fixed} rests={partsInColour} refId={refId} within={within} before={model.parts.n > 0 ? treesColour : undefined} onLive={setLive} />}
      <div className="tfloat tmini">
        <canvas ref={mini} style={{ width: MINI_W, height: MINI_H }} onPointerDown={(e) => (e.currentTarget.setPointerCapture(e.pointerId), miniGo(e))} onPointerMove={(e) => e.buttons && miniGo(e)} />
        <div ref={miniView} className="mv" />
      </div>
      <div className="tstatus">
        <span>
          {plural(model.people, "person", "people")} · {plural(model.rows, "generation")}
          {/* The filter greys the others here (docs/filter-rueckmeldung.md, B5): say how many */}
          {s.people && Object.keys(s.sel).length > 0 && ` · ${t("{n} grey: not in the filter", { n: fmt(Math.max(0, model.people - selected().people.length)) })}`}
          {hits && (
            <>
              {" · "}
              <span className="lnk" onClick={act.showHits} title={`${t("Show the highlighted people")} (T)`}>
                {t("{n} highlighted", { n: fmt(hitCount) })}
              </span>
            </>
          )}
        </span>
        <span ref={hud} className="lnk" onClick={() => void act.measure()} title={`${t("Measure: a flight through the tree, every frame timed")} (Shift+M)`} />
      </div>
      <div ref={tip} className="ttip-card" hidden={!hp && !areaTip}>
        {!hp && areaTip && (
          <div className="ptip-body" style={{ borderLeftColor: "var(--sx-accent)" }}>
            <div className="gt-name">{t("Family tree {name}", { name: areaTip.name })}</div>
            <div className="gt-role">
              {plural(areaTip.n, "person", "people")}
              {areaTip.gens > 1 ? ` · ${plural(areaTip.gens, "generation")}` : ""}
            </div>
            <dl className="gt-kv">
              {areaTip.span && (
                <>
                  <dt>{t("Period")}</dt>
                  <dd>{areaTip.span}</dd>
                </>
              )}
              {areaTip.places && (
                <>
                  <dt>{t("Main places")}</dt>
                  <dd>{areaTip.places}</dd>
                </>
              )}
              {areaTip.surnames && (
                <>
                  <dt>{t("Surnames")}</dt>
                  <dd>{areaTip.surnames}</dd>
                </>
              )}
              {areaTip.bridges && (
                <>
                  <dt>{t("Connected via")}</dt>
                  <dd>{areaTip.bridges}</dd>
                </>
              )}
            </dl>
            {areaTip.inFilter != null && (
              <div className="gt-ov">
                {t("{n} of {all} in filter", { n: fmt(areaTip.inFilter), all: fmt(areaTip.n) })}
              </div>
            )}
          </div>
        )}
        {hp && (
          <PersonTooltipCard
            person={hp}
            extra={[
              { k: t("Parents"), v: parents.length ? parents.map(nm).join(", ") : t("The file names no parents") },
              ...(ownTree ? [{ k: t("Family tree"), v: ownTree }] : []),
            ]}
            note={
              model.twin[hover] >= 0 ? (
                <>
                  {hk === PLACE.SIBLING
                    ? t("Second place, among the siblings; the person stands with the partner (X)")
                    : hk === PLACE.FAMILY
                      ? t("Place in a further family: adopted, step-parents or named there too (X)")
                      : t("Stands in the tree more than once (X: the other place)")}
                  {otherTree ? ` · ${t("Also stands in the family tree {name}", { name: otherTree })}` : ""}
                </>
              ) : undefined
            }
          />
        )}
      </div>
      <div ref={band} className="tband" hidden />
    </div>
  );
}
