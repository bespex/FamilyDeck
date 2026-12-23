// The window: side bar, Deck with its head, selection bar and time bar, details on the right
// (docs/konzept.md section 3). The look follows CodeDeck and FileDeck.

import { Trend, TrendTools } from "./views/Trend";
import { useEffect, useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { DeckHead, Side, TimeBar } from "./components/Frame";
import { Inspector } from "./components/Inspector";
import { Overlays } from "./components/Overlays";
import { FilterBand, FilterFx } from "./components/FilterFx";
import { Viewer } from "./components/Viewer";
import { Media, MediaTools } from "./views/Media";
import { FileCards } from "./views/FileCards";
import { Reports } from "./views/Reports";
import { Consolidate, ConsolidateTools } from "./views/Consolidate";
import { Overview, OverviewTools } from "./views/Overview";
import { Planned } from "./views/Planned";
import { Start } from "./views/Start";
import { Tree, TreeTooLarge } from "./views/Tree";
import { Graph, GraphTools } from "./views/Graph";
import { MapCanvas } from "./views/Map";
import { Notes, NotesTools } from "./views/demo/Notes";
import { People, PeopleTools } from "./views/People";
import { Review, ReviewTools } from "./views/Review";
import { Stats, StatsTools } from "./views/Stats";
import type { ReactNode } from "react";
import { CANVAS_VIEWS, useApp, type View } from "./store";
import { data, dataRev } from "./data";
import { treeTooLarge } from "./tree/model";
import { VIEW_NAME } from "./select";
import { t } from "./i18n";

/** A view that took longer than this the last time gets the loading screen; a faster one changes
 *  without it, else the screen would flash up on every change. */
const SLOW_MS = 1000;
/** A view not yet measured: from this many people on it is taken as slow. */
const SLOW_FROM = 2000;
/** How long each view took to appear the last time, per open project. */
const took = new Map<string, number>();
const tookKey = (v: View) => `${dataRev()}:${v}`;

/** True while a change to a slow view waits for the loading screen to be painted. A view is worked
 *  out in one go, which would otherwise leave the old page standing without a sign. Whether a view is
 *  slow is measured on each change, so the screen only comes where it is needed. */
function useSlowSwitch(view: View, large: boolean) {
  const [shown, setShown] = useState(view);
  const known = took.get(tookKey(view));
  const slow = known != null ? known > SLOW_MS : large;
  useEffect(() => {
    if (view === shown) return;
    if (!slow) return setShown(view);
    // Two frames: the first paints the screen, only then may the work start
    let id = requestAnimationFrame(() => (id = requestAnimationFrame(() => setShown(view))));
    return () => cancelAnimationFrame(id);
  }, [view, shown, slow]);
  return slow && view !== shown;
}

/** Measures how long a view takes from the render that brings it to its effects having run. */
function useTook(view: View | null) {
  const mark = useRef<{ v: View | null; at: number }>({ v: null, at: 0 });
  if (mark.current.v !== view) mark.current = { v: view, at: performance.now() };
  useEffect(() => {
    if (view) took.set(tookKey(view), performance.now() - mark.current.at);
  }, [view]);
}

export default function App() {
  const s = useApp();
  useEffect(() => {
    document.documentElement.classList.toggle("hide-plan", !s.showPlanned);
  }, [s.showPlanned]);
  // Every view works on the people of the project (D15). A real project keeps no annotations
  // before E3, so they stay marked as planned there; and one whose import failed shows what the
  // file says (overview, media)
  const views: Partial<Record<typeof s.view, [ReactNode, ReactNode]>> = {
    dash: [<Overview />, <OverviewTools />],
    trend: [<Trend />, <TrendTools />],
    people: [<People />, <PeopleTools />],
    stats: [<Stats />, <StatsTools />],
    graph: [<Graph />, <GraphTools />],
    tree: s.people && treeTooLarge(data()) ? [<TreeTooLarge />, null] : [<Tree />, null],
    review: [<Review />, <ReviewTools />],
    consolidate: [<Consolidate />, <ConsolidateTools />],
    map: [<MapCanvas />, null],
    reports: [<Reports />, null],
    ...(s.demo ? { notes: [<Notes />, <NotesTools />] } : {}),
  };
  const computed = s.people ? views[s.view] : undefined;
  const waiting = useSlowSwitch(s.view, s.people && data().P.length >= SLOW_FROM);
  useTook(s.people && !waiting ? s.view : null);
  const body = !s.project ? <Start /> : s.view === "media" ? <Media /> : computed ? computed[0] : s.view === "dash" ? <FileCards /> : <Planned />;
  // A canvas fills its column; the side bars start folded there, and the details open over its edge
  const canvas = CANVAS_VIEWS.includes(s.view) && !!computed;
  const tools = !s.project ? null : s.view === "media" ? <MediaTools /> : computed ? computed[1] : null;
  return (
    <>
      <div id="app" className={[(canvas ? s.canvasInsp : s.inspOpen) ? "" : "insp-closed", (canvas ? s.canvasSide : s.sideOpen) ? "" : "side-closed", canvas ? "canvas" : "", s.aiOpen ? "aiopen" : "", canvas && s.canvasBare ? "bare" : ""].join(" ")}>
        <Side />
        <section id="deckcol">
          <div id="deck">
            <DeckHead tools={waiting ? null : tools} />
            {!canvas && !waiting && s.project && s.view !== "review" && s.view !== "consolidate" && s.view !== "reports" && <FilterBand />}
            <main className={canvas || s.view === "review" || s.view === "consolidate" ? "full" : undefined}>{waiting ? null : body}</main>
            <Viewer />
          </div>
          <TimeBar />
        </section>
        <Inspector />
      </div>
      {waiting && (
        <div className="veil switching" role="status">
          <div className="ldbox">
            <LoaderCircle size={26} className="spin" />
            <div>
              <b>{t("Loading {view} …", { view: t(VIEW_NAME[s.view]) })}</b>
            </div>
          </div>
        </div>
      )}
      <Overlays />
      <FilterFx />
    </>
  );
}
