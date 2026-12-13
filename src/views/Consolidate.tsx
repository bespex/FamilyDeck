// Consolidate (D31, docs/konsolidierung.md): correcting and unifying the data without changing the file.
// The frame of the whole area stands, with its parts marked as planned (E10); the first part that works
// is the output: a copy of the GEDCOM file with the letters found again in place names. Beneath the
// button stands exactly what the copy changes and what it leaves as it is.

import { Check, Combine, FileOutput, FolderOpen, ListChecks, Minus } from "lucide-react";
import { useEffect, useState } from "react";
import { exportPlan, exportWrite, pickSaveGedcom, reveal, type ExportPlan } from "../backend";
import { t, tError } from "../i18n";
import { toast, useApp } from "../store";
import { fmt } from "../components/Frame";
import { Card } from "./FileCards";

/** The areas of the workbench (docs/konsolidierung.md section 4.1); only the output works yet. */
const AREAS: [string, string][] = [
  ["Places", "Spellings, wrong places, belonging (E10)"],
  ["Names", "Typing errors, variants, form of a name (E10)"],
  ["Dates", "Impossible and doubtful dates (E10)"],
  ["Duplicates", "People, events and sources twice (E10)"],
  ["Rules", "Rules that decide many cases at once (E10)"],
  ["Log", "Every correction with its reason, to take back (E10)"],
];

/** What a later copy will carry, once the corrections of E10 exist. */
const LATER = [
  "Corrections made by hand (E10)",
  "One spelling for each place, after the place rule of the project (E10)",
  "Levels the text leaves out: district, province, state (E10)",
  "The form as handed down, as a note at the event (E10)",
];

export function Consolidate() {
  const s = useApp();
  const [plan, setPlan] = useState<ExportPlan | null | undefined>(undefined);
  const [written, setWritten] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    exportPlan()
      .then((p) => live && setPlan(p))
      .catch((e) => {
        if (live) setPlan(null);
        toast(tError(String(e)));
      });
    return () => {
      live = false;
    };
  }, [s.project?.dir]);

  const p = s.project;
  const write = async () => {
    if (!p) return;
    const stem = p.gedcom.replace(/\.[^.]+$/, "");
    const dest = await pickSaveGedcom(t("Save the corrected copy"), `${p.dir}/${stem} (${t("places mended")}).ged`);
    if (!dest) return;
    setBusy(true);
    try {
      await exportWrite(dest);
      setWritten(dest);
      toast(t("Copy written: {path}", { path: dest }));
    } catch (e) {
      toast(tError(String(e)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid consolidate">
      <Card title={t("Areas")} icon={<ListChecks size={16} />} span="c-areas">
        <div className="cons-areas">
          {AREAS.map(([name, what]) => (
            <div key={name} className="row" data-plan={t(what)}>
              <span className="l">{t(name)}</span>
            </div>
          ))}
          <div className="row on">
            <span className="l">{t("Output")}</span>
          </div>
        </div>
      </Card>

      <Card title={t("Output")} icon={<FileOutput size={16} />} span="c-out" foot={t("The project's GEDCOM file stays as it is. A copy is a new file beside it.")}>
        <div className="cons-way" data-plan={t("Corrections kept in the project, read by every view (E10)")}>
          <b>{t("Corrected in the project")}</b>
        </div>

        <div className="cons-way on">
          <b>{t("Copy as a new GEDCOM file")}</b>
          <p className="unc">{t("Made from the lines of the original; only the values listed below are replaced.")}</p>
          <div className="line" style={{ margin: "4px 0 6px", gap: 8 }}>
            <button className="btn pri" disabled={!plan || busy || !(plan.lines || plan.charsetFrom)} onClick={() => void write()}>
              <Combine size={14} />
              {t("Write the copy …")}
            </button>
            {plan && !plan.lines && !plan.charsetFrom && <span className="unc">{t("Nothing to correct yet: the copy would equal the original.")}</span>}
            {written && (
              <button className="btn" onClick={() => void reveal(written)} title={written}>
                <FolderOpen size={14} />
                {t("Show the copy")}
              </button>
            )}
          </div>
          {plan === undefined && <div className="unc">{t("Working out what the copy changes …")}</div>}
          {plan === null && <div className="unc">{s.demo ? t("The demo project has no file of its own.") : t("Not available.")}</div>}
          {plan && <Contents plan={plan} />}
        </div>

        <div className="cons-way" data-plan={t("Work the corrections into the project's file, with preview, backup and re-import (E10)")}>
          <b>{t("Into the project's file")}</b>
        </div>
        <div className="cons-way" data-plan={t("A list to work through in the program the data come from (E10)")}>
          <b>{t("Work list")}</b>
        </div>
      </Card>
    </div>
  );
}

/** What the copy contains, exactly: each change with its numbers, what stays, what stays damaged, and
 *  what later copies will add. */
function Contents({ plan }: { plan: ExportPlan }) {
  const [open, setOpen] = useState(false);
  const texts = plan.changes.length;
  const readAs = !/^Utf8/.test(plan.encoding);
  const unchanged = plan.totalLines - plan.lines - (plan.charsetFrom ? 1 : 0);
  return (
    <div className="cons-contents">
      <h4>{t("The copy contains")}</h4>
      <div className={`cons-item ${plan.lines ? "" : "off"}`}>
        {plan.lines ? <Check size={14} /> : <Minus size={14} />}
        <div>
          {plan.lines
            ? t("Lost letters found again in place names: {texts} place names in {lines} lines.", { texts: fmt(texts), lines: fmt(plan.lines) })
            : t("No place name with lost letters that could be found again.")}
          {plan.lines > 0 && (
            <>
              {" "}
              <span className="lnk" onClick={() => setOpen(!open)}>
                {open ? t("Hide the list") : t("Show the list")}
              </span>
              {open && (
                <div className="cons-list">
                  {plan.changes.slice(0, 500).map((c) => (
                    <div key={c.from} className="kvp">
                      <span>
                        <span className="unc">{c.from}</span> → {c.to}
                      </span>
                      <span className="n">{fmt(c.lines)}</span>
                    </div>
                  ))}
                  {texts > 500 && <div className="unc">{t("and {n} more", { n: fmt(texts - 500) })}</div>}
                </div>
              )}
            </>
          )}
        </div>
      </div>
      {plan.charsetFrom && (
        <div className="cons-item">
          <Check size={14} />
          <div>{t("Character set in the header: {from} becomes UTF-8, as the copy is written.", { from: plan.charsetFrom })}</div>
        </div>
      )}
      {readAs && (
        <div className="cons-item">
          <Check size={14} />
          <div>{t("Written as UTF-8; the original was read as {encoding}.", { encoding: plan.encoding })}</div>
        </div>
      )}
      <div className="cons-item">
        <Minus size={14} />
        <div>{t("Unchanged: the other {n} lines, character for character, unknown tags included.", { n: fmt(unchanged) })}</div>
      </div>
      {(plan.placesLeft > 0 || plan.otherLeft > 0) && (
        <div className="cons-item warn">
          <Minus size={14} />
          <div>{t("Still damaged: {places} lines of places and {other} other lines (names, notes) keep their �.", { places: fmt(plan.placesLeft), other: fmt(plan.otherLeft) })}</div>
        </div>
      )}
      {LATER.map((l) => (
        <div key={l} className="cons-item" data-plan={t(l)}>
          <Minus size={14} />
          <div>{t(l)}</div>
        </div>
      ))}
    </div>
  );
}
