// The frame around the Deck, as in CodeDeck and FileDeck: the side bar on the left (project, views,
// groups), the Deck's head with the view's question, the selection bar and the time bar below.

import type { ReactNode } from "react";
import {
  Bookmark,
  ChartColumn,
  Columns2,
  Filter,
  FolderOpen,
  Images,
  LayoutDashboard,
  Map,
  Network,
  NotebookPen,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  TriangleAlert,
  Undo2,
  Users,
  type LucideIcon,
} from "lucide-react";
import { go, importFile, openFolder } from "../actions";
import { keyLabel, plural, t } from "../i18n";
import { LOCALE } from "../i18n";
import { update, useApp, VIEWS, type View } from "../store";

export const VIEW_ICON: Record<View, LucideIcon> = {
  dash: LayoutDashboard,
  people: Users,
  media: Images,
  stats: ChartColumn,
  map: Map,
  compare: Columns2,
  graph: Network,
  review: TriangleAlert,
  notes: NotebookPen,
};

export const VIEW_NAME: Record<View, string> = {
  dash: "Overview",
  people: "People",
  media: "Media",
  stats: "Statistics",
  map: "Map & time",
  compare: "Compare",
  graph: "Graph",
  review: "Review",
  notes: "Annotations",
};

/** The question each view answers; it stands in italics at the right of the Deck's head. */
export const VIEW_QUESTION: Record<View, string> = {
  dash: "What is in this data?",
  people: "Who belongs to the selection?",
  media: "Which pictures and documents are there?",
  stats: "How did lives and families change?",
  map: "Where did they live, and where did they move?",
  compare: "How do two groups differ?",
  graph: "How are these people connected?",
  review: "What needs clarifying after the import?",
  notes: "What have I noted?",
};

export const fmt = (n: number) => n.toLocaleString(LOCALE);

/** The KinDeck mark: three people, one generation apart. */
export function Mark({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" strokeLinecap="round" strokeWidth="1.7" aria-hidden>
      <path d="M8 5.2v3M8 8.2L3.5 10.4M8 8.2l4.5 2.2" stroke="#8b93a0" />
      <circle cx="8" cy="3.5" r="1.8" fill="#f26500" />
      <circle cx="3.5" cy="12" r="1.8" fill="#818cf8" />
      <circle cx="12.5" cy="12" r="1.8" fill="#818cf8" />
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

export function Side() {
  const s = useApp();
  const p = s.project;
  const openMenu = (kind: "quick" | "app") => (e: React.MouseEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    update((st) => ({ menu: st.menu?.kind === kind ? null : { kind, x: kind === "app" ? r.left : r.left - 10, y: r.bottom + 6 } }));
  };
  const media = p?.media;
  const mediaProblems = media ? media.outside + media.missing + media.ambiguous : 0;
  const count = (v: View): ReactNode => {
    if (!p) return null;
    if (v === "people") return <span className="k">{fmt(p.people)}</span>;
    if (v === "media" && media) return <span className={`k ${mediaProblems ? "warn" : ""}`}>{fmt(media.files)}</span>;
    if (v === "review" && p.problemCount) return <span className="k warn">{fmt(p.problemCount)}</span>;
    return null;
  };
  // Views that show something now; the others are visible but marked as planned (AGENTS.md)
  const ready: View[] = ["dash", "media"];
  return (
    <aside id="side" className="sx-chrome">
      <div className="shead">
        <button className="logo" onClick={openMenu("app")} aria-expanded={s.menu?.kind === "app"} title={t("KinDeck menu")}>
          <span className="tile">
            <Mark />
          </span>
          KinDeck
        </button>
        <span className="sp" />
        <button className="ib" onClick={openMenu("quick")} aria-expanded={s.menu?.kind === "quick"} title={t("Quick settings")}>
          <SlidersHorizontal size={16} />
        </button>
        <button className="ib" onClick={() => update({ dialog: "settings", menu: null })} title={`${t("Settings")} (${keyLabel("Ctrl+,")})`}>
          <Settings size={16} />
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
                {p.header.sourceName ?? p.header.source ?? "GEDCOM"} · {plural(p.people, "person", "people")}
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
        {VIEWS.map((v, i) => {
          const Icon = VIEW_ICON[v];
          const planned = !ready.includes(v);
          return (
            <button
              key={v}
              className={`row ${s.view === v && p ? "on" : ""}`}
              onClick={() => p && go(v)}
              disabled={!p}
              title={`${t(VIEW_NAME[v])} (Alt+${i + 1})${planned ? " · " + t("planned") : ""}`}
            >
              <Icon size={16} />
              <span className="l" style={planned ? { color: "var(--sx-ink-2)" } : undefined}>
                {t(VIEW_NAME[v])}
              </span>
              {count(v)}
            </button>
          );
        })}
        <h2 className="cap">
          {t("Groups")} <span className="pb">E4</span>
        </h2>
        <button className="row muted" data-plan={t("Saved selections as groups (E4)")}>
          <Plus size={16} />
          <span className="l">{t("Save selection …")}</span>
        </button>
      </div>
      <div className="sfoot">
        <button className="act" onClick={() => void importFile()}>
          <Plus size={16} />
          {t("Import GEDCOM")}
        </button>
        <button className="act" onClick={() => void openFolder()}>
          <FolderOpen size={16} />
          {t("Open folder")}
        </button>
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
          KinDeck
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
      <span className="q">{t(VIEW_QUESTION[s.view])}</span>
    </div>
  );
}

/** The shared selection (P2 in docs/konzept.md). Until E2 there are no people to select: all of them. */
export function SelBar() {
  const p = useApp().project;
  if (!p) return null;
  return (
    <div className="selbar">
      <Filter size={16} />
      <span className="cap">{t("Selection")}</span>
      <div className="chips">
        <span className="chip none">{t("All people")}</span>
      </div>
      <span className="sp" />
      <span id="count">
        <b>{fmt(p.people)}</b> {t("of")} {fmt(p.people)}
      </span>
      <button className="ib" data-plan={t("Undo the last step of the selection (E1)")} title={`${t("Back")} (${keyLabel("Ctrl+Z")})`}>
        <Undo2 size={16} />
      </button>
      <button className="ib" data-plan={t("Save the selection as a group (E4)")} title={t("Save as group")}>
        <Bookmark size={16} />
      </button>
    </div>
  );
}

/** The time bar under the Deck: lifetimes of the selection; needs the dates of E2. */
export function TimeBar() {
  const p = useApp().project;
  return (
    <footer className="tbar planned">
      <div className="tbl">
        <span>{t("Lifetime within span")}</span>
        <b>{t("all years")}</b>
        <span>{t("Drag · double-click: all")}</span>
      </div>
      <div id="tbplan" data-plan={t("Time bar from the dates of birth and death (E2)")}>
        {p ? t("The time bar appears once dates are read (E2).") : ""}
      </div>
    </footer>
  );
}
