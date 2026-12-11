// Life span and child mortality as two lines over the steps of 50 years. A pale point is a step
// whose people may still live, or one with too few people for a firm word.

import { LineChart, type LinePoint } from "../../components/Charts";
import { one } from "../../demo/select";
import { t } from "../../i18n";
import { MIN_GROUP } from "../model";
import { STEP, type LifePic } from "../modules/life";
import { leap } from "../Say";

export function LifeFigure({ pic, large }: { pic: LifePic; large: boolean }) {
  const point = (b: number, v: number | null, n: number, open: boolean, tip: string): LinePoint => {
    const { title, ...on } = leap({ view: "stats", sel: { born: [b, b + STEP - 1] } });
    return { label: String(b), v, pale: open || n < MIN_GROUP, tip: `${tip} · ${title}`, on };
  };
  const span = (b: number) => `${b}–${b + STEP - 1}`;
  const life = pic.steps.map((x) => point(x.b, x.life, x.lifeN, x.open, t("Born {span}: Ø {v} years ({n} people)", { span: span(x.b), v: one(x.life), n: x.lifeN })));
  const infant = pic.steps.map((x) => point(x.b, x.infant == null ? null : x.infant * 100, x.infantN, false, t("Born {span}: {v} % died before five ({n} people)", { span: span(x.b), v: x.infant == null ? "–" : Math.round(x.infant * 100), n: x.infantN })));
  return (
    <div className={`two lines ${large ? "large" : ""}`}>
      <div>
        <div className={large ? "cap" : "small"}>{large ? t("Life span per 50 years") : t("Life span")}</div>
        <LineChart points={life} unit={large ? ` ${t("y.")}` : ""} />
      </div>
      <div>
        <div className={large ? "cap" : "small"}>{t("Child mortality")}</div>
        <LineChart points={infant} unit=" %" color="var(--death)" />
      </div>
    </div>
  );
}
