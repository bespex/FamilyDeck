// The panel "Show" of the tree canvas (docs/baum-filter.md section 3): two places with fixed
// roles. "Narrow" says whom it is about (the shared selection: several conditions, all others grey
// out); "Show" says what to see about them (one criterion: colours, a run, or marks). Criteria are
// found by typing; the pointer on one previews it in the tree, a click takes it.

import { ChevronDown, ChevronRight, CircleDot, Filter, ListTree, Palette, Pause, Play, Search, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { criteria, field, GROUPS, type Criterion, type Group } from "../criteria/model";
import { data } from "../data";
import { addCrit, chips, dropCond, flipCond, nm } from "../select";
import { fmt, t } from "../i18n";
import { update, useApp, type CritCond, type Show } from "../store";
import { css } from "./color";
import { KIND_WORD, valuesOf, type Shown } from "./show";

// How a criterion shows, as a sign: colours, a run, marks
const KIND_ICON = { cat: Palette, num: SlidersHorizontal, flag: CircleDot } as const;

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
          <button className="lk" onClick={() => (onLive(null, blank), onSet([a, b], blank))} title={t("Filter: only these, all others grey out")}>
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

/** `lead`: the question this view asks first (the map: "Where?"); it stands on top and open. */
export function ShowPanel({ shown, rests, refId, within, hitCount, lead, plain, onPeek, onLive }: { shown: Shown; rests: boolean; refId: string | null; within: Uint8Array | null; hitCount: number; lead?: Group; plain?: boolean; onPeek: (s: Show | null) => void; onLive: (l: Live | null) => void }) {
  const s = useApp();
  const d = data();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Group | null>(lead ?? null);
  const groups = lead ? [...GROUPS.filter(([g]) => g === lead), ...GROUPS.filter(([g]) => g !== lead)] : GROUPS;
  // The property whose values stand open to filter by
  const [pick, setPick] = useState<string | null>(null);
  // `plain`: not the tree; what only says how the tree is drawn is left out
  const all = plain ? criteria().filter((c) => !c.drawn) : criteria();
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const found = words.length ? all.filter((c) => words.every((w) => t(c.name).toLowerCase().includes(w))) : [];
  const refName = refId && d.PI[refId] ? nm(d.PI[refId]) : "";
  /** How many of the narrowing a criterion says something about. */
  const count = (c: Criterion) => {
    // A relation between two is asked at the second person, from its menu
    if (c.two || (c.ref && !refId)) return 0;
    const f = field(c, d, refId);
    let n = 0;
    for (let i = 0; i < d.P.length; i++) if ((!within || within[i]) && (f.cat ? f.cat[i] != null : f.num ? !Number.isNaN(f.num[i]) : f.flag![i])) n++;
    return n;
  };
  const showOf = (c: Criterion): Show => ({ id: c.id, ...(c.ref && refId ? { ref: refId } : {}) });
  const take = (c: Criterion, narrow: boolean) => {
    onPeek(null);
    setQ("");
    if (narrow && c.kind === "flag") return addCrit(c.id, true, c.ref ? (refId ?? undefined) : undefined);
    // Choosing what to show ends the look at the family trees in colour (D27)
    update({ show: showOf(c), ...(rests ? { treeParts: "soft" as const } : {}) });
  };
  const conds = chips(s.sel);
  const crit = shown.crit;
  const shownRef = [shown.ref, shown.ref2].filter((id) => id && d.PI[id]).map((id) => nm(d.PI[id!])).join(" ↔ ");
  const two = shown.ref2 ? { ref2: shown.ref2 } : undefined;
  const refOf = (c: Criterion) => (c.ref ? (refId ?? undefined) : undefined);
  /** Filtering needs a value: a yes filters at once, anything else opens its values under the row. */
  const filter = (c: Criterion) => (c.kind === "flag" ? take(c, true) : (onPeek(null), setPick(pick === c.id ? null : c.id)));
  const row = (c: Criterion) => {
    const n = count(c), Icon = KIND_ICON[c.kind], name = `${t(c.name)}${c.ref && refName ? ` ${refName}` : ""}`;
    const why = c.two ? t("Choose one person, then right-click the other") : c.ref && !refId ? t("Choose a person first") : !n ? t("Applies to nobody here") : "";
    const values = pick === c.id && n ? valuesOf(c, d, refId, within) : null;
    return (
      <div key={c.id} className={pick === c.id ? "picked" : ""}>
        <div role="button" className={`row crit ${n ? "" : "off"} ${crit?.id === c.id ? "on" : ""}`} onMouseEnter={() => n && !pick && onPeek(showOf(c))} onMouseLeave={() => onPeek(null)} onClick={() => n && take(c, false)} title={why || `${name} · ${t("Click: colour the tree by this")} (${t(KIND_WORD[c.kind])})`}>
          <Icon size={13} />
          <span className="tx">{name}</span>
          <b>{fmt(n)}</b>
          <button className={`ib ${pick === c.id ? "on" : ""}`} disabled={!n} onClick={(e) => (e.stopPropagation(), filter(c))} title={c.kind === "flag" ? t("Filter: only these, all others grey out") : t("Filter by a value of this")}>
            <Filter size={12} />
          </button>
        </div>
        {values?.cats && (
          <div className="vals">
            {values.cats.map((x) => (
              <button key={x.v} className="lg" onMouseEnter={() => onLive({ id: c.id, v: x.v, ref: refOf(c) })} onMouseLeave={() => onLive(null)} onClick={() => (onLive(null), setPick(null), addCrit(c.id, x.v, refOf(c)))} title={t("Filter: only these, all others grey out")}>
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
    <div className="tfloat tshow" onMouseLeave={() => onPeek(null)}>
      <section>
        <h4>
          <ListTree size={14} />
          {t("Choose a property")}
          <button className="ib" onClick={() => update({ canvasPanel: false })} title={`${t("Put the panel away")} (K)`}>
            <X size={14} />
          </button>
        </h4>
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
        {!words.length &&
          groups.map(([g, name]) => (
            <div key={g} className={`grp ${open === g ? "on" : ""}`}>
              <button onClick={() => setOpen(open === g ? null : g)}>
                {open === g ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                <span>{t(name)}</span>
              </button>
              {/* The criteria of a question stand right under it, not at the foot of the panel */}
              {open === g && <div className="in">{all.filter((c) => c.group === g).map(row)}</div>}
            </div>
          ))}
      </section>
      <section>
        <h4>
          <Palette size={14} />
          {t("Colour by")}
          {crit && !rests && <span>{t(KIND_WORD[crit.kind])}</span>}
        </h4>
        {rests && <div className="hint">{t("Rests while the family trees are shown in colour; choosing a criterion ends that")}</div>}
        {!rests && !crit && <div className="hint">{t("Nothing yet: everybody carries one colour. Click a property above.")}</div>}
        {!rests && crit && (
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
                {/* Filtering is the funnel everywhere, never a click on the row */}
                <button className="ib" disabled={c.v == null} onClick={() => c.v != null && (onLive(null), addCrit(crit.id, c.v, shown.ref, two))} title={t("Filter: only these, all others grey out")}>
                  <Filter size={12} />
                </button>
              </div>
            ))}
            {shown.num && shown.num.hi > shown.num.lo && <Range key={`${crit.id}|${shown.num.lo}|${shown.num.hi}`} lo={shown.num.lo} hi={shown.num.hi} hist={shown.num.hist} blanks={shown.cats[shown.cats.length - 1].v == null ? shown.cats[shown.cats.length - 1].n : 0} onLive={(r, blank) => onLive(r && { id: crit.id, v: r, ref: shown.ref, ...(blank ? { blank: true as const } : {}) })} onSet={(r, blank) => addCrit(crit.id, r, shown.ref, blank ? { blank: true } : undefined)} />}
          </>
        )}
      </section>
      <section>
        <h4>
          <Filter size={14} />
          {t("Filter")}
          <span>{conds.length ? t("{n} of {all}", { n: fmt(hitCount), all: fmt(d.P.length) }) : t("everybody")}</span>
        </h4>
        {conds.length > 0 && <p className="sub">{t("Only who fits all of these keeps the colour")}</p>}
        {!conds.length && <div className="hint">{t("No filter: everybody is shown. The funnel beside a property above adds one; who does not fit greys out.")}</div>}
        {conds.map((c) => (
          <div className={`row cond ${c.not ? "isnot" : ""}`} key={c.c ?? c.k} title={c.parts.join(" ")}>
            <span className="tx">
              {c.not && <i>{t("not")} </i>}
              {c.parts[1] ? (
                <>
                  <span className="k">{c.parts[0]}</span> {c.parts[1]}
                </>
              ) : (
                c.parts[0]
              )}
            </span>
            <button className="neg" onClick={() => flipCond(c)} title={c.not ? t("Fit the condition again") : t("Everyone but these")}>
              {t("not")}
            </button>
            <button className="ib" onClick={() => dropCond(c)} title={t("Remove")}>
              <X size={13} />
            </button>
          </div>
        ))}
      </section>
    </div>
  );
}
