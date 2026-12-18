// The building blocks of every figure: bars over time, horizontal bars, cards. Each bar can carry a
// condition of the selection, so a click narrows and the right button opens the menu (P3).

import { useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { GripVertical, Maximize2, NotebookPen } from "lucide-react";
import { annotate, filter, fmtN, jump, openPerson, tipWith } from "../select";
import { MIN_GROUP, MIN_THIN } from "../overview/model";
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

/** Years between two labels of a time axis with this many pixels per year: a round step that gives
 *  each label room, however long the span (finding 1). Years before our era read "550 BC" and need
 *  more room. `least`: the smallest step that makes sense for the chart. */
export function yearEvery(pxPerYear: number, early: boolean, least = 20): number {
  const room = early ? 72 : 42;
  return [10, 20, 50, 100, 200, 250, 500, 1000, 2000].find((y) => y >= least && y * pxPerYear >= room) ?? 5000;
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
  /** The cases behind each value (docs/statistik.md section 3): from 20 a bar, from 5 an outline,
   *  below only "n = 3". Their sum stands under the label. */
  ns?: number[];
  /** The middle half of the cases around each value (a median): drawn as a whisker. */
  range?: ([number, number] | null)[];
}

/** How far a number of cases carries: 2 a statement, 1 thin, 0 too few. */
export const tier = (n: number): 0 | 1 | 2 => (n >= MIN_GROUP ? 2 : n >= MIN_THIN ? 1 : 0);
/** Whether any value of the groups carries a statement. */
export const carries = (groups: BarGroup[]) => groups.some((g) => !g.ns || g.ns.some((n) => tier(n) === 2));

/** Vertical bars: stacked, or side by side with `grouped`. */
export function BarChart({ groups, series, h = 150, grouped = false, format = (v) => fmtN(Math.round(v)), labelEvery = 0, to }: { groups: BarGroup[]; series: Series[]; h?: number; grouped?: boolean; format?: (v: number) => string; labelEvery?: number; to?: View }) {
  const W = 640;
  const L = 34;
  const n = groups.length || 1;
  const bw = (W - L) / n;
  // One number of cases for all values of a stacked bar, or one per value
  const casesOf = (g: BarGroup, j: number) => (g.ns!.length === 1 ? g.ns![0] : (g.ns![j] ?? 0));
  const shown = (g: BarGroup, j: number) => (g.ns ? tier(casesOf(g, j)) > 0 : true);
  const reach = (g: BarGroup) =>
    grouped || g.range ? Math.max(...g.vals.map((v, j) => (shown(g, j) ? Math.max(v ?? 0, g.range?.[j]?.[1] ?? 0) : 0))) : g.vals.reduce<number>((a, b, j) => a + (shown(g, j) ? (b ?? 0) : 0), 0);
  const max = Math.max(1e-9, ...groups.map(reach)) * (groups.some((g) => g.top) ? 1.12 : 1);
  // Labels and cases where they have room (finding 6: forty bars of years ran together below the
  // chart). The widths are estimates in units of the view box at the sizes of index.css (11 px for
  // labels, 9.5 px for cases); a label needs its width, an every-bar `labelEvery` is only a wish
  const wide = (chars: number, px: number) => chars * px * 0.58 + 6;
  const labelW = wide(Math.max(1, ...groups.map((g) => g.label.length)), 11);
  const casesText = (g: BarGroup) => (g.ns!.length > 1 ? g.ns!.join("/") : String(g.ns![0]));
  // Cases under every bar while they fit, else under the labelled ones only; the tooltip has them all
  const casesW = Math.max(0, ...groups.map((g) => (g.ns ? wide(casesText(g).length, 9.5) : 0)));
  const casesAll = casesW <= bw;
  const fit = Math.ceil(Math.max(labelW, casesAll ? 0 : casesW) / bw);
  const step = [1, 2, 4, 5, 10, 20, 25, 50, 100].find((k) => k >= Math.max(fit, labelEvery || Math.ceil(n / 12))) ?? 100;
  const counts = groups.some((g) => g.ns);
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${h + (counts ? 30 : 18)}`}>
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
            <title>{g.tip ? tipWith(g.tip, tip) : [g.label, tip].filter(Boolean).join("\n")}</title>
            <rect className="hit" x={x} y={0} width={bw} height={h} fill="transparent" />
            {g.vals.map((v, j) => {
              if (v == null) return null;
              const level = g.ns ? tier(casesOf(g, j)) : 2;
              const bx = grouped ? x + 2 + j * sw : x + 1, bwid = grouped ? Math.max(1, sw - 1) : Math.max(1, bw - 2);
              // Too few cases: no bar, only their number; where that does not fit, a short tick
              if (level === 0)
                return j > 0 && g.ns!.length === 1 ? null : wide(`n=${casesOf(g, j)}`.length, 9.5) <= (grouped ? sw : bw) ? (
                  <text key={j} className="few" x={bx + bwid / 2} y={h - 3} textAnchor="middle">
                    {`n=${casesOf(g, j)}`}
                  </text>
                ) : (
                  <line key={j} className="few" x1={bx + bwid / 2} x2={bx + bwid / 2} y1={h - 5} y2={h} stroke={series[j].color} strokeWidth={1.4} />
                );
              const bh = (v / max) * (h - 6);
              const r = g.range?.[j];
              const paint = level === 2 ? { fill: series[j].color } : { fill: "none", stroke: series[j].color, strokeWidth: 1.4 };
              const whisker = r && (
                <line className="whisker" x1={bx + bwid / 2} x2={bx + bwid / 2} y1={h - (r[0] / max) * (h - 6)} y2={h - (r[1] / max) * (h - 6)} />
              );
              if (grouped)
                return (
                  <g key={j}>
                    <rect x={bx} y={h - bh} width={bwid} height={bh} rx={1.5} {...paint} />
                    {whisker}
                  </g>
                );
              top -= bh;
              return (
                <g key={j}>
                  <rect x={bx} y={top} width={bwid} height={bh} rx={1} {...paint} />
                  {whisker}
                </g>
              );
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
            {g.ns && (casesAll || i % step === 0) && (
              <text className="cases" x={x + bw / 2} y={h + 26} textAnchor="middle">
                {casesText(g)}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** A card with no part that carries a statement: the sentence, and the cases one by one as dots on
 *  the years, each a person to open (docs/statistik.md section 3). */
export function Few({ text, points }: { text: string; points: { x: number; id: string; tip: string }[] }) {
  const W = 640, H = 46, L = 10;
  const xs = points.map((p) => p.x);
  const lo = Math.min(...xs), hi = Math.max(...xs), span = Math.max(1, hi - lo);
  const at = (v: number) => L + ((v - lo) / span) * (W - 2 * L);
  // Dots of one year stack upwards, so each stays a target
  const seen: Record<number, number> = {};
  return (
    <div className="few">
      <p className="unc">{text}</p>
      {points.length > 0 && (
        <svg className="chart" viewBox={`0 0 ${W} ${H + 14}`}>
          <line className="ax" x1={L} x2={W - L} y1={H} y2={H} />
          {points.map((p) => {
            const k = Math.round(p.x);
            const up = (seen[k] = (seen[k] ?? -1) + 1);
            return (
              <circle key={p.id + up} className="g dot" cx={at(p.x)} cy={H - 6 - up * 9} r={4} onClick={() => openPerson(p.id)}>
                <title>{p.tip}</title>
              </circle>
            );
          })}
          <text x={L} y={H + 13}>{lo}</text>
          <text x={W - L} y={H + 13} textAnchor="end">{hi}</text>
        </svg>
      )}
    </div>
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
        <div key={i.label} className="hbr" {...on} title={(i.tip ? tipWith(i.tip, tip) : tip) || (i.f ? t("Click: narrow down · right click: more") : undefined)} style={i.f || i.open ? undefined : { cursor: "default" }}>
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
              <button className="ib" data-plan={t("Open a card large (later)")} title={t("Open large")}>
                <Maximize2 size={14} />
              </button>
              <button className="ib" data-plan={t("Arrange cards, show and hide them (later)")} title={t("Move")}>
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
