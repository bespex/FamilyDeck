// No project open: the two ways to a project (D9) and the projects opened last.

import { useEffect, useState } from "react";
import { BookOpen, FileInput, FlaskConical, FolderOpen } from "lucide-react";
import * as be from "../backend";
import { importFile, openDemo, openFolder, openRecent } from "../actions";
import { t, tError } from "../i18n";
import { update, useApp } from "../store";

/** The ways to a project (D9): on the start page and in the dialog "New project" of the menu. */
export function Ways({ inDialog }: { inDialog?: boolean }) {
  const s = useApp();
  // From the dialog, it closes first: what follows (a picker, a question) stands on its own
  const run = (f: () => unknown) => () => {
    if (inDialog) update({ dialog: null });
    void f();
  };
  return (
    <div className="ways">
      <button className="way" onClick={run(() => importFile())} disabled={s.busy}>
        <b>
          <FileInput size={18} />
          {t("Open GEDCOM file")}
        </b>
        <span>{t("Choose your .ged file. FamilyDeck creates a project folder for its own data — your original file stays untouched.")}</span>
      </button>
      <button className="way" onClick={run(() => openFolder())} disabled={s.busy}>
        <b>
          <FolderOpen size={18} />
          {t("Open project folder")}
        </b>
        <span>{t("An existing FamilyDeck project, or a folder where your GEDCOM file and its pictures already sit together.")}</span>
      </button>
      <button className="way wide" onClick={run(() => openDemo())} disabled={s.busy}>
        <b>
          <FlaskConical size={18} />
          {t("Demo project")}
        </b>
        <span>{t("An invented family over ten generations. Every view works here — a good way to explore FamilyDeck before opening your own file.")}</span>
      </button>
      {!inDialog && (
        <button className="way wide" onClick={() => update({ tourStep: 0, dialog: "tour" })} disabled={s.busy}>
          <b>
            <BookOpen size={18} />
            {t("Quick tour")}
          </b>
          <span>{t("A 2-minute overview of how FamilyDeck works: filters, map, tree, review and what it deliberately does not do.")}</span>
        </button>
      )}
    </div>
  );
}

export function Start() {
  const s = useApp();
  const [recent, setRecent] = useState<be.Recent[]>([]);
  useEffect(() => {
    void be.recentProjects().then(setRecent);
  }, []);
  return (
    <div className="start">
      <h2>{t("Open a family file")}</h2>
      <p className="lead">{t("FamilyDeck reads GEDCOM files and never changes them. A project is a folder: the file, its media and what FamilyDeck adds.")}</p>
      <Ways />
      {s.error && <p className="err">{tError(s.error)}</p>}
      {recent.length > 0 && (
        <div className="recent">
          <h2 className="cap" style={{ margin: "0 0 6px" }}>
            {t("Recently opened")}
          </h2>
          {recent.map((r) => (
            <button key={r.dir} className="row" disabled={!r.exists || s.busy} onClick={() => void openRecent(r.dir)} title={r.dir}>
              <FolderOpen size={16} />
              <span className="l">
                {r.name}
                <span className="s">{r.exists ? r.dir : `${r.dir} · ${t("not found")}`}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
