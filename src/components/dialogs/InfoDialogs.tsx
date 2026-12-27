// Info, keyboard shortcuts, quality report, new project and export dialogs (split out of Overlays.tsx).

import { useMemo } from "react";
import { X } from "lucide-react";
import { closeProject, recomputeRooms } from "../../actions";
import { data } from "../../data";
import { Ways } from "../../views/Start";
import { exportText } from "../../views/demo/Notes";
import { assessed, QualityList } from "../../views/FileCards";
import { fmt, keyLabel, LOCALE, t } from "../../i18n";
import { update, useApp } from "../../store";
import { Mark } from "../Frame";
import { Dlg } from "../Dlg";
import { DecideDlg } from "../TimeWindow";

export function KeysDlg() {
  const keys: [string, string][] = [
    ["Ctrl+K", "Search and commands"],
    ["Alt+1 … 0", "Switch view"],
    ["Ctrl+,", "Settings"],
    ["F1", "Keyboard shortcuts"],
    ["Ctrl+Z", "Narrow down: take back the last step"],
    ["← →", "Previous and next medium in the viewer"],
    ["Enter", "Show the medium large"],
    ["Esc", "Close"],
    ["Click", "set a filter"],
    ["Shift+click", "narrow down and show the people"],
    ["Right click", "more: map, compare, annotate"],
    ["Double click on the time bar", "all years"],
    ["Tree: + − 0 1", "larger, smaller, the whole tree, size to read"],
    ["Tree: Z · Shift+drag", "draw a rectangle and zoom into it"],
    ["Tree: ← ↑ ↓ →", "move; with Ctrl from the chosen person to parents, child, neighbours"],
    ["Tree: Backspace", "previous view"],
    ["Tree: H · L · G", "fill the height, lines, men above and women below"],
  ];
  return (
    <Dlg title={t("Keyboard shortcuts")}>
      <div className="kv">
        {keys.map(([k, v]) => (
          <span key={k} className="kvp">
            <span>
              <kbd>{keyLabel(t(k))}</kbd>
            </span>
            <span>{t(v)}</span>
          </span>
        ))}
      </div>
    </Dlg>
  );
}

export function AboutDlg() {
  // The rooms are kept (docs/raeume.md): computed anew here, on the user's word
  const rooms = data().rooms;
  const p = useApp().project;
  return (
    <Dlg
      title={p ? p.name : t("About FamilyDeck")}
      foot={
        <>
          {/* Closing the project sits apart on the left, the plain "Close" on the right where the eye
              looks to dismiss: the two were too easy to mix up when "Close project" stood alone. */}
          {p && (
            <button className="btn" style={{ marginRight: "auto" }} onClick={() => { update({ dialog: null }); void closeProject(); }}>
              <X size={14} />
              {t("Close project")}
            </button>
          )}
          <button className="btn pri" autoFocus onClick={() => update({ dialog: null })}>
            {t("Close")}
          </button>
        </>
      }
    >
      <div className="line" style={{ gap: 12 }}>
        <span className="tile" style={{ width: 40, height: 40, borderRadius: 9 }}>
          <Mark size={24} />
        </span>
        <div>
          <b style={{ fontSize: 16 }}>FamilyDeck</b>
          <div className="unc">{t("Version {v} · part of be spex", { v: __APP_VERSION__ })}</div>
        </div>
      </div>
      <p>{t("An analytical viewer for genealogy data from GEDCOM files: dashboard, statistics, map and time instead of a family tree.")}</p>
      <p className="unc" style={{ fontSize: 12 }}>
        {t("Places: coordinates and place names from GeoNames (geonames.org), licensed under CC BY 4.0; levels of places from Wikidata, CC0.")}{" "}
        {t("With the Mini-GOV: GOV, the Geschichtliches Ortsverzeichnis of the Verein für Computergenealogie (gov.genealogy.net), CC BY-ND 4.0.")}
      </p>
      <p className="unc" style={{ fontSize: 12 }}>
        {t("Project page and feedback:")}{" "}
        <a className="lnk" href="https://github.com/bespex/FamilyDeck" target="_blank" rel="noopener noreferrer">
          github.com/bespex/FamilyDeck
        </a>
      </p>
      {p && (
        <div className="kv">
          <span>{t("Project folder")}</span>
          <span className="mono">{p.dir}</span>
          <span>{t("GEDCOM file")}</span>
          <span className="mono">{p.gedcom}</span>
          <span>{t("Project id")}</span>
          <span className="mono">{p.id}</span>
          {rooms?.computed && (
            <>
              <span>{t("Areas of places")}</span>
              <span>
                {rooms.at ? t("computed {date}", { date: new Date(rooms.at * 1000).toLocaleDateString(LOCALE) }) : t("computed")}
                {rooms.stale && <span className="warn-t"> · {t("the places changed since")}</span>}{" "}
                <button className="lnk" onClick={() => void recomputeRooms()} title={t("Areas are computed once and kept; compute them anew when places got coordinates.")}>
                  {t("Compute anew")}
                </button>
              </span>
            </>
          )}
        </div>
      )}
    </Dlg>
  );
}

