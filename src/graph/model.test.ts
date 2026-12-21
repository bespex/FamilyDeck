import { expect, test } from "vitest";
import type { Family, Person } from "../data";
import { t } from "../i18n";
import { buildAncestors, buildBloodConnectionGraph, buildDescendants, buildEgo, buildHourglass, commonAncestorInfo, commonAncestors, findPaths, lifeOverlap, relationLabel } from "./model";

const mkP = (id: string, sex: "M" | "F", by: number | null, dy: number | null, famc: string | null = null, fams: string[] = []): Person =>
  ({ id, xref: id, sex, given: id, sur: "Test", famc, fams, tags: [], by, bq: by == null ? "none" : "exact", dy: dy ?? undefined, dq: dy == null ? "none" : "exact", occ: "", ev: [], places: new Set(), regions: new Set(), media: 0, cites: 0 }) as unknown as Person;

const mkF = (id: string, h: string | null, w: string | null, ch: string[], y: number | null = null): Family =>
  ({ id, h, w, ch, y }) as unknown as Family;

function sampleFamily() {
  // gp1 + gp2 -> father (f) + uncle (u)
  // f + m -> ego (e) + sib (s)
  // u + aunt -> cousin (c)
  // e + wife -> child (k)
  const ps = [
    mkP("gp1", "M", 1840, 1910, null, ["fgp"]),
    mkP("gp2", "F", 1844, 1920, null, ["fgp"]),
    mkP("f", "M", 1870, 1945, "fgp", ["fp"]),
    mkP("m", "F", 1874, 1955, null, ["fp"]),
    mkP("u", "M", 1872, 1940, "fgp", ["fu"]),
    mkP("aunt", "F", 1876, 1950, null, ["fu"]),
    mkP("e", "M", 1900, 1980, "fp", ["fe"]),
    mkP("s", "F", 1903, 1985, "fp", []),
    mkP("c", "F", 1902, 1978, "fu", []),
    mkP("wife", "F", 1904, 1990, null, ["fe"]),
    mkP("k", "M", 1930, 2010, "fe", []),
  ];
  const PI = Object.fromEntries(ps.map((p) => [p.id, p]));
  const FI = {
    fgp: mkF("fgp", "gp1", "gp2", ["f", "u"], 1868),
    fp: mkF("fp", "f", "m", ["e", "s"], 1898),
    fu: mkF("fu", "u", "aunt", ["c"], 1900),
    fe: mkF("fe", "e", "wife", ["k"], 1928),
  };
  return { PI, FI };
}

test("relationLabel names direct ancestors, descendants, siblings, cousins and partners", () => {
  const d = sampleFamily();
  expect(relationLabel(d, "e", "e")).toBe(t("Focus person"));
  expect(relationLabel(d, "e", "f")).toBe(t("Father"));
  expect(relationLabel(d, "e", "gp2")).toBe(t("Grandmother"));
  expect(relationLabel(d, "e", "s")).toBe(t("Sister"));
  expect(relationLabel(d, "e", "u")).toBe(t("Uncle"));
  expect(relationLabel(d, "e", "c")).toBe(t("Cousin (f)"));
  expect(relationLabel(d, "e", "wife")).toBe(t("Wife / partner"));
  expect(relationLabel(d, "e", "k")).toBe(t("Son"));
});

test("lifeOverlap computes simultaneous years alive", () => {
  const d = sampleFamily();
  // ego 1900..1980, grandfather 1840..1910 -> 10 years (1900..1910)
  expect(lifeOverlap(d.PI.e, d.PI.gp1, 2026)).toEqual({ years: 10, from: 1900, to: 1910 });
  // child 1930..2010, grandfather 1840..1910 -> no overlap
  expect(lifeOverlap(d.PI.k, d.PI.gp1, 2026)).toBeNull();
});

test("findPaths finds shortest connection between cousins via common grandparents", () => {
  const d = sampleFamily();
  const paths = findPaths(d, "e", "c", 4);
  expect(paths.length).toBeGreaterThanOrEqual(2); // via gp1 and via gp2
  expect(paths[0].steps.map((s) => s.id)).toEqual(["e", "f", "gp1", "u", "c"]);
  const ca = commonAncestors(d, "e", "c");
  expect(ca.map((x) => x.id).sort()).toEqual(["gp1", "gp2"]);
});

test("layouts build ancestors, descendants, hourglass and ego cleanly", () => {
  const d = sampleFamily();
  const anc = buildAncestors(d, "e", 3);
  expect(anc.stats?.possible).toBe(6); // 2 + 4
  expect(anc.stats?.filled).toBe(4); // f, m, gp1, gp2
  expect(anc.stats?.deadEnds).toBeGreaterThanOrEqual(1);

  const desc = buildDescendants(d, "gp1", 3);
  expect(desc.nodes.map((n) => n.pid)).toContain("e");
  expect(desc.nodes.map((n) => n.pid)).toContain("c");

  const hg = buildHourglass(d, "e", 3, 2);
  expect(hg.nodes.filter((n) => n.kind === "focus")).toHaveLength(1);
  expect(hg.nodes.map((n) => n.pid)).toContain("gp1");
  expect(hg.nodes.map((n) => n.pid)).toContain("k");

  const ego = buildEgo(d, "e");
  expect(ego.nodes.map((n) => n.pid).sort()).toEqual(["e", "f", "k", "m", "s", "wife"]);
});

test("blood connection graph puts parents to the right, children to the left, and names common ancestors", () => {
  const d = sampleFamily();
  const ca = commonAncestorInfo(d, "e", "c", 10);
  expect(ca.map((x) => x.id).sort()).toEqual(["gp1", "gp2"]);
  expect(ca[0].roleA).toBe(ca[0].roleB);

  const g = buildBloodConnectionGraph(d, "e", "c", 10)!;
  expect(g).not.toBeNull();
  const nodeOf = (id: string) => g.nodes.find((n) => n.pid === id)!;
  // Ego (e) and cousin (c) are in the same leftmost column; father/uncle in the middle; grandparents on the right
  expect(nodeOf("e").x).toBe(nodeOf("c").x);
  expect(nodeOf("f").x).toBeGreaterThan(nodeOf("e").x);
  expect(nodeOf("gp1").x).toBeGreaterThan(nodeOf("f").x);
});
