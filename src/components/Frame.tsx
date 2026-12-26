// The frame around the Deck, as in CodeDeck and FileDeck: the side bar on the left (project, views,
// groups), the Deck's head with the view's question, the selection bar and the time bar below.

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  ArrowLeft,
  Trees,
  Bookmark,
  ChartColumn,
  ChevronDown,
  FileInput,
  FolderOpen,
  Images,
  ChartSpline, LayoutDashboard,
  Map,
  Network,
  FileText,
  NotebookPen,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  SlidersHorizontal,
  Menu as MenuIcon,
  TriangleAlert,
  Users,
  type LucideIcon, Combine, FunnelX } from "lucide-react";
import { go, importFile, openFolder } from "../actions";
import { AiButton, SelBar } from "./Selection";
import { WindowChip } from "./TimeWindow";
import { fmt, keyLabel, plural, t, yearSpan, yearText } from "../i18n";
import { data, timeSpan } from "../data";
import { TREE_MAX, treeTooLarge } from "../tree/model";
import { yearEvery } from "./Charts";
import { reviewItems } from "../review";
import { addFilter, contextMenu, followsFilter, from, count as countOf, deleteGroup, removeFilter, sameSel, saveGroup, selected, setSel, VIEW_NAME } from "../select";
import { CANVAS_VIEWS, navBack, offered, update, useApp, VIEWS, type View } from "../store";
import { mediaYearsCount } from "../views/Media";

export const VIEW_ICON: Record<View, LucideIcon> = {
  dash: LayoutDashboard,
  trend: ChartSpline,
  people: Users,
  media: Images,
  stats: ChartColumn,
  map: Map,
  graph: Network,
  tree: Trees,
  review: TriangleAlert,
  consolidate: Combine,
  notes: NotebookPen,
  reports: FileText,
};

export { VIEW_NAME };

/** The question each view answers; it stands in italics at the right of the Deck's head. */
export const VIEW_QUESTION: Record<View, string> = {
  dash: "What is in this data?",
  trend: "What changed over the years?",
  people: "Who is in the filter?",
  media: "Which pictures and documents are there?",
  stats: "How did lives and families change?",
  map: "Where did they live, and where did they move?",
  graph: "How are these people connected?",
  tree: "What does the whole tree show?",
  review: "What needs clarifying after the import?",
  consolidate: "What should be put right, and where does it go?",
  notes: "What have I noted?",
  reports: "What can be told about them?",
};

// Lives beside the locale; re-exported because the views take it from here
export { fmt };

/** The FamilyDeck mark: a sprout with four leaves. */
export function Mark({ size = 14 }: { size?: number }) {
  // The sprout of the app icon (public/familydeck.svg), without its tile: brand colours, not theme roles
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden>
      <path d="M7.62 14.22C7.62 12.05 8.30 10.03 8.00 7.03" fill="none" stroke="#d9b97f" strokeWidth="1.1" strokeLinecap="round" />
      <path transform="translate(7.78 11.90) rotate(-66)" d="M0 0C-2.25 -1.44 -2.25 -3.46 0 -4.80C2.25 -3.46 2.25 -1.44 0 0Z" fill="#818cf8" />
      <path transform="translate(8.04 10.03) rotate(58)" d="M0 0C-2.55 -1.69 -2.55 -4.05 0 -5.62C2.55 -4.05 2.55 -1.69 0 0Z" fill="#ecd29c" />
      <path transform="translate(8.00 8.22) rotate(-40)" d="M0 0C-2.48 -1.69 -2.48 -4.05 0 -5.62C2.48 -4.05 2.48 -1.69 0 0Z" fill="#f26500" />
      <path transform="translate(8.04 7.47) rotate(22)" d="M0 0C-2.17 -1.69 -2.17 -4.05 0 -5.62C2.17 -4.05 2.17 -1.69 0 0Z" fill="#ecd29c" />
    </svg>
  );
}

