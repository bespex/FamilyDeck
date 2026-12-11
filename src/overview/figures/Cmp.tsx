// Comparison: three figures of group A against group B. Each side is an entry into the comparison.

import { go } from "../../actions";
import { one, selText } from "../../demo/select";
import { t } from "../../i18n";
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
  return (
    <div className={`vs ${large ? "large" : ""}`} {...on}>
      {large && (
        <>
          <span className="l side a">{selText(a.sel)}</span>
          <span className="c" />
          <span className="side b">{selText(b.sel)}</span>
        </>
      )}
      {rows.map(([label, x, y], i) => (
        <span key={label} style={{ display: "contents" }}>
          <span className={`l num ${i ? "" : "mid a"}`} title={selText(a.sel)}>{x}</span>
          <span className="c">{label}</span>
          <span className={`num ${i ? "" : "mid b"}`} title={selText(b.sel)}>{y}</span>
        </span>
      ))}
      {large && (
        <>
          <span className="l small">{t("{n} people", { n: a.m.n })}</span>
          <span className="c" />
          <span className="small">{t("{n} people", { n: b.m.n })}</span>
        </>
      )}
    </div>
  );
}
