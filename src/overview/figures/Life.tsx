// Median age at marriage and parents' age at birth over steps of 50 years. A pale point has fewer
// than MIN_GROUP cases.

import { LineChart, type LinePoint } from "../../components/Charts";
import { one, tipWith } from "../../select";
import { t, yearText } from "../../i18n";
import { MIN_GROUP } from "../model";
import { STEP, type LifePic } from "../modules/life";
import { leap } from "../Say";

export function LifeFigure({ pic, large }: { pic: LifePic; large: boolean }) {
  const point = (b: number, v: number | null, n: number, tip: string): LinePoint => {
    const { title, ...on } = leap({ view: "stats", sel: { range: [b, b + STEP - 1] } });
    return { label: yearText(b), v, pale: n < MIN_GROUP, tip: tipWith(tip, title), on };
  };
  const span = (b: number) => `${b}–${b + STEP - 1}`;
  const marriage = pic.steps.map((x) => point(x.b, x.marriage, x.marriageN, t("{span}: median {v} years ({n} cases)", { span: span(x.b), v: one(x.marriage), n: x.marriageN })));
  const parent = pic.steps.map((x) => point(x.b, x.parent, x.parentN, t("{span}: median {v} years ({n} cases)", { span: span(x.b), v: one(x.parent), n: x.parentN })));
  return (
    <div className={`two lines ${large ? "large" : ""}`}>
      <div>
        <div className={large ? "cap" : "small"}>{large ? t("Age at marriage per 50 years") : t("Age at marriage")}</div>
        <LineChart points={marriage} unit={large ? ` ${t("y.")}` : ""} />
      </div>
      <div>
        <div className={large ? "cap" : "small"}>{large ? t("Parents' age at birth per 50 years") : t("Parents' age at birth")}</div>
        <LineChart points={parent} unit={large ? ` ${t("y.")}` : ""} />
      </div>
    </div>
  );
}
