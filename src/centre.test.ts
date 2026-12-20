import { expect, test } from "vitest";
import { Builder } from "./testdata/families";
import { centreOf } from "./centre";
import type { DatasetEvent } from "./backend";

const ev = (kind: string, year: number, place: string): DatasetEvent => ({ kind, label: null, year, quality: "exact", day: null, text: null, place, value: null, citations: 0 }) as DatasetEvent;

// Three villages in three districts; the moves of the generations as the map, the overview and the
// filter "move" count them (D44)
function village() {
  const b = new Builder();
  const [his, hers, far] = [b.place("h", "Heimdorf", "Heimkreis"), b.place("b", "Brautdorf", "Brautkreis"), b.place("f", "Fernstadt", "Fernkreis")];
  return { b, his, hers, far };
}

test("centre: a wedding in the bride's village with the children born at home is no move", () => {
  const { b, his, hers } = village();
  const hp = [b.person("M", "Hinrich", "Heim", [ev("birth", 1770, his)]), b.person("F", "Hanna", "Alt", [ev("birth", 1772, his)])];
  const bp = [b.person("M", "Berend", "Braut", [ev("birth", 1770, hers)]), b.person("F", "Berta", "Alt", [ev("birth", 1772, hers)])];
  const he = b.person("M", "Jan", "Heim", [ev("birth", 1800, his), ev("death", 1860, his)]);
  const she = b.person("F", "Gesche", "Braut", [ev("birth", 1802, hers), ev("death", 1870, his)]);
  b.child(b.family(hp[0], hp[1], 1798, his), he);
  b.child(b.family(bp[0], bp[1], 1800, hers), she);
  const f = b.family(he, she, 1825, hers);
  [1826, 1829, 1832].forEach((y, i) => b.child(f, b.person("U", `Kind${i}`, "Heim", [ev("birth", y, his)])));
  const d = b.data();
  const [jan, gesche] = [d.PI[he.id], d.PI[she.id]];
  // Both lived where the children were born, not where they married
  expect(centreOf(jan, d.PI, d.FI, d.PLACES)).toMatchObject({ pl: his, by: "children", y: 1826 });
  expect(centreOf(gesche, d.PI, d.FI, d.PLACES)).toMatchObject({ pl: his, by: "children" });
  // He stayed; she moved from her parents' village to his
  expect(d.MOVE_OF[jan.id]).toBeUndefined();
  expect(d.MOVE_OF[gesche.id]).toMatchObject({ from: hers, to: his, start: "parents", by: "children" });
  // The map's stations of a life make no way to the wedding and back either (D52)
  expect(d.TRIPS.some((m) => m.p === jan.id && (m.to === hers || m.from === hers))).toBe(false);
});

test("centre: a wedding alone places a person, but makes no move", () => {
  const { b, his, far } = village();
  const p = b.person("M", "Tjark", "Fern", [ev("birth", 1800, his), ev("marriage", 1825, far)]);
  const d = b.data();
  expect(centreOf(d.PI[p.id], d.PI, d.FI, d.PLACES)).toMatchObject({ pl: far, by: "marriage" });
  expect(d.MOVE_OF[p.id]).toBeUndefined();
});

test("centre: a generation moves from where the parents lived to where the children lived", () => {
  const { b, his, hers, far } = village();
  const [fa, mo] = [b.person("M", "Onno", "Wander", [ev("death", 1850, his)]), b.person("F", "Okka", "Alt", [])];
  const fam = b.family(fa, mo, 1800, hers);
  // Born in the village of the mother's family, but the parents lived where their children were born
  const son = b.person("M", "Eilt", "Wander", [ev("birth", 1801, hers), ev("residence", 1835, far), ev("death", 1880, far)]);
  b.child(fam, son);
  b.child(fam, b.person("F", "Tomke", "Wander", [ev("birth", 1804, his)]));
  b.child(fam, b.person("F", "Imke", "Wander", [ev("birth", 1807, his)]));
  const d = b.data();
  expect(d.MOVE_OF[son.id]).toMatchObject({ from: his, to: far, start: "parents", by: "residence", y: 1835 });
  // The sisters stayed in the parents' village: no centre of their own, no move
  expect(d.MOVES.map((m) => m.p)).toEqual([son.id]);
});
