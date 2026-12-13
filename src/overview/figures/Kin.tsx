// The ancestor fan: the home person in the middle, a ring for every generation, a field for every
// ancestor. Filled: the file knows the person. A dashed field is a gap next to a known person, and
// leads to the graph at that place.

import { Flag, Pencil } from "lucide-react";
import { data } from "../../data";
import { life, nm } from "../../select";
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

export function KinFigure({ pic, large }: { pic: KinPic; large: boolean }) {
  const { PI } = data();
  const root = pic.root ? PI[pic.root] : undefined;
  if (!root) return <div className="unc">{t("No home person.")}</div>;
  const R = R0 + pic.gens.length * RING;
  const sex = (id: string) => (PI[id].sex === "M" ? "m" : PI[id].sex === "F" ? "f" : "");
  const pick = () => update({ dialog: "pick-start" });
  return (
    <div className={`fig kin ${large ? "large" : ""}`}>
      {/* The note stands in the tile's top right corner, above the fan; fan and name share a box,
          so the name stands centred under the fan */}
      {large && (
        // Only the word for the person is the link: it is what a click changes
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
      <div className="fan">
        <svg viewBox={`${-R - 1} ${-R - 1} ${2 * R + 2} ${R + 3}`}>
          {pic.gens.map((gen, gi) =>
            gen.map((id, i) => {
              const d = field(gi + 1, i);
              if (id) {
                // The tooltip names the person already: the hint only says what a click does
                const { title: _, ...on } = leap({ person: id });
                return (
                  <path key={`${gi}:${i}`} className={`k ${sex(id)}`} d={d} {...on}>
                    <title>{`${nm(PI[id])} · ${life(PI[id])} · ${t("Click: details")}`}</title>
                  </path>
                );
              }
              const child = pic.gapOf[`${gi + 1}:${i}`];
              if (!child) return <path key={`${gi}:${i}`} className="u" d={d} />;
              const { title: _, ...on } = leap({ graph: child });
              return (
                <path key={`${gi}:${i}`} className="gap" d={d} {...on}>
                  <title>{`${t("Unknown: {parent} of {name}", { parent: i % 2 ? t("mother") : t("father"), name: nm(PI[child]) })} · ${t("Click: ancestors in the graph")}`}</title>
                </path>
              );
            }),
          )}
          <circle className={`k root ${sex(root.id)}`} r={R0 - 1.5} cx={0} cy={0} {...leap({ person: root.id })}>
            <title>{`${nm(root)} · ${life(root)}`}</title>
          </circle>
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
    </div>
  );
}
