// The building blocks of every figure: bars over time, horizontal bars, cards. Each bar can carry a
// condition of the selection, so a click narrows and the right button opens the menu (P3).

import { useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { GripVertical, Maximize2, NotebookPen } from "lucide-react";
import { annotate, filter, fmtN, jump } from "../select";
import { get } from "../store";
import { t } from "../i18n";
import type { Sel, SelKey, View } from "../store";

/** One condition, e.g. `["region", "Hessen"]`. */
export type F = { [K in SelKey]-?: [K, NonNullable<Sel[K]>] }[SelKey];
/** `to`: the bar belongs to the overview, where a click also opens the view behind it. */
function gestures(f?: F, to?: View): { onClick?: (e: MouseEvent) => void; onContextMenu?: (e: MouseEvent) => void; tip?: string } {
  if (!f) return {};
  if (!to) return filter(f[0], f[1] as never);
  const { title, ...on } = jump(to, { [f[0]]: f[1] });
  return { ...on, tip: title };
}

export interface Series {
  name?: string;
  color: string;
}
export interface BarGroup {
  label: string;
  vals: (number | null)[];
  f?: F;
  tip?: string;
  /** Drawn pale: what the file holds here says little. */
  pale?: boolean;
  /** A short word above the bar, e.g. its share or "?". */
  top?: string;
  /** Own gestures, for a condition `f` cannot name (a criterion of the register). */
  on?: { onClick?: (e: MouseEvent) => void; onContextMenu?: (e: MouseEvent) => void };
}

/** Vertical bars: stacked, or side by side with `grouped`. */
export function BarChart({ groups, series, h = 150, grouped = false, format = (v) => fmtN(Math.round(v)), labelEvery = 0, to }: { groups: BarGroup[]; series: Series[]; h?: number; grouped?: boolean; format?: (v: number) => string; labelEvery?: number; to?: View }) {
  const W = 640;
  const L = 34;
  const n = groups.length || 1;
  const bw = (W - L) / n;
  const max = Math.max(1e-9, ...groups.map((g) => (grouped ? Math.max(...g.vals.map((v) => v ?? 0)) : g.vals.reduce<number>((a, b) => a + (b ?? 0), 0)))) * (groups.some((g) => g.top) ? 1.12 : 1);
  const step = labelEvery || Math.max(1, Math.ceil(n / 12));
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${h + 18}`}>
      {[0, 0.5, 1].map((f) => {
        const y = h - f * (h - 6);
        return (
          <g key={f}>
            <line className="ax" x1={L} x2={W} y1={y} y2={y} strokeDasharray={f ? "2 3" : undefined} />
            <text x={L - 5} y={y + 4} textAnchor="end">
              {format(max * f)}
            </text>
          </g>
        );
      })}
      {groups.map((g, i) => {
        const { tip, ...on } = g.on ? { tip: undefined, ...g.on } : gestures(g.f, to);
        const x = L + i * bw;
        let top = h;
        const sw = (bw - 4) / g.vals.length;
        return (
          <g key={i} className={g.f || g.on ? "g" : undefined} opacity={g.pale ? 0.45 : undefined} {...on}>
            <title>{[g.tip ?? g.label, tip].filter(Boolean).join(" · ")}</title>
            <rect className="hit" x={x} y={0} width={bw} height={h} fill="transparent" />
            {g.vals.map((v, j) => {
              if (v == null) return null;
              const bh = (v / max) * (h - 6);
              if (grouped) return <rect key={j} x={x + 2 + j * sw} y={h - bh} width={Math.max(1, sw - 1)} height={bh} fill={series[j].color} rx={1.5} />;
              top -= bh;
              return <rect key={j} x={x + 1} y={top} width={Math.max(1, bw - 2)} height={bh} fill={series[j].color} rx={1} />;
            })}
            {g.top && !grouped && (
              <text className="v" x={x + bw / 2} y={h - (g.vals.reduce<number>((a, b) => a + (b ?? 0), 0) / max) * (h - 6) - 4} textAnchor="middle">
                {g.top}
              </text>
            )}
            {i % step === 0 && (
              <text x={x + bw / 2} y={h + 14} textAnchor="middle">
                {g.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export function Legend({ series }: { series: Series[] }) {
  return (
    <div className="legend">
      {series.map((s) => (
        <span key={s.name}>
          <i style={{ background: s.color }} />
          {s.name}
        </span>
      ))}
    </div>
  );
}

export interface HBar {
  label: string;
  n: number;
  f?: F;
  color?: string;
  tip?: string;
  /** Opens the one thing the bar stands for (a place); then `f` does not apply. */
  open?: () => void;
}

export function HBars({ items, max, to }: { items: HBar[]; max?: number; to?: View }) {
  const m = max ?? Math.max(1, ...items.map((i) => i.n));
  return (
    <div className="hb">
      {items.map((i) => {
        // A bar that stands for one thing opens it instead of narrowing the selection
        const { tip, ...on } = i.open ? { tip: undefined, onClick: i.open } : gestures(i.f, to);
        return (
        <div key={i.label} className="hbr" {...on} title={[i.tip, tip].filter(Boolean).join(" · ") || (i.f ? t("Click: narrow down · right click: more") : undefined)} style={i.f || i.open ? undefined : { cursor: "default" }}>
          <span className="hbl">{i.label}</span>
          <span className="hbt">
            <span style={{ width: `${Math.min(100, (i.n / m) * 100)}%`, background: i.color }} />
          </span>
          <span className="hbn">{fmtN(i.n)}</span>
        </div>
        );
      })}
    </div>
  );
}

/** The room the layout gives a picture, in pixels: it draws to that size instead of being scaled,
 *  so text and points keep theirs. */
export function useSize<E extends HTMLElement>(): [React.RefObject<E | null>, { w: number; h: number }] {
  const ref = useRef<E>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setSize((old) => (old.w === el.clientWidth && old.h === el.clientHeight ? old : { w: el.clientWidth, h: el.clientHeight }));
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return [ref, size];
}

export interface LinePoint {
  label: string;
  v: number | null;
  tip?: string;
  /** Drawn pale: the value is there but says little yet. */
  pale?: boolean;
  on?: { onClick?: (e: MouseEvent) => void; onContextMenu?: (e: MouseEvent) => void };
}

/** A line over a few steps, each a point that can be an entry. The first and the last value are
 *  written out; the points between speak through their tooltip. */
export function LineChart({ points, color = "var(--sx-accent)", unit = "", format = (v) => String(Math.round(v)) }: { points: LinePoint[]; color?: string; unit?: string; format?: (v: number) => string }) {
  const [ref, { w, h }] = useSize<HTMLDivElement>();
  return (
    <div className="linebox" ref={ref}>
      {w > 0 && h > 0 && <Line points={points} color={color} unit={unit} format={format} w={w} h={h} />}
    </div>
  );
}

function Line({ points, color, unit, w, h, format }: { points: LinePoint[]; color: string; unit: string; w: number; h: number; format: (v: number) => string }) {
  const known = points.map((p, i) => ({ ...p, i })).filter((p): p is LinePoint & { i: number; v: number } => p.v != null);
  if (!known.length) return <div className="unc">{t("no values")}</div>;
  const max = Math.max(...known.map((p) => p.v)) * 1.12 || 1;
  const [L, R, T, B] = [10, 10, 18, 16];
  const x = (i: number) => L + (points.length > 1 ? (i / (points.length - 1)) * (w - L - R) : (w - L - R) / 2);
  const y = (v: number) => h - B - (v / max) * (h - T - B);
  const ends = new Set([known[0].i, known[known.length - 1].i]);
  return (
    <svg className="chart line" width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      <line className="ax" x1={L} x2={w - R} y1={h - B} y2={h - B} />
      <polyline points={known.map((p) => `${x(p.i)},${y(p.v)}`).join(" ")} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
      {known.map((p) => (
        <g key={p.i} className={p.on ? "g" : undefined} {...p.on}>
          <title>{p.tip ?? `${p.label}: ${format(p.v)}${unit}`}</title>
          <circle cx={x(p.i)} cy={y(p.v)} r={9} fill="transparent" />
          <circle cx={x(p.i)} cy={y(p.v)} r={3.5} fill={p.pale ? "var(--sx-bg)" : color} stroke={color} strokeWidth={1.5} />
          {ends.has(p.i) && (
            <>
              <text className="v" x={x(p.i)} y={y(p.v) - 7} textAnchor={p.i === 0 ? "start" : p.i === points.length - 1 ? "end" : "middle"} dx={p.i === 0 ? -4 : p.i === points.length - 1 ? 4 : 0}>
                {format(p.v)}
                {unit}
              </text>
              <text x={x(p.i)} y={h - 3} textAnchor={p.i === 0 ? "start" : p.i === points.length - 1 ? "end" : "middle"} dx={p.i === 0 ? -4 : p.i === points.length - 1 ? 4 : 0}>
                {p.label}
              </text>
            </>
          )}
        </g>
      ))}
    </svg>
  );
}

export interface StackStep {
  label: string;
  /** One value per series, bottom first. */
  vals: number[];
  tip?: string;
  /** Drawn pale: what the file holds here says little. */
  pale?: boolean;
  /** A short word above the bar, e.g. its share or "?". */
  top?: string;
  on?: { onClick?: (e: MouseEvent) => void; onContextMenu?: (e: MouseEvent) => void };
}

/** Stacked bars that fill their box, for small figures where `BarChart`'s fixed width would shrink
 *  the text. Labels only at the ends, like `LineChart`; the rest speaks through the tooltip. */
export function StackBars({ steps, series }: { steps: StackStep[]; series: Series[] }) {
  const [ref, { w, h }] = useSize<HTMLDivElement>();
  return (
    <div className="linebox" ref={ref}>
      {w > 0 && h > 0 && <Stack steps={steps} series={series} w={w} h={h} />}
    </div>
  );
}

function Stack({ steps, series, w, h }: { steps: StackStep[]; series: Series[]; w: number; h: number }) {
  const sum = (s: StackStep) => s.vals.reduce((a, b) => a + b, 0);
  const max = Math.max(0, ...steps.map(sum));
  if (!max) return <div className="unc">{t("no values")}</div>;
  const [T, B] = [steps.some((s) => s.top) ? 16 : 4, 16];
  const bw = w / steps.length;
  const y = (v: number) => (v / max) * (h - T - B);
  return (
    <svg className="chart line" width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      <line className="ax" x1={0} x2={w} y1={h - B} y2={h - B} />
      {steps.map((s, i) => {
        let top = h - B;
        const x = i * bw;
        const end = i === 0 || i === steps.length - 1;
        return (
          <g key={i} className={s.on ? "g" : undefined} {...s.on}>
            <title>{s.tip ?? s.label}</title>
            <rect className="hit" x={x} y={0} width={bw} height={h - B} />
            {s.top && (
              <text className="v" x={x + bw / 2} y={h - B - y(sum(s)) - 4} textAnchor="middle">
                {s.top}
              </text>
            )}
            <g opacity={s.pale ? 0.4 : 1}>
            {s.vals.map((v, j) => {
              if (!v) return null;
              const bh = y(v);
              top -= bh;
              return <rect key={j} x={x + 1.5} y={top} width={Math.max(1, bw - 3)} height={bh} fill={series[j].color} rx={1} />;
            })}
            </g>
            {end && (
              <text x={i === 0 ? x : x + bw} y={h - 3} textAnchor={i === 0 ? "start" : "end"}>
                {s.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** A share as a ring with the percentage in its middle. */
export function Ring({ share, size = 56, color = "var(--sx-ok)" }: { share: number; size?: number; color?: string }) {
  const r = 15.9155; // circumference 100: the dash length is the percentage
  const pct = Math.round(share * 100);
  return (
    <svg className="ring" width={size} height={size} viewBox="0 0 40 40">
      <circle cx={20} cy={20} r={r} fill="none" stroke="var(--sx-field)" strokeWidth={4.5} />
      <circle cx={20} cy={20} r={r} fill="none" stroke={color} strokeWidth={4.5} strokeDasharray={`${pct} ${100 - pct}`} strokeDashoffset={25} strokeLinecap="butt" />
      <text x={20} y={24} textAnchor="middle">
        {pct} %
      </text>
    </svg>
  );
}

/** A card of the dashboard. `note` names the figure for an annotation; moving and enlarging come with E4. */
/** `fixed`: a card of a view with a set layout (over time): it is neither moved nor opened large. */
export function Card({ id, title, icon, span = "s4", note, own, plan, foot, children, flush, fixed }: { id?: string; title: string; icon?: ReactNode; span?: string; note?: string; own?: boolean; plan?: string; foot?: ReactNode; children: ReactNode; flush?: boolean; fixed?: boolean }) {
  return (
    <section id={id} className={`card ${span}`} style={flush ? { padding: 0 } : undefined}>
      <h3 style={flush ? { padding: "12px 14px 0" } : undefined}>
        {icon}
        {title}
        {own && (
          <span className="cap" style={{ color: "var(--kd-own)", marginLeft: 6 }}>
            {t("own data")}
          </span>
        )}
        {plan && <span className="pb">{plan}</span>}
        <span className="x">
          {note && <NoteButton kind="Figure" label={note} />}
          {/* A card of a set layout stays in it: its charts share one axis and one cursor */}
          {!fixed && (
            <>
              <button className="ib" data-plan={t("Open a card large (E4)")} title={t("Open large")}>
                <Maximize2 size={14} />
              </button>
              <button className="ib" data-plan={t("Arrange cards, show and hide them (E4)")} title={t("Move")}>
                <GripVertical size={14} />
              </button>
            </>
          )}
        </span>
      </h3>
      {children}
      {foot && <div className="foot" style={flush ? { padding: "0 14px 10px" } : undefined}>{foot}</div>}
    </section>
  );
}

/** The pencil at a figure, a fact or a relation: opens an annotation in the side bar (P3). */
export function NoteButton({ kind, label, value, refId }: { kind: "Figure" | "Person" | "Fact" | "Relation" | "Place"; label: string; value?: string; refId?: string }) {
  return (
    <button
      className="ib"
      title={t("Annotate")}
      // A real project offers it once annotations are kept; typing one that is lost on closing helps nobody
      data-plan={get().demo ? undefined : t("Annotations on figures, people and facts, kept in the project (E3)")}
      onClick={(e) => {
        if (!get().demo) return;
        e.stopPropagation();
        annotate({ kind, label, value, ref: refId });
      }}
    >
      <NotebookPen size={14} />
    </button>
  );
}
