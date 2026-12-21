// The ancestor fan: the home person in the middle, a ring for every generation, a field for every
// ancestor. Filled: the file knows the person. A dashed field is a gap next to a known person, and
// leads to the graph at that place. Uses the unified themed PersonTooltip card on hover.

import { useRef, useState } from "react";
import { Flag, Pencil } from "lucide-react";
import { FloatingTip, PersonTooltipCard } from "../../components/PersonTooltip";
import { data, THIS_YEAR } from "../../data";
import { lifeOverlap, relationLabel } from "../../graph/model";
import { nm } from "../../select";
import { t, T } from "../../i18n";
import { update } from "../../store";
import type { KinPic } from "../modules/kin";
import { leap } from "../Say";

const R0 = 10;
const RING = 12.8;

function field(g: number, i: number): string {
  const [r0, r1] = [R0 + (g - 1) * RING, R0 + g * RING];
  const n = 2 ** g;
  // The father's side lies left: from the left over the top to the right
  const [a0, a1] = [Math.PI - (i / n) * Math.PI, Math.PI - ((i + 1) / n) * Math.PI];
  const at = (r: number, a: number) => `${(r * Math.cos(a)).toFixed(2)} ${(-r * Math.sin(a)).toFixed(2)}`;
  return `M${at(r1, a0)} A${r1} ${r1} 0 0 1 ${at(r1, a1)} L${at(r0, a1)} A${r0} ${r0} 0 0 0 ${at(r0, a0)} Z`;
}

type FanHover =
  | { kind: "person"; id: string; x: number; y: number }
  | { kind: "gap"; childId: string; isMother: boolean; x: number; y: number };

export function KinFigure({ pic, large }: { pic: KinPic; large: boolean }) {
  const d = data();
  const { PI } = d;
  const root = pic.root ? PI[pic.root] : undefined;
  const [hover, setHover] = useState<FanHover | null>(null);
  const fanRef = useRef<HTMLDivElement>(null);
  if (!root) return <div className="unc">{t("No home person.")}</div>;
  const R = R0 + pic.gens.length * RING;
  const sex = (id: string) => (PI[id].sex === "M" ? "m" : PI[id].sex === "F" ? "f" : "");
  const pick = () => update({ dialog: "pick-start" });
  return (
    <div className={`fig kin ${large ? "large" : ""}`}>
      {large && (
        <span className="fannote">
          <T
            text="Follows the {who}, not the filter"
            who={
              <button className="lnk" onClick={pick} title={t("Choose another home person")}>
                {t("home person")}
              </button>
            }
          />
        </span>
      )}
      <div ref={fanRef} className="fan" onMouseLeave={() => setHover(null)}>
        <svg viewBox={`${-R - 1} ${-R - 1} ${2 * R + 2} ${R + 3}`}>
          {pic.gens.map((gen, gi) =>
            gen.map((id, i) => {
              const path = field(gi + 1, i);
              if (id) {
                const { title: _, ...on } = leap({ person: id });
                return (
                  <path
                    key={`${gi}:${i}`}
                    className={`k ${sex(id)}`}
                    d={path}
                    {...on}
                    onMouseEnter={(e) => setHover({ kind: "person", id, x: e.clientX, y: e.clientY })}
                    onMouseMove={(e) => setHover({ kind: "person", id, x: e.clientX, y: e.clientY })}
                    onMouseLeave={() => setHover(null)}
                  />
                );
              }
              const child = pic.gapOf[`${gi + 1}:${i}`];
              if (!child) return <path key={`${gi}:${i}`} className="u" d={path} />;
              const { title: _, ...on } = leap({ graph: child });
              const isMother = i % 2 === 1;
              return (
                <path
                  key={`${gi}:${i}`}
                  className="gap"
                  d={path}
                  {...on}
                  onMouseEnter={(e) => setHover({ kind: "gap", childId: child, isMother, x: e.clientX, y: e.clientY })}
                  onMouseMove={(e) => setHover({ kind: "gap", childId: child, isMother, x: e.clientX, y: e.clientY })}
                  onMouseLeave={() => setHover(null)}
                />
              );
            }),
          )}
          <circle
            className={`k root ${sex(root.id)}`}
            r={R0 - 1.5}
            cx={0}
            cy={0}
            {...leap({ person: root.id })}
            onMouseEnter={(e) => setHover({ kind: "person", id: root.id, x: e.clientX, y: e.clientY })}
            onMouseMove={(e) => setHover({ kind: "person", id: root.id, x: e.clientX, y: e.clientY })}
            onMouseLeave={() => setHover(null)}
          />
        </svg>
        <div className="small from">
          <Flag size={12} />
          <span className="lnk" {...leap({ person: root.id })} title={pic.chosen ? t("Home person") : t("Home person: the centre of the tree, as none is chosen")}>
            {nm(root)}
          </span>
          <span className="after">
            <button className="ib" onClick={pick} title={t("Choose another home person")}>
              <Pencil size={13} />
            </button>
            {!pic.chosen && large && <span className="unc">{t("the centre of the tree, not chosen")}</span>}
          </span>
        </div>
      </div>

      {hover && (
        <FloatingTip x={hover.x} y={hover.y} belowRect={fanRef.current?.getBoundingClientRect()}>
          {hover.kind === "person" && PI[hover.id] ? (() => {
            const q = PI[hover.id];
            const ov = q.id !== root.id ? lifeOverlap(root, q, THIS_YEAR) : null;
            return (
              <PersonTooltipCard
                person={q}
                role={q.id === root.id ? t("Home person") : relationLabel(d, root.id, q.id)}
                stripe={q.id === root.id ? "var(--sx-accent)" : undefined}
                note={ov ? t("Lived {n} years at the same time as {name} ({from}–{to})", { n: ov.years, name: nm(root), from: ov.from, to: ov.to }) : undefined}
                hint={t("Click: details")}
              />
            );
          })() : hover.kind === "gap" && PI[hover.childId] ? (
            <div className="ptip-body" style={{ borderLeftColor: "var(--sx-warn)" }}>
              <div className="gt-name">{t("Unknown: {parent} of {name}", { parent: hover.isMother ? t("mother") : t("father"), name: nm(PI[hover.childId]) })}</div>
              <div className="gt-hint">{t("Click: ancestors in the graph")}</div>
            </div>
          ) : null}
        </FloatingTip>
      )}
    </div>
  );
}
