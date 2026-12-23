// All media of the project (docs/gedcom.md section 6, docs/konzept.md "Medien gliedern"): tabs by where a
// medium hangs in the file, groups inside them, the kind of file across. Groups are always open; the
// contents bar on the left lists them, follows the scrolling and jumps (D18). Only the rows in sight are
// drawn, and tiles show small previews the core made (T19): a family archive has hundreds of scans.
// A click shows details on the right, a double click (or Enter) opens the viewer.

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { File, FileCode2, FileQuestion, FileText, FolderInput, FolderSearch, Globe, ImageOff, Music, PanelLeftClose, PanelLeftOpen, Search, Star, Video, type LucideIcon } from "lucide-react";
import { fileUrl, openExternal, previewUrl, reveal, storePreview, type FileKind, type MediaItem } from "../backend";
import { plural, t } from "../i18n";
import { contextMenu, evName, selected } from "../select";
import { data, TYPE } from "../data";
import { get, update, useApp, type AppState, type MediaKind, type MediaTab } from "../store";
import { groupMedia, hasFile, SORT_LABEL, SORTS, STATUS_LABEL, yearStarts, type MediaSort, type MGroup, type Who } from "./mediaGroups";

export { STATUS_LABEL };

export const KIND_ICON: Record<FileKind, LucideIcon> = { image: ImageOff, pdf: FileText, html: FileCode2, text: FileText, audio: Music, video: Video, other: File };

/** How a file was found (`media::Found`). */
export const FOUND_LABEL: Record<string, string> = {
  "as-written": "as written in the file",
  "ignoring-case": "ignoring upper and lower case",
  "wine-path": "as a Wine path (Z:)",
  replaced: "through a path replacement",
  "by-partial-path": "by the end of its path",
  "by-name": "by its name",
  redirected: "taken into the project by FamilyDeck",
};

export function owners(item: MediaItem, names: Record<string, string>): string {
  const n = item.owners.map((o) => names[o]).filter(Boolean);
  if (!n.length) return item.owners.length ? plural(item.owners.length, "record") : t("not linked");
  return n.length > 2 ? `${n.slice(0, 2).join(", ")} +${n.length - 2}` : n.join(", ");
}

// ---- What the view shows ----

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

/** The order the tab shows, as chosen in the contents bar, else its default. */
export const sortOf = (s: AppState): MediaSort => {
  const v = s.mediaSort[s.mediaTab];
  return v && SORTS[s.mediaTab].includes(v) ? v : SORTS[s.mediaTab][0];
};

/** People by GEDCOM number, for names, life dates and the person behind a group. */
function people(): Map<string, Who & { id: string }> {
  const out = new Map<string, Who & { id: string }>();
  if (!get().people) return out;
  for (const p of data().P) if (p.xref) out.set(p.xref, { id: p.id, given: p.given, sur: p.sur, by: p.by, dy: p.dy ?? null });
  return out;
}

/** The groups of the current tab; `years` false: before the year bar chooses (what it counts). */
export function mediaGroups(s: AppState, years = true): MGroup[] {
  if (!s.media) return [];
  const who = people();
  return groupMedia({
    items: mediaBase(s, years),
    tab: s.mediaTab,
    kind: s.mediaKind,
    sort: sortOf(s),
    names: s.media.names,
    who: (x) => who.get(x),
    eventName: (k) => evName({ t: TYPE[k] ?? k }),
  });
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
        <button className="act" onClick={() => update({ dialog: "takein" })} title={t("Take {n} into the project …", { n: outside })}>
          <FolderInput size={16} />
          {t("Take in {n} …", { n: outside })}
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
/** Below this width the contents bar gives way to the floating mark. */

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

/** Where the element stands in the scrolling `main`: how far it is scrolled past, and how high `main` is. */
function useView(ref: React.RefObject<HTMLElement | null>): { top: number; height: number } {
  const [v, setV] = useState({ top: 0, height: 800 });
  useEffect(() => {
    const el = ref.current!;
    const box = el.closest("main") ?? document.documentElement;
    const on = () => setV({ top: box.getBoundingClientRect().top - el.getBoundingClientRect().top, height: box.clientHeight });
    on();
    box.addEventListener("scroll", on, { passive: true });
    const ro = new ResizeObserver(on);
    ro.observe(box);
    return () => {
      box.removeEventListener("scroll", on);
      ro.disconnect();
    };
  }, [ref]);
  return v;
}

function Rows({ rows, top, height }: { rows: Row[]; top: number; height: number }) {
  // Drawn with a margin above and below, so a quick scroll does not show empty space
  const [a, b] = [top - 600, top + height + 600];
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
    <div className="vrows" style={{ height: y }}>
      {shown}
    </div>
  );
}

