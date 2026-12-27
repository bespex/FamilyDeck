// The side bar on the right: details of what was clicked, without leaving the view (P5). For now
// media; people, places and annotations follow with E2 and E3.

import { AiColumn } from "./AiColumn";
import { SideStrip } from "./Selection";
import { useEffect } from "react";
import { ArrowLeft, ExternalLink, Flag, FolderInput, FolderOpen, Maximize2, NotebookPen, Pencil, PanelRight } from "lucide-react";
import { openExternal, reveal, setProjectValue } from "../backend";
import { data } from "../data";
import { nm, openPerson, person, startPerson } from "../select";
import { keyLabel, t } from "../i18n";
import { CANVAS_VIEWS, inspectBack, update, useApp, type Inspect } from "../store";
import { FOUND_LABEL, KIND_ICON, STATUS_LABEL, Thumb } from "../views/Media";
import { NoteEditor, PersonDetails, PlaceDetails } from "./PersonDetails";
import { size } from "./Viewer";


const KIND: Record<string, string> = { image: "Picture", pdf: "PDF document", html: "HTML page", text: "Text", audio: "Sound", video: "Video", other: "File" };

const REF_KIND: Record<string, string> = {
  relative: "relative path",
  "name-only": "file name only",
  "absolute-unix": "absolute path",
  "absolute-windows": "Windows path",
  "file-uri": "file:// address",
  url: "web address",
  empty: "empty",
};

function MediaDetails({ id }: { id: number }) {
  const s = useApp();
  const item = s.media?.items.find((i) => i.id === id);
  if (!item || !s.media) return null;
  const names = s.media.names;
  const Icon = KIND_ICON[item.kind];
  const has = item.status === "inside" || item.status === "outside";
  return (
    <>
      {has && (
        <div className="ipic" onClick={() => update({ viewer: item.id })} title={t("Show large")}>
          {item.kind === "image" ? <Thumb item={item} /> : <Icon />}
        </div>
      )}
      <div className="ih">
        <div className="kind">
          <b>{t("Medium")}</b>
          {t(KIND[item.kind])}
        </div>
        <h2>{item.title || item.name || t("(no title)")}</h2>
        <span className={`tag st-${item.status}`}>{t(STATUS_LABEL[item.status])}</span>
      </div>
      <div className="acts">
        {has && (
          <button className="act" onClick={() => update({ viewer: item.id })}>
            <Maximize2 size={16} />
            {t("Show large")}
          </button>
        )}
        {item.path && (
          <button className="act" onClick={() => void openExternal(item.path!)}>
            <ExternalLink size={16} />
            {t("Open with the system")}
          </button>
        )}
        {item.path && (
          <button className="act" onClick={() => void reveal(item.path!)}>
            <FolderOpen size={16} />
            {t("Show in folder")}
          </button>
        )}
        {item.status === "outside" && (
          <button className="act" onClick={() => update({ dialog: "takein" })}>
            <FolderInput size={16} />
            {t("Take into the project …")}
          </button>
        )}
        <span className="wr">
          <button className="act ico" title={t("Annotate")} aria-label={t("Annotate")} data-plan={t("Annotate a medium")}>
            <NotebookPen size={16} />
          </button>
        </span>
      </div>
      <div className="sec">
        <h4 className="cap">
          {t("Belongs to")} <span className="n">{item.owners.length}</span>
        </h4>
        {item.owners.length ? (
          item.owners.map((o) => {
            // A person leads to their details; a family is named, its details come with the family list (E4)
            const who = s.people ? data().P.find((p) => p.xref === o) : undefined;
            return (
              <div key={o} className="rel">
                {who ? (
                  <span className="lnk" {...person(who.id)}>
                    {names[o] ?? nm(who)}
                  </span>
                ) : (
                  <span>{names[o] ?? o}</span>
                )}
                <span className="unc mono">{o}</span>
              </div>
            );
          })
        ) : (
          <div className="unc">{t("No person or family points to it.")}</div>
        )}
      </div>
      <div className="sec">
        <h4 className="cap">{t("File")}</h4>
        <div className="kv" style={{ gridTemplateColumns: "92px 1fr" }}>
          <span>{t("Name")}</span>
          <span>{item.name || "–"}</span>
          <span>{t("Where")}</span>
          <span className="mono">{item.rel ?? item.path ?? "–"}</span>
          <span>{t("Size")}</span>
          <span>{size(item.size)}</span>
          <span>{t("Found")}</span>
          <span>{item.found ? t(FOUND_LABEL[item.found]) : "–"}</span>
          <span>{t("Used")}</span>
          <span>{t("{n}×", { n: item.refs })}</span>
        </div>
      </div>
      <div className="sec">
        <h4 className="cap">{t("In the GEDCOM file")}</h4>
        {item.originals.map((o, i) => (
          <div key={i} className="orig">
            {o || t("(empty)")}
          </div>
        ))}
        <div className="foot">
          {t(REF_KIND[item.refKind])}
          {item.status === "no-file" && ` · ${t("Ancestry describes media without a file.")}`}
        </div>
        {item.candidates.length > 0 && (
          <>
            <h4 className="cap" style={{ marginTop: 12 }}>
              {t("Candidates")}
            </h4>
            {item.candidates.map((c) => (
              <div key={c} className="orig">
                {c}
              </div>
            ))}
          </>
        )}
      </div>
    </>
  );
}

