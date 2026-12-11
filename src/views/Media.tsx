// All media of the project (docs/gedcom.md section 6, docs/konzept.md "Medien gliedern"): tabs by where a
// medium hangs in the file, groups inside them, the kind of file across. Only the rows in sight are
// drawn, and tiles show small previews the core made (T19): a family archive has hundreds of scans.
// A click shows details on the right, a double click (or Enter) opens the viewer.

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight, File, FileCode2, FileQuestion, FileText, FolderInput, FolderSearch, Globe, ImageOff, Music, Star, Video, type LucideIcon } from "lucide-react";
import { fileUrl, openExternal, previewUrl, reveal, storePreview, type FileKind, type MediaItem, type MediaStatus } from "../backend";
import { plural, t } from "../i18n";
import { contextMenu, evName, selected } from "../demo/select";
import { data, TYPE } from "../data";
import { get, update, useApp, type AppState, type MediaKind, type MediaTab } from "../store";

export const KIND_ICON: Record<FileKind, LucideIcon> = { image: ImageOff, pdf: FileText, html: FileCode2, text: FileText, audio: Music, video: Video, other: File };

export const STATUS_LABEL: Record<MediaStatus, string> = {
  inside: "in the project",
  outside: "outside the folder",
  ambiguous: "several candidates",
  missing: "not found",
  online: "web link",
  "no-file": "no file named",
};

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

const hasFile = (i: MediaItem) => i.status === "inside" || i.status === "outside";
const ofKind = (i: MediaItem, k: MediaKind) => k === "all" || (k === "image" ? i.kind === "image" : i.kind !== "image");

export function owners(item: MediaItem, names: Record<string, string>): string {
  const n = item.owners.map((o) => names[o]).filter(Boolean);
  if (!n.length) return item.owners.length ? plural(item.owners.length, "record") : t("not linked");
  return n.length > 2 ? `${n.slice(0, 2).join(", ")} +${n.length - 2}` : n.join(", ");
}

// ---- What the view shows ----

export interface MGroup {
  key: string;
  label: string;
  /** Where the group comes from, as everywhere in KinDeck (P7): "hangs at the baptism". */
  from?: string;
  items: MediaItem[];
  /** Media without a file: a list, not tiles. */
  list?: boolean;
}

/** The people of the selection by their GEDCOM number, or null while everybody is selected. */
function chosen(s: AppState): Set<string> | null {
  if (!s.people) return null;
  const { people } = selected(s.sel);
  if (people.length === data().P.length) return null;
  return new Set(people.flatMap((p) => [p.xref, p.id]).filter(Boolean) as string[]);
}

/** Media of the selection and the chosen years, before tabs and kinds: what the year bar counts. */
export function mediaBase(s: AppState, years = true): MediaItem[] {
  if (!s.media) return [];
  const who = chosen(s);
  const y = s.mediaYears;
  return s.media.items.filter((i) => {
    if (who && !i.anchors.some((a) => a.people.some((p) => who.has(p))) && !i.owners.some((o) => who.has(o))) return false;
    if (!years || y == null) return true;
    return y === "none" ? i.year == null : i.year != null && i.year >= y[0] && i.year <= y[1];
  });
}

/** One entry per group key, a medium at most once in each group. */
function grouped(items: MediaItem[], keys: (i: MediaItem) => string[], make: (key: string) => Omit<MGroup, "items">): MGroup[] {
  const by = new Map<string, MGroup>();
  for (const i of items)
    for (const k of new Set(keys(i))) {
      if (!by.has(k)) by.set(k, { ...make(k), items: [] });
      by.get(k)!.items.push(i);
    }
  return [...by.values()];
}

const byLabel = (a: MGroup, b: MGroup) => a.label.localeCompare(b.label);
const bySize = (a: MGroup, b: MGroup) => b.items.length - a.items.length || byLabel(a, b);

/** The groups of the current tab; `years` false: before the year bar chooses (what it counts). */
export function mediaGroups(s: AppState, years = true): MGroup[] {
  if (!s.media) return [];
  const names = s.media.names;
  const base = mediaBase(s, years);
  const files = base.filter((i) => hasFile(i) && ofKind(i, s.mediaKind));
  const without = base.filter((i) => !hasFile(i));
  const reasons = () =>
    grouped(without, (i) => [i.status], (k) => ({ key: `s:${k}`, label: t(STATUS_LABEL[k as MediaStatus]), list: true })).sort(bySize);
  switch (s.mediaTab) {
    case "people":
      return grouped(
        files,
        (i) => i.anchors.filter((a) => a.record && !a.event && !a.citation).map((a) => a.record!),
        (k) => ({ key: `r:${k}`, label: names[k] ?? k, from: t("hangs at the person or family itself") }),
      ).sort(byLabel);
    case "events":
      return grouped(
        files,
        (i) => i.anchors.filter((a) => a.event).map((a) => a.event!),
        (k) => ({ key: `e:${k}`, label: evName({ t: TYPE[k] ?? k }), from: t("hangs at the event or at a citation of it") }),
      ).sort(bySize);
    case "sources":
      return grouped(
        files,
        (i) => i.anchors.filter((a) => a.source).map((a) => a.source!),
        (k) => ({ key: `q:${k}`, label: names[k] ?? k, from: t("hangs at a citation of the source or at the source") }),
      ).sort(byLabel);
    case "nofile":
      return reasons();
    default:
      return [{ key: "all", label: "", items: files }, ...(s.mediaKind === "all" ? reasons() : [])];
  }
}

