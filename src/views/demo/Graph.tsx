// Graph: person-centred analysis from the perspective of a chosen focus person (docs/graph.md).
// Supports ancestors (with dead ends & implex), descendants, hourglass, ego network, and path
// finding to a second person — with its own focus history, relationship labels on every card,
// life overlap, zoom/pan, SVG export, and direct CompareDialog access.

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ChevronDown, Columns2, Download, History, LocateFixed, Minus, Network, Plus, Search, Users } from "lucide-react";
import { CompareDialog } from "../../components/CompareDialog";
import { data, THIS_YEAR } from "../../data";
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
  type GraphLayout,
  type GraphMode,
} from "../../graph/model";
import { fmt, t } from "../../i18n";
import { contextMenu, life, nm, openPerson, selected, showAncestors, startPerson } from "../../select";
import { graphBack, setGraphFocus, update, useApp } from "../../store";
import { go } from "../../actions";

const IMPLEX_COLORS = ["var(--sx-series-3)", "var(--sx-series-4)", "var(--sx-series-5)", "var(--sx-series-6)", "var(--sx-warn)"];

export function GraphTools() {
  const s = useApp();
  const modes: [GraphMode, string][] = [
    ["ancestors", t("Ancestors")],
    ["descendants", t("Descendants")],
    ["hourglass", t("Hourglass")],
    ["ego", t("Immediate family")],
    ["path", t("Connection")],
  ];
  return (
    <>
      <span className="seg">
        {modes.map(([m, label]) => (
          <button key={m} className={s.graphMode === m ? "on" : undefined} onClick={() => update({ graphMode: m })}>
            {label}
          </button>
        ))}
      </span>
      {(s.graphMode === "ancestors" || s.graphMode === "hourglass") && (
        <select
          className="field"
          value={s.depth}
          onChange={(e) => update({ depth: Number(e.target.value) })}
          title={t("Ancestor generations")}
        >
          {[2, 3, 4, 5, 6, 7].map((d) => (
            <option key={d} value={d}>
              {s.graphMode === "hourglass" ? t("↑ {n} gen.", { n: d }) : t("{n} generations", { n: d })}
            </option>
          ))}
        </select>
      )}
      {s.graphMode === "descendants" && (
        <select
          className="field"
          value={s.depth}
          onChange={(e) => update({ depth: Number(e.target.value) })}
          title={t("Descendant generations")}
        >
          {[2, 3, 4, 5].map((d) => (
            <option key={d} value={d}>
              {t("{n} generations", { n: d })}
            </option>
          ))}
        </select>
      )}
      {s.graphMode === "hourglass" && (
        <select
          className="field"
          value={s.graphDownDepth}
          onChange={(e) => update({ graphDownDepth: Number(e.target.value) })}
          title={t("Descendant generations")}
        >
          {[2, 3, 4].map((d) => (
            <option key={d} value={d}>
              {t("↓ {n} gen.", { n: d })}
            </option>
          ))}
        </select>
      )}
      <button
        className={`btn ${s.graphOverlap ? "on" : ""}`}
        onClick={() => update({ graphOverlap: !s.graphOverlap })}
        title={t("Show how many years each person lived at the same time as the focus person")}
      >
        {t("Overlap")}
      </button>
      {(s.graphMode === "ancestors" || s.graphMode === "hourglass") && (
        <button
          className={`btn ${s.graphKekule ? "on" : ""}`}
          onClick={() => update({ graphKekule: !s.graphKekule })}
          title={t("Show Kekule ancestor numbers")}
        >
          {t("Kekulé")}
        </button>
      )}
    </>
  );
}

function edgePath(e: GEdge): string {
  // Smooth orthogonal elbow for horizontal layouts, straight/stepped for vertical ego edges
  const dx = e.x2 - e.x1;
  const dy = e.y2 - e.y1;
  if (Math.abs(dx) >= Math.abs(dy)) {
    const mx = e.x1 + dx / 2;
    return `M${e.x1} ${e.y1} H${mx} V${e.y2} H${e.x2}`;
  }
  const my = e.y1 + dy / 2;
  return `M${e.x1} ${e.y1} V${my} H${e.x2} V${e.y2}`;
}

