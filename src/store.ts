// The window's state in one small store: React components read it with `useApp`, everything else
// changes it with `update`. Small enough not to need a library.

import { useSyncExternalStore } from "react";
import type { MediaList, ProjectInfo } from "./backend";

export type View = "dash" | "people" | "media" | "stats" | "map" | "compare" | "graph" | "review" | "notes";
export const VIEWS: View[] = ["dash", "people", "media", "stats", "map", "compare", "graph", "review", "notes"];

export type Dialog = "settings" | "keys" | "about" | "takein" | "mediaroots" | "palette" | "export-md" | "export-ai" | null;
export type Menu = { kind: "quick" | "app"; x: number; y: number } | null;
/** What an annotation hangs on; `value` is the figure as it was, `ref` the person it belongs to. */
export interface NoteDraft {
  kind: "Figure" | "Person" | "Fact" | "Relation" | "Place";
  label: string;
  value?: string;
  ref?: string;
}
export interface Note extends NoteDraft {
  id: number;
  /** The selection that held when a figure was annotated. */
  ctx: string;
  text: string;
  date: string;
}
export type Inspect = { type: "media"; id: number } | { type: "person"; id: string } | { type: "place"; id: string } | { type: "note"; draft: NoteDraft } | null;

/** The shared selection (P2): every condition narrows; all views show the same people. */
export interface Sel {
  range?: [number, number];
  surname?: string;
  region?: string;
  place?: string;
  sex?: "M" | "F";
  tag?: string;
  status?: "documented" | "open" | "unclear";
  /** Descendants of this person. */
  branch?: string;
  occ?: string;
  quality?: "nobirth" | "noplace";
}
export interface Group {
  /** As saved in the project; the demo keeps groups in memory only. */
  id?: string;
  name: string;
  sel: Sel;
}
export interface MapState {
  whole: boolean;
  y: number;
  span: number;
  moves: boolean;
  places: boolean;
  kind: "all" | "BIRT" | "RESI" | "DEAT";
  playing: boolean;
}
/** An entry of a context menu; `plan` marks what is not built yet (stage). */
export type CtxItem = { head: string } | { hr: true } | { label: string; hint?: string; plan?: string; run?: () => void };
export interface Ctx {
  x: number;
  y: number;
  items: CtxItem[];
}
/** Tabs of the media view: where a medium hangs (docs/konzept.md, "Medien gliedern"). */
export type MediaTab = "all" | "people" | "events" | "sources" | "nofile";
/** Across the tabs: the kind of file. */
export type MediaKind = "all" | "image" | "document";

/** A question with buttons, e.g. which GEDCOM file of a folder to use. */
export interface Ask {
  title: string;
  text: string;
  /** A path the user may change before answering; the options get what stands there. */
  input?: { label: string; value: string; browse?: (current: string) => Promise<string | null>; browseLabel?: string };
  options: { label: string; hint?: string; primary?: boolean; run: (input: string) => void }[];
}

export interface AppState {
  project: ProjectInfo | null;
  /** Opening or creating a project is under way. */
  busy: boolean;
  error: string | null;
  view: View;
  media: MediaList | null;
  mediaTab: MediaTab;
  mediaKind: MediaKind;
  /** The years the year bar chose in the media view, or "none": the media without a year. */
  mediaYears: [number, number] | "none" | null;
  /** Groups of the media view that are opened. */
  mediaOpen: string[];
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
  /** The demo project is open: invented people, everything works, nothing is saved. */
  demo: boolean;
  /** The people of the project are loaded: selection, time bar and the views work (demo or real). */
  people: boolean;
  sel: Sel;
  /** Earlier selections, for Back. */
  hist: Sel[];
  groups: Group[];
  notes: Note[];
  /** The person the graph is drawn for. */
  focus: string | null;
  depth: number;
  /** Search within the people list. */
  pq: string;
  sort: { k: string; d: 1 | -1 };
  /** The second group of the comparison. */
  cmpB: Sel;
  map: MapState;
  ctx: Ctx | null;
  /** Counts changes inside the demo data (a research status), so views draw anew. */
  rev: number;
}

let state: AppState = {
  project: null,
  busy: false,
  error: null,
  view: "dash",
  media: null,
  mediaTab: "all",
  mediaKind: "all",
  mediaYears: null,
  mediaOpen: [],
  inspect: null,
  inspOpen: true,
  viewer: null,
  dialog: null,
  ask: null,
  menu: null,
  toast: null,
  showPlanned: true,
  showHints: true,
  demo: false,
  people: false,
  sel: {},
  hist: [],
  groups: [],
  notes: [],
  focus: null,
  depth: 4,
  pq: "",
  sort: { k: "by", d: 1 },
  cmpB: {},
  map: { whole: true, y: 1850, span: 25, moves: true, places: true, kind: "all", playing: false },
  ctx: null,
  rev: 0,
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
  return useSyncExternalStore(subscribe, get, get);
}

let toastN = 0;
let toastTimer: ReturnType<typeof setTimeout> | undefined;

/** A short message at the bottom; disappears by itself. */
export function toast(text: string) {
  update({ toast: { text, n: ++toastN } });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => update({ toast: null }), 2800);
}
