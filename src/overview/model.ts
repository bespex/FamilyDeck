// The overview's content (docs/uebersicht.md): every view has one module that says its main point in
// a sentence and a picture and leads into the view. A module is worked out once, as values, and drawn
// twice: compact and as a chapter of the profile. Nothing here knows the language or the app's state,
// so a test can ask what a module says about an invented family.

import type { MediaList, ProjectInfo } from "../backend";
import type { Data } from "../data";
import type { Selected } from "../select";
import { yearText } from "../i18n";
import type { MediaTab, Sel, View } from "../store";

/** A statement about a group of people needs this many of them (P6): below, no sentence that sounds firm. */
export const MIN_GROUP = 20;
/** Below this, a bar is drawn as an outline only: thin, no statement (docs/statistik.md section 3). */
export const MIN_THIN = 5;
/** A migration between two regions needs this many people. */
export const MIN_MOVE = 5;
/** Below this change a figure "stayed the same". */
export const SAME = 0.05;

export type ModuleId = "who" | "when" | "where" | "kin" | "check" | "life" | "cmp" | "media";

/** Where a click on an element leads: into a view, narrowed by a condition, or to one thing. */
export type Target =
  | { view: View; sel?: Sel }
  | { person: string }
  /** A place: its details in the side bar, from where its people and the map are one click away. */
  | { place: string }
  /** The graph, drawn for this person. */
  | { graph: string }
  | { media: MediaTab }
  /** One medium, shown large. */
  | { viewer: number }
  /** The review, narrowed to one kind of item. */
  | { review: string }
  /** The comparison of these two groups. */
  | { compare: [Sel, Sel] }
  /** The import report: the chapter "The file" of the profile. */
  | { report: true }
  /** The dialog of the time window (T111). */
  | { window: true };

/** A value of a sentence. Drawn in the form of the language; with `to` it is an entry like the
 *  figures of the picture (rule 6). */
export interface Part {
  v: string | number;
  /** Counted with its noun, singular and plural: "3 births". */
  noun?: [string, string?];
  /** Decimal places of an average. */
  digits?: number;
  /** A group of people, named as the selection bar names it; `v` stays empty. */
  sel?: Sel;
  /** A person, by name; `v` stays empty. */
  person?: string;
  to?: Target;
  /** What the value stands for in full, when the sentence names it short: the tooltip says it. */
  tip?: string;
}

/** A sentence: the English template (the key for `t()`) and its values. A year is a string, so it
 *  is not written like a count. */
export interface Sentence {
  key: string;
  values?: Record<string, Part | string | number>;
}

export const year = (y: number, to?: Target): Part => ({ v: yearText(y), to });
export const counted = (n: number, one: string, many?: string, to?: Target): Part => ({ v: n, noun: [one, many], to });

/** What a module says. `pic` is what its picture draws, different for every module. */
export interface Content<P = unknown> {
  id: ModuleId;
  head: Sentence;
  /** One to three explaining sentences; only the profile shows them. */
  say: Sentence[];
  /** What the statement rests on and what is not counted (P6). */
  basis: Sentence[];
  pic: P;
}

/** What a module may know beside the people: the project, and what the user set. */
export interface Context {
  /** The year the figures end with. */
  thisYear: number;
  /** Places have coordinates (the demo project; a real one from E5 on). */
  coords: boolean;
  start: { id: string; chosen: boolean } | null;
  /** The second group of the comparison, if the user chose one. */
  cmpB: Sel | null;
  sel: Sel;
  project: ProjectInfo | null;
  media: MediaList | null;
  /** The demo project: its own data (research status) exist. */
  demo: boolean;
}

export type Build<P> = (d: Data, s: Selected, c: Context) => Content<P>;

/** The modules in the order of the profile, each with the view it leads into and the question it answers. */
export const MODULES: { id: ModuleId; view: View; label: string; question: string }[] = [
  { id: "when", view: "trend", label: "When", question: "When did they live?" },
  { id: "where", view: "map", label: "Where", question: "Where did they live, where did they go?" },
  { id: "who", view: "people", label: "Who", question: "Who belongs to them?" },
  { id: "life", view: "stats", label: "How they lived", question: "How did lives change?" },
  { id: "kin", view: "graph", label: "Kinship", question: "How far does the line reach?" },
  { id: "check", view: "review", label: "Open", question: "What is to be cleared up?" },
  { id: "cmp", view: "compare", label: "Comparison", question: "In what do lines differ?" },
  { id: "media", view: "media", label: "Handed down", question: "Which pictures and documents are there?" },
];

/** The year of birth, where the file gives one. */
export const bornIn = (p: { by: number | null; bq: string }) => (p.by != null && p.bq !== "none" ? p.by : null);
