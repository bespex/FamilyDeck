// Views that come with later stages: visible with their question and what they will show, marked as
// planned (AGENTS.md: planned functions are visible, not hidden). The click dummy shows them working.

import { FlaskConical } from "lucide-react";
import { openDemo } from "../actions";
import { t } from "../i18n";
import { useApp, type View } from "../store";
import { VIEW_ICON } from "../components/Frame";

const PLAN: Partial<Record<View, { stage: string; what: string[] }>> = {
  notes: { stage: "E3", what: ["Your notes on figures, people, facts and relations, exportable with their context, also for an AI."] },
};

export function Planned() {
  const { view: v, people } = useApp();
  const plan = PLAN[v];
  const Icon = VIEW_ICON[v];
  // A file without people: every view that counts people has nothing to show, and says so
  if (!people || !plan)
    return (
      <div className="card" style={{ maxWidth: 720, margin: "4vh auto 0" }}>
        <div className="empty" style={{ textAlign: "left", padding: "22px 10px 16px", display: "flex", alignItems: "center", gap: 12 }}>
          <Icon size={22} />
          <span className="grow">{t("The people of this file could not be read into the project; the overview says why. The demo project shows this view at work.")}</span>
          <button className="btn" onClick={() => void openDemo()}>
            <FlaskConical size={14} />
            {t("Demo project")}
          </button>
        </div>
      </div>
    );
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
        <span className="mute">{t("The demo project shows this view at work.")}</span>
        <button className="btn" onClick={() => void openDemo()}>
          <FlaskConical size={14} />
          {t("Demo project")}
        </button>
      </div>
    </>
  );
}