/** The media the viewer can step through, in the order of the view. */
export function viewable(s: AppState): MediaItem[] {
  const seen = new Set<number>();
  return mediaGroups(s)
    .flatMap((g) => (g.list ? [] : g.items))
    .filter((i) => hasFile(i) && !seen.has(i.id) && (seen.add(i.id), true));
}

// ---- Previews ----

/** PDF previews come from pdf.js in the window, one or two at a time, and are kept by the core. */
const drawn = new Map<number, string>();
let drawing = 0;
const waiting: (() => void)[] = [];
async function turn<T>(job: () => Promise<T>): Promise<T> {
  if (drawing >= 2) await new Promise<void>((go) => waiting.push(go));
  drawing++;
  try {
    return await job();
  } finally {
    drawing--;
    waiting.shift()?.();
  }
}

async function pdfPreview(item: MediaItem): Promise<string> {
  const known = drawn.get(item.id);
  if (known) return known;
  const url = fileUrl(item);
  if (!url) throw new Error("no file");
  const blob = await turn(async () => {
    const pdfjs = await import("pdfjs-dist");
    const task = pdfjs.getDocument({ url });
    const doc = await task.promise;
    try {
      const page = await doc.getPage(1);
      const base = page.getViewport({ scale: 1 });
      const vp = page.getViewport({ scale: 400 / Math.max(base.width, base.height) });
      const canvas = document.createElement("canvas");
      [canvas.width, canvas.height] = [Math.ceil(vp.width), Math.ceil(vp.height)];
      await page.render({ canvas, canvasContext: canvas.getContext("2d")!, viewport: vp }).promise;
      return await new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("no picture"))), "image/png"));
    } finally {
      void task.destroy();
    }
  });
  // Kept by the core for the next time; if that fails the preview still shows now
  void storePreview(item.id, new Uint8Array(await blob.arrayBuffer())).catch(() => {});
  const src = URL.createObjectURL(blob);
  drawn.set(item.id, src);
  return src;
}

export function Thumb({ item }: { item: MediaItem }) {
  const first = item.kind === "image" || item.kind === "pdf" ? (drawn.get(item.id) ?? previewUrl(item)) : null;
  const [src, setSrc] = useState(first);
  const [tried, setTried] = useState(false);
  useEffect(() => {
    setSrc(first);
    setTried(false);
  }, [item.id, first]);
  const Icon = KIND_ICON[item.kind];
  if (!src) return <Icon />;
  const failed = () => {
    // A PDF without a kept preview: draw its first page once
    if (item.kind === "pdf" && !tried) {
      setTried(true);
      pdfPreview(item).then(setSrc, () => setSrc(null));
    } else setSrc(null);
  };
  return <img src={src} alt="" decoding="async" draggable={false} onError={failed} />;
}

// ---- Head of the view ----