// ---- Contents bar ----

/** As wide as its longest entry needs, within limits: a few decades need little room, long source
 *  titles get more, but never so much that the media lose theirs. */
let ruler: CanvasRenderingContext2D | null = null;
function tocWidth(groups: MGroup[]): number {
  ruler ??= document.createElement("canvas").getContext("2d");
  if (!ruler) return 220;
  ruler.font = `12.5px ${getComputedStyle(document.body).fontFamily}`;
  const text = Math.max(0, ...groups.map((g) => ruler!.measureText(`${g.short ?? g.label}${g.born != null ? `  ${g.born}` : ""}`).width));
  // Room beside the text: padding, the count, a bar for decades, the scroll bar
  const beside = 16 + 34 + (groups.some((g) => g.years) ? 80 : 0) + 18;
  return Math.round(Math.min(340, Math.max(170, text + beside)));
}

/** Shows or hides the contents bar; a setting of the app, kept across projects. */
function setToc(on: boolean) {
  // Not kept between sessions: the contents open with the view, folding is for the moment
  update({ mediaToc: on });
}

type Entry = { sec: string } | { g: MGroup; i: number };
const ENTRY = 26;
// A section heading: room above for its line, and below, so it stands apart from its first entry
const SEC = 36;

/**
 * All groups of the tab under their headings, the current one marked. It scrolls by itself, keeps the
 * current entry in sight and draws only the entries in sight when there are many (a large tree has
 * hundreds of people with media).
 */
function Toc({ groups, cur, seen, jump, height, dock }: { groups: MGroup[]; cur: number; seen: Set<number>; jump: (i: number) => void; height: number; dock?: boolean }) {
  const s = useApp();
  const [q, setQ] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const nav = useRef<HTMLElement>(null);
  // The wheel over the bar moves the bar only: the browser would hand it on to the media once the
  // bar is at its end, or at once when it is short. A native listener, React's wheel is passive.
  useEffect(() => {
    const el = nav.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey) return;
      e.preventDefault();
      if (list.current) list.current.scrollTop += e.deltaMode === 1 ? e.deltaY * 26 : e.deltaY;
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);
  const [scroll, setScroll] = useState(0);
  const sort = sortOf(s);
  const query = q.trim().toLocaleLowerCase();
  const entries: Entry[] = [];
  let last: string | undefined;
  groups.forEach((g, i) => {
    if (query && !g.label.toLocaleLowerCase().includes(query)) return;
    if (g.sec && g.sec !== last) entries.push({ sec: g.sec });
    last = g.sec;
    entries.push({ g, i });
  });
  const tops: number[] = [];
  let total = 0;
  for (const e of entries) {
    tops.push(total);
    total += "sec" in e ? SEC : ENTRY;
  }
  // The bars measure the decades against the fullest decade, not against "without a year" or the lists
  const max = Math.max(1, ...groups.filter((g) => g.years).map((g) => g.items.length));
  // Keep the current entry in sight while the content scrolls
  useEffect(() => {
    const el = list.current;
    const at = entries.findIndex((e) => "g" in e && e.i === cur);
    if (!el || at < 0) return;
    const y = tops[at];
    if (y < el.scrollTop + SEC || y > el.scrollTop + el.clientHeight - ENTRY * 2) el.scrollTop = Math.max(0, y - el.clientHeight / 3);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur]);
  const pick = (i: number) => {
    jump(i);
  };
  const first = entries.find((e): e is { g: MGroup; i: number } => "g" in e);
  const many = entries.length > 300;
  const viewH = list.current?.clientHeight ?? height;
  return (
    <nav ref={nav} className="mtoc" style={{ height, width: tocWidth(groups) }}>
      <div className="mtoc-head">
        <div className="row">
          <b>{plural(groups.length, "group")}</b>
          {SORTS[s.mediaTab].length > 1 && (
            <select className="field" value={sort} title={t("Order")} onChange={(e) => update((st) => ({ mediaSort: { ...st.mediaSort, [st.mediaTab]: e.target.value as MediaSort } }))}>
              {SORTS[s.mediaTab].map((k) => (
                <option key={k} value={k}>
                  {t(SORT_LABEL[k])}
                </option>
              ))}
            </select>
          )}
          {dock && (
            <button className="ib" onClick={() => setToc(false)} title={t("Hide the contents")}>
              <PanelLeftClose size={15} />
            </button>
          )}
        </div>
        {groups.length >= 12 && (
          <label className="mtoc-q">
            <Search size={14} />
            <input
              type="search"
              value={q}
              placeholder={t("Find a group …")}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && first) pick(first.i);
              }}
            />
          </label>
        )}
      </div>
      <div className="mtoc-list" ref={list} onScroll={(e) => setScroll(e.currentTarget.scrollTop)}>
        <div style={{ height: total, position: "relative" }}>
          {entries.map((e, k) => {
            if (many && (tops[k] + 40 < scroll || tops[k] > scroll + viewH + 40)) return null;
            const style = { top: tops[k] };
            if ("sec" in e)
              return (
                <div key={`s:${e.sec}:${k}`} className="mtoc-sec" style={style}>
                  {e.sec}
                </div>
              );
            const { g, i } = e;
            return (
              <button
                key={g.key}
                className={`mtoc-e ${i === cur ? "cur" : ""} ${seen.has(i) ? "seen" : ""} ${g.years ? "dec" : ""}`}
                style={style}
                title={g.label}
                onClick={() => pick(i)}
                onMouseEnter={g.years ? () => update({ mediaHover: g.years! }) : undefined}
                onMouseLeave={g.years ? () => update({ mediaHover: null }) : undefined}
              >
                <span className="l">
                  {g.short ?? g.label}
                  {g.born != null && <small>{g.born}</small>}
                </span>
                {g.years && (
                  <span className="bar">
                    <i style={{ width: `${(g.items.length / max) * 100}%` }} />
                  </span>
                )}
                <span className="n">{g.items.length}</span>
              </button>
            );
          })}
        </div>
        {!entries.length && <div className="mtoc-none">{t("Nothing found.")}</div>}
      </div>
    </nav>
  );
}

