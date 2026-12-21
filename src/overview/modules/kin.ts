// Kinship: how far the line of the home person reaches. The ancestor fan has a field for every
// ancestor of seven generations, filled where the file knows the person.

import type { Build, Part, Sentence } from "../model";

export const FAN_GENERATIONS = 7;

export interface KinPic {
  root: string | null;
  /** The user named the start person; else it is the centre of the tree. */
  chosen: boolean;
  /** Generation 1 (parents) to 7: the ancestor of each field, father's side first, or `null`. */
  gens: (string | null)[][];
  /** For each unknown field whose child is known: that child. The graph opens there. */
  gapOf: Record<string, string>;
}

export const kin: Build<KinPic> = (d, _s, c) => {
  const basis: Sentence[] = [{ key: "Ancestors over {n} generations. Coloured: in the file. Dashed: a parent is missing here; a click opens the line in the graph. Pale: beyond such a gap." , values: { n: FAN_GENERATIONS } }];
  const root = c.start ? d.PI[c.start.id] : undefined;
  if (!root) return { id: "kin", head: { key: "No home person" }, say: [], basis, pic: { root: null, chosen: false, gens: [], gapOf: {} } };

  const gens: (string | null)[][] = [];
  const gapOf: Record<string, string> = {};
  let row: (string | null)[] = [root.id];
  for (let g = 1; g <= FAN_GENERATIONS; g++) {
    const next: (string | null)[] = [];
    row.forEach((id, i) => {
      const f = id && d.PI[id]?.famc ? d.FI[d.PI[id].famc!] : undefined;
      const parents = [f?.h ?? null, f?.w ?? null].map((x) => (x && d.PI[x] ? x : null));
      parents.forEach((x, k) => {
        if (!x && id) gapOf[`${g}:${i * 2 + k}`] = id;
        next.push(x);
      });
    });
    gens.push(next);
    row = next;
  }
  const known = gens.map((g) => g.filter(Boolean).length / g.length);
  const person: Part = { v: "", person: root.id, to: { person: root.id } };
  const say: Sentence[] = [{ key: c.start!.chosen ? "Home person: {person}." : "Home person: {person}, the centre of the tree; none is chosen.", values: { person } }];

  // The side the gaps lie on: fields in the father's half against the mother's
  const gaps = Object.keys(gapOf).map((k) => k.split(":").map(Number)).filter(([g]) => g > 1);
  const father = gaps.filter(([g, i]) => i < 2 ** g / 2).length;
  if (gaps.length >= 3 && father >= (gaps.length * 2) / 3) say.push({ key: "The gaps lie on the father's side." });
  else if (gaps.length >= 3 && gaps.length - father >= (gaps.length * 2) / 3) say.push({ key: "The gaps lie on the mother's side." });

  // Count pedigree collapse (implex) and dead ends across the fan
  const filledAll = gens.flat().filter((x): x is string => !!x);
  const implex = filledAll.length - new Set(filledAll).size;
  const deadEnds = new Set(Object.values(gapOf)).size;
  if (known[0] && deadEnds > 0 && implex > 0) {
    say.push({ key: "{dead} dead ends and {implex} implex across {n} generations.", values: { dead: deadEnds, implex, n: FAN_GENERATIONS } });
  } else if (known[0] && deadEnds > 0) {
    say.push({ key: "{dead} dead ends across {n} generations.", values: { dead: deadEnds, n: FAN_GENERATIONS } });
  }

  // The deepest generation of which at least half is known
  let deep = -1;
  known.forEach((k, i) => k >= 0.5 && (deep = i));
  const pic: KinPic = { root: root.id, chosen: c.start!.chosen, gens, gapOf };
  const head: Sentence = known[0] ? { key: "{p} % of generation {g} known", values: { p: Math.round(known[Math.max(0, deep)] * 100), g: Math.max(0, deep) + 1 } } : { key: "No ancestors of {person} known", values: { person } };
  return { id: "kin", head, say, basis, pic };
};
