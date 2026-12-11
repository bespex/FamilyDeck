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
import { useApp } from "./store";

export default function App() {
  const s = useApp();
  useEffect(() => {
    document.documentElement.classList.toggle("hide-plan", !s.showPlanned);
  }, [s.showPlanned]);
  const body = !s.project ? <Start /> : s.view === "dash" ? <Overview /> : s.view === "media" ? <Media /> : <Planned />;
  const tools = s.project && s.view === "media" ? <MediaTools /> : null;
  return (
    <>
      <div id="app" className={s.inspOpen ? "" : "insp-closed"}>
        <Side />
        <section id="deckcol">
          <div id="deck">
            <DeckHead tools={tools} />
            <SelBar />
            <main>{body}</main>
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
