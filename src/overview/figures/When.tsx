// Births on record per decade as an area. The picture takes the room the layout gives it;
// the years stand below as text, so stretching it does not distort them.

import { Completeness } from "../../components/Complete";
import { Legend } from "../../components/Charts";
import { decadeText, t, yearText } from "../../i18n";
import type { WhenPic } from "../modules/when";
import { leap } from "../Say";
import { tipWith } from "../../select";

/** Years between two labels of the axis: a round step that leaves room for each, however long the
 *  span (finding 1: a file from 550 BC to today had a label every 50 years, and they ran together).
 *  Labels before our era are longer ("550 BC"), so fewer fit. */
export function axisStep(years: number, large: boolean, early: boolean): number {
  const most = (large ? 10 : 6) - (early ? 3 : 0);
  return [20, 50, 100, 200, 250, 500, 1000, 2000].find((s) => years / s <= most) ?? 5000;
}

export function WhenFigure({ pic, large }: { pic: WhenPic; large: boolean }) {
  const ds = pic.decades;
  if (!ds.length) return <div className="unc">{t("Nothing to draw: no birth has a year.")}</div>;
  const n = ds.length;
  const H = 100;
  const max = Math.max(1, ...ds.map((x) => x.births)) * 1.08;
  const y = (v: number) => H - (v / max) * H;
  const x = (i: number) => i + 0.5;
  const area = `M0,${H} L0,${y(ds[0].births)} ${ds.map((d, i) => `L${x(i)},${y(d.births)}`).join(" ")} L${n},${y(ds[n - 1].births)} L${n},${H} Z`;
  const every = axisStep(n * 10, large, ds[0].d < 0);
  return (
    <div className={`fig when ${large ? "large" : ""}`}>
      {large && <Legend series={[{ name: t("Births on record"), color: "var(--birth)" }]} />}
      <svg viewBox={`0 0 ${n} ${H}`} preserveAspectRatio="none">
        <path d={area} fill="var(--birth)" opacity={0.55} />
        {ds.map((d, i) => {
          const { title, ...on } = leap({ view: "stats", sel: { range: [d.d, d.d + 9] } });
          return (
            <rect key={d.d} className={`hit ${d.d === pic.peak ? "peak" : ""}`} x={i} y={0} width={1} height={H} {...on}>
              <title>{tipWith(t("{when}: {b} births on record", { when: decadeText(d.d), b: d.births }), title)}</title>
            </rect>
          );
        })}
      </svg>
      <div className="axis">
        {ds.map((d, i) => (d.d % every === 0 ? <span key={d.d} className={i === 0 ? "first" : undefined} style={{ left: `${(x(i) / n) * 100}%` }}>{yearText(d.d)}</span> : null))}
      </div>
      {large && (
        <>
          <div className="cap">{t("How complete the record is")}</div>
          <Completeness c={pic.complete} />
        </>
      )}
    </div>
  );
}
