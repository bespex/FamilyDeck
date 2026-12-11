// The window: side bar, Deck with its head, selection bar and time bar, details on the right
// (docs/konzept.md section 3). The look follows CodeDeck and FileDeck.

import { useEffect } from "react";
import { DeckHead, SelBar, Side, TimeBar } from "./components/Frame";
import { Inspector } from "./components/Inspector";
import { Overlays } from "./components/Overlays";
import { Viewer } from "./components/Viewer";
import { Media, MediaTools } from "./views/Media";
import { Overview } from "./views/Overview";
import { Planned } from "./views/Planned";
import { Start } from "./views/Start";
import { Compare, CompareTools } from "./views/demo/Compare";
import { Dash, DashTools } from "./views/demo/Dash";
import { Graph, GraphTools } from "./views/demo/Graph";
import { MapView } from "./views/demo/MapView";
import { Notes, NotesTools } from "./views/demo/Notes";
import { People, PeopleTools } from "./views/demo/People";
import { Review, ReviewTools } from "./views/demo/Review";
import { Stats, StatsTools } from "./views/demo/Stats";
import type { ReactNode } from "react";
import { useApp } from "./store";

export default function App() {
  const s = useApp();
  useEffect(() => {
    document.documentElement.classList.toggle("hide-plan", !s.showPlanned);
  }, [s.showPlanned]);
  // Every view works on the people of the project (D15). A real project has no coordinates before
  // E5 and keeps no annotations before E3, so map and annotations stay marked as planned there; and
  // one whose import failed shows what the file says (overview, media)
  const views: Partial<Record<typeof s.view, [ReactNode, ReactNode]>> = {
    dash: [s.demo ? <Dash /> : <><Dash /><Overview below /></>, <DashTools />],
    people: [<People />, <PeopleTools />],
    stats: [<Stats />, <StatsTools />],
    compare: [<Compare />, <CompareTools />],
    graph: [<Graph />, <GraphTools />],
    review: [<Review />, <ReviewTools />],
    ...(s.demo ? { map: [<MapView />, null], notes: [<Notes />, <NotesTools />] } : {}),
  };
  const computed = s.people ? views[s.view] : undefined;
  const body = !s.project ? <Start /> : s.view === "media" ? <Media /> : computed ? computed[0] : s.view === "dash" ? <Overview /> : <Planned />;
  const tools = !s.project ? null : s.view === "media" ? <MediaTools /> : computed ? computed[1] : null;
  return (
    <>
      <div id="app" className={s.inspOpen ? "" : "insp-closed"}>
        <Side />
        <section id="deckcol">
          <div id="deck">
            <DeckHead tools={tools} />
            <SelBar />
            <main className={s.demo && s.view === "map" ? "full" : undefined}>{body}</main>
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
