// Graph: person-centred analysis from the perspective of a chosen focus person (docs/graph.md).
// Direct mode icon strip, horizontal/vertical toggle, progressive card density, folded dead ends,
// rounded branch curves, left accent stripe, smooth 60-FPS zoom/pan, and SVG export.

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Columns2,
  Download,
  Home,
  Layers,
  LocateFixed,
  Minus,
  Network,
  Plus,
  Search,
  SlidersHorizontal,
  Users,
  X,
} from "lucide-react";
import { CompareDialog } from "../components/CompareDialog";
import { PersonSearch } from "../components/PersonSearch";
import { PersonTooltipCard } from "../components/PersonTooltip";
import { data, THIS_YEAR, type Person } from "../data";
import {
  buildAncestors,
  buildBloodConnectionGraph,
  buildDescendants,
  buildEgo,
  buildHourglass,
  buildPathGraph,
  commonAncestorInfo,
  findPaths,
  lifeOverlap,
  relationLabel,
  type GEdge,
  type GNode,
  type GraphLayout,
  type GraphMode,
} from "../graph/model";
import { fmt, t } from "../i18n";
import { contextMenu, life, nm, openPerson, selected, showAncestors, startPerson } from "../select";
import { graphBack, setGraphFocus, update, useApp } from "../store";
import { go } from "../actions";
import { stripNicknames } from "../tree/name";

const IMPLEX_COLORS = ["var(--sx-series-3)", "var(--sx-series-4)", "var(--sx-series-5)", "var(--sx-series-6)", "var(--sx-warn)"];

const MODE_LABELS: Record<GraphMode, string> = {
  ancestors: "Ancestors",
  descendants: "Descendants",
  hourglass: "Hourglass",
  ego: "Immediate family",
  path: "Connection",
};

