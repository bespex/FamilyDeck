import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
// The properties people can be coloured and filtered by register themselves here, once
import "./criteria/list";
import { lang, onLang, t } from "./i18n";
import "./index.css";
import "./theme";
import { aiInfo, govInfo, inTauri, settings } from "./backend";
import { step } from "./components/Viewer";
import { go, openDemo, openLaunchPath } from "./actions";
import { undo } from "./select";
import { get, inspectBack, navBack, toast, update, VIEWS } from "./store";
import { viewable } from "./views/Media";
import * as store from "./store";

// The preview only: the state readable from outside, for test scripts
if (!inTauri) {
  Object.assign(window, { kd: { store } });
  // `?demo` opens the demo project at once, `&state={…}` sets parts of the state after it: a
  // screenshot of any view without a click
  const query = new URLSearchParams(location.search);
  if (query.has("demo"))
    void openDemo().then(() => {
      try {
        update(JSON.parse(query.get("state") ?? "{}"));
      } catch {
        // A state that is not JSON: the demo project as it opens
      }
    });
}

void openLaunchPath();
void aiInfo().then((ai) => update({ ai }), () => {});
void settings().then(async (s) => {
  update({
    showPlanned: s.showPlanned ?? false,
    showHints: s.showHints ?? true,
    seenFilter: !!s.seenFilter,
    seenViews: Array.isArray(s.seenViews) ? s.seenViews : [],
  });
  // The Mini-GOV once at the first start (docs/orte.md section 9); later in the settings
  if (inTauri && !s.govAsked && !(await govInfo())) update({ dialog: "gov" });
});

// The right mouse button belongs to FamilyDeck (context menus come with E1), not to the web view's menu
// with Reload and Inspect. Text fields keep theirs; Shift + right click still opens it for developers.
document.addEventListener("contextmenu", (e) => {
  const editable = (e.target as HTMLElement).closest("input, textarea, [contenteditable=true]");
  if (!editable && !e.shiftKey) e.preventDefault();
});

// Planned parts answer a click with what they will do and when (AGENTS.md)
document.addEventListener(
  "click",
  (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-plan]");
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    update({ ctx: null });
    toast(t("Planned: {what}", { what: el.dataset.plan ?? "" }));
  },
  true,
);

document.addEventListener("keydown", (e) => {
  const s = get();
  const ctrl = e.ctrlKey || e.metaKey;
  const inField = /INPUT|TEXTAREA|SELECT/.test((document.activeElement as HTMLElement | null)?.tagName ?? "");
  if (ctrl && e.key.toLowerCase() === "k") {
    e.preventDefault();
    update({ dialog: "palette", menu: null });
  } else if (ctrl && e.key === ",") {
    e.preventDefault();
    update({ dialog: "settings", menu: null });
  } else if (e.key === "F1") {
    e.preventDefault();
    update({ dialog: "keys" });
  } else if (ctrl && e.key.toLowerCase() === "z" && !inField && s.people) {
    e.preventDefault();
    undo();
  } else if (e.key === "Escape") {
    if (s.ctx) update({ ctx: null });
    else if (s.menu) update({ menu: null });
    else if (s.dialog || s.ask) update({ dialog: null, ask: null });
    else if (s.viewer != null) update({ viewer: null });
  } else if (ctrl && e.altKey && e.key === "ArrowLeft" && !inField && !s.dialog && s.project && s.inspectHist.length > 0) {
    e.preventDefault();
    inspectBack();
  } else if (e.altKey && !ctrl && e.key === "ArrowLeft" && !inField && !s.dialog && s.project && s.navHist.length > 0) {
    e.preventDefault();
    navBack();
  } else if (e.altKey && /^[0-9]$/.test(e.key) && s.project) {
    e.preventDefault();
    // Alt+0 is the tenth view
    go(VIEWS[(Number(e.key) + 9) % 10]);
  } else if (s.viewer != null && !s.dialog && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
    e.preventDefault();
    step(e.key === "ArrowRight" ? 1 : -1);
  } else if (e.key === "Enter" && !inField && !s.dialog && s.view === "media" && s.inspect?.type === "media" && s.viewer == null) {
    const id = s.inspect.id;
    if (s.media && viewable(s).some((m) => m.id === id)) update({ viewer: id });
  }
});

/** The app, drawn anew in a new language. */
function Root() {
  const [current, setCurrent] = useState(lang);
  useEffect(() => onLang(() => setCurrent(lang)), []);
  return <App key={current} />;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