/** The person the project starts from, where it is always in view: a click opens the details,
 *  the button beside it names another one. */
export function StartChip() {
  const s = useApp();
  const start = s.people ? startPerson() : null;
  const p = start ? data().PI[start.id] : null;
  if (!start || !p) return <span className="cap">{t("Details")}</span>;
  return (
    <span className={`startp ${start.chosen ? "chosen" : "auto"}`}>
      <button
        className="who"
        onClick={() => openPerson(start.id)}
        title={`${start.chosen ? t("Home person") : t("Home person: the centre of the tree, as none is chosen")} · ${t("Details of {name}", { name: nm(p) })}`}
      >
        <Flag size={14} />
        <span className="stxt">
          <small>{start.chosen ? t("Home person") : t("Home person · auto")}</small>
          <b>{nm(p)}</b>
        </span>
      </button>
      <button className="ib" onClick={() => update({ dialog: "pick-start" })} title={t("Choose another home person")} aria-label={t("Choose another home person")}>
        <Pencil size={13} />
      </button>
    </span>
  );
}

function labelOfInspect(item: NonNullable<Inspect>, peopleLoaded: boolean): string {
  if (item.type === "person" && peopleLoaded) {
    const p = data().PI[item.id];
    if (p) return nm(p);
  }
  if (item.type === "place" && peopleLoaded) {
    const pl = data().PLACES[item.id];
    if (pl) return pl.name;
  }
  if (item.type === "media") return t("Medium");
  if (item.type === "note") return item.draft.label;
  return t("Details");
}

export function Inspector() {
  const s = useApp();
  const canvas = CANVAS_VIEWS.includes(s.view);
  const person = s.inspect?.type === "person" ? s.inspect.id : null;
  const prevInsp = s.inspectHist.length ? s.inspectHist[s.inspectHist.length - 1] : null;
  useEffect(() => {
    // The project remembers whose details were open last (a real one; the demo keeps nothing)
    if (person && s.people && !s.demo) void setProjectValue("lastPerson", person).catch(() => {});
  }, [person, s.people, s.demo]);
  return (
    <aside id="iside" className="sx-chrome">
      <SideStrip />
      <div className="ihead">
        <button
          className="ib"
          disabled={!prevInsp}
          onClick={inspectBack}
          title={
            prevInsp
              ? `${t("Back to {view}", { view: labelOfInspect(prevInsp, s.people) })} (${keyLabel("Ctrl+Alt+←")})`
              : `${t("Back")} (${keyLabel("Ctrl+Alt+←")})`
          }
          aria-label={t("Back")}
        >
          <ArrowLeft size={15} />
        </button>
        <StartChip />
        <span className="sp" />
        <button className="ib" onClick={() => update(canvas ? { canvasInsp: false } : { inspOpen: !s.inspOpen })} title={t("Fold the side bar")}>
          <PanelRight size={16} />
        </button>
      </div>
      {s.aiOpen && s.ai && s.people && <AiColumn key={s.project?.dir ?? ""} />}
      <div id="insp">
        {s.inspect?.type === "media" ? (
          <MediaDetails id={s.inspect.id} />
        ) : s.inspect?.type === "person" && s.people ? (
          <PersonDetails id={s.inspect.id} />
        ) : s.inspect?.type === "place" && s.people ? (
          <PlaceDetails id={s.inspect.id} />
        ) : s.inspect?.type === "note" ? (
          <NoteEditor draft={s.inspect.draft} />
        ) : s.aiOpen && !s.aiFold ? null : (
          <div className="empty">
            <PanelRight size={40} strokeWidth={1.2} />
            <div>{t("Details of a person, a place or a medium appear here.")}</div>
          </div>
        )}
      </div>
    </aside>
  );
}
