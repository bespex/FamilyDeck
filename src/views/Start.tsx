// No project open: the two ways to a project (D9) and the projects opened last.

import { useEffect, useState } from "react";
import { FileInput, FlaskConical, FolderOpen } from "lucide-react";
import * as be from "../backend";
import { importFile, openDemo, openFolder, openRecent } from "../actions";
import { t, tError } from "../i18n";
import { useApp } from "../store";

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
      <div className="ways">
        <button className="way" onClick={() => void openFolder()} disabled={s.busy}>
          <b>
            <FolderOpen size={18} />
            {t("Open folder")}
          </b>
          <span>{t("A folder with a GEDCOM file and its pictures, e.g. an export from RootsMagic. The folder becomes the project; FamilyDeck only adds .familydeck.")}</span>
        </button>
        <button className="way" onClick={() => void importFile()} disabled={s.busy}>
          <b>
            <FileInput size={18} />
            {t("Import GEDCOM")}
          </b>
          <span>{t("A single file, e.g. an export from Ancestry. FamilyDeck creates a project folder for it.")}</span>
        </button>
        <button className="way wide" onClick={() => void openDemo()} disabled={s.busy}>
          <b>
            <FlaskConical size={18} />
            {t("Demo project")}
          </b>
          <span>{t("An invented family over ten generations. Every view works here, also those your own files still wait for: map and annotations.")}</span>
        </button>
      </div>
      {s.busy && <p className="mute">{t("Reading …")}</p>}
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
