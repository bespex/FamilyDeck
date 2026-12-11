// All media of the project (docs/gedcom.md section 6): pictures and documents as tiles, what has no
// file below as a list. A click shows details on the right, a double click (or Enter) opens the viewer.

import { File, FileCode2, FileQuestion, FileText, FolderInput, Globe, ImageOff, Music, Star, Video, type LucideIcon, FolderSearch } from "lucide-react";
import { fileUrl, type FileKind, type MediaItem, type MediaStatus } from "../backend";
import { plural, t } from "../i18n";
import { openExternal, reveal } from "../backend";
import { contextMenu } from "../demo/select";
import { update, useApp, type MediaFilter } from "../store";

export const KIND_ICON: Record<FileKind, LucideIcon> = { image: ImageOff, pdf: FileText, html: FileCode2, text: FileText, audio: Music, video: Video, other: File };

export const STATUS_LABEL: Record<MediaStatus, string> = {
  inside: "in the project",
  outside: "outside the folder",
  ambiguous: "several candidates",
  missing: "not found",
  online: "web link",
  "no-file": "no file named",
};

const isDoc = (i: MediaItem) => i.kind !== "image";
const hasFile = (i: MediaItem) => i.status === "inside" || i.status === "outside";

export function filtered(items: MediaItem[], f: MediaFilter): MediaItem[] {
  if (f === "image") return items.filter((i) => hasFile(i) && i.kind === "image");
  if (f === "document") return items.filter((i) => hasFile(i) && isDoc(i));
  if (f === "problem") return items.filter((i) => i.status !== "inside");
  return items;
}

/** The media the viewer can step through, in the order of the view. */
export function viewable(items: MediaItem[], f: MediaFilter): MediaItem[] {
  return filtered(items, f).filter(hasFile);
}

export function owners(item: MediaItem, names: Record<string, string>): string {
  const n = item.owners.map((o) => names[o]).filter(Boolean);
  if (!n.length) return item.owners.length ? plural(item.owners.length, "record") : t("not linked");
  return n.length > 2 ? `${n.slice(0, 2).join(", ")} +${n.length - 2}` : n.join(", ");
}

/** How a file was found (`media::Found`). */
export const FOUND_LABEL: Record<string, string> = {
  "as-written": "as written in the file",
  "ignoring-case": "ignoring upper and lower case",
  "wine-path": "as a Wine path (Z:)",
  replaced: "through a path replacement",
  "by-partial-path": "by the end of its path",
  "by-name": "by its name",
  redirected: "taken into the project by KinDeck",
};

export function Thumb({ item }: { item: MediaItem }) {
  const url = item.kind === "image" ? fileUrl(item) : null;
  const Icon = KIND_ICON[item.kind];
  return url ? <img src={url} alt="" loading="lazy" decoding="async" draggable={false} /> : <Icon />;
}

export function MediaTools() {
  const s = useApp();
  const outside = s.media?.items.filter((i) => i.status === "outside").length ?? 0;
  const tabs: [MediaFilter, string][] = [
    ["all", t("All")],
    ["image", t("Pictures")],
    ["document", t("Documents")],
    ["problem", t("Without file")],
  ];
  return (
    <>
      <span className="seg">
        {tabs.map(([k, l]) => (
          <button key={k} className={s.mediaFilter === k ? "on" : ""} onClick={() => update({ mediaFilter: k })}>
            {l}
          </button>
        ))}
      </span>
      {/* Without a label: beside the tabs and "take in" the head has no room for one */}
      <button className="ib" onClick={() => update({ dialog: "mediaroots" })} title={t("Media folders …")}>
        <FolderSearch size={16} />
      </button>
      {outside > 0 && (
        <button className="act" onClick={() => update({ dialog: "takein" })}>
          <FolderInput size={16} />
          {t("Take {n} into the project …", { n: outside })}
        </button>
      )}
    </>
  );
}

export function Media() {
  const s = useApp();
  if (!s.media) return <p className="mute">{t("Reading …")}</p>;
  const { items, names } = s.media;
  const list = filtered(items, s.mediaFilter);
  const tiles = list.filter(hasFile);
  const rest = list.filter((i) => !hasFile(i));
  const cur = s.inspect?.type === "media" ? s.inspect.id : null;
  const select = (id: number) => update({ inspect: { type: "media", id }, inspOpen: true });
  // The right button on a medium (T8): the same actions as in the side bar, where the pointer is
  const menu = (i: MediaItem) => (e: React.MouseEvent) => {
    select(i.id);
    contextMenu(e, [
      { head: i.title || i.name || t("(no title)") },
      ...(hasFile(i) ? [{ label: t("Show large"), hint: "Enter", run: () => update({ viewer: i.id }) }] : []),
      ...(i.path ? [{ label: t("Open with the system"), run: () => void openExternal(i.path!) }, { label: t("Show in folder"), run: () => void reveal(i.path!) }] : []),
      ...(i.status === "outside" ? [{ label: t("Take into the project …"), run: () => update({ dialog: "takein" }) }] : []),
      { label: t("Details"), run: () => select(i.id) },
      { hr: true as const },
      { label: t("Annotate …"), plan: "E3" },
    ]);
  };
  if (!items.length) return <div className="empty">{t("This file names no media.")}</div>;
  return (
    <>
      {tiles.length > 0 && (
        <div className="mgrid">
          {tiles.map((i) => (
            <button key={i.id} className={`mt ${cur === i.id ? "cur" : ""}`} onClick={() => select(i.id)} onDoubleClick={() => update({ viewer: i.id })} onContextMenu={menu(i)} title={i.originals[0]}>
              <span className="pic">
                <Thumb item={i} />
                {i.kind !== "image" && <span className="badge">{i.name.split(".").pop()?.toUpperCase()}</span>}
                {i.primary && <Star size={14} className="star" fill="currentColor" />}
              </span>
              <span className="cap2">
                <div className="nm">{i.title || i.name}</div>
                <div className="ow">
                  {i.status === "outside" ? <span className="st-outside">{t("outside the folder")} · </span> : null}
                  {owners(i, names)}
                </div>
              </span>
            </button>
          ))}
        </div>
      )}
      {rest.length > 0 && (
        <>
          <h2 className="cap msec">
            {t("Without a file to show")} <span className="n">{rest.length}</span>
          </h2>
          <div className="card" style={{ padding: "4px 10px" }}>
            {rest.map((i) => {
              const Icon = i.status === "online" ? Globe : FileQuestion;
              return (
                <div key={i.id} className={`mrow ${cur === i.id ? "cur" : ""}`} onClick={() => select(i.id)} onContextMenu={menu(i)}>
                  <Icon size={16} className={`st-${i.status}`} />
                  <span>{i.title || i.name || t("(no title)")}</span>
                  <span className="mono mute">{i.originals[0] || "—"}</span>
                  <span>
                    <span className={`tag st-${i.status}`}>{t(STATUS_LABEL[i.status])}</span>
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}
      {list.length === 0 && <div className="empty">{t("Nothing here.")}</div>}
    </>
  );
}
