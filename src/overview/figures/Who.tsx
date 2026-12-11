// Who: compact, the counts and the surnames in a size that follows how often they occur; in the
// profile, surnames and occupations as bars.

import { HBars } from "../../components/Charts";
import { fmt, t } from "../../i18n";
import type { WhoPic } from "../modules/who";
import { leap } from "../Say";

export function WhoFigure({ pic, large }: { pic: WhoPic; large: boolean }) {
  if (large)
    return (
      <div className="two">
        <div>
          <div className="cap">{t("Surnames at birth")}</div>
          <HBars items={pic.surnames.slice(0, 8).map(([k, n]) => ({ label: k, n, f: ["surname", k] }))} to="people" />
        </div>
        <div>
          <div className="cap">{t("Occupations")}</div>
          {pic.occupations.length ? <HBars items={pic.occupations.map(([k, n]) => ({ label: k, n, f: ["occ", k] }))} to="people" /> : <div className="unc">{t("The file names no occupations.")}</div>}
        </div>
      </div>
    );
  const top = pic.surnames[0]?.[1] ?? 1;
  return (
    <div className="fig who">
      <div className="nums">
        <div className="go" {...leap({ view: "people" })}>
          <span className="big">{fmt(pic.people)}</span>
          <span className="small" title={t("{n} living", { n: fmt(pic.living) })}>{t("people")}</span>
        </div>
        <div>
          <span className="big">{fmt(pic.families)}</span>
          <span className="small">{t("families")}</span>
        </div>
      </div>
      <div className="names">
        {pic.surnames.map(([name, n], i) => (
          <span key={name} className={`go ${i ? "" : "first"}`} style={{ fontSize: 11.5 + (n / top) * 6 }} {...leap({ view: "people", sel: { surname: name } })}>
            {name}
          </span>
        ))}
      </div>
    </div>
  );
}
