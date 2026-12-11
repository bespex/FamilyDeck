// Open: what is to be cleared up. The items of the review that concern the selection by kind, how
// many people have date and place of birth, and what the import report names.

import { reviewOf, REVIEW_KINDS } from "../../demo/select";
import type { Build, Sentence } from "../model";
import { counted } from "../model";

export interface CheckPic {
  /** Share of the people with date and place of birth. */
  full: number;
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

  const say: Sentence[] = [];
  if (n) say.push({ key: "{q} % of the people have date and place of birth.", values: { q: Math.round(full * 100) } });
  if (problems) say.push({ key: "Reading the file met {problems}.", values: { problems: counted(problems, "problem", "problems", { report: true }) } });
  const basis: Sentence[] = [{ key: "Looked for: death before birth, a child born before the mother or when she was under 15 or over 46, an age over 100." }];
  if (!c.demo) basis.push({ key: "Uncertain matches after a new version of the file follow with the re-import (E3)." });
  return {
    id: "check",
    head: items.length ? { key: "{points} to review", values: { points: counted(items.length, "item", "items", { view: "review" }) } } : { key: "Nothing open" },
    say,
    basis,
    pic: { full, kinds, gaps: { nobirth, noplace }, problems },
  };
};
