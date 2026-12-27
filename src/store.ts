// The window's state in one small store: React components read it with `useApp`, everything else
// changes it with `update`. Small enough not to need a library.

import type { PlaceMode, RegionLevel } from "./data";
import type { AiInfo } from "./backend";
import type { Release } from "./ai/release";
import type { Report } from "./ai/report";
import { DEFAULT_PLACE_RULE, type PlaceRule } from "./placeRule";
import type { RoomFine } from "./backend";
import { useSyncExternalStore } from "react";
import type { MediaList, ProjectInfo } from "./backend";
import type { GraphMode } from "./graph/model";
import type { MediaSort } from "./views/mediaGroups";

export type View = "dash" | "trend" | "people" | "media" | "stats" | "map" | "graph" | "tree" | "review" | "consolidate" | "notes" | "reports";
export type ConsolidateTab = "places" | "names" | "dates" | "duplicates" | "rules" | "log" | "out-worklist" | "out-gedcom" | "out-protocol";
export interface NavStep {
  view: View;
  /** Previous selection when the jump also changed the filter (e.g. "Show in People"). */
  sel?: Sel;
  /** Settings a look changed (src/looks/open.ts), as they were. */
  was?: Partial<AppState>;
}
// Map and tree stand next to each other: both fill the window as a canvas with floating controls
// Over time stands next to the overview: what changed is the first thing worth seeing (T77)
export const VIEWS: View[] = ["dash", "trend", "people", "media", "stats", "graph", "map", "tree", "review", "consolidate", "notes", "reports"];
/** The views that are canvases (D25, D29). */
/** Those offered now: the annotations are only in the demo yet, the workshop needs an AI. */
export const offered = (s: Pick<AppState, "demo" | "ai" | "people">): View[] => VIEWS.filter((v) => (v !== "notes" || s.demo) && (v !== "reports" || (!!s.ai && s.people)));
export const CANVAS_VIEWS: View[] = ["map", "tree"];
/** What the tree canvas shows about the people: a criterion of the register (`src/criteria/`), and
 *  for a relation the person it is read from (docs/baum-filter.md). */
export interface Show {
  id: string;
  ref?: string;
  /** The second person of a relation between two. */
  ref2?: string;
}
/** How the family trees the tree falls into are set off: not, in quiet tones, each in a colour. */
/** The ground of the map: own outlines, or tiles of a service kept in the background (the places
 *  carry their names) or shown clearly (the tiles name the places). */
export type MapTiles = "off" | "back" | "clear";
export type TreeParts = "off" | "soft" | "strong";

export type Dialog = "quality" | "window" | "settings" | "new" | "gov" | "keys" | "about" | "tour" | "takein" | "mediaroots" | "palette" | "pick-start" | "pick-graph" | "pick-branch" | "export-md" | "export-ai" | "place" | null;
export type Menu = { kind: "quick" | "app" | "project"; x: number; y: number } | null;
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
/** Where a change of the filter was made: from outside the filter (a menu, a number, the details), in
 *  the filter itself, by a group, the time bar, taking back or resetting. */
export type SelOrigin = "outside" | "bar" | "group" | "time" | "undo" | "reset";
export interface SelFx {
  n: number;
  /** When, so that a view opened later does not answer an old change. */
  at: number;
  origin: SelOrigin;
  before: number;
  after: number;
  /** The condition added or changed, for the sign that flies; a criterion by its id. */
  key: SelKey | null;
  crit: string | null;
}