export function Graph() {
  const s = useApp();
  const d = data();
  const { P, PI, PLACES } = d;
  const start = startPerson();
  const root = (s.focus ? PI[s.focus] : null) ?? (start ? PI[start.id] : null);
  const fromStart = root != null && root.id === start?.id;

  const [trailOpen, setTrailOpen] = useState(false);
  const [markDead, setMarkDead] = useState(false);
  const [targetQ, setTargetQ] = useState("");
  const [targetOpen, setTargetOpen] = useState(false);
  const [allPathsMode, setAllPathsMode] = useState(false);
  const [compareIds, setCompareIds] = useState<[string, string] | null>(null);

  // Zoom & pan state
  const stageRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [cam, setCam] = useState({ x: 16, y: 16, z: 1 });
  const [pan, setPan] = useState<{ sx: number; sy: number; cx: number; cy: number } | null>(null);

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
    // Compute general paths (including marriage links) when requested or when no blood lineage exists
    if (!allPathsMode && bloodGraph) return [];
    return findPaths(d, root.id, targetPerson.id, 4, 16);
  }, [d, root, s.graphMode, targetPerson, allPathsMode, bloodGraph]);

  const layout: GraphLayout = useMemo(() => {
    if (!root) return { nodes: [], edges: [], width: 400, height: 200 };
    if (s.graphMode === "ancestors") return buildAncestors(d, root.id, s.depth);
    if (s.graphMode === "descendants") return buildDescendants(d, root.id, s.depth);
    if (s.graphMode === "hourglass") return buildHourglass(d, root.id, s.depth, s.graphDownDepth);
    if (s.graphMode === "ego") return buildEgo(d, root.id);
    if (!targetPerson) return { nodes: [], edges: [], width: 400, height: 200 };
    if (!allPathsMode && bloodGraph) return bloodGraph;
    return buildPathGraph(d, root.id, targetPerson.id, paths);
  }, [d, root, s.graphMode, s.depth, s.graphDownDepth, targetPerson, allPathsMode, bloodGraph, paths]);

  const fitView = () => {
    const el = stageRef.current;
    if (!el || !layout.width || !layout.height) return;
    const pad = 24;
    const cw = Math.max(200, el.clientWidth - pad * 2);
    const ch = Math.max(200, el.clientHeight - pad * 2);
    const z = Math.min(1.05, Math.max(0.22, Math.min(cw / layout.width, ch / layout.height)));
    const x = (el.clientWidth - layout.width * z) / 2;
    const y = (el.clientHeight - layout.height * z) / 2;
    setCam({ x, y, z });
  };

  useEffect(() => {
    fitView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [root?.id, s.graphMode, s.depth, s.graphDownDepth, targetPerson?.id, layout.width, layout.height]);

  const targetMatches = useMemo(() => {
    const q = targetQ.trim().toLowerCase();
    if (!q) return [];
    return P.filter((p) => p.id !== root?.id && (`${p.given} ${p.sur}`.toLowerCase().includes(q) || String(p.by ?? "").includes(q))).slice(0, 12);
  }, [P, root?.id, targetQ]);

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

  const switchFocus = (id: string) => {
    setTrailOpen(false);
    setGraphFocus(id, root.id);
  };

  const openPathWith = (id: string) => {
    update({ graphMode: "path", graphTarget: id });
  };

  return (
    <>
      <div className="graph-bar">
        <button
          className="btn"
          disabled={!s.graphHist.length}
          onClick={() => graphBack()}
          title={prevPerson ? t("Back to {name}", { name: nm(prevPerson) }) : t("No previous focus person")}
        >
          <ArrowLeft size={14} /> {t("Previous focus")}
        </button>

        {s.graphHist.length > 0 && (
          <div className="trail-wrap">
            <button className="btn" onClick={() => setTrailOpen((v) => !v)} title={t("Focus history")}>
              <History size={14} /> {s.graphHist.length} <ChevronDown size={13} />
            </button>
            {trailOpen && (
              <div className="trail-pop" onMouseLeave={() => setTrailOpen(false)}>
                {[...s.graphHist].reverse().map((pid, revIdx) => {
                  const origIdx = s.graphHist.length - 1 - revIdx;
                  const hp = PI[pid];
                  if (!hp) return null;
                  return (
                    <button
                      key={`${pid}-${origIdx}`}
                      onClick={() => {
                        setTrailOpen(false);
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
        )}

        <span className="sep" />

        <span className="focus-name" onClick={() => openPerson(root.id)} style={{ cursor: "pointer" }} title={t("Show details")}>
          {nm(root)}
        </span>
        <span className="unc">{life(root)}</span>

        <button className="btn" onClick={() => update({ dialog: "pick-graph" })}>
          <Users size={14} /> {t("Change focus …")}
        </button>

        {!fromStart && start && PI[start.id] && (
          <button className="btn" onClick={() => switchFocus(start.id)} title={t("Return to home person")}>
            {t("Home person")}
          </button>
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
          <div className="graph-path-search">
            <input
              type="text"
              value={targetQ}
              onFocus={() => setTargetOpen(true)}
              onChange={(e) => {
                setTargetQ(e.target.value);
                setTargetOpen(true);
              }}
              placeholder={targetPerson ? nm(targetPerson) : t("Search second person …")}
            />
            {targetOpen && targetMatches.length > 0 && (
              <div className="graph-path-drop">
                {targetMatches.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      update({ graphTarget: p.id });
                      setTargetQ("");
                      setTargetOpen(false);
                    }}
                  >
                    <span>{nm(p)}</span>
                    <span className="unc">{life(p)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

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
                    <b>
                      {common.map((c) => nm(PI[c.id])).join(" & ")}
                    </b>{" "}
                    (
                    {common[0].roleA === common[0].roleB
                      ? t("{role} of both", { role: common[0].roleA })
                      : t("{roleA} of {a}, {roleB} of {b}", { roleA: common[0].roleA, a: root.given || nm(root), roleB: common[0].roleB, b: targetPerson.given || nm(targetPerson) })}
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
          const factor = e.deltaY < 0 ? 1.12 : 0.89;
          setCam((c) => {
            const nz = Math.min(2.2, Math.max(0.2, c.z * factor));
            const ratio = nz / c.z;
            return { x: mx - (mx - c.x) * ratio, y: my - (my - c.y) * ratio, z: nz };
          });
        }}
        onMouseDown={(e) => {
          if (e.button !== 0 || (e.target as HTMLElement).closest(".graph-zoom")) return;
          setPan({ sx: e.clientX, sy: e.clientY, cx: cam.x, cy: cam.y });
        }}
        onMouseMove={(e) => {
          if (!pan) return;
          setCam((c) => ({ ...c, x: pan.cx + (e.clientX - pan.sx), y: pan.cy + (e.clientY - pan.sy) }));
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
                const q = n.pid ? (PI[n.pid] ?? null) : null;
                if (!q) {
                  return (
                    <g key={n.key} className="box unk">
                      <rect x={n.x} y={n.y} width={n.w} height={n.h} />
                      <text x={n.x + 10} y={n.y + 34} className="d">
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
                    <title>{`${nm(q)}${roleLine ? ` · ${roleLine}` : ""}\n${t("Click: details · double click: set as focus · right click: more")}`}</title>
                    <rect x={n.x} y={n.y} width={n.w} height={n.h} />
                    {impColor && <circle cx={n.x + n.w - 10} cy={n.y + 11} r={4.5} fill={impColor} />}
                    <text x={n.x + 10} y={n.y + 19} className="nm">
                      {s.graphKekule && n.kekule != null ? `${n.kekule}. ` : ""}
                      {nm(q).slice(0, s.graphKekule && n.kekule != null ? 21 : 25)}
                    </text>
                    <text x={n.x + 10} y={n.y + 35} className="d">
                      {sub.slice(0, 29)}
                    </text>
                    <text x={n.x + 10} y={n.y + 52} className="role">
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
    </>
  );
}
