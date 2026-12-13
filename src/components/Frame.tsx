// The frame around the Deck, as in CodeDeck and FileDeck: the side bar on the left (project, views,
// groups), the Deck's head with the view's question, the selection bar and the time bar below.

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Trees,
  Bookmark,
  ChartColumn,
  Columns2,
  FolderOpen,
  Images,
  ChartSpline, LayoutDashboard,
  Map,
  Network,
  NotebookPen,
  Plus,
  Search,
  SlidersHorizontal,
  Menu as MenuIcon,
  TriangleAlert,
  Users,
  type LucideIcon, Combine } from "lucide-react";
import { go, openFolder } from "../actions";
import { SelBar } from "./Selection";
import { fmt, keyLabel, plural, t } from "../i18n";
import { data, timeSpan } from "../data";
import { reviewItems } from "../review";
import { addFilter, contextMenu, count as countOf, deleteGroup, removeFilter, sameSel, saveGroup, selected, setSel, VIEW_NAME } from "../select";
import { CANVAS_VIEWS, update, useApp, VIEWS, type View } from "../store";
import { mediaYearsCount } from "../views/Media";

export const VIEW_ICON: Record<View, LucideIcon> = {
  dash: LayoutDashboard,
  trend: ChartSpline,
  people: Users,
  media: Images,
  stats: ChartColumn,
  map: Map,
  compare: Columns2,
  graph: Network,
  tree: Trees,
  review: TriangleAlert,
  notes: NotebookPen,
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
  compare: "How do two groups differ?",
  graph: "How are these people connected?",
  tree: "What does the whole tree show?",
  review: "What needs clarifying after the import?",
  notes: "What have I noted?",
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
const NAV_GROUPS: View[][] = [["dash", "trend"], ["people", "media", "stats", "compare", "graph"], CANVAS_VIEWS, ["review", "notes"]];
// Alt+1 … Alt+0 reach the first ten views; the eleventh (annotations, demo only) has no key
const keyOf = (v: View) => {
  const i = VIEWS.indexOf(v);
  return i < 10 ? ` (Alt+${(i + 1) % 10})` : "";
};
const navGroup = (v: View) => NAV_GROUPS.findIndex((g) => g.includes(v)) + 1;

export function Side() {
  const s = useApp();
  const p = s.project;
  const openMenu = (kind: "quick" | "app") => (e: React.MouseEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    update((st) => ({ menu: st.menu?.kind === kind ? null : { kind, x: r.left - 10, y: r.bottom + 6 } }));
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
  const ready: View[] = s.demo ? VIEWS : s.people ? VIEWS.filter((v) => v !== "notes") : ["dash", "media"];
  const canvas = CANVAS_VIEWS.includes(s.view);
  const open = canvas ? s.canvasSide : s.sideOpen;
  const fold = () => update(canvas ? { canvasSide: !open } : { sideOpen: !open });
  // Folded: a strip with the signs of the views, so changing the view stays one click
  if (!open)
    return (
      <aside id="side" className="sx-chrome">
        <div className="shead">
          <button className="logo mark" onClick={fold} title={t("Unfold the navigation")}>
            <Mark size={22} />
          </button>
        </div>
        <div className="sbody nstrip">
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
                return (
                  <button key={v} className={`ib ng${i + 1} ${s.view === v && p ? "on" : ""}`} disabled={!p} onClick={() => p && go(v)} title={`${t(VIEW_NAME[v])}${keyOf(v)}`}>
                    <Icon size={16} />
                  </button>
                );
              }),
          ])}
        </div>
      </aside>
    );
  return (
    <aside id="side" className="sx-chrome">
      <div className="shead">
        {/* The sign folds the bar, the name leads to the overview */}
        <button className="logo mark" onClick={fold} title={t("Fold the navigation")}>
          <Mark size={22} />
        </button>
        <button className="logo" onClick={() => go("dash")} title={t(VIEW_NAME.dash)}>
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
      </div>
      <div className="sbody">
        <button className="search" onClick={() => update({ dialog: "palette" })}>
          <Search size={15} />
          <span>{t("Search …")}</span>
          <kbd>{keyLabel("Ctrl K")}</kbd>
        </button>
        <h2 className="cap">{t("Project")}</h2>
        {p ? (
          <button className="row proj" onClick={() => update({ dialog: "about" })} title={p.dir}>
            <span className="pt">{initials(p.name)}</span>
            <span className="l">
              {p.name}
              <span className="s">
                {s.demo ? t("Demo · invented data") : (p.header.sourceName ?? p.header.source ?? "GEDCOM")} · {plural(p.people, "person", "people")}
              </span>
            </span>
          </button>
        ) : (
          <button className="row muted" onClick={() => void openFolder()}>
            <FolderOpen size={16} />
            <span className="l">{t("Open a folder …")}</span>
          </button>
        )}
        <h2 className="cap">{t("Views")}</h2>
        {(() => {
          const row = (v: View) => {
            const Icon = VIEW_ICON[v];
            const planned = !ready.includes(v);
            return (
              <button
                key={v}
                className={`row ng${navGroup(v)} ${s.view === v && p ? "on" : ""}`}
                onClick={() => p && go(v)}
                disabled={!p}
                title={`${t(VIEW_NAME[v])}${keyOf(v)}${planned ? " · " + t("planned") : ""}`}
              >
                <Icon size={16} />
                <span className="l" style={planned ? { color: "var(--sx-ink-2)" } : undefined}>
                  {t(VIEW_NAME[v])}
                </span>
                {count(v)}
              </button>
            );
          };
          return (
            <>
              {NAV_GROUPS.map((g, i) => [
                i > 0 && <hr className="navsep" key={i} />,
                ...g.flatMap((v) =>
                  // Working on the data: what is wrong, putting it right, what one noted
                  v === "review"
                    ? [
                        row(v),
                        <button key="consolidate" className="row ng4" disabled title={`${t("Consolidate")} · ${t("planned")}`}>
                          <Combine size={16} />
                          <span className="l" style={{ color: "var(--sx-ink-2)" }}>
                            {t("Consolidate")}
                          </span>
                        </button>,
                      ]
                    : [row(v)],
                ),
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
                onClick={() => setSel({ ...g.sel })}
                onContextMenu={(e) => contextMenu(e, [{ head: g.name }, { label: t("Use as filter"), run: () => setSel({ ...g.sel }) }, { label: t("Compare with the filtered people"), run: () => update({ cmpB: g.sel, view: "compare" }) }, { hr: true }, { label: t("Delete group"), run: () => deleteGroup(i) }])}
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
        ) : (
          <>
            <h2 className="cap">
              {t("Groups")} <span className="pb">E2</span>
            </h2>
            <button className="row muted" data-plan={t("Saved filters as groups, once people are read (E2); the demo project shows them")}>
              <Plus size={16} />
              <span className="l">{t("Save filter …")}</span>
            </button>
          </>
        )}
      </div>
    </aside>
  );
}

export function DeckHead({ tools }: { tools?: ReactNode }) {
  const s = useApp();
  const Icon = VIEW_ICON[s.view];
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
      <h1>
        <Icon size={16} />
        {t(VIEW_NAME[s.view])}
      </h1>
      <div id="dtools">{tools}</div>
      <span className="sp" />
      <SelBar />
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
          addFilter("range", [a, b]);
        }}
        onDoubleClick={() => s.sel.range && removeFilter("range")}
      >
        {all.map((v, i) => {
          const [ha, hs] = [(v / max) * (H - 16), (sel[i] / max) * (H - 16)];
          const y = T0 + i * 10;
          return (
            <g key={i}>
              <rect x={i * bw + 0.5} y={H - 14 - ha} width={Math.max(0, bw - 1)} height={ha} fill="var(--sx-line-strong)" opacity={0.5} rx={1} />
              <rect x={i * bw + 0.5} y={H - 14 - hs} width={Math.max(0, bw - 1)} height={hs} fill="var(--sx-accent)" rx={1} />
              {y % 50 === 0 && (
                <text x={i * bw} y={H - 2}>
                  {y}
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
              <title>{`${y}–${y + 9}: ${plural(v, "medium", "media")}`}</title>
              <rect x={i * bw + 0.5} y={H - 14 - ha} width={Math.max(0, bw - 1)} height={ha} fill="var(--sx-line-strong)" opacity={0.5} rx={1} />
              <rect x={i * bw + 0.5} y={H - 14 - hs} width={Math.max(0, bw - 1)} height={hs} fill="var(--sx-accent)" rx={1} />
              {y % 50 === 0 && (
                <text x={i * bw} y={H - 2}>
                  {y}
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

/** The time bar under the Deck. A real project gets it once dates are read (E2). */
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
      <div id="tbplan" data-plan={t("Time bar from the dates of birth and death (E2)")}>
        {s.project ? t("The time bar appears once dates are read (E2).") : ""}
      </div>
    </footer>
  );
}