export function QualityDlg() {
  const { project: p, windowAsk, askStart, start } = useApp();
  const a = assessed();
  if (!p || !a) return null;
  const c = p.import!.counts;
  const title = t("{name} is read", { name: p.name });
  const pickNext = askStart && !start;
  const summary = (
    <>
      <p className="unc" style={{ marginTop: 0 }}>
        {t("{people} people, {families} families, {places} place names, {media} media references.", {
          people: fmt(c.people),
          families: fmt(c.families),
          places: fmt(c.places),
          media: fmt(c.media),
        })}
      </p>
      <QualityList a={a} onGo={() => update({ dialog: null, askStart: false })} />
      <p className="unc" style={{ marginBottom: 0 }}>
        {t("The file stays as it is. The summary stays in the profile under “Quality”.")}
      </p>
    </>
  );
  if (windowAsk)
    return (
      <DecideDlg Dlg={Dlg} title={title}>
        {summary}
      </DecideDlg>
    );
  return (
    <Dlg
      title={title}
      stays
      onClose={() => update({ dialog: null, askStart: false })}
      foot={
        pickNext ? (
          <>
            <button className="btn" onClick={() => update({ dialog: null, askStart: false })}>
              {t("Later")}
            </button>
            <button className="btn pri" autoFocus onClick={() => update({ dialog: "pick-start", askStart: false })}>
              {t("Next: choose home person")}
            </button>
          </>
        ) : (
          <button className="btn pri" autoFocus onClick={() => update({ dialog: null, askStart: false })}>
            {t("Close")}
          </button>
        )
      }
    >
      {summary}
    </Dlg>
  );
}

export function NewDlg() {
  return (
    <Dlg title={t("New project")} wide>
      <p className="unc" style={{ marginTop: 0 }}>
        {t("FamilyDeck reads GEDCOM files and never changes them. A project is a folder: the file, its media and what FamilyDeck adds.")}
      </p>
      <Ways inDialog />
    </Dlg>
  );
}

/** The menu of the right mouse button (P3, T8): what can be done with the thing under the pointer.
 *  Entries that are not built yet are faded and say their stage. */

export function ExportDlg({ forAi }: { forAi: boolean }) {
  const text = useMemo(() => exportText(forAi), [forAi]);
  return (
    <Dlg
      title={forAi ? t("Export for an AI") : t("Export as Markdown")}
      wide
      foot={
        <button
          className="btn pri"
          onClick={() => {
            void navigator.clipboard?.writeText(text);
            update({ dialog: null });
          }}
        >
          {t("Copy and close")}
        </button>
      }
    >
      <pre className="exp">{text}</pre>
      <div className="foot">{forAi ? t("Nothing is sent anywhere: the text only goes to the clipboard, and you decide where it goes from there.") : t("Saving as a file is planned.")}</div>
    </Dlg>
  );
}

