// Open: three figures of what the file records (birth, death, sources), always all three, and the
// kinds of review items with their counts; the profile adds the gaps and the import report.

import { fmt, plural, t } from "../../i18n";
import type { Target } from "../model";
import type { CheckPic } from "../modules/check";
import { leap } from "../Say";
import { tipWith } from "../../select";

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
      {/* The figure is the point, a thin line beneath only hints at the share (variant C of the draft) */}
      <div className="rec">
        {pic.recorded.map((r) => {
          const { title, ...on } = r.lack ? leap(r.lack) : { title: undefined };
          const pct = r.share == null ? null : Math.round(r.share * 100);
          const color = pct == null ? "var(--sx-ink-3)" : pct >= 80 ? "var(--sx-ok)" : pct >= 50 ? "var(--sx-warn)" : "var(--sx-danger)";
          return (
            <div key={r.label} className="recf go" {...on} title={title && tipWith(t("{q} % of {n}", { q: pct ?? "–", n: fmt(r.of) }), title)}>
              <span className="v">
                {pct ?? "–"}
                <small> %</small>
              </span>
              <span className="track">
                <span style={{ width: `${pct ?? 0}%`, background: color }} />
              </span>
              <span className="l">{t(r.label)}</span>
            </div>
          );
        })}
      </div>
      <div className="orows">
        {pic.placeIssues > 0 && <Row label={t("Places to clarify")} n={pic.placeIssues} to={{ view: "review" }} warn />}
        {kinds.map(([k, n]) => (
          <Row key={k} label={t(k)} n={n} to={{ review: k }} warn />
        ))}
        {!kinds.length && !pic.placeIssues && <div className="unc">{t("Nothing implausible found.")}</div>}
        {pic.cleared > 0 && pic.totalActionable > 0 && (
          <div className="orow go" {...leap({ view: "review" })}>
            <span>{t("Already cleared")}</span>
            <span className="num">
              {fmt(pic.cleared)} / {fmt(pic.totalActionable)}
            </span>
          </div>
        )}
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
