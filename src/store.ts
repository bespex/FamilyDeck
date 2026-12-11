// The window's state in one small store: React components read it with `useApp`, everything else
// changes it with `update`. Small enough not to need a library.

import { useSyncExternalStore } from "react";
import type { MediaList, ProjectInfo } from "./backend";

export type View = "dash" | "people" | "media" | "stats" | "map" | "compare" | "graph" | "review" | "notes";
export const VIEWS: View[] = ["dash", "people", "media", "stats", "map", "compare", "graph", "review", "notes"];

export type Dialog = "settings" | "keys" | "about" | "takein" | "palette" | null;
export type Menu = { kind: "quick" | "app"; x: number; y: number } | null;
export type Inspect = { type: "media"; id: number } | null;
export type MediaFilter = "all" | "image" | "document" | "problem";

/** A question with buttons, e.g. which GEDCOM file of a folder to use. */
export interface Ask {
  title: string;
  text: string;
  options: { label: string; hint?: string; primary?: boolean; run: () => void }[];
}

export interface AppState {
  project: ProjectInfo | null;
  /** Opening or creating a project is under way. */
  busy: boolean;
  error: string | null;
  view: View;
  media: MediaList | null;
  mediaFilter: MediaFilter;
  inspect: Inspect;
  inspOpen: boolean;
  /** A medium shown large over the Deck (D10). */
  viewer: number | null;
  dialog: Dialog;
  ask: Ask | null;
  menu: Menu;
  toast: { text: string; n: number } | null;
  showPlanned: boolean;
  showHints: boolean;
}

let state: AppState = {
  project: null,
  busy: false,
  error: null,
  view: "dash",
  media: null,
  mediaFilter: "all",
  inspect: null,
  inspOpen: true,
  viewer: null,
  dialog: null,
  ask: null,
  menu: null,
  toast: null,
  showPlanned: true,
  showHints: true,
};

const listeners = new Set<() => void>();

export function get(): AppState {
  return state;
}

export function update(patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)) {
  state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) };
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => void listeners.delete(l);
}

export function useApp(): AppState {
  return useSyncExternalStore(subscribe, get);
}

let toastN = 0;
let toastTimer: ReturnType<typeof setTimeout> | undefined;

/** A short message at the bottom; disappears by itself. */
export function toast(text: string) {
  update({ toast: { text, n: ++toastN } });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => update({ toast: null }), 2800);
}