export function MediaTools() {
  const s = useApp();
  const outside = s.media?.items.filter((i) => i.status === "outside").length ?? 0;
  const tabs: [MediaTab, string][] = [
    ["all", t("All")],
    ["people", t("People")],
    ["events", t("Events")],
    ["sources", t("Sources")],
    ["nofile", t("Without file")],
  ];
  const kinds: [MediaKind, string][] = [
    ["all", t("All kinds")],
    ["image", t("Pictures")],
    ["document", t("Documents")],
  ];
  return (
    <>
      <span className="seg">
        {tabs.map(([k, l]) => (
          <button key={k} className={s.mediaTab === k ? "on" : ""} onClick={() => update({ mediaTab: k })}>
            {l}
          </button>
        ))}
      </span>
      {s.mediaTab !== "nofile" && (
        <select className="field" value={s.mediaKind} onChange={(e) => update({ mediaKind: e.target.value as MediaKind })} title={t("Kind of file")}>
          {kinds.map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
      )}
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

// ---- Rows, drawn only in sight ----

type Row = { h: number; key: string; draw: () => ReactNode };

const GAP = 12;
const MIN = 150;
const CAPTION = 48;
const HEAD = 44;
const LINE = 34;

/** The width of an element, followed as it changes. */
function useWidth(ref: React.RefObject<HTMLElement | null>): number {
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current!;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}

/** Which part of the element is in sight of the scrolling `main`, with a margin above and below. */
function useSight(ref: React.RefObject<HTMLElement | null>): [number, number] {
  const [sight, setSight] = useState<[number, number]>([0, 1200]);
  useEffect(() => {
    const el = ref.current!;
    const box = el.closest("main") ?? document.documentElement;
    const on = () => {
      const top = box.getBoundingClientRect().top - el.getBoundingClientRect().top;
      setSight([top - 600, top + box.clientHeight + 600]);
    };
    on();
    box.addEventListener("scroll", on, { passive: true });
    const ro = new ResizeObserver(on);
    ro.observe(box);
    return () => {
      box.removeEventListener("scroll", on);
      ro.disconnect();
    };
  }, [ref]);
  return sight;
}

function Rows({ rows }: { rows: Row[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [a, b] = useSight(ref);
  let y = 0;
  const shown: ReactNode[] = [];
  for (const r of rows) {
    if (y + r.h >= a && y <= b)
      shown.push(
        <div key={r.key} className="vrow" style={{ top: y, height: r.h }}>
          {r.draw()}
        </div>,
      );
    y += r.h;
  }
  return (
    <div ref={ref} className="vrows" style={{ height: y }}>
      {shown}
    </div>
  );
}

export function Media() {
  const s = useApp();
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box);
  // Another tab, kind or span of years is another list: start it at the top
  useEffect(() => {
    const main = box.current?.closest("main");
    if (main) main.scrollTop = 0;
  }, [s.mediaTab, s.mediaKind, s.mediaYears]);
  if (!s.media) return <p className="mute">{t("Reading …")}</p>;
  const { items, names } = s.media;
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

  const cols = Math.max(1, Math.floor((width + GAP) / (MIN + GAP)));
  const tileH = Math.round(((width - GAP * (cols - 1)) / cols) * 0.75) + CAPTION;
  const tile = (i: MediaItem) => (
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
          {i.year != null && <span className="yr">{i.year} · </span>}
          {owners(i, names)}
        </div>
      </span>
    </button>
  );
  const line = (i: MediaItem) => {
    const Icon = i.status === "online" ? Globe : FileQuestion;
    return (
      <div className={`mrow ${cur === i.id ? "cur" : ""}`} onClick={() => select(i.id)} onContextMenu={menu(i)}>
        <Icon size={16} className={`st-${i.status}`} />
        <span>{i.title || i.name || t("(no title)")}</span>
        <span className="mono mute">{i.originals[0] || "—"}</span>
        <span>
          <span className={`tag st-${i.status}`}>{t(STATUS_LABEL[i.status])}</span>
        </span>
      </div>
    );
  };

  const groups = mediaGroups(s);
  // One group: open. Several: closed with their first row, until opened
  const single = groups.filter((g) => !g.list).length <= 1;
  const rows: Row[] = [];
  for (const g of groups) {
    const open = single || g.list || s.mediaOpen.includes(g.key);
    const toggle = () => update((st) => ({ mediaOpen: st.mediaOpen.includes(g.key) ? st.mediaOpen.filter((k) => k !== g.key) : [...st.mediaOpen, g.key] }));
    if (g.label)
      rows.push({
        h: HEAD,
        key: `h:${g.key}`,
        draw: () => (
          <h2 className={`cap mhead ${g.list || single ? "" : "click"}`} onClick={g.list || single ? undefined : toggle} title={g.from}>
            {!g.list && !single && (open ? <ChevronDown size={14} /> : <ChevronRight size={14} />)}
            <span className="lbl">{g.list && s.mediaTab === "all" ? `${t("Without a file to show")} · ${g.label}` : g.label}</span>
            <span className="n">{g.items.length}</span>
            {g.from && <span className="from">{g.from}</span>}
          </h2>
        ),
      });
    if (g.list) {
      g.items.forEach((i) => rows.push({ h: LINE, key: `l:${g.key}:${i.id}`, draw: () => line(i) }));
      continue;
    }
    const shown = open ? g.items : g.items.slice(0, cols);
    for (let r = 0; r < shown.length; r += cols) {
      const part = shown.slice(r, r + cols);
      rows.push({
        h: tileH + GAP,
        key: `t:${g.key}:${r}`,
        draw: () => (
          <div className="mgrid" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, height: tileH }}>
            {part.map(tile)}
          </div>
        ),
      });
    }
    if (!open && g.items.length > cols)
      rows.push({
        h: 30,
        key: `m:${g.key}`,
        draw: () => (
          <button className="lnk mmore" onClick={toggle}>
            {t("Show all {n}", { n: g.items.length })}
          </button>
        ),
      });
  }

  if (!items.length) return <div className="empty">{t("This file names no media.")}</div>;
  return (
    <div ref={box}>
      {width > 0 && <Rows rows={rows} />}
      {!rows.length && <div className="empty">{s.mediaYears != null ? t("No media in the chosen years.") : t("Nothing here.")}</div>}
    </div>
  );
}

/** For the time bar: the media of the current tab before the year filter, each once, by year. */
export function mediaYearsCount(): { years: number[]; none: number } {
  const all = [...new Map(mediaGroups(get(), false).flatMap((g) => g.items.map((i) => [i.id, i] as const))).values()];
  return { years: all.filter((i) => i.year != null).map((i) => i.year!), none: all.filter((i) => i.year == null).length };
}
