// Views that come with later stages: visible with their question and what they will show, marked as
// planned (AGENTS.md: planned functions are visible, not hidden). The click dummy shows them working.

import { FlaskConical } from "lucide-react";
import { openDemo } from "../actions";
import { t } from "../i18n";
import { useApp, type View } from "../store";
import { VIEW_ICON } from "../components/Frame";

const PLAN: Partial<Record<View, { stage: string; what: string[] }>> = {
  people: { stage: "E2", what: ["A list of all people in the selection, sortable by every column.", "Uncertain dates in grey, research status and own tags beside them.", "A click shows the person in the side bar."] },
  stats: { stage: "E4", what: ["Life span, child mortality, age at marriage and children per family over time.", "Moves between regions, occupations by era, fashions in first names.", "Every bar narrows the selection."] },
  map: { stage: "E5", what: ["Places of birth, residence and death on a map, with moves as arcs.", "A time window that can be played.", "Places are resolved offline first; names only leave the computer if you allow it."] },
  compare: { stage: "E4", what: ["The selection against a second group, figure by figure."] },
  graph: { stage: "E6", what: ["Ancestors and descendants of one person, a path between two people.", "Only on demand, for one question."] },
  review: { stage: "E3", what: ["After a re-import: uncertain matches, people missing from the new file, implausible dates, places without coordinates."] },
  notes: { stage: "E3", what: ["Your notes on figures, people, facts and relations, exportable with their context, also for an AI."] },
};

export function Planned() {
  const { view: v, people } = useApp();
  const plan = PLAN[v];
  const Icon = VIEW_ICON[v];
  if (!plan) return null;
  return (
    <>
      <div className="card" style={{ maxWidth: 720, margin: "4vh auto 0" }} data-plan={t("This view comes with {stage}", { stage: plan.stage })}>
        <div className="empty" style={{ textAlign: "left", padding: "26px 10px 18px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12, color: "var(--sx-ink-2)" }}>
            <Icon size={22} />
            <b style={{ fontSize: 15 }}>{t("Planned for {stage}", { stage: plan.stage })}</b>
            <span className="pb">{plan.stage}</span>
          </div>
          <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.7 }}>
            {plan.what.map((w) => (
              <li key={w}>{t(w)}</li>
            ))}
          </ul>
        </div>
      </div>
      {/* Not inside the planned card: this button works */}
      <div style={{ maxWidth: 720, margin: "14px auto 0", display: "flex", alignItems: "center", gap: 12 }}>
        <span className="mute">{people ? t("The demo project shows this view at work.") : t("The people of this file could not be read into the project; the overview says why. The demo project shows this view at work.")}</span>
        <button className="btn" onClick={() => void openDemo()}>
          <FlaskConical size={14} />
          {t("Demo project")}
        </button>
      </div>
    </>
  );
}