export interface Sel {
  range?: [number, number];
  surname?: string;
  /** A region on its level: it keeps that level when the views switch to another (docs/orte.md 5). */
  region?: [RegionLevel, string];
  place?: string;
  sex?: "M" | "F";
  tag?: string;
  status?: "documented" | "open" | "unclear";
  /** Descendants of this person. */
  branch?: string;
  /** Ancestors of this person, and the person itself. */
  anc?: string;
  occ?: string;
  quality?: "nobirth" | "noplace";
  /** How somebody stands in the tree: at more than one place (married into a distant branch, or a
   *  child of two families). */
  tree?: "twice";
  /** Born in these years (while `range` asks who lived in them). */
  born?: [number, number];
  /** Moved from one region to another: stations in the first, then in the second (on the level the
   *  views ask when it is read). */
  move?: [string, string] | [string, string, "far" | "abroad" | "in"];
  /** Belongs to a line (src/lines.ts): the id of its earliest ancestor. */
  line?: string;
  /** Moved from one place to the next: two stations of the life, one after the other. With a level:
   *  from one area to another, by their keys (src/map/bundle.ts). */
  trip?: [string, string] | [string, string, "room" | "province" | "country"];
  /** Has an event inside this box of the map: west, south, east, north in degrees. */
  area?: [number, number, number, number];
  /** Has an event within so many kilometres of a place. */
  near?: [string, number];
  /** Has an event at one of these places: a step of the map's legend of a fact about the places
   *  (its id and the step's text, for the chip), and the places it holds. */
  spots?: [string, string, string[]];
  /** People found by a way through the tree no other condition says (src/ai/filter.ts): what was
   *  asked, and who they are. */
  list?: [string, string[]];
  /** Conditions turned round: the people they do not fit. */
  not?: SelKey[];
  /** Conditions on criteria of the register (`src/criteria/`, docs/baum-filter.md), by their id. */
  crit?: Record<string, CritCond>;
}
/** What a criterion is narrowed to: a category, a range of a figure, or that it holds. `ref`: the
 *  person a relation is read from; `not`: turned round. */
export interface CritCond {
  v: string | [number, number] | true;
  ref?: string;
  /** The second person of a relation between two (a path, common ancestors). */
  ref2?: string;
  /** A range that also takes those the figure is not given for. */
  blank?: true;
  not?: true;
}
/** A condition of the selection; `not` only says which of them are turned round. */
export type SelKey = Exclude<keyof Sel, "not" | "crit">;
/** One step of the selection that Back takes back. `view`: the step also left this view (a jump
 *  from the overview), so Back returns there. */
