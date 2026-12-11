// A graph only as the answer to one question (P1): the ancestors of one person, to a chosen depth.
// Parents the file does not name are dashed boxes, not empty space (P6). While nobody is chosen it
// starts from the project's start person, and says so.

import { Network } from "lucide-react";
import { data } from "../../data";
import { life, nm, person, selected, showAncestors, startPerson } from "../../demo/select";
import { t } from "../../i18n";
import { update, useApp } from "../../store";

export function GraphTools() {
  const s = useApp();
  const modes: [string, string][] = [
    [t("Descendants"), "E6"],
    [t("Path between two people"), "E6"],
    [t("Network of the selection"), "E6"],
  ];
  return (
    <>
      <span className="seg">
        <button className="on">{t("Ancestors")}</button>
        {modes.map(([label, stage]) => (
          <button key={label} data-plan={`${label} (${stage})`}>
            {label} <span className="pb">{stage}</span>
          </button>
        ))}
      </span>
      <select className="field" value={s.depth} onChange={(e) => update({ depth: Number(e.target.value) })}>
        {[3, 4, 5].map((d) => (
          <option key={d} value={d}>
            {t("{n} generations", { n: d })}
          </option>
        ))}
      </select>
    </>
  );
}

interface Node {
  pid: string | null;
  g: number;
  i: number;
  x: number;
  y: number;
}

export function Graph() {
  const s = useApp();
  const { PI, FI, PLACES } = data();
  const start = startPerson();
  // A chosen person a later import no longer has: back to the start
  const root = (s.focus ? PI[s.focus] : null) ?? (start ? PI[start.id] : null);
  const fromStart = root != null && root.id === start?.id;
  if (!root) {
    const suggestions = selected().people.filter((x) => x.famc && (x.by ?? 0) > 1900).slice(0, 8);
    return (
      <div className="card">
        <div className="empty">
          <Network />
          <div>{t("The graph is drawn for one question only: choose a person (Ctrl+K, the people list, or Details → “Ancestors”).")}</div>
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
  const [G, BW, BH, GX, RH] = [s.depth, 190, 46, 220, 54];
  const H = 2 ** (G - 1) * RH;
  const nodes: Node[] = [];
  const place = (pid: string | null, g: number, i: number) => {
    nodes.push({ pid, g, i, x: g * GX, y: ((i + 0.5) * H) / 2 ** g });
    if (g < G - 1) {
      const f = pid && PI[pid]?.famc ? FI[PI[pid].famc!] : null;
      place(f ? f.h : null, g + 1, i * 2);
      place(f ? f.w : null, g + 1, i * 2 + 1);
    }
  };
  place(root.id, 0, 0);
  return (
    <>
      <div className="foot" style={{ marginTop: 0, marginBottom: 8 }}>
        {t("Ancestors of {name}", { name: nm(root) })}
        {fromStart && ` · ${start!.chosen ? t("start of the project") : t("start of the project: the centre of the tree, not chosen")}`}
        {" · "}
        <span className="lnk" onClick={() => update({ dialog: "pick-graph" })}>
          {t("Another person …")}
        </span>
      </div>
      <div className="card" style={{ overflow: "auto", padding: 14 }}>
        <svg className="ped" width={G * GX} height={H + 10} viewBox={`0 0 ${G * GX} ${H + 10}`}>
          {nodes.filter((n) => n.g > 0).map((n) => {
            const parent = nodes.find((m) => m.g === n.g - 1 && m.i === Math.floor(n.i / 2))!;
            return <path key={`${n.g}-${n.i}`} d={`M${parent.x + BW} ${parent.y} H${parent.x + BW + 15} V${n.y} H${n.x}`} />;
          })}
          {nodes.map((n) => {
            const q = n.pid ? (PI[n.pid] ?? null) : null;
            const y = n.y - BH / 2;
            if (!q)
              return (
                <g key={`${n.g}-${n.i}`} className="box unk" data-plan={t("Unknown parents: a research task could start here (idea)")}>
                  <rect x={n.x} y={y} width={BW} height={BH} />
                  <text x={n.x + 10} y={y + 27} className="d">
                    {t("unknown")}
                  </text>
                </g>
              );
            return (
              <g key={`${n.g}-${n.i}`} className={`box ${q.sex === "M" ? "m" : q.sex === "F" ? "f" : ""} ${n.g === 0 ? "root" : ""}`} {...person(q.id)} onDoubleClick={() => update({ focus: q.id })}>
                <title>{t("Click: details · double click: into the centre")}</title>
                <rect x={n.x} y={y} width={BW} height={BH} />
                <text x={n.x + 10} y={y + 19}>
                  {nm(q).slice(0, 24)}
                </text>
                <text x={n.x + 10} y={y + 36} className="d">
                  {life(q)}
                  {q.bp && PLACES[q.bp] ? ` · ${PLACES[q.bp].name}` : ""}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="foot">{t("Click: details · double click: the person into the centre · dashed: the file names no parents. Ancestry trees often end at people who married in.")}</div>
    </>
  );
}
