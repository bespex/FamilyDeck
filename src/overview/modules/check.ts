// Open: what is to be cleared up. The items of the review that concern the selection by kind, how
// many people have date and place of birth, and what the import report names.

import { reviewOf, REVIEW_KINDS } from "../../review";
import type { Build, Sentence, Target } from "../model";
import { counted } from "../model";

/** One of the three figures of what is recorded, always shown however good they are. */
export interface Recorded {
  /** Key of the label, e.g. "with date and place of birth". */
  label: string;
  /** Share among `of` people; `null` if none can have it. */
  share: number | null;
  /** How many of them it is about, e.g. the dead for a date of death. */
  of: number;
  /** Those who lack it, as a condition of the selection. */
  lack?: Target;
}

export interface CheckPic {
  /** Share of the people with date and place of birth. */
  full: number;
  /** Birth, death and sources: what the file records about the people. */
  recorded: Recorded[];
  /** Each kind of review item and how many, most frequent first. */
  kinds: [string, number][];
  gaps: { nobirth: number; noplace: number };
  /** Problems the import report names; 0 in the demo project. */
  problems: number;
}

let last: { d: unknown; items: ReturnType<typeof reviewOf> } | null = null;

export const check: Build<CheckPic> = (d, s, c) => {
  // The review of the whole project is the same for every selection
  if (last?.d !== d) last = { d, items: reviewOf(d) };
  const items = last.items.filter((i) => s.ids.has(i.p));
  const kinds = REVIEW_KINDS.map((k) => [k, items.filter((i) => i.kind === k).length] as [string, number]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]);
  const n = s.people.length;
  const nobirth = s.people.filter((p) => p.bq === "none").length;
  const noplace = s.people.filter((p) => !p.bp).length;
  const full = n ? s.people.filter((p) => p.bq !== "none" && p.bp).length / n : 0;
  const problems = c.demo ? 0 : (c.project?.problemCount ?? 0);
  // A date of death only for those who died; the living cannot have one
  const dead = s.people.filter((p) => !p.living);
  const share = (k: number, of: number) => (of ? k / of : null);
  const recorded: Recorded[] = [
    { label: "with date and place of birth", share: n ? full : null, of: n, lack: { view: "people", sel: { quality: "nobirth" } } },
    { label: "of the dead with date of death", share: share(dead.filter((p) => p.dy != null && p.dq !== "none").length, dead.length), of: dead.length, lack: { view: "people", sel: { crit: { "no-death": { v: true } } } } },
    { label: "with at least one source", share: share(s.people.filter((p) => (p.cites ?? 0) > 0).length, n), of: n, lack: { view: "people", sel: { crit: { "no-citation": { v: true } } } } },
  ];

  const say: Sentence[] = [];
  if (n) say.push({ key: "{q} % of the people have date and place of birth.", values: { q: Math.round(full * 100) } });
  if (problems) say.push({ key: "Reading the file met {problems}.", values: { problems: counted(problems, "problem", "problems", { report: true }) } });
  const basis: Sentence[] = [{ key: "Looked for: death before birth, a year in the future, unusual or impossible ages of the parents at a birth and at a marriage, an age over 100." }];
  if (!c.demo) basis.push({ key: "Uncertain matches after a new version of the file follow with the re-import (E3)." });
  return {
    id: "check",
    head: items.length ? { key: "{points} to review", values: { points: counted(items.length, "item", "items", { view: "review" }) } } : { key: "Nothing open" },
    say,
    basis,
    pic: { full, recorded, kinds, gaps: { nobirth, noplace }, problems },
  };
};
