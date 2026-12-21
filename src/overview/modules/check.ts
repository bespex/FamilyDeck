// Open: what is to be cleared up. Combines plausibility findings with place issues and the current
// clearance progress (usr_review_state / usr_fix), alongside the three core record shares.

import { MAX_AGE } from "../../age";
import { reviewOf, reviewProgress, REVIEW_KINDS } from "../../review";
import type { Build, Sentence, Target } from "../model";
import { counted } from "../model";

/** One of the three figures of what is recorded, always shown however good they are. */
export interface Recorded {
  label: string;
  share: number | null;
  of: number;
  lack?: Target;
}

export interface CheckPic {
  full: number;
  recorded: Recorded[];
  /** Each kind of plausibility finding and how many, most frequent first. */
  kinds: [string, number][];
  /** Places that need attention (ambiguous location, near-match typo, or open location). */
  placeIssues: number;
  /** Cleared review items (fixed or marked cleared), and overall progress share if any exist. */
  cleared: number;
  totalActionable: number;
  gaps: { nobirth: number; noplace: number };
  problems: number;
}

let last: { d: unknown; items: ReturnType<typeof reviewOf> } | null = null;

export const check: Build<CheckPic> = (d, s, c) => {
  if (last?.d !== d) last = { d, items: reviewOf(d) };
  const items = last.items.filter((i) => s.ids.has(i.p));
  const kinds = REVIEW_KINDS.map((k) => [k, items.filter((i) => i.kind === k).length] as [string, number]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]);

  // Count places referenced by the selected people that still need a decision
  const selPlaces = new Set<string>();
  s.people.forEach((p) => p.places.forEach((pid) => selPlaces.add(pid)));
  let unsure = 0, approx = 0, whyHard = 0;
  for (const pid of selPlaces) {
    const pl = d.PLACES[pid];
    if (!pl) continue;
    if (pl.unsure) unsure++;
    else if (pl.approx) approx++;
    else if (pl.why === "contradicted" || pl.why === "far") whyHard++;
  }
  const placeIssues = unsure + approx + whyHard;

  const prog = reviewProgress({
    items,
    placeCounts: { actionable: placeIssues, hard: whyHard, soft: 0 },
    reviewStates: d.reviewStates ?? [],
    fixes: d.fixes ?? [],
  });
  const openTotal = items.length + placeIssues;

  const n = s.people.length;
  const nobirth = s.people.filter((p) => p.bq === "none").length;
  const noplace = s.people.filter((p) => !p.bp).length;
  const full = n ? s.people.filter((p) => p.bq !== "none" && p.bp).length / n : 0;
  const problems = c.demo ? 0 : (c.project?.problemCount ?? 0);
  const dead = s.people.filter((p) => !p.living);
  const share = (k: number, of: number) => (of ? k / of : null);
  const recorded: Recorded[] = [
    { label: "with date and place of birth", share: n ? full : null, of: n, lack: { view: "people", sel: { quality: "nobirth" } } },
    { label: "of the dead with date of death", share: share(dead.filter((p) => p.dy != null && p.dq !== "none").length, dead.length), of: dead.length, lack: { view: "people", sel: { crit: { "no-death": { v: true } } } } },
    { label: "with at least one source", share: share(s.people.filter((p) => (p.cites ?? 0) > 0).length, n), of: n, lack: { view: "people", sel: { crit: { "no-citation": { v: true } } } } },
  ];

  const say: Sentence[] = [];
  if (n) say.push({ key: "{q} % of the people have date and place of birth.", values: { q: Math.round(full * 100) } });
  if (prog.cleared > 0 && prog.total > 0) {
    say.push({
      key: "{cleared} already cleared ({q} %).",
      values: { cleared: counted(prog.cleared, "item", "items", { view: "review" }), q: Math.round((prog.cleared / prog.total) * 100) },
    });
  }
  if (problems) say.push({ key: "Reading the file met {problems}.", values: { problems: counted(problems, "problem", "problems", { report: true }) } });
  const basis: Sentence[] = [
    { key: "Looked for: death before birth, a year in the future, unusual or impossible ages of parents and at marriage, an age over {max}, and uncertain places.", values: { max: MAX_AGE } },
  ];
  return {
    id: "check",
    head: openTotal ? { key: "{points} to review", values: { points: counted(openTotal, "item", "items", { view: "review" }) } } : { key: "Nothing open" },
    say,
    basis,
    pic: { full, recorded, kinds, placeIssues, cleared: prog.cleared, totalActionable: prog.total, gaps: { nobirth, noplace }, problems },
  };
};