export interface Step {
  sel: Sel;
  view?: View;
  /** Settings a look changed (src/looks/open.ts), as they were. */
  was?: Partial<AppState>;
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
  /** How many steps of moves the map draws (`ArcLevel` in map/model.ts): 0 none … 4 all. */
  arcs: 0 | 1 | 2 | 3 | 4;
  /** The level W switches back on to. */
  arcsLast: 1 | 2 | 3 | 4;
  /** What the arcs are gathered by (src/map/bundle.ts). */
  bundle: "place" | "room" | "province" | "country";
  places: boolean;
  /** The kind of events shown, or "all". */
  kind: string;
  /** The fact about the places the circles are coloured by (`src/map/facts.ts`); none: by the people. */
  fact?: string | null;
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
  /** While busy: which project and the step under way, shown over the window. */
  /** `fun`: the step in the manner of the subject, shown above the plain one. */
  /** What is loading; `tally` says how well it goes so far (be.Tally). */
  loading: { name: string; step: string; fun?: string; n?: number; of?: number; tally?: [string, number][] } | null;
  error: string | null;
  view: View;
  media: MediaList | null;
  mediaTab: MediaTab;
  mediaKind: MediaKind;
  /** The years the year bar chose in the media view, or "none": the media without a year. */
  mediaYears: [number, number] | "none" | null;
  /** The order each tab of the media view shows, as chosen in its contents bar (for the session). */
  mediaSort: Partial<Record<MediaTab, MediaSort>>;
  /** The contents bar of the media view is shown (a setting of the app). */
  mediaToc: boolean;
  /** The decade the pointer is on in the contents bar: the year bar shows it. */
  mediaHover: [number, number] | null;
  inspect: Inspect;
  /** Previous inspector targets (person → place → person) for the right-panel Back button. */
  inspectHist: NonNullable<Inspect>[];
  inspOpen: boolean;
  /** Places as FamilyDeck curates them, or the texts as the file writes them (docs/orte.md section 10). */
  placeMode: PlaceMode;
  /** The level the views ask regions on, for all of them at once (docs/orte.md section 5). */
  regionLevel: RegionLevel;
  /** How large a room may grow (docs/raeume.md), for the session. */
  roomFine: RoomFine;
  /** The user picked a level: a project opened later keeps it instead of the default. */
  levelChosen: boolean;
  /** A medium shown large over the Deck (D10). */
  viewer: number | null;
  dialog: Dialog;
  /** The file has early data and the user has not yet decided on a time window. */
  windowAsk: boolean;
  /** Ask the user to pick a home person right after the first import of a GEDCOM file. */
  askStart: boolean;
  /** The place the sheet "About this place" shows (dialog `place`). */
  sheetPlace: string | null;
  ask: Ask | null;
  menu: Menu;
  toast: { text: string; n: number; undo?: () => void } | null;
  /** The last change of the filter, for the answer to it (docs/filter-rueckmeldung.md): `n` counts
   *  changes, `origin` says where it was made, `before` and `after` how many people it left. */
  selFx: SelFx | null;
  /** The hint at the first filter was read (B6); it comes back when hints are switched on again. */
  seenFilter: boolean;
  /** Views whose first-visit intro card was dismissed (map, tree, review). */
  seenViews: string[];
  /** Optional initial step when opening the quick tour dialog. */
  tourStep: number;
  showPlanned: boolean;
  showHints: boolean;
  /** The demo project is open: invented people, everything works, nothing is saved. */
  demo: boolean;
  /** The people of the project are loaded: selection, time bar and the views work (demo or real). */
  people: boolean;
  sel: Sel;
  /** Earlier selections, for Back. */
  hist: Step[];
  groups: Group[];
  notes: Note[];
  /** The person the graph is drawn for; without one it starts from the project's start person. */
  focus: string | null;
  /** History of previous focus people in the Graph view, for its own Back button & trail menu. */
  graphHist: string[];
  graphMode: GraphMode;
  graphDir: "h" | "v";
  graphTarget: string | null;
  graphDownDepth: number;
  graphOverlap: boolean;
  graphKekule: boolean;
  /** The person the user named as the start of the project; `null`: the centre of the tree (`startPerson`). */
  start: string | null;
  /** The chapter the profile is to show next ("read on", the import report); it clears it once shown. */
  overviewAnchor: string | null;
  /** How the overview is laid out, kept per project (D17). */
  overviewLayout: "compact" | "profile";
  depth: number;
  /** The tree canvas (D25): the program bar floats there and is open; the colour of the shapes;
   *  the height of the tree fills the window far out; lines; men above, women below far out. */
  canvasSide: boolean;
  /** Both side bars fold, and the canvases remember it apart from the other views: they start
   *  folded, the others open. `sideOpen` and `inspOpen` are the other views', `canvasSide` and
   *  `canvasInsp` the canvases'. On a canvas the open details lie over its edge instead of moving it. */
  canvasInsp: boolean;
  sideOpen: boolean;
  show: Show | null;
  treeParts: TreeParts;
  treeStretch: boolean;
  treeLines: boolean;
  /** The layer of a tile service under the map. Off with every start: switching it on is what
   *  lets parts of the map be asked from the service. */
  mapTiles: MapTiles;
  /** How many steps of kinship from the chosen person the lines stand out for; 0 none, 99 all. */
  treeKin: number;
  /** The canvases' panels (docs/leinwand-leisten.md): filtering on the left, colouring on the right;
   *  and: every control of the canvas is put away. */
  canvasFilter: boolean;
  canvasColour: boolean;
  /** Colouring: those whose value is not on record recede (the tree) or leave the pies (the map), so
   *  the known values show their shares. Not for "does not apply", which is a value. */
  hideBlank: boolean;
  canvasBare: boolean;
  treeBands: boolean;
  /** Whoever married far from the own siblings gets a second place among them. */
  treeTwice: boolean;
  /** The kind of item the review is narrowed to, or all. */
  reviewKind: string | null;
  /** Remembered Review position so Back returns to the exact finding. */
  reviewArea: "places" | "dates" | "family" | "import" | "gaps";
  reviewRuleId: string | null;
  reviewHitId: string | null;
  /** Whether Review / Consolidate narrows to the active global selection (D56; default false per D51). */
  reviewScopeSel: boolean;
  /** View navigation history for the top-bar Back button (Alt+Left). */
  navHist: NavStep[];
  /** Active workbench section in Consolidate (T72, D56). */
  consolidateTab: ConsolidateTab;
  /** Target place id when jumping from Review into Consolidate (cleared once handled). */
  consolidatePlace: string | null;
  /** Project place rule for standard form & historical belonging (T73, D31). */
  placeRule: PlaceRule;
  /** The AI set up in the settings (T132); without one nothing of it shows. */
  ai: AiInfo | null;
  /** The look opened last (src/looks/open.ts): the canvases bring everybody it shows into view. */
  look: { n: number; at: number; view: View } | null;
  /** The card a view is to bring into view; it clears it once done. */
  anchor: string | null;
  /** The AI's part of the right side bar (docs/ki-ansichten.md section 3): there at all, and folded to
   *  its title while the details of somebody have the room. */
  aiOpen: boolean;
  aiFold: boolean;
  /** What it opens with (T134); `aiCall` counts the openings, so that the same words count anew. */
  aiWords: string;
  aiCall: number;
  /** The helper it last stood on. */
  aiTask: "filter" | "ask" | "finding";
  /** The finding of the review to be explained (`findingKey`, T145); its tab is there as long as this is set; empty for a finding it cannot explain. */
  aiFinding: string | null;
  /** What of this project may go to an AI (T133, D59). */
  aiRelease: Release | null;
  /** Reports written with the AI (T138), newest first, and the one that is open. */
  reports: Report[];
  reportId: string | null;
  /** Search within the people list. */
  pq: string;
  sort: { k: string; d: 1 | -1 };
  map: MapState;
  ctx: Ctx | null;
  /** Counts changes inside the demo data (a research status), so views draw anew. */
  rev: number;
}

