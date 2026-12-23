// The helpers of the AI window (T134, docs/ki.md section 6): each is one file that brings its words,
// its request and how the answer shows. Sending, the releases, the destination and cancelling are
// the window's (src/components/AiWindow.tsx).

import type { ComponentType } from "react";
import type { Draft } from "../release";
import { filterTask } from "./filter";

export interface Task<Keep = unknown, Answer = unknown> {
  id: string;
  /** Keys of `t`. */
  title: string;
  hint: string;
  /** At most four, taken over by a click. */
  examples: string[];
  /** The request for the user's words, and what the app keeps to read the answer. */
  prepare: (words: string) => { draft: Draft; keep: Keep };
  Answer: ComponentType<{ answer: Answer; keep: Keep; close: () => void }>;
}

export const TASKS = { filter: filterTask as Task } as const;
export type TaskId = keyof typeof TASKS;
