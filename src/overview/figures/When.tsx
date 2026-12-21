// When: in the compact overview, completeness of the record takes the main stage (honest research
// coverage instead of the ancestor-tree bell curve). In the profile, recorded births per decade
// stand as discrete bars (never an area/line, docs/statistik.md) above the completeness bands.

import { Completeness } from "../../components/Complete";
import { Legend } from "../../components/Charts";
import { decadeText, t, yearText } from "../../i18n";
import type { WhenPic } from "../modules/when";
import { leap } from "../Say";
import { tipWith } from "../../select";

/** Years between two labels of the axis: a round step that leaves room for each, however long the
 *  span. Labels before our era are longer ("550 BC"), so fewer fit. */
export function axisStep(years: number, large: boolean, early: boolean): number {
  const most = (large ? 10 : 6) - (early ? 3 : 0);
  return [20, 50, 100, 200, 250, 500, 1000, 2000].find((s) => years / s <= most) ?? 5000;
}

export function WhenFigure({ pic, large }: { pic: WhenPic; large: boolean }) {
  const ds = pic.decades;
  if (!ds.length) return <div className="unc">{t("Nothing to draw: no birth has a year.")}</div>;
  if (!large) {
    return (
      <div className="fig when">
        <Completeness c={pic.complete} compact />
      </div>
    );
  }
  const n = ds.length;
  const H = 100;
  const max = Math.max(1, ...ds.map((x) => x.births)) * 1.08;
  const barH = (v: number) => (v / max) * H;
  const every = axisStep(n * 10, true, ds[0].d < 0);
  return (
    <div className="fig when large">
      <Legend series={[{ name: t("Recorded births (file coverage)"), color: "var(--birth)" }]} />
      <svg viewBox={`0 0 ${n} ${H}`} preserveAspectRatio="none">
        {ds.map((d, i) => {
          const h = barH(d.births);
          const { title, ...on } = leap({ view: "stats", sel: { range: [d.d, d.d + 9] } });
          return (
            <g key={d.d} {...on}>
              <title>{tipWith(t("{when}: {b} births on record", { when: decadeText(d.d), b: d.births }), title)}</title>
              <rect className={`hit ${d.d === pic.peak ? "peak" : ""}`} x={i} y={0} width={1} height={H} />
              {d.births > 0 && <rect x={i + 0.14} y={H - h} width={0.72} height={h} fill="var(--birth)" opacity={d.d === pic.peak ? 0.9 : 0.65} />}
            </g>
          );
        })}
      </svg>
      <div className="axis">
        {ds.map((d, i) => (d.d % every === 0 ? <span key={d.d} className={i === 0 ? "first" : undefined} style={{ left: `${((i + 0.5) / n) * 100}%` }}>{yearText(d.d)}</span> : null))}
      </div>
      <div className="cap">{t("How complete the record is")}</div>
      <Completeness c={pic.complete} />
    </div>
  );
}
