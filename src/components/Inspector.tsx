// The side bar on the right: details of what was clicked, without leaving the view (P5). For now
// media; people, places and annotations follow with E2 and E3.

import { SelPanel, SideStrip } from "./Selection";
import { ExternalLink, FolderInput, FolderOpen, Maximize2, NotebookPen, PanelRight } from "lucide-react";
import { openExternal, reveal } from "../backend";
import { data } from "../data";
import { nm, person } from "../select";
import { t } from "../i18n";
import { update, useApp } from "../store";
import { FOUND_LABEL, KIND_ICON, STATUS_LABEL, Thumb } from "../views/Media";
import { NoteEditor, PersonDetails, PlaceDetails } from "./DemoInspector";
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
          <button className="act ico" title={t("Annotate")} aria-label={t("Annotate")} data-plan={t("Annotate a medium (E3)")}>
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

export function Inspector() {
  const s = useApp();
  const titles = { media: "Medium", person: "Person", place: "Place", note: "Annotation" };
  const title = s.inspect ? t(titles[s.inspect.type]) : t("Details");
  return (
    <aside id="iside" className="sx-chrome">
      <SideStrip />
      <div className="ihead">
        <span className="cap">{title}</span>
        <span className="sp" />
        <button className="ib" onClick={() => update({ inspOpen: !s.inspOpen })} title={t("Fold the side bar")}>
          <PanelRight size={16} />
        </button>
      </div>
      <div id="insp">
        {s.inspect?.type === "media" ? (
          <MediaDetails id={s.inspect.id} />
        ) : s.inspect?.type === "person" && s.people ? (
          <PersonDetails id={s.inspect.id} />
        ) : s.inspect?.type === "place" && s.people ? (
          <PlaceDetails id={s.inspect.id} />
        ) : s.inspect?.type === "note" ? (
          <NoteEditor draft={s.inspect.draft} />
        ) : (
          <div className="empty">
            <PanelRight size={40} strokeWidth={1.2} />
            <div>{t("Details of a person, a place or a medium appear here.")}</div>
          </div>
        )}
      </div>
      <SelPanel />
    </aside>
  );
}
