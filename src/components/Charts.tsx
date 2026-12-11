// The building blocks of every figure: bars over time, horizontal bars, cards. Each bar can carry a
// condition of the selection, so a click narrows and the right button opens the menu (P3).

import type { ReactNode } from "react";
import { GripVertical, Maximize2, NotebookPen } from "lucide-react";
import { annotate, filter, fmtN } from "../demo/select";
import { get } from "../store";
import { t } from "../i18n";
import type { Sel } from "../store";

/** One condition, e.g. `["region", "Hessen"]`. */
export type F = { [K in keyof Sel]-?: [K, NonNullable<Sel[K]>] }[keyof Sel];
const gestures = (f?: F) => (f ? filter(f[0], f[1] as never) : {});

export interface Series {
  name?: string;
  color: string;
}
export interface BarGroup {
  label: string;
  vals: (number | null)[];
  f?: F;
  tip?: string;
}

/** Vertical bars: stacked, or side by side with `grouped`. */
export function BarChart({ groups, series, h = 150, grouped = false, format = (v) => fmtN(Math.round(v)), labelEvery = 0 }: { groups: BarGroup[]; series: Series[]; h?: number; grouped?: boolean; format?: (v: number) => string; labelEvery?: number }) {
  const W = 640;
  const L = 34;
  const n = groups.length || 1;
  const bw = (W - L) / n;
  const max = Math.max(1e-9, ...groups.map((g) => (grouped ? Math.max(...g.vals.map((v) => v ?? 0)) : g.vals.reduce<number>((a, b) => a + (b ?? 0), 0))));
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
        const x = L + i * bw;
        let top = h;
        const sw = (bw - 4) / g.vals.length;
        return (
          <g key={i} className={g.f ? "g" : undefined} {...gestures(g.f)}>
            <title>{g.tip ?? g.label}</title>
            <rect className="hit" x={x} y={0} width={bw} height={h} fill="transparent" />
            {g.vals.map((v, j) => {
              if (v == null) return null;
              const bh = (v / max) * (h - 6);
              if (grouped) return <rect key={j} x={x + 2 + j * sw} y={h - bh} width={Math.max(1, sw - 1)} height={bh} fill={series[j].color} rx={1.5} />;
              top -= bh;
              return <rect key={j} x={x + 1} y={top} width={Math.max(1, bw - 2)} height={bh} fill={series[j].color} rx={1} />;
            })}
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
}

export function HBars({ items, max }: { items: HBar[]; max?: number }) {
  const m = max ?? Math.max(1, ...items.map((i) => i.n));
  return (
    <div className="hb">
      {items.map((i) => (
        <div key={i.label} className="hbr" {...gestures(i.f)} title={i.tip ?? (i.f ? t("Click: narrow down · right click: more") : undefined)} style={i.f ? undefined : { cursor: "default" }}>
          <span className="hbl">{i.label}</span>
          <span className="hbt">
            <span style={{ width: `${Math.min(100, (i.n / m) * 100)}%`, background: i.color }} />
          </span>
          <span className="hbn">{fmtN(i.n)}</span>
        </div>
      ))}
    </div>
  );
}

/** A card of the dashboard. `note` names the figure for an annotation; moving and enlarging come with E4. */
export function Card({ title, icon, span = "s4", note, own, plan, foot, children, flush }: { title: string; icon?: ReactNode; span?: string; note?: string; own?: boolean; plan?: string; foot?: ReactNode; children: ReactNode; flush?: boolean }) {
  return (
    <section className={`card ${span}`} style={flush ? { padding: 0 } : undefined}>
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
          <button className="ib" data-plan={t("Open a card large (E4)")} title={t("Open large")}>
            <Maximize2 size={14} />
          </button>
          <button className="ib" data-plan={t("Arrange cards, show and hide them (E4)")} title={t("Move")}>
            <GripVertical size={14} />
          </button>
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
