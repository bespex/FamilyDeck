// Media roots, take-in and Mini-GOV dialogs (split out of Overlays.tsx).

import { useEffect, useState } from "react";
import { FolderInput, FolderPlus, Trash2 } from "lucide-react";
import { addMediaRoot, deleteMediaRoot, mediaRoots, pickFolder, setSetting, type MediaItem, type MediaRoot } from "../../backend";
import { rootsChanged, takeIn } from "../../actions";
import { plural, t } from "../../i18n";
import { update, useApp } from "../../store";
import { GovSetup } from "../GovSetup";
import { Dlg } from "../Dlg";
import { size } from "../Viewer";

function commonStart(items: MediaItem[]): string {
  const paths = items
    .filter((i) => (i.status === "missing" || i.status === "ambiguous") && (i.refKind === "absolute-windows" || i.refKind === "absolute-unix"))
    .map((i) => i.originals[0] ?? "");
  if (!paths.length) return "";
  const sep = paths[0].includes("\\") ? "\\" : "/";
  let parts = paths[0].split(sep).slice(0, -1);
  for (const p of paths) {
    const q = p.split(sep);
    let n = 0;
    while (n < parts.length && n < q.length - 1 && parts[n].toLowerCase() === q[n].toLowerCase()) n++;
    parts = parts.slice(0, n);
  }
  // A drive or the root alone says nothing
  return parts.filter(Boolean).length > 1 ? parts.join(sep) : "";
}

/** Where else the media of the project lie (docs/gedcom.md, section 6): folders that are searched, and
 *  replacements for paths written on another computer. Kept with the project's own data. */
/** Once at the first start: the Mini-GOV, before the first project's places are computed. */
export function GovDlg() {
  const [done, setDone] = useState(false);
  const close = () => {
    void setSetting("govAsked", true);
    update({ dialog: null });
  };
  return (
    <Dlg title={t("Set up the place directory")} onClose={close} stays foot={
        <button className={`btn ${done ? "pri" : ""}`} onClick={close}>
          {done ? t("Done") : t("Later")}
        </button>
      }
    >
      <GovSetup onChange={setDone} />
      <div className="foot">{t("You can do this later at any time in the settings.")}</div>
    </Dlg>
  );
}

export function MediaRootsDlg() {
  const s = useApp();
  const [roots, setRoots] = useState<MediaRoot[] | null>(null);
  const [from, setFrom] = useState(() => commonStart(s.media?.items ?? []));
  const [busy, setBusy] = useState(false);
  const read = () => mediaRoots().then(setRoots, () => setRoots([]));
  useEffect(() => void read(), []);
  const m = s.project?.media;
  const open = m ? m.missing + m.ambiguous : 0;
  const change = async (what: () => ReturnType<typeof addMediaRoot>) => {
    setBusy(true);
    await rootsChanged(what());
    await read();
    setBusy(false);
  };
  const add = async (kind: MediaRoot["kind"]) => {
    const dir = await pickFolder(kind === "folder" ? t("Folder with media") : t("Folder that stands for the written path"));
    if (dir) await change(() => addMediaRoot(kind, kind === "replace" ? from.trim() : null, dir));
  };
  return (
    <Dlg
      title={t("Media folders")}
      wide
      foot={
        <button className="btn pri" onClick={() => update({ dialog: null })}>
          {t("Close")}
        </button>
      }
    >
      <p style={{ marginTop: 0 }}>
        {t("FamilyDeck looks for media in the project folder and in the folder the GEDCOM file came from: as written, without regard to case, by the end of the path, by name. Name further places here. Nothing is moved or copied.")}
      </p>
      <p className={open ? "warn" : "mute"}>{open ? t("Not found at the moment: {n}", { n: plural(open, "medium", "media") }) : t("All media that name a file are found.")}</p>
      <div className="card" style={{ padding: "4px 10px", maxHeight: "30vh", overflow: "auto" }}>
        {roots === null ? (
          <div className="mute" style={{ padding: "8px 0" }}>{t("Reading …")}</div>
        ) : roots.length ? (
          roots.map((r) => (
            <div key={r.id} className="mrow" style={{ gridTemplateColumns: "110px minmax(0,1fr) 28px" }}>
              <span className="mute">{r.kind === "folder" ? t("Folder") : t("Replacement")}</span>
              <span className="mono">{r.kind === "replace" ? `${r.from ?? ""} → ${r.to}` : r.to}</span>
              <button className="ib" title={t("Remove")} disabled={busy} onClick={() => void change(() => deleteMediaRoot(r.id))}>
                <Trash2 size={14} />
              </button>
            </div>
          ))
        ) : (
          <div className="mute" style={{ padding: "8px 0" }}>{t("No further folders yet.")}</div>
        )}
      </div>
      <h3 style={{ margin: "16px 0 6px", fontSize: 13 }}>{t("Add a folder")}</h3>
      <p className="mute" style={{ marginTop: 0 }}>
        {t("The folder is searched with its subfolders, like the folder of the GEDCOM file.")}
      </p>
      <button className="btn" disabled={busy} onClick={() => void add("folder")}>
        <FolderPlus size={14} />
        {t("Choose folder …")}
      </button>
      <h3 style={{ margin: "16px 0 6px", fontSize: 13 }}>{t("Replace the start of a path")}</h3>
      <p className="mute" style={{ marginTop: 0 }}>
        {t("For paths written on another computer: what they begin with there, and the folder that is here. Use it when files of the same name lie in several folders.")}
      </p>
      <div className="line">
        <input className="field mono" style={{ flex: 1 }} value={from} onChange={(e) => setFrom(e.target.value)} placeholder="C:\\Ahnen\\Medien" spellCheck={false} />
        <button className="btn" disabled={busy || !from.trim()} onClick={() => void add("replace")}>
          <FolderPlus size={14} />
          {t("lies in …")}
        </button>
      </div>
    </Dlg>
  );
}

