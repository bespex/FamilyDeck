// The window: side bar, Deck with its head, selection bar and time bar, details on the right
// (docs/konzept.md section 3). The look follows CodeDeck and FileDeck.

import { Trend, TrendTools } from "./views/Trend";
import { useEffect } from "react";
import { DeckHead, Side, TimeBar } from "./components/Frame";
import { Inspector } from "./components/Inspector";
import { Overlays } from "./components/Overlays";
import { Viewer } from "./components/Viewer";
import { Media, MediaTools } from "./views/Media";
import { FileCards } from "./views/FileCards";
import { Consolidate } from "./views/Consolidate";
import { Overview, OverviewTools } from "./views/Overview";
import { Planned } from "./views/Planned";
import { Start } from "./views/Start";
import { Tree } from "./views/Tree";
import { Compare, CompareTools } from "./views/demo/Compare";
import { Graph, GraphTools } from "./views/demo/Graph";
import { MapCanvas } from "./views/Map";
import { Notes, NotesTools } from "./views/demo/Notes";
import { People, PeopleTools } from "./views/demo/People";
import { Review, ReviewTools } from "./views/demo/Review";
import { Stats, StatsTools } from "./views/demo/Stats";
import type { ReactNode } from "react";
import { CANVAS_VIEWS, useApp } from "./store";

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
    compare: [<Compare />, <CompareTools />],
    graph: [<Graph />, <GraphTools />],
    tree: [<Tree />, null],
    review: [<Review />, <ReviewTools />],
    consolidate: [<Consolidate />, null],
    map: [<MapCanvas />, null],
    ...(s.demo ? { notes: [<Notes />, <NotesTools />] } : {}),
  };
  const computed = s.people ? views[s.view] : undefined;
  const body = !s.project ? <Start /> : s.view === "media" ? <Media /> : computed ? computed[0] : s.view === "dash" ? <FileCards /> : <Planned />;
  // A canvas fills its column; the side bars start folded there, and the details open over its edge
  const canvas = CANVAS_VIEWS.includes(s.view) && !!computed;
  const tools = !s.project ? null : s.view === "media" ? <MediaTools /> : computed ? computed[1] : null;
  return (
    <>
      <div id="app" className={[(canvas ? s.canvasInsp : s.inspOpen) ? "" : "insp-closed", (canvas ? s.canvasSide : s.sideOpen) ? "" : "side-closed", canvas ? "canvas" : "", canvas && s.canvasBare ? "bare" : ""].join(" ")}>
        <Side />
        <section id="deckcol">
          <div id="deck">
            <DeckHead tools={tools} />
            <main className={canvas ? "full" : undefined}>{body}</main>
            <Viewer />
          </div>
          <TimeBar />
        </section>
        <Inspector />
      </div>
      <Overlays />
    </>
  );
}