let state: AppState = {
  project: null,
  busy: false,
  loading: null,
  error: null,
  view: "dash",
  media: null,
  mediaTab: "all",
  mediaKind: "all",
  mediaYears: null,
  mediaSort: {},
  mediaToc: true,
  mediaHover: null,
  inspect: null,
  inspectHist: [],
  // Nothing chosen yet, so nothing to show: whoever chooses something opens it
  inspOpen: false,
  regionLevel: "region",
  roomFine: "mid",
  levelChosen: false,
  placeMode: "curated",
  viewer: null,
  dialog: null,
  windowAsk: false,
  askStart: false,
  sheetPlace: null,
  ask: null,
  menu: null,
  toast: null,
  selFx: null,
  seenFilter: false,
  seenViews: [],
  tourStep: 0,
  showPlanned: false,
  showHints: true,
  demo: false,
  people: false,
  sel: {},
  hist: [],
  groups: [],
  notes: [],
  focus: null,
  graphHist: [],
  graphMode: "ancestors",
  graphDir: "h",
  graphTarget: null,
  graphDownDepth: 3,
  graphOverlap: false,
  graphKekule: false,
  start: null,
  overviewLayout: "compact",
  overviewAnchor: null,
  depth: 4,
  canvasSide: false,
  canvasInsp: false,
  sideOpen: true,
  show: { id: "surname" },
  treeParts: "soft",
  treeStretch: true,
  treeLines: true,
  mapTiles: "off",
  treeKin: 1,
  // Closed at first: the canvas comes first, and a filter is set less often than a colour is read
  canvasFilter: false,
  canvasColour: true,
  hideBlank: false,
  canvasBare: false,
  treeBands: true,
  treeTwice: true,
  reviewKind: null,
  reviewArea: "places",
  reviewRuleId: null,
  reviewHitId: null,
  reviewScopeSel: false,
  navHist: [],
  consolidateTab: "places",
  consolidatePlace: null,
  placeRule: DEFAULT_PLACE_RULE,
  ai: null,
  look: null,
  anchor: null,
  aiOpen: false,
  aiFold: false,
  aiWords: "",
  aiCall: 0,
  aiTask: "filter",
  aiFinding: null,
  aiRelease: null,
  reports: [],
  reportId: null,
  pq: "",
  sort: { k: "by", d: 1 },
  map: { whole: true, y: 1850, span: 25, arcs: 3, arcsLast: 3, bundle: "room", places: true, kind: "all", playing: false },
  ctx: null,
  rev: 0,
};

const listeners = new Set<() => void>();

export function get(): AppState {
  return state;
}

let steppingBack = false;

function sameInspect(a: Inspect, b: Inspect): boolean {
  if (a === b) return true;
  if (!a || !b || a.type !== b.type) return false;
  if (a.type === "note" && b.type === "note") return a.draft.label === b.draft.label && a.draft.ref === b.draft.ref;
  return "id" in a && "id" in b && a.id === b.id;
}

