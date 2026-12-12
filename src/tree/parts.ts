// The names of the family trees the tree canvas falls into (D27): the surname most of the people
// in a part carry. Two of one name are told apart by the first of the name in each: the highest
// person carrying it whose parents the file does not name.
import type { Data, Person } from "../data";
import type { TreeModel } from "./layout";

/** Per part its name; "" for a part too small for an area. */
export function partNames(d: Data, m: TreeModel, fallback: string): string[] {
  const names: Map<string, number>[] = Array.from({ length: m.parts.n }, () => new Map());
  for (let p = 0; p < m.people; p++) {
    const k = m.part[p], sur = d.P[m.who[p]].sur;
    if (k >= 0 && m.parts.slot[k] >= 0 && sur) names[k].set(sur, (names[k].get(sur) ?? 0) + 1);
  }
  const sur = names.map((of, k) => (m.parts.slot[k] < 0 ? "" : ([...of].sort((a, b) => b[1] - a[1])[0]?.[0] ?? fallback)));
  const twice = new Set(sur.filter((x, k) => x && sur.indexOf(x) !== k));
  const first: (Person | null)[] = sur.map(() => null), firstRow = sur.map(() => Infinity);
  if (twice.size)
    for (let p = 0; p < m.people; p++) {
      const k = m.part[p], q = d.P[m.who[p]];
      if (k < 0 || !twice.has(sur[k]) || q.sur !== sur[k] || !q.given) continue;
      const row = m.row[p] + (q.famc ? 0.5 : 0) + (q.sex === "M" ? 0 : 0.25);
      if (row < firstRow[k]) (firstRow[k] = row), (first[k] = q);
    }
  return sur.map((x, k) => (x && first[k] ? `${x} (${first[k]!.given.split(" ")[0]})` : x));
}
