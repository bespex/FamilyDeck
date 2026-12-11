// Open: the share of people with date and place of birth as a ring, and the kinds of review items
// with their counts; the profile adds the gaps and the import report.

import { Ring } from "../../components/Charts";
import { fmt, plural, t } from "../../i18n";
import type { Target } from "../model";
import type { CheckPic } from "../modules/check";
import { leap } from "../Say";

function Row({ label, n, to, warn }: { label: string; n: number; to: Target; warn?: boolean }) {
  return (
    <div className="orow go" {...leap(to)}>
      <span>{label}</span>
      <span className={`num ${warn ? "warn" : ""}`}>{fmt(n)}</span>
    </div>
  );
}

export function CheckFigure({ pic, large }: { pic: CheckPic; large: boolean }) {
  const kinds = large ? pic.kinds : pic.kinds.slice(0, 3);
  return (
    <div className={`fig check ${large ? "large" : ""}`}>
      <div className="ringrow go" {...leap({ view: "review" })}>
        <Ring share={pic.full} size={large ? 72 : 48} />
        <span className="small">{t("with date and place of birth")}</span>
      </div>
      <div className="orows">
        {kinds.map(([k, n]) => (
          <Row key={k} label={t(k)} n={n} to={{ review: k }} warn />
        ))}
        {!kinds.length && <div className="unc">{t("Nothing implausible found.")}</div>}
        {large && pic.gaps.nobirth > 0 && <Row label={t("without date of birth")} n={pic.gaps.nobirth} to={{ view: "people", sel: { quality: "nobirth" } }} />}
        {large && pic.gaps.noplace > 0 && <Row label={t("without place of birth")} n={pic.gaps.noplace} to={{ view: "people", sel: { quality: "noplace" } }} />}
        {pic.problems > 0 && (
          <div className="orow go" {...leap({ report: true })}>
            <span>{t("Import report")}</span>
            <span className="num warn">{plural(pic.problems, "problem")}</span>
          </div>
        )}
      </div>
    </div>
  );
}
