// The time window (T111, D49, docs/ungewoehnliche-daten.md section 5): the choice of the year the
// views start from, in the dialog after an import and in a dialog of its own; the chip in the head
// that says a window is set.

import { useMemo, useState } from "react";
import { CalendarClock } from "lucide-react";
import * as be from "../backend";
import { births, perCentury, stepCounts } from "../window";
import { projectRaw, setWindow, timeWindow } from "../data";
import { fmt, t, yearText } from "../i18n";
import { get, update, useApp } from "../store";

/** Takes a step: the views work it out anew, the project keeps it. */
async function choose(from: number | null) {
  setWindow(from);
  update({});
  await be.setProjectValue("fromYear", from);
  await be.setProjectValue("windowAsked", true);
}

/** The open question after an import: nothing is preselected and nothing hidden until the user
 *  confirms a step. Closing the dialog leaves it open, so it is asked again. */
function useDecision() {
  const [pick, setPick] = useState<number | null>();
  const confirm = (
    <button
      className="btn pri"
      disabled={pick === undefined}
      onClick={() => {
        const next = get().askStart && !get().start ? ("pick-start" as const) : null;
        update({ dialog: next, windowAsk: false, askStart: false });
        void choose(pick!);
      }}
    >
      {t("Confirm")}
    </button>
  );
  return { pick, setPick, confirm };
}

const stepName = (from: number | null) => (from == null ? t("Show everything") : from === 1 ? t("From the year 1 (nothing before our era)") : t("From {year}", { year: yearText(from) }));

/** The steps with what each hides, and the births per century above them. */
export function WindowChoice({ value, onPick }: { value: number | null | undefined; onPick: (from: number | null) => void }) {
  useApp();
  const raw = projectRaw();
  const now = value ?? null;
  const facts = useMemo(() => {
    if (!raw) return null;
    const ys = births(raw);
    return { steps: stepCounts(raw), centuries: perCentury(raw), births: ys.length, first: ys[0] ?? null };
  }, [raw]);
  if (!raw || !facts) return null;
  const max = Math.max(1, ...facts.centuries.map((c) => c.n));
  return (
    <div className="twin">
      {/* Height by the square root: the few early births stay visible next to the many late ones */}
      <div className="twin-bars" aria-hidden>
        {facts.centuries.map((c) => (
          <span
            key={c.c}
            className={now != null && c.c + 100 <= now ? "out" : ""}
            style={{ height: `${Math.max(2, Math.round(Math.sqrt(c.n / max) * 100))}%` }}
            title={t("{century}: {n} births", { century: `${yearText(c.c)}–${yearText(c.c + 99)}`, n: fmt(c.n) })}
          />
        ))}
      </div>
      <div className="twin-axis unc">
        <span>{facts.first != null ? yearText(facts.first) : ""}</span>
        <span>{yearText(facts.centuries[facts.centuries.length - 1]?.c + 99 || 0)}</span>
      </div>
      {facts.steps.map((s) => (
        <label key={s.from ?? "all"} className="twin-step">
          <input type="radio" name="twin" checked={s.from === value} onChange={() => onPick(s.from)} />
          <span className="grow">{stepName(s.from)}</span>
          <span className="unc">{s.from == null ? "" : t("{n} hidden ({p} %)", { n: fmt(s.hidden), p: fmt(Math.round((s.hidden / raw.people.length) * 1000) / 10) })}</span>
        </label>
      ))}
    </div>
  );
}

type DlgOf = (p: { title: string; className?: string; children: React.ReactNode; foot?: React.ReactNode; stays?: boolean }) => React.ReactElement;

/** The dialog after an import while the question is open: what was read on the left, the decision on
 *  the right, so that neither needs scrolling. */
export function DecideDlg({ Dlg, title, children }: { Dlg: DlgOf; title: string; children: React.ReactNode }) {
  const { pick, setPick, confirm } = useDecision();
  return (
    <Dlg
      stays
      title={title}
      className="split"
      foot={
        <>
          {pick === undefined && <span className="info">{t("Please choose under “Early dates”.")}</span>}
          {confirm}
        </>
      }
    >
      <div>{children}</div>
      <div>
        <h3>{t("Your decision: early dates")}</h3>
        <p className="unc" style={{ marginTop: 0 }}>
          {t("The file reaches back far: a few early people stretch every time axis. Who was born before the year chosen stays out of all views; “Review” still sees everyone. The file stays as it is.")}
        </p>
        <WindowChoice value={pick} onPick={setPick} />
      </div>
    </Dlg>
  );
}

/** The dialog of its own: from the chip, the menu, the profile, and once for a project not asked yet. */
export function WindowDlg({ Dlg }: { Dlg: DlgOf }) {
  const asking = useApp().windowAsk;
  const { pick, setPick, confirm } = useDecision();
  return (
    <Dlg
      stays
      title={t("Time window")}
      foot={
        asking ? (
          confirm
        ) : (
          <button className="btn pri" autoFocus onClick={() => update({ dialog: null })}>
            {t("Close")}
          </button>
        )
      }
    >
      <p className="unc" style={{ marginTop: 0 }}>
        {t("Who was born before the year chosen stays out of all views; “Review” still sees everyone. People without a date follow their nearest dated parents or grandparents. The file stays as it is.")}
      </p>
      <WindowChoice value={asking ? pick : (timeWindow()?.from ?? null)} onPick={asking ? setPick : (from) => void choose(from)} />
    </Dlg>
  );
}

/** In the head next to the selection while a window is set: from when, how many it hides. */
export function WindowChip() {
  useApp();
  const w = timeWindow();
  if (!w) return null;
  return (
    <button className="twin-chip" onClick={() => update({ dialog: "window" })} title={`${t("Time window: {n} people born before {year} stay out of all views but “Review”.", { n: fmt(w.hidden), year: yearText(w.from) })}\n${t("Click: change the time window")}`}>
      <CalendarClock size={14} />
      {t("from {year}", { year: yearText(w.from) })}
      <span className="of">· {t("{n} hidden", { n: fmt(w.hidden) })}</span>
    </button>
  );
}
