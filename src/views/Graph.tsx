// Graph: person-centred analysis from the perspective of a chosen focus person (docs/graph.md).
// Supports ancestors (with dead ends & implex), descendants, hourglass, ego network, and path
// finding to a second person — with its own focus history, relationship labels on every card,
// life overlap, smooth zoom/pan, SVG export, and direct CompareDialog access.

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
import { data, THIS_YEAR } from "../data";
import {
  buildAncestors,
  buildBloodConnectionGraph,
  buildDescendants,
  buildEgo,
  buildHourglass,
  buildPathGraph,
  CARD_H,
  CARD_W,
  commonAncestorInfo,
  findPaths,
  lifeOverlap,
  relationLabel,
  type GEdge,
  type GraphLayout,
  type GraphMode,
} from "../graph/model";
import { fmt, t } from "../i18n";
import { contextMenu, life, nm, openPerson, selected, showAncestors, startPerson } from "../select";
import { graphBack, setGraphFocus, update, useApp } from "../store";
import { go } from "../actions";

const IMPLEX_COLORS = ["var(--sx-series-3)", "var(--sx-series-4)", "var(--sx-series-5)", "var(--sx-series-6)", "var(--sx-warn)"];

const MODE_LABELS: Record<GraphMode, string> = {
  ancestors: "Ancestors",
  descendants: "Descendants",
  hourglass: "Hourglass",
  ego: "Immediate family",
  path: "Connection",
};

/** Keep the DeckHead calm: all Graph controls live in the bar directly above the canvas. */
export function GraphTools() {
  return null;
}

function edgePath(e: GEdge): string {
  // Explicit orientation: horizontal layouts always branch cleanly in the middle between columns,
  // even when vertical distance between generations exceeds column gap.
  if (e.dir === "v") {
    const my = e.y1 + (e.y2 - e.y1) / 2;
    return `M${e.x1} ${e.y1} V${my} H${e.x2} V${e.y2}`;
  }
  const mx = e.x1 + (e.x2 - e.x1) / 2;
  return `M${e.x1} ${e.y1} H${mx} V${e.y2} H${e.x2}`;
}

