// Opening a look (src/looks/model.ts): the view, the filter and the settings in one step, and one step
// back takes all of them back, by Back of the filter (Ctrl+Z) as by Back of the views (Alt+Left).

import { useEffect } from "react";
import { sameSel, stepTo } from "../select";
import { get, update, useAppSelect, type AppState } from "../store";
import type { Look } from "./model";

let n = 0;
export function openLook(x: Look) {
  const s = get(), was: Partial<AppState> = {};
  for (const k of Object.keys(x.set) as (keyof AppState)[]) if (k !== "anchor") Object.assign(was, { [k]: s[k] });
  stepTo(x.sel ?? s.sel, x.view, { ...x.set, look: { n: ++n, at: Date.now(), view: x.view } }, was);
}

/** Whether the look is what one sees now. */
export function isOpen(x: Look, s: AppState): boolean {
  if (s.view !== x.view || (x.sel && !sameSel(s.sel, x.sel))) return false;
  // Whom one looked at since does not close it, nor where the map was moved to
  return (Object.keys(x.set) as (keyof AppState)[]).every((k) => ["anchor", "inspect", "map", "canvasColour", "treeParts"].includes(k) || JSON.stringify(s[k]) === JSON.stringify(x.set[k]));
}

/** For a view that opens on a look: true as long as it is the last thing that happened. */
export const freshLook = () => {
  const { look, view } = get();
  return look?.view === view && Date.now() - look.at < 3000;
};

/** The card a look leads to comes into view. */
export function useAnchor() {
  const anchor = useAppSelect((s) => s.anchor);
  useEffect(() => {
    if (!anchor) return;
    document.getElementById(anchor)?.scrollIntoView({ block: "start" });
    update({ anchor: null });
  }, [anchor]);
}
