// Life span as a line over the steps of 50 years; beside it the ages at death as recorded, the deaths
// of children in the first bar. A pale point is a step whose people may still live, or one with too
// few people for a firm word. A bar leads to the people who died at that age.

import { MAX_AGE } from "../../age";
import { Legend, LineChart, StackBars, type LinePoint, type StackStep } from "../../components/Charts";
import { one, tipWith } from "../../select";
import { t, yearText } from "../../i18n";
import { MIN_GROUP } from "../model";
import { centuryColor, STEP, type LifePic } from "../modules/life";
import { leap } from "../Say";

export function LifeFigure({ pic, large }: { pic: LifePic; large: boolean }) {
  const point = (b: number, v: number | null, n: number, open: boolean, tip: string): LinePoint => {
    const { title, ...on } = leap({ view: "stats", sel: { born: [b, b + STEP - 1] } });
    return { label: yearText(b), v, pale: open || n < MIN_GROUP, tip: tipWith(tip, title), on };
  };
  const span = (b: number) => `${b}–${b + STEP - 1}`;
  const life = pic.steps.map((x) => point(x.b, x.life, x.lifeN, x.open, t("Born {span}: Ø {v} years ({n} people)", { span: span(x.b), v: one(x.life), n: x.lifeN })));
  const { bars, centuries } = pic.deaths;
  const series = centuries.map((c, i) => ({ name: t("born {c}–{d}", { c: yearText(c), d: yearText(c + 99) }), color: centuryColor(i, centuries.length) }));
  const deaths: StackStep[] = bars.map((x) => {
    const range = x.hi >= MAX_AGE ? `${x.lo}+` : `${x.lo}–${x.hi}`;
    const { title, ...on } = leap({ view: "people", sel: { crit: { age: { v: [x.lo, x.hi] } } } });
    const per = centuries.map((c, i) => (x.by[i] ? `${c}: ${x.by[i]}` : "")).filter(Boolean).join(", ");
    return { label: range, vals: x.by, tip: tipWith(`${t("Died at {range} years: {n}", { range, n: x.n })}${per ? ` (${t("born")} ${per})` : ""}`, title), on };
  });
  return (
    <div className={`two lines ${large ? "large" : ""}`}>
      <div>
        <div className={large ? "cap" : "small"}>{large ? t("Life span per 50 years") : t("Life span")}</div>
        <LineChart points={life} unit={large ? ` ${t("y.")}` : ""} />
      </div>
      <div>
        <div className={large ? "cap" : "small"}>{t("Age at death")}</div>
        <StackBars steps={deaths} series={series} />
        {large && series.length > 1 && <Legend series={series} />}
      </div>
    </div>
  );
}