export function Graph() {
  const s = useApp();
  const d = data();
  const { PI, PLACES } = d;
  const start = startPerson();
  const root = (s.focus ? PI[s.focus] : null) ?? (start ? PI[start.id] : null);
  const fromStart = root != null && root.id === start?.id;

  const [openMenu, setOpenMenu] = useState<"trail" | "display" | "gens" | null>(null);
  const [markDead, setMarkDead] = useState(false);
  const [allPathsMode, setAllPathsMode] = useState(false);
  const [compareIds, setCompareIds] = useState<[string, string] | null>(null);

  // Smooth zoom & pan state (wheel events batched via requestAnimationFrame)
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
    return buildBloodConnectionGraph(d, root.id, targetPerson.id, 10);
  }, [d, root, s.graphMode, targetPerson]);

  const paths = useMemo(() => {
    if (!root || s.graphMode !== "path" || !targetPerson) return [];
    if (!allPathsMode && bloodGraph) return [];
    return findPaths(d, root.id, targetPerson.id, 4, 16);
  }, [d, root, s.graphMode, targetPerson, allPathsMode, bloodGraph]);

  // Progressive generation scaling only varies between 0.65 and 1.00; outside that range the
  // layout stays constant and zoom runs purely on the SVG transform at 60 FPS.
  const zoomKey = cam.z >= 1 ? 1 : cam.z <= 0.65 ? 0.65 : Math.round(cam.z * 40) / 40;
  const layout: GraphLayout = useMemo(() => {
    if (!root) return { nodes: [], edges: [], width: 400, height: 200 };
    if (s.graphMode === "ancestors") return buildAncestors(d, root.id, s.depth, zoomKey);
    if (s.graphMode === "descendants") return buildDescendants(d, root.id, s.depth, zoomKey);
    if (s.graphMode === "hourglass") return buildHourglass(d, root.id, s.depth, s.graphDownDepth, zoomKey);
    if (s.graphMode === "ego") return buildEgo(d, root.id);
    if (!targetPerson) return { nodes: [], edges: [], width: 400, height: 200 };
    if (!allPathsMode && bloodGraph) return bloodGraph;
    return buildPathGraph(d, root.id, targetPerson.id, paths);
  }, [d, root, s.graphMode, s.depth, s.graphDownDepth, targetPerson, allPathsMode, bloodGraph, paths, zoomKey]);

  const fitView = () => {
    const el = stageRef.current;
    if (!el || !layout.width || !layout.height) return;
    const pad = 24;
    const cw = Math.max(200, el.clientWidth - pad * 2);
    const ch = Math.max(200, el.clientHeight - pad * 2);
    const z = Math.min(1.0, Math.max(0.22, Math.min(cw / layout.width, ch / layout.height)));
    const x = (el.clientWidth - layout.width * z) / 2;
    const y = (el.clientHeight - layout.height * z) / 2;
    setCam({ x, y, z });
  };

  useEffect(() => {
    fitView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [root?.id, s.graphMode, s.depth, s.graphDownDepth, targetPerson?.id, allPathsMode]);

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

        {/* Display options menu: mode + Overlap + Kekule */}
        <div className="trail-wrap">
          <button
            className={`btn ${openMenu === "display" ? "on" : ""}`}
            onClick={() => setOpenMenu((m) => (m === "display" ? null : "display"))}
            title={t("Display options")}
          >
            <SlidersHorizontal size={14} /> {t(MODE_LABELS[s.graphMode])} <ChevronDown size={13} />
          </button>
          {openMenu === "display" && (
            <div className="trail-pop graph-menu">
              <div className="gm-head">{t("View")}</div>
              {(["ancestors", "descendants", "hourglass", "ego", "path"] as GraphMode[]).map((m) => (
                <button
                  key={m}
                  onClick={() => {
                    update({ graphMode: m });
                    setOpenMenu(null);
                  }}
                >
                  <span>{t(MODE_LABELS[m])}</span>
                  {s.graphMode === m && <Check size={14} />}
                </button>
              ))}
              <div className="gm-hr" />
              <div className="gm-head">{t("Options")}</div>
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

        {/* Generations menu */}
        {showGensMenu && (
          <div className="trail-wrap">
            <button
              className={`btn ${openMenu === "gens" ? "on" : ""}`}
              onClick={() => setOpenMenu((m) => (m === "gens" ? null : "gens"))}
              title={t("Number of generations")}
            >
              <Layers size={14} />{" "}
              {s.graphMode === "hourglass" ? `↑${s.depth} · ↓${s.graphDownDepth}` : t("{n} generations", { n: s.depth })}{" "}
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
          setPan({ sx: e.clientX, sy: e.clientY, cx: camRef.current.x, cy: camRef.current.y });
        }}
        onMouseMove={(e) => {
          if (!pan) return;
          scheduleCam({ x: pan.cx + (e.clientX - pan.sx), y: pan.cy + (e.clientY - pan.sy), z: camRef.current.z });
        }}
        onMouseUp={() => setPan(null)}
        onMouseLeave={() => setPan(null)}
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
                const sc = n.scale ?? 1;
                const q = n.pid ? (PI[n.pid] ?? null) : null;
                if (!q) {
                  return (
                    <g key={n.key} className="box unk" transform={`translate(${n.x} ${n.y}) scale(${sc})`}>
                      <rect x={0} y={0} width={CARD_W} height={CARD_H} />
                      <text x={10} y={34} className="d">
                        {t("unknown")}
                      </text>
                    </g>
                  );
                }
                const ov = s.graphOverlap && q.id !== root.id ? lifeOverlap(root, q, THIS_YEAR) : null;
                const isDead = markDead && deadEndSet.has(q.id);
                const cls = [
                  "box",
                  q.sex === "M" ? "m" : q.sex === "F" ? "f" : "",
                  n.kind === "focus" ? "root" : n.kind === "target" ? "target" : n.kind === "common" ? "common" : "",
                  isDead ? "dead" : "",
                ]
                  .filter(Boolean)
                  .join(" ");
                const impColor = n.implex != null ? IMPLEX_COLORS[(n.implex - 1) % IMPLEX_COLORS.length] : null;
                const place = q.bp && PLACES[q.bp] ? PLACES[q.bp].name : "";
                const sub = `${life(q)}${place ? ` · ${place}` : ""}`;
                const roleLine = n.role ?? "";
                const ovText = ov ? t("{n} yr overlap", { n: ov.years }) : "";

                return (
                  <g
                    key={n.key}
                    className={cls}
                    transform={`translate(${n.x} ${n.y}) scale(${sc})`}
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
                    <title>{`${nm(q)}${roleLine ? ` · ${roleLine}` : ""}${ov ? `\n${t("Lived {n} years at the same time as {name} ({from}–{to})", { n: ov.years, name: nm(root), from: ov.from, to: ov.to })}` : ""}\n${t("Click: details · double click: set as focus · right click: more")}`}</title>
                    <rect x={0} y={0} width={CARD_W} height={CARD_H} />
                    {impColor && <circle cx={CARD_W - 10} cy={11} r={4.5} fill={impColor} />}
                    <text x={10} y={19} className="nm">
                      {s.graphKekule && n.kekule != null ? `${n.kekule}. ` : ""}
                      {nm(q).slice(0, s.graphKekule && n.kekule != null ? 21 : 25)}
                    </text>
                    <text x={10} y={35} className="d">
                      {sub.slice(0, 29)}
                    </text>
                    <text x={10} y={52} className="role">
                      {roleLine.slice(0, ovText ? 18 : 28)}
                      {ovText && (
                        <tspan className="ov" dx={6}>
                          · {ovText}
                        </tspan>
                      )}
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>
        )}

        <div className="tfloat graph-zoom">
          <button className="ib" onClick={() => setCam((c) => ({ ...c, z: Math.max(0.2, c.z / 1.2) }))} title={t("Zoom out")}>
            <Minus size={14} />
          </button>
          <span className="zoom">{Math.round(cam.z * 100)} %</span>
          <button className="ib" onClick={() => setCam((c) => ({ ...c, z: Math.min(2.2, c.z * 1.2) }))} title={t("Zoom in")}>
            <Plus size={14} />
          </button>
          <i />
          <button className="ib" onClick={fitView} title={t("Fit to view")}>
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
