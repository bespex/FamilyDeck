// The panels of the canvases (docs/leinwand-leisten.md): filtering on the left says who counts, in
// every view; colouring on the right says how the canvas looks and changes no number. Both list the
// same criteria by question (docs/baum-filter.md); the click does one thing in each.

import { ChevronDown, ChevronRight, ChevronUp, CircleDot, Eye, EyeOff, Filter, FunnelX, Palette, Pause, Play, Search, SlidersHorizontal, Tags, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { criteria, field, GROUPS, type Criterion, type Group } from "../criteria/model";
import { data } from "../data";
import { addCrit, from, nm, selected, setSel } from "../select";
import { fmt, t } from "../i18n";
import { update, useApp, type CritCond, type Show } from "../store";
import { CondList, LevelSwitch } from "../components/Selection";
import { css } from "./color";
import { KIND_WORD, valuesOf, type Shown } from "./show";

// How a criterion shows, as a sign: colours, a run, marks; filtering, values to pick instead of colours
const KIND_ICON = { cat: Palette, num: SlidersHorizontal, flag: CircleDot } as const;
const PICK_ICON = { cat: Tags, num: SlidersHorizontal, flag: CircleDot } as const;

export interface Live {
  id: string;
  v: CritCond["v"];
  ref?: string;
  ref2?: string;
  blank?: true;
}

/** A range of a figure: two handles, behind them how the values spread. The tree follows while a
 *  handle moves; letting go narrows. Playing lets a window run through the values: who is born
 *  decade by decade, who reached which age. */
function Range({ lo, hi, hist, blanks, onLive, onSet }: { lo: number; hi: number; hist: number[]; blanks: number; onLive: (r: [number, number] | null, blank: boolean) => void; onSet: (r: [number, number], blank: boolean) => void }) {
  const [r, setR] = useState<[number, number]>([lo, hi]);
  const [blank, setBlank] = useState(false);
  const [playing, setPlaying] = useState(false);
  const a = Math.max(lo, Math.min(r[0], hi)), b = Math.max(a, Math.min(r[1], hi));
  const top = Math.max(1, ...hist), span = Math.max(1, hi - lo);
  const whole = a === lo && b === hi;
  const move = (next: [number, number]) => (setR(next), onLive(next[0] === lo && next[1] === hi ? null : next, blank));
  // Letting go keeps the range as a look at the tree; the funnel makes a filter of it, as everywhere
  const done = () => {};
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => onLive(null, false), []);
  const track = useRef<HTMLDivElement>(null);
  // What the pointer holds: an end, or the whole range at the value it was taken at
  const held = useRef<{ what: "a" | "b" | "move"; from: number; a: number; b: number } | null>(null);
  const valueAt = (e: React.PointerEvent) => {
    const box = track.current!.getBoundingClientRect();
    return lo + Math.max(0, Math.min(1, (e.clientX - box.left) / box.width)) * span;
  };
  const grab = (e: React.PointerEvent) => {
    const box = track.current!.getBoundingClientRect(), x = e.clientX - box.left;
    const xa = ((a - lo) / span) * box.width, xb = ((b - lo) / span) * box.width;
    // Under the bar is the grip; on it the ends win within reach, the piece between moves
    const onGrip = e.clientY - box.top > 12 && x > (xa + xb) / 2 - 14 && x < (xa + xb) / 2 + 14;
    const what = onGrip ? "move" : Math.abs(x - xa) <= 7 && x <= (xa + xb) / 2 ? "a" : Math.abs(x - xb) <= 7 ? "b" : x > xa && x < xb ? "move" : x < xa ? "a" : "b";
    held.current = { what, from: valueAt(e), a, b };
    e.currentTarget.setPointerCapture(e.pointerId);
    setPlaying(false);
    if (what !== "move") pull(e);
  };
  const pull = (e: React.PointerEvent) => {
    const h = held.current;
    if (!h) return;
    const v = valueAt(e);
    if (h.what === "a") move([Math.min(Math.round(v), b), b]);
    else if (h.what === "b") move([a, Math.max(Math.round(v), a)]);
    else {
      const by = Math.max(lo - h.a, Math.min(hi - h.b, Math.round(v - h.from)));
      move([h.a + by, h.b + by]);
    }
  };
  const drop = () => held.current && ((held.current = null), done());
  const shift = (dir: number) => {
    const by = Math.max(lo - a, Math.min(hi - b, dir));
    if (by) move([a + by, b + by]);
  };
  const at = useRef({ a, b });
  at.current = { a, b };
  useEffect(() => {
    if (!playing) return;
    // The window keeps the width it has; the whole range would have nowhere to run
    const first = at.current, wide = first.a === lo && first.b === hi ? Math.max(0, Math.round(span / 12) - 1) : first.b - first.a;
    const by = Math.max(1, Math.round(span / 80));
    let from = first.a === lo && first.b === hi ? lo : first.a;
    if (from + wide >= hi) from = lo;
    const id = setInterval(() => {
      const next: [number, number] = [from, Math.min(hi, from + wide)];
      setR(next);
      onLive(next, false);
      if (next[1] >= hi) setPlaying(false);
      from += by;
    }, 110);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);
  return (
    <div className="trange">
      <div className="bars">
        {hist.map((h, i) => {
          const from = lo + (i / hist.length) * (span + 1), to = lo + ((i + 1) / hist.length) * (span + 1);
          return <i key={i} className={to > a && from <= b ? "in" : ""} style={{ height: `${(h / top) * 100}%` }} />;
        })}
      </div>
      {/* The ends set how wide the range is, the piece between them moves it along the whole bar.
          A narrow range is hard to take hold of, so a grip hangs under it. */}
      <div className="track" ref={track} tabIndex={0} onPointerDown={grab} onPointerMove={pull} onPointerUp={drop} onPointerCancel={drop} onKeyDown={(e) => (e.key === "ArrowLeft" || e.key === "ArrowRight") && (e.preventDefault(), shift(e.key === "ArrowLeft" ? -1 : 1))} onKeyUp={(e) => (e.key === "ArrowLeft" || e.key === "ArrowRight") && done()}>
        <div className="rail" />
        <div className="span" style={{ left: `${((a - lo) / span) * 100}%`, right: `${((hi - b) / span) * 100}%` }}>
          <i className="end" />
          <i className="grip" />
          <i className="end" />
        </div>
      </div>
      <div className="ends">
        <span>{lo}</span>
        <b>
          {a} – {b}
        </b>
        <span>{hi}</span>
      </div>
      <div className="acts">
        <button className="ib" onClick={() => setPlaying(!playing)} title={playing ? t("Stop") : t("Let the range run through the values")}>
          {playing ? <Pause size={13} /> : <Play size={13} />}
        </button>
        {!whole && !playing && (
          <button className="lk" onClick={() => (onLive(null, blank), onSet([a, b], blank))} title={t("Narrow down: only these, all others grey out")}>
            <Filter size={12} />
            {t("Filter {a}–{b}", { a, b })}
          </button>
        )}
        {blanks > 0 && (
          <label title={t("A range leaves out whoever the figure is not given for; this takes them along")}>
            <input type="checkbox" checked={blank} onChange={(e) => (setBlank(e.target.checked), !whole && onLive([a, b], e.target.checked))} />
            {t("with {n} not given", { n: fmt(blanks) })}
          </label>
        )}
      </div>
    </div>
  );
}

/** A group of rows that folds, like the questions of the criteria; views add their own (the map:
 *  "The place itself", the tree: "Family trees"). */
export function PanelGroup({ name, open, toggle, children }: { name: string; open: boolean; toggle: () => void; children: ReactNode }) {
  return (
    <div className={`grp ${open ? "on" : ""}`}>
      <button onClick={toggle}>
        {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        <span>{t(name)}</span>
      </button>
      {open && <div className="in">{children}</div>}
    </div>
  );
}

interface ListProps {
  mode: "filter" | "colour";
  refId: string | null;
  within: Uint8Array | null;
  /** The question this view asks first (the map: "Where?"); it stands on top and open. */
  lead?: Group;
  /** Not the tree: what only says how the tree is drawn is left out. */
  plain?: boolean;
  /** Groups of the view, before the questions. */
  before?: (open: string | null, toggle: (g: string) => void) => ReactNode;
  onPeek?: (s: Show | null) => void;
  onLive: (l: Live | null) => void;
  /** Colouring: a criterion was taken (the map lets go of a fact about the places then). */
  onTake?: () => void;
  shown?: Shown;
  rests?: boolean;
}

/** The criteria by question, found by typing. Filtering, a click opens the values to narrow down to
 *  (a yes narrows at once); colouring, a click colours and the pointer looks ahead. One list, two
 *  panels: the click does one thing in each (docs/leinwand-leisten.md). */
function CritList({ mode, refId, within, lead, plain, before, onPeek, onLive, onTake, shown, rests }: ListProps) {
  useApp();
  const d = data();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(lead ?? null);
  const toggle = (g: string) => setOpen(open === g ? null : g);
  const groups = lead ? [...GROUPS.filter(([g]) => g === lead), ...GROUPS.filter(([g]) => g !== lead)] : GROUPS;
  // Filtering: the criterion whose values stand open
  const [pick, setPick] = useState<string | null>(null);
  // Each panel offers what says something there (docs/leinwand-kriterien.md); the filter panel
  // leaves out what the header asks one to one
  const all = criteria().filter((c) => !(plain && c.drawn) && (mode === "filter" ? c.offer?.filter : plain ? c.offer?.map : c.offer?.tree) !== false);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const found = words.length ? all.filter((c) => words.every((w) => t(c.name).toLowerCase().includes(w))) : [];
  const refName = refId && d.PI[refId] ? nm(d.PI[refId]) : "";
  /** How many of the filtered people a criterion says something about. */
  const count = (c: Criterion) => {
    // A relation between two is asked at the second person, from its menu
    if (c.two || (c.ref && !refId)) return 0;
    const f = field(c, d, refId);
    let n = 0;
    for (let i = 0; i < d.P.length; i++) if ((!within || within[i]) && (f.cat ? f.cat[i] != null : f.num ? !Number.isNaN(f.num[i]) : f.flag![i])) n++;
    return n;
  };
  const refOf = (c: Criterion) => (c.ref ? (refId ?? undefined) : undefined);
  const showOf = (c: Criterion): Show => ({ id: c.id, ...(c.ref && refId ? { ref: refId } : {}) });
  const colour = (c: Criterion) => {
    onPeek?.(null);
    setQ("");
    onTake?.();
    // Choosing a colour ends the look at the family trees in colour (D27)
    update({ show: showOf(c), ...(rests ? { treeParts: "soft" as const } : {}) });
  };
  const narrow = (c: Criterion) => (c.kind === "flag" ? addCrit(c.id, true, refOf(c)) : setPick(pick === c.id ? null : c.id));
  const row = (c: Criterion) => {
    const n = count(c), Icon = (mode === "colour" ? KIND_ICON : PICK_ICON)[c.kind], name = `${t(c.name)}${c.ref && refName ? ` ${refName}` : ""}`;
    const why = c.two ? t("Choose one person, then right-click the other") : c.ref && !refId ? t("Choose a person first") : !n ? t("Applies to nobody here") : "";
    const values = mode === "filter" && pick === c.id && n ? valuesOf(c, d, refId, within) : null;
    const on = mode === "colour" ? shown?.crit?.id === c.id : pick === c.id;
    const tip = mode === "colour" ? `${name} · ${t("Click: colour by this")} (${t(KIND_WORD[c.kind])})` : c.kind === "flag" ? `${name} · ${t("Click: only these")}` : `${name} · ${t("Click: choose the values")}`;
    return (
      <div key={c.id} className={pick === c.id ? "picked" : ""}>
        <div
          role="button"
          className={`row crit ${n ? "" : "off"} ${on ? "on" : ""}`}
          onMouseEnter={() => mode === "colour" && n && onPeek?.(showOf(c))}
          onMouseLeave={() => mode === "colour" && onPeek?.(null)}
          onClick={() => n && (mode === "colour" ? colour(c) : narrow(c))}
          title={why || tip}
        >
          <Icon size={13} />
          <span className="tx">{name}</span>
          <b>{fmt(n)}</b>
          {mode === "filter" && c.kind !== "flag" && n > 0 && (pick === c.id ? <ChevronDown size={13} className="chev" /> : <ChevronRight size={13} className="chev" />)}
        </div>
        {/* What counts as a region is asked where regions are counted, not in a menu of the map */}
        {c.id === "birth-region" && (pick === c.id || (mode === "colour" && on)) && (
          <div className="vals">
            <LevelSwitch />
          </div>
        )}
        {values?.cats && (
          <div className="vals">
            {values.cats.map((x) => (
              <button key={x.v} className="lg" onMouseEnter={() => onLive({ id: c.id, v: x.v, ref: refOf(c) })} onMouseLeave={() => onLive(null)} onClick={() => (onLive(null), setPick(null), addCrit(c.id, x.v, refOf(c)))} title={t("Narrow down: only these, all others grey out")}>
                <span>{x.label}</span>
                <b>{fmt(x.n)}</b>
              </button>
            ))}
          </div>
        )}
        {values?.num && values.num.hi > values.num.lo && <Range lo={values.num.lo} hi={values.num.hi} hist={values.num.hist} blanks={values.num.blanks} onLive={(r, blank) => onLive(r && { id: c.id, v: r, ref: refOf(c), ...(blank ? { blank: true as const } : {}) })} onSet={(r, blank) => (setPick(null), addCrit(c.id, r, refOf(c), blank ? { blank: true } : undefined))} />}
      </div>
    );
  };
  return (
    <>
      <label className="find">
        <Search size={14} />
        <input value={q} placeholder={t("Find a property")} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Escape" && (setQ(""), e.currentTarget.blur())} />
        {q && (
          <button className="ib" onClick={() => setQ("")} title={t("Remove")}>
            <X size={13} />
          </button>
        )}
      </label>
      {words.length > 0 && found.map(row)}
      {words.length > 0 && !found.length && <div className="hint">{t("No criterion of that name")}</div>}
      {!words.length && before?.(open, toggle)}
      {!words.length &&
        groups.map(([g, name]) => {
          // A question with nothing to offer on this canvas does not stand there empty
          const rows = all.filter((c) => c.group === g);
          return rows.length ? (
            <PanelGroup key={g} name={name} open={open === g} toggle={() => toggle(g)}>
              {rows.map(row)}
            </PanelGroup>
          ) : null;
        })}
    </>
  );
}

/** The filter panel on the left of a canvas: what holds now, then what can be added. Filtering says
 *  who counts, in every view (D28, D51). `tools`: what only this canvas sets (the map: an area). */
export function FilterPanel({ refId, within, lead, plain, before, tools, onLive }: Pick<ListProps, "refId" | "within" | "lead" | "plain" | "before" | "onLive"> & { tools?: ReactNode }) {
  const s = useApp();
  const n = selected().people.length, all = data().P.length, any = Object.keys(s.sel).length > 0;
  return (
    <div className="tfloat tshow tfilter">
      <section>
        <h4>
          <Filter size={14} />
          {t("Filtering")}
          <button className="ib" onClick={() => update({ canvasFilter: false })} title={`${t("Put the panel away")} (K)`}>
            <X size={14} />
          </button>
        </h4>
        <div className="sub">{t("Holds now")}</div>
        {any ? <CondList /> : <div className="hint">{t("Nothing yet: everybody counts.")}</div>}
        {any && (
          <div className="count">
            {t("Filtered: {n} of {all} people", { n: fmt(n), all: fmt(all) })}
            <button className="ib" onClick={() => from("bar", () => setSel({}))} title={t("Reset: all people")}>
              <FunnelX size={14} />
            </button>
          </div>
        )}
      </section>
      <section>
        <div className="sub">{t("Narrow down by")}</div>
        <button className="hint more" onClick={() => window.dispatchEvent(new CustomEvent("familydeck:open-filter", { detail: { add: true } }))} title={t("Opens “+ Narrow down” in the header")}>
          {t("Surname, sex, occupation, year of birth, descendants, state of research, gaps and twice in the tree: under “+ Narrow down” at the top.")}
        </button>
        {tools}
        <CritList mode="filter" refId={refId} within={within} lead={lead} plain={plain} before={before} onLive={onLive} />
      </section>
    </div>
  );
}

/** The colour panel on the right of a canvas: what it is coloured by with its legend, then what it
 *  can be coloured by. Colouring changes no number. `current`: a colouring of the view's own that
 *  stands instead (the map: a fact about the places). */
export function ColourPanel({ shown, rests, refId, within, lead, plain, before, current, onPeek, onLive, onTake }: Pick<ListProps, "refId" | "within" | "lead" | "plain" | "before" | "onLive" | "onTake"> & { shown: Shown; rests: boolean; current?: ReactNode; onPeek: (s: Show | null) => void }) {
  const s = useApp();
  const d = data();
  // Narrow windows with the details open: the panel folds to its legend, a click on the head unfolds
  const [fold, setFold] = useState<boolean | null>(null);
  const [narrow, setNarrow] = useState(() => window.innerWidth < 1400);
  useEffect(() => {
    const on = () => setNarrow(window.innerWidth < 1400);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  const folded = fold ?? (narrow && s.canvasInsp);
  const crit = shown.crit;
  const shownRef = [shown.ref, shown.ref2].filter((id) => id && d.PI[id]).map((id) => nm(d.PI[id!])).join(" ↔ ");
  const two = shown.ref2 ? { ref2: shown.ref2 } : undefined;
  return (
    <div className="tfloat tshow tcolour" onMouseLeave={() => onPeek(null)}>
      <section>
        <h4>
          <Palette size={14} />
          {t("Colouring")}
          <button className="ib fold" onClick={() => setFold(!folded)} title={folded ? t("Unfold: what it can be coloured by") : t("Fold to the legend")}>
            {folded ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
          </button>
          <button className="ib" onClick={() => update({ canvasColour: false })} title={`${t("Put the panel away")} (E)`}>
            <X size={14} />
          </button>
        </h4>
        <div className="sub">{t("Coloured by")}</div>
        {current ??
          (rests ? (
            <div className="hint">{t("Rests while the family trees are shown in colour; choosing a criterion ends that")}</div>
          ) : !crit ? (
            <div className="hint">{t("Nothing yet: everybody carries one colour. Choose below what to colour by.")}</div>
          ) : (
            <>
              <div className="row cur" title={`${t(crit.name)} ${shownRef}`}>
                <span className="tx">
                  <b>{t(crit.name)}</b>
                  {shownRef && ` ${shownRef}`}
                </span>
                <button className="ib" onClick={() => update({ show: null })} title={t("Remove")}>
                  <X size={13} />
                </button>
              </div>
              {crit.two && crit.kind === "flag" && !shown.cats[0].n && <div className="hint">{t("No relation on record joins these two")}</div>}
              {shown.cats.map((c) => (
                <div key={c.label} className="lg" onMouseEnter={() => c.v != null && onLive({ id: crit.id, v: c.v, ref: shown.ref, ...two })} onMouseLeave={() => onLive(null)}>
                  <i style={{ background: css(c.rgb) }} />
                  <span>{c.label}</span>
                  <b>{fmt(c.n)}</b>
                  {/* Not on record: it may step back, so the known values show their shares */}
                  {c.blank ? (
                    <button className={`ib ${s.hideBlank ? "on" : ""}`} onClick={() => update({ hideBlank: !s.hideBlank })} title={s.hideBlank ? t("Show again those not on record") : t("Step back: those not on record leave the pies on the map and recede in the tree, for every property. Not the same as “does not apply”.")}>
                      {s.hideBlank ? <EyeOff size={12} /> : <Eye size={12} />}
                    </button>
                  ) : (
                  /* The bridge to the filter: colour, look, narrow down, in one panel */
                  <button className="ib" disabled={c.v == null} onClick={() => c.v != null && (onLive(null), addCrit(crit.id, c.v, shown.ref, two))} title={t("Narrow down: only these, all others grey out")}>
                    <Filter size={12} />
                  </button>
                  )}
                </div>
              ))}
              {/* A run or a rating as one band: the order of the colours at a glance */}
              {shown.num && crit.kind === "num" && (
                <div className="lgband">
                  <i style={{ background: `linear-gradient(to right, ${shown.cats.filter((c) => c.v != null).map((c) => css(c.rgb)).join(", ")})` }} />
                  <span>{crit.better ? t(crit.better === "high" ? "worse" : "better") : t("less")}</span>
                  <span>{crit.better ? t(crit.better === "high" ? "better" : "worse") : t("more")}</span>
                </div>
              )}
              {shown.num && shown.num.hi > shown.num.lo && <Range key={`${crit.id}|${shown.num.lo}|${shown.num.hi}`} lo={shown.num.lo} hi={shown.num.hi} hist={shown.num.hist} blanks={shown.cats[shown.cats.length - 1].v == null ? shown.cats[shown.cats.length - 1].n : 0} onLive={(r, blank) => onLive(r && { id: crit.id, v: r, ref: shown.ref, ...(blank ? { blank: true as const } : {}) })} onSet={(r, blank) => addCrit(crit.id, r, shown.ref, blank ? { blank: true } : undefined)} />}
            </>
          ))}
      </section>
      {!folded && (
        <section>
          <div className="sub">{t("Colour by")}</div>
          <CritList mode="colour" refId={refId} within={within} lead={lead} plain={plain} before={before} onPeek={onPeek} onLive={onLive} onTake={onTake} shown={shown} rests={rests} />
        </section>
      )}
    </div>
  );
}