export function TakeInDlg() {
  const s = useApp();
  const outside = s.media?.items.filter((i) => i.status === "outside") ?? [];
  const [copy, setCopy] = useState(false);
  const [chosen, setChosen] = useState<Set<number>>(() => new Set(outside.map((i) => i.id)));
  const [busy, setBusy] = useState(false);
  const total = outside.filter((i) => chosen.has(i.id)).reduce((a, i) => a + (i.size ?? 0), 0);
  return (
    <Dlg
      title={t("Take media into the project")}
      wide
      // Once files are on their way the dialog stays until they have arrived
      onClose={() => busy || update({ dialog: null })}
      foot={
        <>
          <label className="chk" style={{ marginRight: "auto" }}>
            <input type="checkbox" checked={copy} onChange={(e) => setCopy(e.target.checked)} />
            {t("Copy instead of move")}
          </label>
          <button className="btn" disabled={busy} onClick={() => update({ dialog: null })}>
            {t("Cancel")}
          </button>
          <button
            className="btn pri"
            disabled={!chosen.size || busy}
            onClick={async () => {
              setBusy(true);
              await takeIn([...chosen], copy ? "copy" : "move");
            }}
          >
            <FolderInput size={14} />
            {copy ? t("Copy {n}", { n: chosen.size }) : t("Move {n}", { n: chosen.size })}
          </button>
        </>
      }
    >
      <p style={{ marginTop: 0 }}>
        {t("These files lie outside the project folder. FamilyDeck moves them to media/ in the project. The GEDCOM file stays unchanged; FamilyDeck remembers where each reference leads now.")}
      </p>
      <p className="mute">
        {t("Another program that points to the old place will not find them after a move. Copy keeps the originals.")}
      </p>
      <div className="card" style={{ padding: "4px 10px", maxHeight: "40vh", overflow: "auto" }}>
        {outside.map((i) => (
          <label key={i.id} className="mrow" style={{ gridTemplateColumns: "22px minmax(0,1fr) minmax(0,1.6fr) 70px" }}>
            <input
              type="checkbox"
              checked={chosen.has(i.id)}
              onChange={(e) => {
                const next = new Set(chosen);
                if (e.target.checked) next.add(i.id);
                else next.delete(i.id);
                setChosen(next);
              }}
            />
            <span>{i.name}</span>
            <span className="mono mute">{i.path}</span>
            <span className="mute" style={{ textAlign: "right" }}>
              {size(i.size)}
            </span>
          </label>
        ))}
      </div>
      <div className="foot">
        {t("{n} files, {size} · to: {dir}/media/", { n: chosen.size, size: size(total), dir: s.project?.dir ?? "" })}
      </div>
    </Dlg>
  );
}

