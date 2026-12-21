// How well each time is on record: one band per mark over the same steps of years, filled as far as
// the mark is there. The marks overlap (who has a source may lack the parents), so they stand above
// each other instead of adding up to a whole. A click shows the people who lack the mark.

import { leap } from "../overview/Say";
import { MIN_THIN } from "../overview/model";
import { fmtN } from "../select";
import { lacking, MARKS, type Complete, type Share } from "../stats/complete";
import { get } from "../store";
import { t, yearSpan, yearText } from "../i18n";
import { useSize } from "./Charts";

const pct = (s: Share) => (s.of ? Math.round((100 * (s.of - s.lack)) / s.of) : 0);

export function Completeness({ c, compact = false }: { c: Complete; compact?: boolean }) {
  const [ref, { w, h: availH }] = useSize<HTMLDivElement>();
  // A mark nobody can be asked for (all may still live) has no band
  const marks = MARKS.filter((m) => c.all[m.id].of > 0);
  if (!c.steps.length) return <div className="unc">{t("No person with a year")}</div>;
  const GAP = compact ? 5 : 8;
  const AXIS = 16;
  const BAND = compact && availH > 0
    ? Math.max(16, Math.min(34, Math.floor((availH - AXIS) / Math.max(1, marks.length)) - GAP))
    : compact
      ? 22
      : 30;
  const bw = w / c.steps.length;
  const h = marks.length * (BAND + GAP) + AXIS;
  // Labels at round years, as close as their text allows
  // Room per label: years before our era read "550 BC" and need more
  const room = c.steps[0]?.from < 0 ? 72 : 44;
  const every = [20, 50, 100, 200, 250, 500, 1000, 2000].find((y) => y % c.step === 0 && (y / c.step) * bw >= room) ?? 5000;
  const go = (crit: ReturnType<typeof lacking>) => leap({ view: "people", sel: { crit: { ...get().sel.crit, ...crit } } });
  return (
    <div className={`complete ${compact ? "compact" : ""}`}>
      <div className="names">
        {marks.map((m) => {
          const s = c.all[m.id];
          const { title, ...on } = go(lacking(m.id));
          return (
            <button key={m.id} className="lnk" style={{ height: BAND, marginBottom: GAP, fontSize: compact ? 11.5 : undefined }} disabled={!s.lack} {...(s.lack ? on : {})} title={[t("{n} of {of} people", { n: fmtN(s.of - s.lack), of: fmtN(s.of) }), s.lack ? t("{n} without: {go}", { n: fmtN(s.lack), go: title ?? "" }) : ""].filter(Boolean).join(" · ")}>
              {t(m.name)} <b>{pct(s)} %</b>
            </button>
          );
        })}
      </div>
      <div ref={ref} style={compact ? undefined : { height: h }}>
        {w > 0 && (
          <svg className="chart line" width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
            {marks.map((m, k) =>
              c.steps.map((x, i) => {
                const s = x.marks[m.id];
                if (!s.of) return null;
                const y = k * (BAND + GAP), there = ((s.of - s.lack) / s.of) * BAND;
                const { title, ...on } = go(lacking(m.id, x.from, c.step));
                return (
                  <g key={`${m.id}${x.from}`} className={s.lack ? "g" : undefined} {...(s.lack ? on : {})} opacity={s.of < MIN_THIN ? 0.45 : undefined}>
                    <title>{[yearSpan(x.from, x.from + c.step - 1), `${t(m.name)}: ${t("{n} of {of} people", { n: fmtN(s.of - s.lack), of: fmtN(s.of) })} (${pct(s)} %)`, s.lack ? t("{n} without: {go}", { n: fmtN(s.lack), go: title ?? "" }) : ""].filter(Boolean).join(" · ")}</title>
                    <rect className="lack" x={i * bw + 0.5} y={y} width={Math.max(1, bw - 1)} height={BAND} />
                    <rect className="there" x={i * bw + 0.5} y={y + BAND - there} width={Math.max(1, bw - 1)} height={there} />
                  </g>
                );
              }),
            )}
            {c.steps.map((x, i) => (x.from % every === 0 && i * bw + 30 < w ? <text key={x.from} x={i * bw} y={h - 3}>{yearText(x.from)}</text> : null))}
          </svg>
        )}
      </div>
    </div>
  );
}
