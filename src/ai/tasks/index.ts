// The helpers of the AI's column (T134, T142, docs/ki.md section 6): each is one file that brings its words,
// its request and how the answer shows. Sending, the releases, the destination and cancelling are
// the column's (src/components/AiColumn.tsx).

import type { ComponentType } from "react";
import type { Draft } from "../release";
import { askTask } from "./ask";
import { filterTask } from "./filter";

/** What the question is asked beside: people it may mean by "they" or "she" (docs/ki-ansichten.md
 *  section 3). `text` goes out and names nobody; `label` is the user's. */
export interface Beside {
  id: "filter" | "person";
  label: string;
  text: string;
  ids: string[];
}

export interface Task<Keep = unknown, Answer = unknown> {
  id: string;
  /** Keys of `t`. */
  title: string;
  hint: string;
  /** At most four, taken over by a click. */
  examples: string[];
  /** The request for the user's words, and what the app keeps to read the answer. `living`: those who
   *  may be alive are released; `picks`: the user's choices where a name fits several. */
  prepare: (words: string, living: boolean, picks: Record<string, string>, beside: Beside[]) => { draft: Draft; keep: Keep };
  /** The request for words that go on from an answer (T141). */
  follow: (words: string, living: boolean, picks: Record<string, string>, old: { answer: Answer; keep: Keep }, beside: Beside[]) => { draft: Draft; keep: Keep };
  /** Takes what stands beside it into account. */
  beside?: boolean;
  /** For a helper that asks more than once: what to ask next after an answer, `null` when it was the last. */
  next?: (answer: Answer, keep: Keep) => { draft: Draft | null; keep: Keep };
  /** What was done so far, while it still asks. */
  Progress?: ComponentType<{ keep: Keep }>;
  Answer: ComponentType<{ answer: Answer; keep: Keep; /** Left out for an answer the talk has gone past. */ again?: (picks: Record<string, string>) => void }>;
}

export const TASKS = { filter: filterTask as Task, ask: askTask as Task } as const;
export type TaskId = keyof typeof TASKS;
