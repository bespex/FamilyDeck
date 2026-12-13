// Comparison: three figures of group A against group B, and how many people each side has. Each
// side is an entry into the comparison.

import { go } from "../../actions";
import { one } from "../../select";
import { fmt, t } from "../../i18n";
import type { CmpPic } from "../modules/cmp";
import { leap } from "../Say";

export function CmpFigure({ pic, large }: { pic: CmpPic; large: boolean }) {
  if (!pic.sides)
    return (
      <div className="unc">
        {t("Two groups side by side: choose them in the comparison.")}{" "}
        <span className="lnk" onClick={() => go("compare")}>
          {t("Open the comparison")}
        </span>
      </div>
    );
  const [a, b] = pic.sides;
  const on = leap({ compare: [a.sel, b.sel] });
  const num = (v: number | null, digits = false) => (v == null ? "–" : digits ? one(v) : String(Math.round(v)));
  const rows: [string, string, string][] = [
    [t("Life span"), num(a.m.life), num(b.m.life)],
    [t("Children per family"), num(a.m.kids, true), num(b.m.kids, true)],
    [t("Age at marriage"), num(a.married), num(b.married)],
  ];
  // How many people each side has, as a split bar: a side of 20 says less than one of 600
  const total = a.m.n + b.m.n || 1;
  return (
    <div className={`vs ${large ? "large" : ""}`} {...on}>
      <span className="l side a" title={a.name}>{a.name}</span>
      <span className="c">{pic.by ? t(pic.by) : ""}</span>
      <span className="side b" title={b.name}>{b.name}</span>
      {rows.map(([label, x, y], i) => (
        <span key={label} style={{ display: "contents" }}>
          <span className={`l num ${i ? "" : "mid a"}`} title={a.name}>{x}</span>
          <span className="c">{label}</span>
          <span className={`num ${i ? "" : "mid b"}`} title={b.name}>{y}</span>
        </span>
      ))}
      <span className="l num">{fmt(a.m.n)}</span>
      <span className="c">{t("People")}</span>
      <span className="num">{fmt(b.m.n)}</span>
      <span className="split" title={t("{a}: {n} people, {b}: {m} people", { a: a.name, n: fmt(a.m.n), b: b.name, m: fmt(b.m.n) })}>
        <span className="a" style={{ flexGrow: a.m.n / total }} />
        <span className="b" style={{ flexGrow: b.m.n / total }} />
      </span>
    </div>
  );
}
