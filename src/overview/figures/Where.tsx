// Where: with coordinates the map of the view "Map & time" in small (own outlines, places as circles,
// moves as bows); without, the places with the most events as bars. Below both, the band of regions
// one after the other.

import { useMemo, useState } from "react";
import { go } from "../../actions";
import { HBars } from "../../components/Charts";
import { data, dataRev } from "../../data";
import { MiniMap } from "../../map/Mini";
import { mapData } from "../../map/model";
import { lonLat, wx, wy } from "../../map/project";
import { atLevel, openPlace, selected, tipWith } from "../../select";
import { t } from "../../i18n";
import { useApp } from "../../store";
import type { MoveKind, WherePic } from "../modules/where";
import { leap } from "../Say";

/** The share of the band's years from which a stretch shows its name. */
const MIN_NAMED = 0.12;

const MOVE_TAB: Record<MoveKind, string> = { abroad: "Emigration", in: "Came from", far: "Far", near: "Next door", line: "Line" };
const MOVE_TIP: Record<MoveKind, string> = {
  abroad: "Born at home, died or last living in another country",
  in: "Born in another country of today, ended up at home",
  far: "More than 50 km within a country, by province",
  near: "From one area or district to the next one",
  line: "The way of a family line over its generations",
};

export function WhereFigure({ pic, large }: { pic: WherePic; large: boolean }) {
  const { PLACES } = data();
  const s = useApp();
  const rev = dataRev();
  // The same places and moves as the view "Map & time" shows for the filter
  const sel = selected();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const md = useMemo(() => mapData(data(), sel.people, { kinds: null, window: null }), [sel, rev]);
  const onMap = md.spots.length > 0;
  // The moves the sentences name, one at a time on the map: the head's first, the others to pick
  const moves = pic.moves ?? [];
  const [pick, setPick] = useState(0);
  const mv = moves[Math.min(pick, moves.length - 1)];
  // Emigrants went where the map has no places (overseas): it shows where they came from instead,
  // their own events only. The other kinds as a way from the middle of the places the people started
  // from to the middle of those they ended at
  const abroad = mv?.kind === "abroad";
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const origin = useMemo(() => (abroad ? mapData(data(), mv.people.map((id) => data().PI[id]).filter(Boolean), { kinds: null, window: null }) : null), [mv, rev]);
  const mark = useMemo(() => {
    if (!mv || abroad) return null;
    if (mv.way) return mv.way.length > 1 ? mv.way.map((w) => ({ x: wx(w.at[0]), y: wy(w.at[1]), label: w.label })) : null;
    const mid = (ids: string[], label: string) => {
      const at = ids.map((id) => lonLat(PLACES, id)).filter((c): c is [number, number] => !!c);
      return at.length ? { x: at.reduce((s, c) => s + wx(c[0]), 0) / at.length, y: at.reduce((s, c) => s + wy(c[1]), 0) / at.length, label } : null;
    };
    const a = mid(mv.a, mv.from), b = mid(mv.b, mv.to);
    return a && b ? [a, b] : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mv]);
  const view = onMap ? "map" : "people";
  const span = pic.epochs.length ? pic.epochs[pic.epochs.length - 1].to - pic.epochs[0].from + 1 : 1;
  const open = leap({ view: "map" });
  return (
    <div className={`fig where ${large ? "large" : ""}`}>
      {onMap && moves.length > 1 && (
        <div className="movetabs" role="tablist">
          {moves.map((m, i) => (
            <button key={m.kind + m.from} role="tab" aria-selected={m === mv} className={m === mv ? "on" : ""} onClick={() => setPick(i)} title={t(MOVE_TIP[m.kind])}>
              {m.kind === "line" ? m.from : t(MOVE_TAB[m.kind])} <b>{m.n}</b>
            </button>
          ))}
        </div>
      )}
      {onMap ? (
        <div className="mapbox">
          {abroad && <div className="mapnote">{t("Where the {n} emigrants came from · to {state}", { n: mv.n, state: mv.to })}</div>}
          <MiniMap md={origin ?? md} mark={mark} onOpen={() => go("map")} title={tipWith(t("{n} places on the map", { n: md.spots.length }), open.title)} />
        </div>
      ) : (
        <div className="bars">
          <HBars items={pic.places.slice(0, large ? 8 : 6).map((p) => ({ label: PLACES[p.id]?.name ?? "?", n: p.n, tip: PLACES[p.id]?.full, open: () => openPlace(p.id) }))} />
          {!s.demo && <div className="small">{t("Events per place. A map needs places with coordinates.")}</div>}
        </div>
      )}
      {pic.epochs.length > 0 && (
        <div className="band" title={t("The most frequent region of each generation")}>
          {pic.epochs.map((e, i) => {
            // The condition names region and years itself: the tooltip is its title, nothing twice
            const on = leap({ view, sel: { region: atLevel(e.region), range: [e.from, e.to] } });
            // A narrow stretch carries no name: a band of names cut to "a…" says nothing (finding 5)
            const named = (e.to - e.from + 1) / span >= MIN_NAMED;
            return (
              <span key={e.from} style={{ flexGrow: e.to - e.from + 1, background: `var(--sx-series-${(i % 6) + 1})` }} {...on}>
                {named ? e.region : ""}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