// ---- The view ----

export function Media() {
  const s = useApp();
  if (!s.media) return <p className="mute">{t("Reading …")}</p>;
  if (!s.media.items.length) return <div className="empty">{t("This file names no media.")}</div>;
  return <MediaBody />;
}

/** The view once the media are there: its hooks need the elements they measure. */
function MediaBody() {
  const s = useApp();
  const box = useRef<HTMLDivElement>(null);
  const cont = useRef<HTMLDivElement>(null);
  const rowsRef = useRef<HTMLDivElement>(null);
  // Folded, the bar is only folded: no floating replacement elsewhere, one place for the contents
  const showToc = s.mediaToc;
  const width = useWidth(cont);
  const { top, height } = useView(rowsRef);
  // Another tab, kind, order or span of years is another list: start it at the top
  useEffect(() => {
    const main = box.current?.closest("main");
    if (main) main.scrollTop = 0;
  }, [s.mediaTab, s.mediaKind, s.mediaYears, s.mediaSort]);

  const groups = mediaGroups(s);
  const cols = Math.max(1, Math.floor((width + GAP) / (MIN + GAP)));
  const tileH = Math.round(((width - GAP * (cols - 1)) / cols) * 0.75) + CAPTION;

  // Where each group starts among the rows: the contents bar jumps there and follows from there
  const starts: number[] = [];
  const ends: number[] = [];
  const rows: Row[] = [];
  let y = 0;
  const push = (r: Row) => {
    rows.push(r);
    y += r.h;
  };

  const jump = (i: number) => {
    const main = box.current?.closest("main");
    const el = rowsRef.current;
    if (!main || !el || starts[i] == null) return;
    const to = main.scrollTop + (el.getBoundingClientRect().top - main.getBoundingClientRect().top) + starts[i];
    // Smooth only nearby: a long smooth scroll through hundreds of rows only costs time
    main.scrollTo({ top: to, behavior: Math.abs(to - main.scrollTop) < main.clientHeight * 3 ? "smooth" : "auto" });
  };

  // The group whose heading has scrolled past the top is the current one
  let cur = 0;
  const seen = new Set<number>();
  // Alt+↑ and Alt+↓ go to the group before or after
  const curRef = useRef(0);
  const jumpRef = useRef(jump);
  jumpRef.current = jump;
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (!e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
      if (/INPUT|TEXTAREA|SELECT/.test((document.activeElement as HTMLElement | null)?.tagName ?? "")) return;
      e.preventDefault();
      jumpRef.current(Math.max(0, curRef.current + (e.key === "ArrowDown" ? 1 : -1)));
    };
    document.addEventListener("keydown", on);
    return () => document.removeEventListener("keydown", on);
  }, []);

  const { names } = s.media!;
  const who = people();
  const curItem = s.inspect?.type === "media" ? s.inspect.id : null;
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

  const tile = (i: MediaItem, mark: boolean) => (
    <button key={i.id} className={`mt ${curItem === i.id ? "cur" : ""}`} onClick={() => select(i.id)} onDoubleClick={() => update({ viewer: i.id })} onContextMenu={menu(i)} title={i.originals[0]}>
      <span className="pic">
        <Thumb item={i} />
        {i.kind !== "image" && <span className="badge">{i.name.split(".").pop()?.toUpperCase()}</span>}
        {i.primary && <Star size={14} className="star" fill="currentColor" />}
        {mark && <span className="ymark">{i.year}</span>}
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
      <div className={`mrow ${curItem === i.id ? "cur" : ""}`} onClick={() => select(i.id)} onContextMenu={menu(i)}>
        <Icon size={16} className={`st-${i.status}`} />
        <span>{i.title || i.name || t("(no title)")}</span>
        <span className="mono mute">{i.originals[0] || "—"}</span>
        <span>
          <span className={`tag st-${i.status}`}>{t(STATUS_LABEL[i.status])}</span>
        </span>
      </div>
    );
  };
  const showPerson = (g: MGroup) => {
    const p = g.record ? who.get(g.record) : undefined;
    return p ? () => update({ inspect: { type: "person", id: p.id }, inspOpen: true }) : undefined;
  };
  const head = (g: MGroup) => {
    const person = showPerson(g);
    return (
      <h2 className="cap mhead" title={g.from}>
        <span className="lbl">{g.list && s.mediaTab === "all" ? `${t("Without a file to show")} · ${g.label}` : g.label}</span>
        {g.life && <span className="life">{g.life}</span>}
        <span className="n">{g.items.length}</span>
        {person && (
          <button className="lnk" onClick={person}>
            {t("Show the person")}
          </button>
        )}
        {g.from && <span className="from">{g.from}</span>}
      </h2>
    );
  };

  const dated = s.mediaTab === "all" && sortOf(s) === "date";
  groups.forEach((g, gi) => {
    starts.push(y);
    push({ h: HEAD, key: `h:${g.key}`, draw: () => head(g) });
    if (g.list) g.items.forEach((i) => push({ h: LINE, key: `l:${g.key}:${i.id}`, draw: () => line(i) }));
    else {
      const marks = dated ? yearStarts(g) : null;
      for (let r = 0; r < g.items.length; r += cols) {
        const part = g.items.slice(r, r + cols);
        push({
          h: tileH + GAP,
          key: `t:${g.key}:${r}`,
          draw: () => (
            <div className="mgrid" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, height: tileH }}>
              {part.map((i) => tile(i, !!marks?.has(i.id)))}
            </div>
          ),
        });
      }
    }
    ends.push(y);
    if (starts[gi] <= top + 1) cur = gi;
    if (starts[gi] < top + height && y > top) seen.add(gi);
  });
  curRef.current = cur;

  const current = groups[cur];
  // The heading of the current group stays at the top once its own heading has scrolled away
  const stuck = current && top > starts[cur] + 2 ? current : null;
  return (
    <div ref={box} className={`mlay ${showToc ? "" : "notoc"}`}>
      {/* On the left, beside the navigation: the contents stay in one place */}
      {groups.length > 0 &&
        (showToc ? (
          <Toc groups={groups} cur={cur} seen={seen} jump={jump} height={height} dock />
        ) : (
          <div className="mtoc-fold" style={{ height }}>
            <button className="ib" onClick={() => setToc(true)} title={t("Show the contents")}>
              <PanelLeftOpen size={15} />
            </button>
          </div>
        ))}
      <div ref={cont} className="mcont">
        <div className="mstick">
          {stuck && <div className="mstuck">{head(stuck)}</div>}
        </div>
        <div ref={rowsRef}>{width > 0 && <Rows rows={rows} top={top} height={height} />}</div>
        {!rows.length && <div className="empty">{s.mediaYears != null ? t("No media in the chosen years.") : t("Nothing here.")}</div>}
      </div>
    </div>
  );
}

/** For the time bar: the media of the current tab before the year filter, each once, by year. */
export function mediaYearsCount(): { years: number[]; none: number } {
  const all = [...new Map(mediaGroups(get(), false).flatMap((g) => g.items.map((i) => [i.id, i] as const))).values()];
  return { years: all.filter((i) => i.year != null).map((i) => i.year!), none: all.filter((i) => i.year == null).length };
}
