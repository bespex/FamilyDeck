// Births per decade as an area, deaths as a line. The picture takes the room the layout gives it;
// the years stand below as text, so stretching it does not distort them.

import { Legend } from "../../components/Charts";
import { t } from "../../i18n";
import type { WhenPic } from "../modules/when";
import { leap } from "../Say";

export function WhenFigure({ pic, large }: { pic: WhenPic; large: boolean }) {
  const ds = pic.decades;
  if (!ds.length) return <div className="unc">{t("Nothing to draw: no birth has a year.")}</div>;
  const n = ds.length;
  const H = 100;
  const max = Math.max(1, ...ds.map((x) => Math.max(x.births, x.deaths))) * 1.08;
  const y = (v: number) => H - (v / max) * H;
  const x = (i: number) => i + 0.5;
  const area = `M0,${H} L0,${y(ds[0].births)} ${ds.map((d, i) => `L${x(i)},${y(d.births)}`).join(" ")} L${n},${y(ds[n - 1].births)} L${n},${H} Z`;
  // Labels where they have room: every 50 years, or every 20 in a short span
  const every = n > 16 ? 50 : 20;
  return (
    <div className={`fig when ${large ? "large" : ""}`}>
      {large && <Legend series={[{ name: t("Births"), color: "var(--birth)" }, { name: t("Deaths"), color: "var(--death)" }]} />}
      <svg viewBox={`0 0 ${n} ${H}`} preserveAspectRatio="none">
        <path d={area} fill="var(--birth)" opacity={0.55} />
        <polyline points={ds.map((d, i) => `${x(i)},${y(d.deaths)}`).join(" ")} fill="none" stroke="var(--death)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
        {ds.map((d, i) => {
          const { title, ...on } = leap({ view: "stats", sel: { range: [d.d, d.d + 9] } });
          return (
            <rect key={d.d} className={`hit ${d.d === pic.peak ? "peak" : ""}`} x={i} y={0} width={1} height={H} {...on}>
              <title>{`${t("{d}s: {b} births, {x} deaths", { d: d.d, b: d.births, x: d.deaths })} · ${title}`}</title>
            </rect>
          );
        })}
      </svg>
      <div className="axis">
        {ds.map((d, i) => (d.d % every === 0 ? <span key={d.d} className={i === 0 ? "first" : undefined} style={{ left: `${(x(i) / n) * 100}%` }}>{d.d}</span> : null))}
      </div>
    </div>
  );
}