function initials(name: string) {
  return name
    .split(/[\s_-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

/** The views in the groups of the navigation: the overview, looking at the people, the canvases,
 *  working on the data. Each group has a colour of its own for its signs, open and folded. */
const NAV_GROUPS: View[][] = [["dash", "trend"], ["people", "media", "stats", "graph"], CANVAS_VIEWS, ["review", "consolidate", "notes", "reports"]];
// Alt+1 … Alt+0 reach the first ten views; consolidating and the annotations (demo only) have no key
const keyOf = (v: View) => {
  const i = VIEWS.indexOf(v);
  return i < 10 ? ` (Alt+${(i + 1) % 10})` : "";
};
const navGroup = (v: View) => NAV_GROUPS.findIndex((g) => g.includes(v)) + 1;

export function Side() {
  const s = useApp();
  const p = s.project;
  const openMenu = (kind: "quick" | "app" | "project") => (e: React.MouseEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    update((st) => ({ menu: st.menu?.kind === kind ? null : { kind, x: kind === "project" ? r.left : r.left - 10, y: r.bottom + 6 } }));
  };
  const media = p?.media;
  const mediaProblems = media ? media.outside + media.missing + media.ambiguous : 0;
  const count = (v: View): ReactNode => {
    if (!p) return null;
    if (s.people) {
      // What the selection holds
      if (v === "people") return <span className="k">{fmt(selected().people.length)}</span>;
      if (v === "review") return reviewItems().length ? <span className="k warn">{reviewItems().length}</span> : null;
      if (v === "notes" && s.demo) return <span className="k">{s.notes.length}</span>;
    }
    if (v === "people") return <span className="k">{fmt(p.people)}</span>;
    if (v === "media" && media) return <span className={`k ${mediaProblems ? "warn" : ""}`}>{fmt(media.files)}</span>;
    if (v === "review" && p.problemCount) return <span className="k warn">{fmt(p.problemCount)}</span>;
    return null;
  };
  // Views that show something now; the others are visible but marked as planned (AGENTS.md)
  const ready: View[] = s.people ? offered(s) : ["dash", "media"];
  // A view the file is too large for: greyed out with the reason; a click shows the reason in full
  const off = (v: View) => (v === "tree" && s.people && treeTooLarge(data()) ? t("Too many people for the tree: {n}, it is offered up to {max}", { n: fmt(data().P.length), max: fmt(TREE_MAX) }) : null);
  const canvas = CANVAS_VIEWS.includes(s.view);
  const open = canvas ? s.canvasSide : s.sideOpen;
  // B3 (docs/filter-rueckmeldung.md): most views follow the filter, so a sign on them says nothing.
  // Marked for good are the exceptions, which show everybody; a change lights the views it reaches
  // once, from top to bottom. The time bar is a filter of its own, seen where it is dragged
  const filtered = s.people && Object.keys(s.sel).length > 0;
  const fx = s.selFx && s.selFx.origin !== "time" && Date.now() - s.selFx.at < 1500 ? s.selFx : null;
  let order = 0;
  const funnel = (v: View, on: boolean) => {
    if (!on || !filtered) return null;
    if (!followsFilter(v)) return <FunnelX className="fmark" size={12} aria-label={t("Shows everybody: the filter does not hold here")} />;
    return fx ? <i key={fx.n} className="fxlit" style={{ "--i": order++ } as CSSProperties} /> : null;
  };
  const fold = () => update(canvas ? { canvasSide: !open } : { sideOpen: !open });
  // Folded: a strip with the signs of the views, so changing the view stays one click
  if (!open)
    return (
      <aside id="side" className={`sx-chrome ${p ? "" : "noproj"}`}>
        <div className="shead">
          <button className="logo mark" onClick={() => go("dash")} title={t(VIEW_NAME.dash)}>
            <Mark size={22} />
          </button>
        </div>
        <div className="sbody nstrip">
          <button className="ib" onClick={fold} title={t("Unfold the navigation")} aria-label={t("Unfold the navigation")}>
            <PanelLeftOpen size={16} />
          </button>
          <button className="ib" onClick={openMenu("app")} aria-expanded={s.menu?.kind === "app"} title={t("FamilyDeck menu")} aria-label={t("FamilyDeck menu")}>
            <MenuIcon size={16} />
          </button>
          <button className="ib" onClick={() => update({ dialog: "palette" })} title={`${t("Search …")} (${keyLabel("Ctrl K")})`}>
            <Search size={16} />
          </button>
          <hr className="navsep" />
          {NAV_GROUPS.map((g, i) => [
            i > 0 && <hr className="navsep" key={i} />,
            ...g
              .filter((v) => ready.includes(v))
              .map((v) => {
                const Icon = VIEW_ICON[v];
                const why = off(v);
                return (
                  <button key={v} className={`ib ng${i + 1} ${s.view === v && p ? "on" : ""} ${why ? "off" : ""}`} disabled={!p} onClick={() => p && go(v)} title={why ? `${t(VIEW_NAME[v])} · ${why}` : `${t(VIEW_NAME[v])}${keyOf(v)}${filtered && !followsFilter(v) ? ` · ${t("Shows everybody: the filter does not hold here")}` : ""}`}>
                    <Icon size={16} />
                    {funnel(v, !why)}
                  </button>
                );
              }),
          ])}
        </div>
      </aside>
    );
  return (
    <aside id="side" className={`sx-chrome ${p ? "" : "noproj"}`}>
      <div className="shead">
        <button className="logo" onClick={() => go("dash")} title={t(VIEW_NAME.dash)} style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
          <Mark size={20} />
          <span className="wordmark">
            <span className="fam">Family</span>
            <span className="deck">Deck</span>
          </span>
        </button>
        <span className="sp" />
        <button className="ib" onClick={openMenu("quick")} aria-expanded={s.menu?.kind === "quick"} title={t("Quick settings")}>
          <SlidersHorizontal size={16} />
        </button>
        <button className="ib" onClick={openMenu("app")} aria-expanded={s.menu?.kind === "app"} title={t("FamilyDeck menu")}>
          <MenuIcon size={17} />
        </button>
        <button className="ib" onClick={fold} title={t("Fold the navigation")} aria-label={t("Fold the navigation")}>
          <PanelLeftClose size={16} />
        </button>
      </div>
      <div className="sbody">
        <button className="search" onClick={() => update({ dialog: "palette" })}>
          <Search size={15} />
          <span>{t("Search …")}</span>
          <kbd>{keyLabel("Ctrl K")}</kbd>
        </button>
        <h2 className="cap">{t("Project")}</h2>
        {p ? (
          <button className="row proj" onClick={openMenu("project")} aria-expanded={s.menu?.kind === "project"} title={`${p.dir} · ${t("Project menu")}`}>
            <span className="pt">{initials(p.name)}</span>
            <span className="l">
              {p.name}
              <span className="s">
                {s.demo ? t("Demo · invented data") : (p.header.sourceName ?? p.header.source ?? "GEDCOM")} · {plural(p.people, "person", "people")}
              </span>
            </span>
            <ChevronDown size={14} style={{ color: "var(--sx-ink-2)", flexShrink: 0 }} />
          </button>
        ) : (
          <>
            <button className="row muted" onClick={() => void importFile()}>
              <FileInput size={16} />
              <span className="l">{t("Open GEDCOM file …")}</span>
            </button>
            <button className="row muted" onClick={() => void openFolder()}>
              <FolderOpen size={16} />
              <span className="l">{t("Open project folder …")}</span>
            </button>
          </>
        )}
        <h2 className="cap">{t("Views")}</h2>
        {(() => {
          const row = (v: View) => {
            const Icon = VIEW_ICON[v];
            const planned = !ready.includes(v);
            const why = off(v);
            return (
              <button
                key={v}
                className={`row ng${navGroup(v)} ${s.view === v && p ? "on" : ""} ${why ? "off" : ""}`}
                onClick={() => p && go(v)}
                disabled={!p}
                // A view still to come in a project with people (annotations): hidden with the planned
                data-plan={planned && s.people ? `${t(VIEW_NAME[v])} · ${t("planned")}` : undefined}
                title={why ? `${t(VIEW_NAME[v])} · ${why}` : `${t(VIEW_NAME[v])}${keyOf(v)}${planned ? " · " + t("planned") : ""}${filtered && !followsFilter(v) ? ` · ${t("Shows everybody: the filter does not hold here")}` : ""}`}
              >
                <Icon size={16} />
                <span className="l" style={planned || why ? { color: "var(--sx-ink-2)" } : undefined}>
                  {t(VIEW_NAME[v])}
                </span>
                {count(v)}
                {filtered && <span className="fslot">{funnel(v, !planned && !why)}</span>}
              </button>
            );
          };
          return (
            <>
              {NAV_GROUPS.map((g, i) => [
                i > 0 && <hr className="navsep" key={i} />,
                // Without an AI there is no word of it (docs/ki.md section 3), not even as planned
                ...g.filter((v) => v !== "reports" || ready.includes(v)).map((v) => row(v)),
              ])}
            </>
          );
        })()}
        {s.people ? (
          <>
            <h2 className="cap">
              {t("Groups")} <span className="n">{s.groups.length}</span>
            </h2>
            {s.groups.map((g, i) => (
              <button
                key={g.id ?? i}
                className={`row ${sameSel(g.sel, s.sel) ? "on" : ""}`}
                onClick={() => from("group", () => setSel({ ...g.sel }))}
                onContextMenu={(e) => contextMenu(e, [{ head: g.name }, { label: t("Use as filter"), run: () => from("group", () => setSel({ ...g.sel })) }, { hr: true }, { label: t("Delete group"), run: () => deleteGroup(i) }])}
                title={g.name}
              >
                <Bookmark size={16} />
                <span className="l">{g.name}</span>
                <span className="k">{fmt(countOf(g.sel))}</span>
              </button>
            ))}
            <button className="row muted" onClick={saveGroup}>
              <Plus size={16} />
              <span className="l">{t("Save filter …")}</span>
            </button>
          </>
        ) : null /* a file without people has nothing to group */}
      </div>
    </aside>
  );
}

export function DeckHead({ tools }: { tools?: ReactNode }) {
  const s = useApp();
  const Icon = VIEW_ICON[s.view];
  const prevNav = s.navHist.length ? s.navHist[s.navHist.length - 1] : null;
  if (!s.project)
    return (
      <div className="dhead">
        <h1>
          <span className="tile" style={{ width: 20, height: 20 }}>
            <Mark size={12} />
          </span>
          FamilyDeck
        </h1>
        <span className="sp" />
        <span className="q">{t("Dashboard, statistics, map and time instead of a family tree")}</span>
      </div>
    );
  return (
    <div className="dhead">
      <button
        className="ib"
        disabled={!prevNav}
        onClick={navBack}
        title={prevNav ? `${t("Back to {view}", { view: t(VIEW_NAME[prevNav.view]) })} (Alt+←)` : `${t("Back")} (Alt+←)`}
        aria-label={t("Back")}
      >
        <ArrowLeft size={16} />
      </button>
      <h1>
        <Icon size={16} />
        {t(VIEW_NAME[s.view])}
      </h1>
      <div id="dtools">{tools}</div>
      <span className="sp" />
      {s.view === "graph" ? <AiButton /> : <SelBar />}
      <WindowChip />
      <span className="sp" />
      <span className="q">{t(VIEW_QUESTION[s.view])}</span>
    </div>
  );
}

/** The shared selection (P2 in docs/konzept.md): its conditions as chips, how many people they leave,
 *  Back and saving as a group. A real project has no people to select until E2: all of them. */
/** Births per decade: grey for everyone, coloured for the selection (P4). Dragging chooses a span of
 *  years, a double click lifts it. */
function TimeChart() {
  const s = useApp();
  const svg = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(800);
  const [drag, setDrag] = useState<{ a: number; b: number } | null>(null);
  useEffect(() => {
    const el = svg.current!;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth || 800));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = 54;
  const [T0, T1] = timeSpan();
  const n = (T1 - T0) / 10;
  const bw = width / n;
  // Labels where they have room, at round years (finding 1)
  const every = yearEvery(bw / 10, T0 < 0, 50);
  const all = new Array<number>(n).fill(0);
  const sel = new Array<number>(n).fill(0);
  const { ids } = selected();
  data().P.forEach((p) => {
    if (p.bq === "none" || p.by == null) return;
    const i = Math.floor((p.by - T0) / 10);
    if (i < 0 || i >= n) return;
    all[i]++;
    if (ids.has(p.id)) sel[i]++;
  });
  const max = Math.max(1, ...all);
  const year = (e: React.PointerEvent) => {
    const b = svg.current!.getBoundingClientRect();
    return Math.round(T0 + ((e.clientX - b.left) / b.width) * (T1 - T0));
  };
  const range = drag ? [Math.min(drag.a, drag.b), Math.max(drag.a, drag.b)] : s.sel.range;
  const x = (y: number) => ((y - T0) / (T1 - T0)) * width;
  return (
    <>
      <div className="tbl">
        <span>{t("Lifetime within span")}</span>
        <b>{range ? `${range[0]}–${range[1]}` : t("all years")}</b>
        <span>{t("Drag · double-click: all")}</span>
        <span className="dim">{t("Births on record per decade")}</span>
      </div>
      <svg
        id="tb"
        ref={svg}
        viewBox={`0 0 ${width} ${H}`}
        onPointerDown={(e) => {
          svg.current!.setPointerCapture(e.pointerId);
          setDrag({ a: year(e), b: year(e) });
        }}
        onPointerMove={(e) => drag && setDrag({ a: drag.a, b: year(e) })}
        onPointerUp={() => {
          if (!drag) return;
          let [a, b] = [Math.min(drag.a, drag.b), Math.max(drag.a, drag.b)];
          // A click means its decade; a drag snaps to five years
          if (b - a < 5) [a, b] = [Math.floor(a / 10) * 10, Math.floor(a / 10) * 10 + 9];
          else [a, b] = [Math.floor(a / 5) * 5, Math.ceil(b / 5) * 5 - 1];
          setDrag(null);
          from("time", () => addFilter("range", [a, b]));
        }}
        onDoubleClick={() => s.sel.range && from("time", () => removeFilter("range"))}
      >
        {all.map((v, i) => {
          const [ha, hs] = [(v / max) * (H - 16), (sel[i] / max) * (H - 16)];
          const y = T0 + i * 10;
          return (
            <g key={i}>
              <rect x={i * bw + 0.5} y={H - 14 - ha} width={Math.max(0, bw - 1)} height={ha} fill="var(--sx-line-strong)" opacity={0.5} rx={1} />
              <rect x={i * bw + 0.5} y={H - 14 - hs} width={Math.max(0, bw - 1)} height={hs} fill="var(--sx-accent)" rx={1} />
              {y % every === 0 && (
                <text x={i * bw} y={H - 2}>
                  {yearText(y)}
                </text>
              )}
            </g>
          );
        })}
        {range && (
          <>
            <rect x={0} y={0} width={Math.max(0, x(range[0]))} height={H - 14} fill="var(--sx-panel)" opacity={0.65} />
            <rect x={x(range[1] + 1)} y={0} width={Math.max(0, width - x(range[1] + 1))} height={H - 14} fill="var(--sx-panel)" opacity={0.65} />
            <rect x={x(range[0])} y={0.5} width={Math.max(0, x(range[1] + 1) - x(range[0]))} height={H - 15} fill="none" stroke="var(--sx-accent)" strokeWidth={1.5} rx={3} />
          </>
        )}
      </svg>
    </>
  );
}

/** In the media view the time bar counts media per decade instead of lifetimes (docs/konzept.md,
 *  "Medien gliedern"): a medium's own year, else that of the event it hangs at. The rest stand beside
 *  it as "without a year", never placed by an estimate. */
function MediaTimeChart() {
  const s = useApp();
  const svg = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(800);
  const [drag, setDrag] = useState<{ a: number; b: number } | null>(null);
  useEffect(() => {
    const el = svg.current!;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth || 800));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const { years, none } = mediaYearsCount();
  const H = 54;
  let [T0, T1] = s.people ? timeSpan() : [1800, 2030];
  if (years.length) {
    T0 = Math.min(T0, Math.floor(Math.min(...years) / 10) * 10);
    T1 = Math.max(T1, Math.ceil((Math.max(...years) + 1) / 10) * 10);
  }
  const n = (T1 - T0) / 10;
  const bw = width / n;
  // Labels where they have room, at round years (finding 1)
  const every = yearEvery(bw / 10, T0 < 0, 50);
  const chosen = Array.isArray(s.mediaYears) ? s.mediaYears : null;
  const all = new Array<number>(n).fill(0);
  const sel = new Array<number>(n).fill(0);
  years.forEach((y) => {
    const i = Math.floor((y - T0) / 10);
    all[i]++;
    if (s.mediaYears == null || (chosen && y >= chosen[0] && y <= chosen[1])) sel[i]++;
  });
  const max = Math.max(1, ...all);
  const year = (e: React.PointerEvent) => {
    const b = svg.current!.getBoundingClientRect();
    return Math.round(T0 + ((e.clientX - b.left) / b.width) * (T1 - T0));
  };
  const range = drag ? [Math.min(drag.a, drag.b), Math.max(drag.a, drag.b)] : chosen;
  const x = (y: number) => ((y - T0) / (T1 - T0)) * width;
  return (
    <>
      <div className="tbl">
        <span>{t("Media per year")}</span>
        <b>{s.mediaYears === "none" ? t("without a year") : range ? `${range[0]}–${range[1]}` : t("all years")}</b>
        <button className={`lnk ${s.mediaYears === "none" ? "on" : ""}`} onClick={() => update({ mediaYears: s.mediaYears === "none" ? null : "none" })} title={t("Media whose file and event name no year")}>
          {t("{n} without a year", { n: fmt(none) })}
        </button>
      </div>
      <svg
        id="tb"
        ref={svg}
        viewBox={`0 0 ${width} ${H}`}
        onPointerDown={(e) => {
          svg.current!.setPointerCapture(e.pointerId);
          setDrag({ a: year(e), b: year(e) });
        }}
        onPointerMove={(e) => drag && setDrag({ a: drag.a, b: year(e) })}
        onPointerUp={() => {
          if (!drag) return;
          let [a, b] = [Math.min(drag.a, drag.b), Math.max(drag.a, drag.b)];
          // As for lifetimes: a click means its decade, a drag snaps to five years
          if (b - a < 5) [a, b] = [Math.floor(a / 10) * 10, Math.floor(a / 10) * 10 + 9];
          else [a, b] = [Math.floor(a / 5) * 5, Math.ceil(b / 5) * 5 - 1];
          setDrag(null);
          update({ mediaYears: [a, b] });
        }}
        onDoubleClick={() => update({ mediaYears: null })}
      >
        {all.map((v, i) => {
          const [ha, hs] = [(v / max) * (H - 16), (sel[i] / max) * (H - 16)];
          const y = T0 + i * 10;
          return (
            <g key={i}>
              <title>{`${yearSpan(y, y + 9)}: ${plural(v, "medium", "media")}`}</title>
              <rect x={i * bw + 0.5} y={H - 14 - ha} width={Math.max(0, bw - 1)} height={ha} fill="var(--sx-line-strong)" opacity={0.5} rx={1} />
              <rect x={i * bw + 0.5} y={H - 14 - hs} width={Math.max(0, bw - 1)} height={hs} fill="var(--sx-accent)" rx={1} />
              {y % every === 0 && (
                <text x={i * bw} y={H - 2}>
                  {yearText(y)}
                </text>
              )}
            </g>
          );
        })}
        {range && (
          <>
            <rect x={0} y={0} width={Math.max(0, x(range[0]))} height={H - 14} fill="var(--sx-panel)" opacity={0.65} />
            <rect x={x(range[1] + 1)} y={0} width={Math.max(0, width - x(range[1] + 1))} height={H - 14} fill="var(--sx-panel)" opacity={0.65} />
            <rect x={x(range[0])} y={0.5} width={Math.max(0, x(range[1] + 1) - x(range[0]))} height={H - 15} fill="none" stroke="var(--sx-accent)" strokeWidth={1.5} rx={3} />
          </>
        )}
        {/* The decade the pointer is on in the contents bar: shown, not chosen */}
        {s.mediaHover && (
          <rect x={x(s.mediaHover[0])} y={0.5} width={Math.max(0, x(s.mediaHover[1] + 1) - x(s.mediaHover[0]))} height={H - 15} fill="var(--sx-accent)" opacity={0.15} stroke="var(--sx-accent)" strokeDasharray="3 2" rx={3} />
        )}
      </svg>
    </>
  );
}

/** The time bar under the Deck; a file without people has none to show. */
export function TimeBar() {
  const s = useApp();
  if (s.view === "media" && s.media)
    return (
      <footer className="tbar">
        <MediaTimeChart />
      </footer>
    );
  if (s.people)
    return (
      <footer className="tbar">
        <TimeChart />
      </footer>
    );
  return (
    <footer className="tbar planned">
      <div className="tbl">
        <span>{t("Lifetime within span")}</span>
        <b>{t("all years")}</b>
        <span>{t("Drag · double-click: all")}</span>
      </div>
      <div id="tbplan">{s.project ? t("No people with dates in this file.") : ""}</div>
    </footer>
  );
}