/** Self-explanatory 15×15 structure icons for the five Graph modes. */
function ModeIcon({ mode }: { mode: GraphMode }) {
  const props = { width: 15, height: 15, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (mode === "ancestors") {
    return (
      <svg {...props}>
        <rect x="1.5" y="6" width="3.5" height="4" rx="1" />
        <rect x="10.5" y="2" width="4" height="3.5" rx="1" />
        <rect x="10.5" y="10.5" width="4" height="3.5" rx="1" />
        <path d="M5 8 H7.8 V3.8 H10.5 M7.8 8 V12.2 H10.5" />
      </svg>
    );
  }
  if (mode === "descendants") {
    return (
      <svg {...props}>
        <rect x="1.5" y="2" width="4" height="3.5" rx="1" />
        <rect x="1.5" y="10.5" width="4" height="3.5" rx="1" />
        <rect x="10.5" y="6" width="4" height="4" rx="1" />
        <path d="M5.5 3.8 H8.2 V12.2 H5.5 M8.2 8 H10.5" />
      </svg>
    );
  }
  if (mode === "hourglass") {
    return (
      <svg {...props}>
        <rect x="6" y="6" width="4" height="4" rx="1" />
        <path d="M2 3 H4.5 V13 H2 M4.5 8 H6 M14 3 H11.5 V13 H14 M11.5 8 H10" />
      </svg>
    );
  }
  if (mode === "ego") {
    return (
      <svg {...props}>
        <circle cx="8" cy="8" r="2.2" />
        <circle cx="8" cy="2.5" r="1.4" />
        <circle cx="8" cy="13.5" r="1.4" />
        <circle cx="2.5" cy="8" r="1.4" />
        <circle cx="13.5" cy="8" r="1.4" />
        <path d="M8 3.9 V5.8 M8 10.2 V12.1 M3.9 8 H5.8 M10.2 8 H12.1" />
      </svg>
    );
  }
  return (
    <svg {...props}>
      <circle cx="3" cy="12" r="1.8" />
      <circle cx="13" cy="12" r="1.8" />
      <circle cx="8" cy="3.5" r="1.8" />
      <path d="M4.2 10.6 L6.8 5 M11.8 10.6 L9.2 5" />
    </svg>
  );
}

/** Orientation icons: horizontal (left-right) and vertical (top-bottom). */
function DirIcon({ dir }: { dir: "h" | "v" }) {
  const props = { width: 14, height: 14, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return dir === "h" ? (
    <svg {...props}>
      <path d="M2 8 H14 M10.5 4.5 L14 8 L10.5 11.5" />
    </svg>
  ) : (
    <svg {...props}>
      <path d="M8 2 V14 M4.5 10.5 L8 14 L11.5 10.5" />
    </svg>
  );
}

/** Keep the DeckHead calm: all Graph controls live in the bar directly above the canvas. */
export function GraphTools() {
  return null;
}

/** Smoothly rounded orthogonal connector (6 px corner radius instead of harsh 90° elbows). */
function edgePath(e: GEdge): string {
  const dx = e.x2 - e.x1;
  const dy = e.y2 - e.y1;
  if (Math.abs(dx) < 1 || Math.abs(dy) < 1) return `M${e.x1} ${e.y1} L${e.x2} ${e.y2}`;

  if (e.dir === "v") {
    const my = e.y1 + dy / 2;
    const r = Math.min(7, Math.abs(dx) / 2, Math.abs(dy) / 4);
    const sx = dx > 0 ? 1 : -1;
    const sy = dy > 0 ? 1 : -1;
    return `M${e.x1} ${e.y1} V${my - sy * r} Q${e.x1} ${my} ${e.x1 + sx * r} ${my} H${e.x2 - sx * r} Q${e.x2} ${my} ${e.x2} ${my + sy * r} V${e.y2}`;
  }
  const mx = e.x1 + dx / 2;
  const r = Math.min(7, Math.abs(dy) / 2, Math.abs(dx) / 4);
  const sx = dx > 0 ? 1 : -1;
  const sy = dy > 0 ? 1 : -1;
  return `M${e.x1} ${e.y1} H${mx - sx * r} Q${mx} ${e.y1} ${mx} ${e.y1 + sy * r} V${e.y2 - sy * r} Q${mx} ${e.y2} ${mx + sx * r} ${e.y2} H${e.x2}`;
}

/** Shortens middle given names when space is tight: drops parenthetical/quoted nicknames first
 *  and only ever turns real letters into initials (never "(" or quotes). */
function shortGiven(given: string, maxChars: number): string {
  if (given.length <= maxChars) return given;
  const clean = stripNicknames(given);
  if (clean && clean.length <= maxChars) return clean;
  const parts = (clean || given).split(/\s+/).filter((w) => /\p{L}/u.test(w));
  if (parts.length > 1) {
    const abbrev = [parts[0], ...parts.slice(1).map((w) => `${w.match(/\p{L}/u)![0]}.`)].join(" ");
    if (abbrev.length <= maxChars) return abbrev;
    if (parts[0].length <= maxChars) return parts[0];
  }
  const base = parts.join(" ") || given;
  return `${base.slice(0, Math.max(2, maxChars - 1))}…`;
}

function shortFullName(p: Person, maxChars: number): string {
  const full = nm(p);
  if (full.length <= maxChars) return full;
  if (p.given && p.sur) {
    const g = shortGiven(p.given, Math.max(4, maxChars - p.sur.length - 1));
    const cand = `${g} ${p.sur}`;
    if (cand.length <= maxChars) return cand;
  }
  return `${full.slice(0, Math.max(4, maxChars - 1))}…`;
}

function stripeColor(n: GNode, sex: Person["sex"], isDead: boolean): string {
  if (isDead) return "var(--sx-warn)";
  if (n.kind === "focus") return "var(--sx-accent)";
  if (n.kind === "target") return "var(--sx-series-2)";
  if (n.kind === "common") return "var(--sx-series-3)";
  if (sex === "M") return "var(--sx-series-1)";
  if (sex === "F") return "var(--sx-series-2)";
  return "var(--sx-line-strong)";
}

export function Graph() {
  const s = useApp();
  const d = data();
  const { PI, PLACES } = d;
  const start = startPerson();
  const root = (s.focus ? PI[s.focus] : null) ?? (start ? PI[start.id] : null);
  const fromStart = root != null && root.id === start?.id;

  const [openMenu, setOpenMenu] = useState<"trail" | "opts" | "gens" | null>(null);
  const [markDead, setMarkDead] = useState(false);
  const [allPathsMode, setAllPathsMode] = useState(false);
  const [compareIds, setCompareIds] = useState<[string, string] | null>(null);
  const [hover, setHover] = useState<{ n: GNode; q: Person; x: number; y: number } | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [cam, setCam] = useState({ x: 16, y: 16, z: 1 });
  const camRef = useRef(cam);
  camRef.current = cam;
  const rafRef = useRef<number | null>(null);
  const [pan, setPan] = useState<{ sx: number; sy: number; cx: number; cy: number } | null>(null);

  const scheduleCam = (next: { x: number; y: number; z: number }) => {
    camRef.current = next;
    if (rafRef.current != null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      setCam(camRef.current);
    });
  };

  useEffect(() => {
    return () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const targetPerson = s.graphTarget && PI[s.graphTarget] ? PI[s.graphTarget] : null;

  const common = useMemo(() => {
    if (!root || s.graphMode !== "path" || !targetPerson) return [];
    return commonAncestorInfo(d, root.id, targetPerson.id, 10);
  }, [d, root, s.graphMode, targetPerson]);

  const bloodGraph = useMemo(() => {
    if (!root || s.graphMode !== "path" || !targetPerson) return null;
    return buildBloodConnectionGraph(d, root.id, targetPerson.id, 10, s.graphDir);
  }, [d, root, s.graphMode, targetPerson, s.graphDir]);

  const paths = useMemo(() => {
    if (!root || s.graphMode !== "path" || !targetPerson) return [];
    if (!allPathsMode && bloodGraph) return [];
    return findPaths(d, root.id, targetPerson.id, 4, 30);
  }, [d, root, s.graphMode, targetPerson, allPathsMode, bloodGraph]);

  // Layout is completely independent of zoom -> 60 FPS GPU-accelerated SVG zoom & pan!
  const layout: GraphLayout = useMemo(() => {
    if (!root) return { nodes: [], edges: [], width: 400, height: 200 };
    if (s.graphMode === "ancestors") return buildAncestors(d, root.id, s.depth, s.graphDir);
    if (s.graphMode === "descendants") return buildDescendants(d, root.id, s.depth, s.graphDir);
    if (s.graphMode === "hourglass") return buildHourglass(d, root.id, s.depth, s.graphDownDepth, s.graphDir);
    if (s.graphMode === "ego") return buildEgo(d, root.id);
    if (!targetPerson) return { nodes: [], edges: [], width: 400, height: 200 };
    if (!allPathsMode && bloodGraph) return bloodGraph;
    return buildPathGraph(d, root.id, targetPerson.id, paths);
  }, [d, root, s.graphMode, s.depth, s.graphDownDepth, s.graphDir, targetPerson, allPathsMode, bloodGraph, paths]);

  /** `least`: not smaller than this; what then does not fit is left to dragging, beginning at the first person. */
  const fitView = (least = 0.22) => {
    const el = stageRef.current;
    if (!el || !layout.width || !layout.height) return;
    const pad = 24;
    const cw = Math.max(200, el.clientWidth - pad * 2);
    const ch = Math.max(200, el.clientHeight - pad * 2);
    const z = Math.min(1.0, Math.max(least, Math.min(cw / layout.width, ch / layout.height)));
    const me = layout.nodes.find((n) => n.pid === root?.id);
    const place = (room: number, size: number, at: number | undefined) => {
      const over = size * z - (room - pad * 2);
      if (over <= 0 || at == null) return (room - size * z) / 2;
      return at < size / 2 ? pad : pad - over;
    };
    const x = place(el.clientWidth, layout.width, me?.x), y = place(el.clientHeight, layout.height, me?.y);
    setCam({ x, y, z });
  };

  useEffect(() => {
    // A way over many generations in one row would shrink to a thread nobody can read
    fitView(s.graphMode === "path" ? 0.7 : undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [root?.id, s.graphMode, s.depth, s.graphDownDepth, s.graphDir, targetPerson?.id, allPathsMode]);

  const exportSvg = () => {
    const svg = svgRef.current;
    if (!svg || !root) return;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const blob = new Blob([clone.outerHTML], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `familydeck-graph-${nm(root).replace(/[^a-zA-Z0-9_-]+/g, "_")}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!root) {
    const suggestions = selected().people.filter((x) => x.famc && (x.by ?? 0) > 1900).slice(0, 8);
    return (
      <div className="card">
        <div className="empty">
          <Network />
          <div>{t("The graph is drawn from one person's perspective: choose a focus person.")}</div>
          <div className="line" style={{ justifyContent: "center", marginTop: 14 }}>
            {suggestions.map((p) => (
              <button key={p.id} className="btn" onClick={() => showAncestors(p.id)}>
                {nm(p)} ({p.by ?? "?"})
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const deadEndSet = new Set(layout.stats?.deadEndIds ?? []);
  const prevId = s.graphHist.length ? s.graphHist[s.graphHist.length - 1] : null;
  const prevPerson = prevId ? PI[prevId] : null;
  const showGensMenu = s.graphMode === "ancestors" || s.graphMode === "descendants" || s.graphMode === "hourglass";
  const showDirToggle = s.graphMode !== "ego";

  const switchFocus = (id: string) => {
    setOpenMenu(null);
    setGraphFocus(id, root.id);
  };

  const openPathWith = (id: string) => {
    setOpenMenu(null);
    update({ graphMode: "path", graphTarget: id });
  };

  return (
    <div className="graph-view" onClick={() => openMenu && setOpenMenu(null)}>
      <div className="graph-bar" onClick={(e) => e.stopPropagation()}>
        {/* Integrated focus history control: back arrow + history dropdown */}
        <div className="trail-wrap">
          <span className="seg">
            <button
              disabled={!s.graphHist.length}
              onClick={() => (setOpenMenu(null), graphBack())}
              title={prevPerson ? t("Back to {name}", { name: nm(prevPerson) }) : t("No previous focus person")}
            >
              <ArrowLeft size={14} />
            </button>
            <button
              disabled={!s.graphHist.length}
              className={openMenu === "trail" ? "on" : undefined}
              onClick={() => setOpenMenu((m) => (m === "trail" ? null : "trail"))}
              title={t("Focus history")}
            >
              {s.graphHist.length > 0 && <span>{s.graphHist.length}</span>}
              <ChevronDown size={13} />
            </button>
          </span>
          {openMenu === "trail" && s.graphHist.length > 0 && (
            <div className="trail-pop">
              {[...s.graphHist].reverse().map((pid, revIdx) => {
                const origIdx = s.graphHist.length - 1 - revIdx;
                const hp = PI[pid];
                if (!hp) return null;
                return (
                  <button
                    key={`${pid}-${origIdx}`}
                    onClick={() => {
                      setOpenMenu(null);
                      graphBack(origIdx);
                    }}
                  >
                    <span>{nm(hp)}</span>
                    <span className="unc">{life(hp)}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <span className="sep" />

        {/* Focus person (name without years) + icon-only switch button */}
        <span className="focus-name" onClick={() => openPerson(root.id)} style={{ cursor: "pointer" }} title={t("Show details")}>
          {nm(root)}
        </span>
        <button className="ib" onClick={() => update({ dialog: "pick-graph" })} title={t("Change focus …")}>
          <Users size={15} />
        </button>
        {!fromStart && start && PI[start.id] && (
          <button className="ib" onClick={() => switchFocus(start.id)} title={t("Return to home person")}>
            <Home size={15} />
          </button>
        )}

        <span className="sep" />

        {/* Direct 5-mode icon strip (active mode shows label; inactive modes are compact icons with tooltip) */}
        <span className="seg graph-modes">
          {(["ancestors", "descendants", "hourglass", "ego", "path"] as GraphMode[]).map((m) => {
            const active = s.graphMode === m;
            return (
              <button
                key={m}
                className={active ? "on" : undefined}
                onClick={() => update({ graphMode: m })}
                title={t(MODE_LABELS[m])}
              >
                <ModeIcon mode={m} />
                {active && <span>{t(MODE_LABELS[m])}</span>}
              </button>
            );
          })}
        </span>

        {/* Horizontal / Vertical layout toggle */}
        {showDirToggle && (
          <span className="seg" title={t("Layout orientation")}>
            <button
              className={s.graphDir === "h" ? "on" : undefined}
              onClick={() => update({ graphDir: "h" })}
              title={t("Horizontal layout")}
            >
              <DirIcon dir="h" />
            </button>
            <button
              className={s.graphDir === "v" ? "on" : undefined}
              onClick={() => update({ graphDir: "v" })}
              title={t("Vertical layout")}
            >
              <DirIcon dir="v" />
            </button>
          </span>
        )}

        {/* Generations menu */}
        {showGensMenu && (
          <div className="trail-wrap">
            <button
              className={`btn ${openMenu === "gens" ? "on" : ""}`}
              onClick={() => setOpenMenu((m) => (m === "gens" ? null : "gens"))}
              title={t("Number of generations")}
            >
              <Layers size={14} />{" "}
              {s.graphMode === "hourglass" ? `↑${s.depth} · ↓${s.graphDownDepth}` : t("{n} gen.", { n: s.depth })}{" "}
              <ChevronDown size={13} />
            </button>
            {openMenu === "gens" && (
              <div className="trail-pop graph-menu">
                <div className="gm-head">
                  {s.graphMode === "descendants" ? t("Descendant generations") : t("Ancestor generations")}
                </div>
                {(s.graphMode === "descendants" ? [2, 3, 4, 5] : [2, 3, 4, 5, 6, 7]).map((n) => (
                  <button
                    key={n}
                    onClick={() => {
                      update({ depth: n });
                      if (s.graphMode !== "hourglass") setOpenMenu(null);
                    }}
                  >
                    <span>{t("{n} generations", { n })}</span>
                    {s.depth === n && <Check size={14} />}
                  </button>
                ))}
                {s.graphMode === "hourglass" && (
                  <>
                    <div className="gm-hr" />
                    <div className="gm-head">{t("Descendant generations")}</div>
                    {[2, 3, 4].map((n) => (
                      <button
                        key={n}
                        onClick={() => {
                          update({ graphDownDepth: n });
                          setOpenMenu(null);
                        }}
                      >
                        <span>{t("{n} generations", { n })}</span>
                        {s.graphDownDepth === n && <Check size={14} />}
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* Compact display options button (Overlap, Kekule) */}
        <div className="trail-wrap">
          <button
            className={`ib ${openMenu === "opts" || s.graphOverlap || s.graphKekule ? "on" : ""}`}
            onClick={() => setOpenMenu((m) => (m === "opts" ? null : "opts"))}
            title={t("Display options")}
          >
            <SlidersHorizontal size={15} />
          </button>
          {openMenu === "opts" && (
            <div className="trail-pop graph-menu">
              <div className="gm-head">{t("Display options")}</div>
              <label className="gm-chk">
                <input type="checkbox" checked={s.graphOverlap} onChange={() => update({ graphOverlap: !s.graphOverlap })} />
                <span>{t("Overlap")}</span>
              </label>
              {(s.graphMode === "ancestors" || s.graphMode === "hourglass") && (
                <label className="gm-chk">
                  <input type="checkbox" checked={s.graphKekule} onChange={() => update({ graphKekule: !s.graphKekule })} />
                  <span>{t("Kekulé")}</span>
                </label>
              )}
            </div>
          )}
        </div>

        {layout.stats && layout.stats.possible != null && (
          <div className="stats">
            <span>
              {t("{filled} of {possible} filled", { filled: fmt(layout.stats.filled ?? 0), possible: fmt(layout.stats.possible) })} (
              {layout.stats.possible ? Math.round(((layout.stats.filled ?? 0) / layout.stats.possible) * 100) : 0} %)
            </span>
            {(layout.stats.implex ?? 0) > 0 && <span>· {t("{n} implex", { n: fmt(layout.stats.implex!) })}</span>}
            {(layout.stats.deadEnds ?? 0) > 0 && (
              <button className={`lnk ${markDead ? "on" : ""}`} onClick={() => setMarkDead((v) => !v)} title={t("Highlight people with unknown parents")}>
                · {t("{n} dead ends", { n: fmt(layout.stats.deadEnds!) })}
              </button>
            )}
          </div>
        )}
      </div>

      {s.graphMode === "path" && (
        <div className="graph-path-bar">
          <b>{t("Second person")}:</b>
          {targetPerson && (
            <span className="graph-target-chip">
              <span>{nm(targetPerson)}</span>
              <span className="unc">{life(targetPerson)}</span>
              <button className="ib" onClick={() => update({ graphTarget: null })} title={t("Clear second person")}>
                <X size={13} />
              </button>
            </span>
          )}
          <PersonSearch
            excludeId={root.id}
            placeholder={targetPerson ? t("Switch second person (name or year) …") : t("Search second person (name or year) …")}
            onPick={(p) => update({ graphTarget: p.id })}
          />

          {start && start.id !== root.id && PI[start.id] && targetPerson?.id !== start.id && (
            <button className="btn" onClick={() => update({ graphTarget: start.id })}>
              <Search size={13} /> {nm(PI[start.id])} ({t("Home person")})
            </button>
          )}
          {prevPerson && prevPerson.id !== root.id && targetPerson?.id !== prevPerson.id && (
            <button className="btn" onClick={() => update({ graphTarget: prevPerson.id })}>
              {nm(prevPerson)}
            </button>
          )}

          {targetPerson && (
            <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <span>
                <b>{relationLabel(d, root.id, targetPerson.id)}</b>
                {common.length > 0 && (
                  <span className="unc">
                    {" "}
                    · {common.length > 1 ? t("Common ancestors") : t("Common ancestor")}:{" "}
                    <b>{common.map((c) => nm(PI[c.id])).join(" & ")}</b> (
                    {common[0].roleA === common[0].roleB
                      ? t("{role} of both", { role: common[0].roleA })
                      : t("{roleA} of {a}, {roleB} of {b}", {
                          roleA: common[0].roleA,
                          a: root.given || nm(root),
                          roleB: common[0].roleB,
                          b: targetPerson.given || nm(targetPerson),
                        })}
                    )
                  </span>
                )}
                {allPathsMode && paths.length > 0 && (
                  <span className="unc">
                    {" "}
                    · {t("{n} steps", { n: paths[0].steps.length - 1 })}
                    {paths.length > 1 ? ` · ${t("{n} paths", { n: paths.length })}` : ""}
                  </span>
                )}
              </span>
              {bloodGraph && (
                <span className="seg mini">
                  <button className={!allPathsMode ? "on" : undefined} onClick={() => setAllPathsMode(false)}>
                    {t("Blood lineage")}
                  </button>
                  <button className={allPathsMode ? "on" : undefined} onClick={() => setAllPathsMode(true)}>
                    {t("All paths")}
                  </button>
                </span>
              )}
              <button className="btn" onClick={() => setCompareIds([root.id, targetPerson.id])}>
                <Columns2 size={14} /> {t("Compare both")}
              </button>
            </div>
          )}
        </div>
      )}

      <div
        ref={stageRef}
        className={`card graph-stage ${pan ? "panning" : ""}`}
        onWheel={(e) => {
          e.preventDefault();
          const rect = stageRef.current?.getBoundingClientRect();
          if (!rect) return;
          const mx = e.clientX - rect.left;
          const my = e.clientY - rect.top;
          const c = camRef.current;
          const factor = Math.exp(-e.deltaY * 0.0014);
          const nz = Math.min(2.2, Math.max(0.2, c.z * factor));
          const ratio = nz / c.z;
          scheduleCam({ x: mx - (mx - c.x) * ratio, y: my - (my - c.y) * ratio, z: nz });
        }}
        onMouseDown={(e) => {
          if (e.button !== 0 || (e.target as HTMLElement).closest(".graph-zoom")) return;
          e.preventDefault();
          setHover(null);
          setPan({ sx: e.clientX, sy: e.clientY, cx: camRef.current.x, cy: camRef.current.y });
        }}
        onMouseMove={(e) => {
          if (!pan) return;
          scheduleCam({ x: pan.cx + (e.clientX - pan.sx), y: pan.cy + (e.clientY - pan.sy), z: camRef.current.z });
        }}
        onMouseUp={() => setPan(null)}
        onMouseLeave={() => {
          setPan(null);
          setHover(null);
        }}
      >
        {s.graphMode === "path" && !targetPerson ? (
          <div className="empty" style={{ height: "100%" }}>
            <Search />
            <div>{t("Search for a second person above to trace how they are connected to {name}.", { name: nm(root) })}</div>
          </div>
        ) : s.graphMode === "path" && !layout.nodes.length ? (
          <div className="empty" style={{ height: "100%" }}>
            <Network />
            <div>{t("No connection found between {a} and {b} in this file.", { a: nm(root), b: nm(targetPerson!) })}</div>
          </div>
        ) : (
          <svg ref={svgRef} className="ped" width="100%" height="100%">
            <g transform={`translate(${cam.x} ${cam.y}) scale(${cam.z})`}>
              {layout.headers?.map((h) => (
                <text key={h.key} x={h.x} y={h.y} className="ghdr" textAnchor={h.align ?? "start"}>
                  {h.text}
                </text>
              ))}
              {layout.edges.map((e) => (
                <g key={e.key}>
                  <path d={edgePath(e)} className={e.accent ? "accent" : e.dashed ? "dashed" : undefined} />
                  {e.label && (
                    <text x={(e.x1 + e.x2) / 2} y={(e.y1 + e.y2) / 2 - 5} className="elbl">
                      {e.label}
                    </text>
                  )}
                </g>
              ))}
              {layout.nodes.map((n) => {
                const q = n.pid ? (PI[n.pid] ?? null) : null;
                if (!q) {
                  return (
                    <g key={n.key} className="box unk" transform={`translate(${n.x} ${n.y})`}>
                      <rect x={0} y={0} width={n.w} height={n.h} />
                      <text x={n.w / 2} y={n.h / 2 + 4} className="d" textAnchor="middle">
                        {t("unknown")}
                      </text>
                    </g>
                  );
                }
                const ov = s.graphOverlap && q.id !== root.id ? lifeOverlap(root, q, THIS_YEAR) : null;
                const isDead = markDead && deadEndSet.has(q.id);
                const cls = [
                  "box",
                  n.kind === "focus" ? "root" : n.kind === "target" ? "target" : n.kind === "common" ? "common" : "",
                  isDead ? "dead" : "",
                ]
                  .filter(Boolean)
                  .join(" ");
                const impColor = n.implex != null ? IMPLEX_COLORS[(n.implex - 1) % IMPLEX_COLORS.length] : null;
                const place = q.bp && PLACES[q.bp] ? PLACES[q.bp].name : "";
                const roleLine = n.role ?? "";
                const ovText = ov ? t("{n} yr overlap", { n: ov.years }) : "";
                const prefix = s.graphKekule && n.kekule != null ? `${n.kekule}. ` : "";
                const stripe = stripeColor(n, q.sex, isDead);

                return (
                  <g
                    key={n.key}
                    className={cls}
                    transform={`translate(${n.x} ${n.y})`}
                    onMouseEnter={(e) => {
                      if (pan) return;
                      const rect = stageRef.current?.getBoundingClientRect();
                      if (!rect) return;
                      setHover({ n, q, x: e.clientX - rect.left, y: e.clientY - rect.top });
                    }}
                    onMouseMove={(e) => {
                      if (pan) return;
                      const rect = stageRef.current?.getBoundingClientRect();
                      if (!rect) return;
                      setHover({ n, q, x: e.clientX - rect.left, y: e.clientY - rect.top });
                    }}
                    onMouseLeave={() => setHover((h) => (h?.n.key === n.key ? null : h))}
                    onClick={(e) => {
                      e.stopPropagation();
                      openPerson(q.id);
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      switchFocus(q.id);
                    }}
                    onContextMenu={(e) => {
                      e.stopPropagation();
                      contextMenu(e, [
                        { head: nm(q) },
                        { label: t("Set as focus person"), run: () => switchFocus(q.id) },
                        ...(q.id !== root.id
                          ? [
                              { label: t("Compare with focus person"), run: () => setCompareIds([root.id, q.id]) },
                              { label: t("Show connection to focus person"), run: () => openPathWith(q.id) },
                            ]
                          : []),
                        { hr: true },
                        { label: t("Show in tree"), run: () => (openPerson(q.id), go("tree")) },
                      ]);
                    }}
                  >
                    <rect x={0} y={0} width={n.w} height={n.h} />
                    {/* Calm 3 px left accent stripe instead of heavy coloured borders */}
                    <rect x={1} y={4} width={3.5} height={Math.max(8, n.h - 8)} rx={2} fill={stripe} className="stripe" />
                    {impColor && <circle cx={n.w - 9} cy={9} r={4} fill={impColor} />}

                    {n.orient === "v" ? (
                      // Vertical card: given name stacked cleanly above bold surname
                      n.density === "minimal" ? (
                        <>
                          <text x={11} y={15} className="gv">
                            {prefix}
                            {shortGiven(q.given || "–", 14)}
                          </text>
                          <text x={11} y={30} className="nm">
                            {(q.sur || nm(q)).slice(0, 14)}
                          </text>
                        </>
                      ) : n.density === "compact" ? (
                        <>
                          <text x={11} y={16} className="gv">
                            {prefix}
                            {shortGiven(q.given || "–", 16)}
                          </text>
                          <text x={11} y={31} className="nm">
                            {(q.sur || nm(q)).slice(0, 16)}
                          </text>
                          <text x={11} y={45} className="d">
                            {life(q).slice(0, 17)}
                          </text>
                        </>
                      ) : (
                        <>
                          <text x={11} y={17} className="gv">
                            {prefix}
                            {shortGiven(q.given || "–", 18)}
                          </text>
                          <text x={11} y={33} className="nm">
                            {(q.sur || nm(q)).slice(0, 18)}
                          </text>
                          <text x={11} y={47} className="d">
                            {life(q).slice(0, 20)}
                          </text>
                          <text x={11} y={60} className="role">
                            {roleLine.slice(0, 19)}
                          </text>
                        </>
                      )
                    ) : n.density === "minimal" ? (
                      // Horizontal minimal: single crisp name line
                      <text x={11} y={18} className="nm">
                        {prefix}
                        {shortFullName(q, prefix ? 19 : 22)}
                      </text>
                    ) : n.density === "compact" ? (
                      // Horizontal compact: name + years
                      <>
                        <text x={11} y={18} className="nm">
                          {prefix}
                          {shortFullName(q, prefix ? 21 : 25)}
                        </text>
                        <text x={11} y={35} className="d">
                          {life(q)}
                          {ovText ? ` · ${ovText}` : ""}
                        </text>
                      </>
                    ) : (
                      // Horizontal full: name + years/place + role (+ optional overlap)
                      <>
                        <text x={11} y={19} className="nm">
                          {prefix}
                          {shortFullName(q, prefix ? 22 : 26)}
                        </text>
                        <text x={11} y={35} className="d">
                          {`${life(q)}${place ? ` · ${place}` : ""}`.slice(0, 29)}
                        </text>
                        <text x={11} y={52} className="role">
                          {roleLine.slice(0, ovText ? 18 : 28)}
                          {ovText && (
                            <tspan className="ov" dx={6}>
                              · {ovText}
                            </tspan>
                          )}
                        </text>
                      </>
                    )}
                  </g>
                );
              })}
            </g>
          </svg>
        )}

        {hover && !pan && (() => {
          const { n, q } = hover;
          const rect = stageRef.current?.getBoundingClientRect();
          const tipW = 280;
          const tipH = 185;
          const left = rect && hover.x + 16 + tipW > rect.width ? Math.max(8, hover.x - tipW - 14) : hover.x + 16;
          const top = rect && hover.y + 16 + tipH > rect.height ? Math.max(8, hover.y - tipH - 12) : hover.y + 16;
          const ov = q.id !== root.id ? lifeOverlap(root, q, THIS_YEAR) : null;
          const stripe = stripeColor(n, q.sex, markDead && deadEndSet.has(q.id));
          return (
            <div className="tfloat graph-tip" style={{ left, top }}>
              <PersonTooltipCard
                person={q}
                prefix={s.graphKekule && n.kekule != null ? `${n.kekule}. ` : ""}
                role={n.role}
                stripe={stripe}
                note={ov ? t("Lived {n} years at the same time as {name} ({from}–{to})", { n: ov.years, name: nm(root), from: ov.from, to: ov.to }) : undefined}
                hint={t("Click: details · double click: set as focus · right click: more")}
              />
            </div>
          );
        })()}

        <div className="tfloat graph-zoom">
          <button className="ib" onClick={() => setCam((c) => ({ ...c, z: Math.max(0.2, c.z / 1.2) }))} title={t("Zoom out")}>
            <Minus size={14} />
          </button>
          <span className="zoom">{Math.round(cam.z * 100)} %</span>
          <button className="ib" onClick={() => setCam((c) => ({ ...c, z: Math.min(2.2, c.z * 1.2) }))} title={t("Zoom in")}>
            <Plus size={14} />
          </button>
          <i />
          <button className="ib" onClick={() => fitView()} title={t("Fit to view")}>
            <LocateFixed size={14} />
          </button>
          <button className="ib" onClick={exportSvg} title={t("Export SVG")}>
            <Download size={14} />
          </button>
        </div>
      </div>

      <div className="foot">
        {t("Click: details · double click: set as new focus person · right click: compare or trace connection · drag to pan, wheel to zoom.")}
      </div>

      {compareIds && <CompareDialog kind="person" leftId={compareIds[0]} rightId={compareIds[1]} onClose={() => setCompareIds(null)} />}
    </div>
  );
}