export function update(patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)) {
  const prev = state;
  const delta = typeof patch === "function" ? patch(state) : patch;
  let next: AppState = { ...state, ...delta };
  // Automatically record view transitions in `navHist` (unless explicitly reset or popping back)
  if (!steppingBack && !("navHist" in delta) && prev.project && delta.view && delta.view !== prev.view) {
    const selChanged = "sel" in delta && delta.sel !== prev.sel;
    const step: NavStep = selChanged ? { view: prev.view, sel: prev.sel } : { view: prev.view };
    next = { ...next, navHist: [...prev.navHist.slice(-39), step] };
  }
  // Automatically record inspector transitions (person -> place -> person ...) in `inspectHist`
  if (!steppingBack && !("inspectHist" in delta) && prev.inspect && "inspect" in delta && delta.inspect && !sameInspect(prev.inspect, delta.inspect)) {
    next = { ...next, inspectHist: [...prev.inspectHist.slice(-39), prev.inspect] };
  }
  state = next;
  listeners.forEach((l) => l());
}

/** Opens the AI beside the view, with words to start from or as it was left. */
export function openAi(words = "", task?: AppState["aiTask"]) {
  update((s) => ({ aiOpen: true, aiFold: false, aiWords: words, aiCall: s.aiCall + 1, ...(task ? { aiTask: task } : {}), dialog: null, inspOpen: true, canvasInsp: true, canvasBare: false }));
}

/** Opens it with a finding of the review; nothing is sent by that. */
export function explainFinding(key: string) {
  update({ aiFinding: key });
  openAi("", "finding");
}

/** Navigates back to the previous view (and restores the previous filter if that jump set one). */
export function navBack() {
  const { navHist, hist } = state;
  if (!navHist.length) return;
  const step = navHist[navHist.length - 1], last = hist[hist.length - 1];
  // A jump that set the filter stands in its history as well: taken back here, it is done there too
  const both = step.sel !== undefined && last?.view === step.view && last.sel === step.sel;
  steppingBack = true;
  try {
    update({
      ...step.was,
      view: step.view,
      viewer: null,
      ...(step.sel !== undefined ? { sel: step.sel } : {}),
      navHist: navHist.slice(0, -1),
      ...(both ? { hist: hist.slice(0, -1) } : {}),
    });
  } finally {
    steppingBack = false;
  }
}

/** Navigates back to the previous person, place or medium in the right-hand Inspector. */
export function inspectBack() {
  const { inspectHist } = state;
  if (!inspectHist.length) return;
  const prev = inspectHist[inspectHist.length - 1];
  steppingBack = true;
  try {
    update({
      inspect: prev,
      inspectHist: inspectHist.slice(0, -1),
      ...(CANVAS_VIEWS.includes(state.view) ? { canvasInsp: true } : { inspOpen: true }),
    });
  } finally {
    steppingBack = false;
  }
}

/** Switches the Graph view's focus person and pushes the previous focus onto `graphHist`. */
export function setGraphFocus(id: string, currentId?: string | null) {
  const prev = currentId ?? state.focus;
  if (prev === id) return;
  const hist = prev ? [...state.graphHist.slice(-29), prev] : state.graphHist;
  update({ focus: id, graphHist: hist, inspect: { type: "person", id }, inspOpen: true });
}

/** Steps back in the Graph focus history (one step by default, or directly to an earlier entry). */
export function graphBack(index?: number) {
  const { graphHist } = state;
  if (!graphHist.length) return;
  const i = index != null ? Math.max(0, Math.min(graphHist.length - 1, index)) : graphHist.length - 1;
  const target = graphHist[i];
  update({ focus: target, graphHist: graphHist.slice(0, i), inspect: { type: "person", id: target }, inspOpen: true });
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => void listeners.delete(l);
}

export function useApp(): AppState {
  return useSyncExternalStore(subscribe, get, get);
}

/** Subscribes to a single derived slice of `AppState`, re-rendering only when the selected value
 *  changes (`Object.is`). Prefer this over `useApp()` in leaf components to avoid unnecessary renders. */
export function useAppSelect<T>(select: (s: AppState) => T): T {
  return useSyncExternalStore(subscribe, () => select(state), () => select(state));
}

let toastN = 0;
let toastTimer: ReturnType<typeof setTimeout> | undefined;

/** A short message at the bottom; disappears by itself. With `undo`, stays a little longer. */
export function toast(text: string, undo?: () => void) {
  update({ toast: { text, n: ++toastN, undo } });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => update({ toast: null }), undo ? 5000 : 2800);
}
