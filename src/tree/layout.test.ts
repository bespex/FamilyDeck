import { expect, test } from "vitest";
import { grown, researched, tiny } from "../testdata/families";
import { GEO, layout, PLACE, type TreeInput, type TreeModel } from "./layout";

// Small invented graphs: people by letter, families as [husband, wife, ...children]
function graph(people: string, families: string[]): TreeInput {
  const P = people.split("").map((id) => ({ id, sex: "U" as const, famc: null as string | null, fams: [] as string[] }));
  const by = Object.fromEntries(P.map((p) => [p.id, p]));
  const F = families.map((s, i) => {
    const [h, w, ...ch] = s.split("");
    const id = `f${i}`;
    for (const q of [h, w]) by[q]?.fams.push(id);
    for (const c of ch) if (by[c] && !by[c].famc) by[c].famc = id;
    return { id, h: h === "-" ? null : h, w: w === "-" ? null : w, ch };
  });
  return { P, F };
}
const at = (d: TreeInput, id: string) => d.P.findIndex((p) => p.id === id);

/** What must hold for every tree: everybody has a place, nobody overlaps, children stand below. */
function sound(d: TreeInput, m: TreeModel) {
  expect(m.people).toBe(d.P.length);
  // Every further place belongs to somebody, and the places of one person form a ring
  for (let k = m.people; k < m.n; k++) {
    expect(m.kind[k]).not.toBe(PLACE.SELF);
    let q = m.twin[k], steps = 0;
    while (q !== k && steps++ < 10) q = m.twin[q];
    expect(q).toBe(k);
    expect(m.twin[m.who[k]]).toBeGreaterThanOrEqual(0);
  }
  expect(m.rowIds.reduce((k, ids) => k + ids.length, 0)).toBe(m.n);
  for (const xs of m.rowX) for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeGreaterThanOrEqual(GEO.W + GEO.GS - 0.01);
  for (let p = 0; p < m.n; p++) {
    expect(Number.isFinite(m.X[p])).toBe(true);
    expect(m.rowIds[m.row[p]][m.pos[p]]).toBe(p);
  }
}
function childrenBelow(m: TreeModel) {
  for (let f = 0; f < m.fam.n; f++)
    for (const c of m.fam.ch[f]) for (const q of [m.fam.h[f], m.fam.w[f]]) if (q >= 0) expect(m.row[c]).toBeGreaterThan(m.row[q]);
}

test("the test families: everybody placed, no overlap, children below both parents", () => {
  for (const d of [tiny(), researched(), grown()]) {
    const m = layout(d);
    sound(d, m);
    childrenBelow(m);
  }
});

test("a couple stands side by side, the children in the row below around them", () => {
  const d = tiny();
  const m = layout(d);
  for (let f = 0; f < m.fam.n; f++) {
    expect(m.fam.adj[f]).toBe(1);
    const mid = (m.X[m.fam.a[f]] + m.X[m.fam.b[f]]) / 2;
    const xs = m.fam.ch[f].map((c) => m.X[c]);
    expect(m.fam.ch[f].every((c) => m.row[c] === m.fam.row[f] + 1)).toBe(true);
    expect(Math.min(...xs)).toBeLessThanOrEqual(mid);
    expect(Math.max(...xs)).toBeGreaterThanOrEqual(mid);
  }
});

test("a marriage across generations keeps children below both parents and the couple in one row", () => {
  // A+B have C and D; D+E have F; C marries his niece F, their child is G
  const d = graph("ABCDEFG", ["ABCD", "DEF", "CFG"]);
  const m = layout(d);
  sound(d, m);
  childrenBelow(m);
  expect(m.row[at(d, "C")]).toBe(m.row[at(d, "F")]);
});

test("a marriage across generations far up does not part those below from their siblings", () => {
  // As above; G marries X, who has parents P+Q and a sibling Y; their child S is the start
  const d = graph("ABCDEFGXYPQS", ["ABCD", "DEF", "CFG", "PQXY", "GXS"]);
  for (const start of ["S", undefined]) {
    const m = layout(d, start);
    sound(d, m);
    childrenBelow(m);
    expect(m.row[at(d, "X")]).toBe(m.row[at(d, "Y")]);
    expect(m.row[at(d, "X")]).toBe(m.row[at(d, "P")] + 1);
  }
});

test("the start person stands between its father's side on the left and its mother's on the right", () => {
  // F (parents A+B, sibling G) and M (parents C+D, sibling N) have S
  const d = graph("ABFGCDMNS", ["ABFG", "CDMN", "FMS"]);
  const m = layout(d, "S");
  sound(d, m);
  const x = (id: string) => m.X[at(d, id)];
  expect(x("F")).toBeLessThan(x("M"));
  for (const left of "ABG") for (const right of "CDN") expect(x(left)).toBeLessThan(x(right));
  expect(x("S")).toBeGreaterThan(x("G"));
  expect(x("S")).toBeLessThan(x("N"));
});

test("with second places the start person's line stands between the families of both sides", () => {
  // S: father F (A+B; siblings G, H), mother M (C+D; siblings N, O). A (P+Q; sibling R) married
  // B (I+J; siblings K, L): B stands with A and has a second place between K and L.
  const d = graph("ABFGHCDMNOSPQRIJKL", ["PQRA", "IJKBL", "ABGFH", "CDNMO", "FMS"]);
  const m = layout(d, "S");
  sound(d, m);
  const x = (id: string) => m.X[at(d, id)];
  const second = m.twin[at(d, "B")];
  expect(second).toBeGreaterThanOrEqual(m.people);
  expect(m.kind[second]).toBe(PLACE.SIBLING);
  // The family of the father's mother to the left of the start person's own line, the mother's to the right
  for (const id of "IJKL") expect(x(id)).toBeLessThan(Math.min(x("P"), x("R"), x("A")));
  expect(m.X[second]).toBeLessThan(x("A"));
  for (const id of "CDNO") expect(x(id)).toBeGreaterThan(x("S"));
  expect(x("A")).toBeLessThan(x("C"));
});

test("with second places the tree falls into parts, and in a row none reaches into another", () => {
  // B's own family is large enough to be a family tree of its own
  const d = graph("ABFGHCDMNOSPQRIJKLTUVWX", ["PQRA", "IJKBLTUVWX", "ABGFH", "CDNMO", "FMS"]);
  const m = layout(d, "S");
  const part = (id: string) => m.part[at(d, id)];
  // B's own family is a part of its own; B stands in it at the second place and with A in the other
  const second = m.twin[at(d, "B")];
  for (const id of "IJKLTUVWX") expect(part(id)).toBe(m.part[second]);
  for (const id of "PQRAFGHSCDMNO") expect(part(id)).toBe(part("B"));
  expect(m.part[second]).not.toBe(part("B"));
  expect(m.parts.n).toBe(2);
  expect([...m.parts.size].reduce((a, b) => a + b, 0)).toBe(m.n);
  for (let p = 0; p < m.n; p++)
    for (let k = 0; k < m.parts.n; k++) {
      const i = m.row[p] - m.parts.r0[k];
      if (k === m.part[p] || i < 0 || i >= m.parts.lo[k].length) continue;
      expect(m.X[p] + GEO.W <= m.parts.lo[k][i] || m.X[p] >= m.parts.hi[k][i]).toBe(true);
    }
  // The areas themselves keep apart too
  for (let a = 0; a < m.parts.n; a++)
    for (let b = a + 1; b < m.parts.n; b++)
      for (let r = Math.max(m.parts.r0[a], m.parts.r0[b]); r < Math.min(m.parts.r0[a] + m.parts.lo[a].length, m.parts.r0[b] + m.parts.lo[b].length); r++)
        expect(m.parts.hi[a][r - m.parts.r0[a]] <= m.parts.lo[b][r - m.parts.r0[b]] || m.parts.hi[b][r - m.parts.r0[b]] <= m.parts.lo[a][r - m.parts.r0[a]]).toBe(true);
  // A small family beside the family tree it married into counts to it
  const few = graph("ABFGHCDMNOSPQRIJKL", ["PQRA", "IJKBL", "ABGFH", "CDNMO", "FMS"]);
  const fm = layout(few, "S");
  for (const id of "IJKL") expect(fm.part[at(few, id)]).toBe(fm.part[at(few, "B")]);
  expect(fm.part[fm.twin[at(few, "B")]]).toBe(fm.part[at(few, "B")]);
  // Without second places there are no parts to set off
  const one = layout(d, "S", { twice: false });
  expect(one.parts.n).toBe(0);
  expect(one.part[0]).toBe(-1);
});

test("a mother who descends from the father's ancestors keeps her line on her side", () => {
  // A+B have C and D. C+E have F (the father). D+G have H, H+I have M (the mother). F+M have S.
  const d = graph("ABCDEFGHIMS", ["ABCD", "CEF", "DGH", "HIM", "FMS"]);
  const m = layout(d, "S");
  sound(d, m);
  childrenBelow(m);
  const x = (id: string) => m.X[at(d, id)];
  expect(x("F")).toBeLessThan(x("M"));
  expect(x("C")).toBeLessThan(x("H"));
  expect(m.row[at(d, "F")]).toBe(m.row[at(d, "M")]);
});

test("the rows stay together: the tree is hardly wider than its widest row", () => {
  const d = grown();
  const m = layout(d);
  const widest = Math.max(...m.rowIds.map((ids) => ids.length)) * (GEO.W + GEO.GAP);
  expect(m.width).toBeLessThan(1.5 * widest);
});

test("parents stand above their children, so the lines of neighbouring families lie beside each other", () => {
  // Families of descendants: every couple above its own children, one height for all lines
  for (const d of [tiny(), grown()]) {
    const m = layout(d);
    for (let f = 0; f < m.fam.n; f++) {
      const a = m.fam.a[f], b = m.fam.b[f];
      if (a < 0 || !m.fam.ch[f].length) continue;
      const parents = b >= 0 ? (m.X[a] + m.X[b]) / 2 : m.X[a];
      const xs = m.fam.ch[f].map((c) => m.X[c]);
      // Half a place is free everywhere (`give` in the layout)
      expect(parents).toBeGreaterThanOrEqual(Math.min(...xs) - GEO.W);
      expect(parents).toBeLessThanOrEqual(Math.max(...xs) + GEO.W);
    }
    expect(Math.max(...m.lanes)).toBe(1);
  }
  // A pedigree: two pairs of parents above every couple cannot both stand above it, but beside
  // each other, and two heights are enough
  expect(Math.max(...layout(researched()).lanes)).toBeLessThanOrEqual(2);
});

test("somebody listed as their own ancestor ends and still places everybody", () => {
  // A+B have C, C+D have A
  const d = graph("ABCD", ["ABC", "CDA"]);
  sound(d, layout(d));
});

test("unconnected parts and a person without any relation get a place", () => {
  const d = graph("ABCDEFX", ["ABC", "DEF"]);
  const m = layout(d);
  sound(d, m);
  expect(m.rows).toBe(2);
});

test("a further partner without parents or children stays beside the couple", () => {
  // A+B have C..F with wide families of their own; B also married X
  const d = graph("ABCDEFGHIJKLMNX", ["ABCDEF", "CGKL", "DHMN", "EI", "FJ", "BX"]);
  const m = layout(d);
  sound(d, m);
  expect(Math.abs(m.X[at(d, "X")] - m.X[at(d, "B")])).toBeLessThanOrEqual(2 * (GEO.W + GEO.GS));
});

test("what the file names but does not have is left out", () => {
  const d = graph("ABC", ["ABC"]);
  d.F[0].ch.push("gone");
  d.F.push({ id: "f9", h: "nobody", w: null, ch: ["C"] });
  const m = layout(d);
  sound(d, m);
  expect(m.fam.ch[0]).toEqual([at(d, "C")]);
  expect(m.fam.a[1]).toBe(-1);
});

test("an empty project", () => {
  const m = layout({ P: [], F: [] });
  expect([m.n, m.rows, m.width, m.height]).toEqual([0, 0, 0, 0]);
});

test("a child of two families stands below both pairs of parents, first with those the data names first", () => {
  // E is the child of A+B and, adopted, of C+D
  const d = graph("ABCDE", ["ABE", "CDE"]);
  const m = layout(d);
  sound(d, m);
  childrenBelow(m);
  const e = at(d, "E");
  expect(m.n).toBe(6);
  expect([m.who[5], m.kind[5], m.twin[5], m.twin[e]]).toEqual([e, PLACE.FAMILY, e, 5]);
  expect([m.fam.ch[0], m.fam.ch[1]]).toEqual([[e], [5]]);
  // The other way round when the data says so
  d.P[e].famc = "f1";
  expect(layout(d).fam.ch).toEqual([[5], [e]]);
});

test("a family without parents in the file does not take the child from one that has them", () => {
  const d = graph("ABC", ["--C", "ABC"]);
  const m = layout(d);
  sound(d, m);
  expect(m.n).toBe(3);
  expect(m.fam.ch[1]).toEqual([at(d, "C")]);
});

test("second places: only when asked for, and then the line to the parents goes to the second place", () => {
  for (const d of [researched(), grown()]) {
    expect(layout(d, null, { twice: false }).kind.includes(PLACE.SIBLING)).toBe(false);
    const m = layout(d);
    sound(d, m);
    childrenBelow(m);
    for (let k = m.people; k < m.n; k++)
      if (m.kind[k] === PLACE.SIBLING) {
        expect(m.fam.ch[m.famc[k]]).toContain(k);
        expect(m.fam.ch[m.famc[k]]).not.toContain(m.who[k]);
        expect(m.row[k]).toBe(m.row[m.who[k]]);
      }
  }
});

test("the lines to the children of neighbouring families run on different heights", () => {
  const m = layout(grown());
  const withChildren = [...Array(m.fam.n).keys()].filter((f) => m.fam.a[f] >= 0 && m.fam.ch[f].length);
  for (const f of withChildren)
    for (const g of withChildren)
      if (f < g && m.fam.row[f] === m.fam.row[g] && m.fam.lane[f] === m.fam.lane[g]) expect(m.fam.maxX[f] <= m.fam.minX[g] || m.fam.maxX[g] <= m.fam.minX[f]).toBe(true);
});

test("siblings stand side by side: nobody but their partners between them", () => {
  for (const d of [tiny(), researched(), grown()]) {
    const m = layout(d);
    for (let f = 0; f < m.fam.n; f++) {
      const ch = new Set(m.fam.ch[f]);
      const rows = new Set(m.fam.ch[f].map((c) => m.row[c]));
      for (const r of rows) {
        const pos = m.fam.ch[f].filter((c) => m.row[c] === r).map((c) => m.pos[c]);
        for (let i = Math.min(...pos); i <= Math.max(...pos); i++) {
          const q = m.rowIds[r][i];
          const partner = m.fams[q].some((g) => ch.has(m.fam.h[g]) || ch.has(m.fam.w[g]) || m.fams[q].some((h) => m.fams[m.fam.h[h]]?.concat(m.fams[m.fam.w[h]] ?? []).some((k) => ch.has(m.fam.h[k]) || ch.has(m.fam.w[k]))));
          expect(ch.has(q) || partner).toBe(true);
        }
      }
    }
  }
});

test("a house that marries among its kin for generations stays as wide as its people, not wider", () => {
  // Invented: 80 generations of a house whose men marry women of their own and the generation above,
  // with now and then a child listed in a second family. Families the rules cannot hold for push
  // round a circle; without a bound each try wandered off to the right until the work ran out, and
  // the tree stayed as far as it had come (here 673 boxes wide for 644 people, in a real royal house
  // a hundred times its width)
  let r = 7;
  const rnd = () => (r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const P: TreeInput["P"] = [], F: TreeInput["F"] = [];
  const person = (sex: "M" | "F") => (P.push({ id: `p${P.length}`, sex, famc: null, fams: [] }), P.length - 1);
  const rows: number[][] = [[...Array(30)].map((_, i) => person(i % 2 ? "F" : "M"))];
  for (let g = 1; g < 80; g++) {
    const prev = rows[g - 1], older = rows[g - 2] ?? prev;
    const men = prev.filter((p) => P[p].sex === "M");
    const women = [...prev, ...older].filter((p) => P[p].sex === "F");
    const kids: number[] = [];
    for (const h of men) {
      const w = women[Math.floor(rnd() * women.length)];
      const id = `f${F.length}`;
      F.push({ id, h: P[h].id, w: P[w].id, ch: [] });
      P[h].fams.push(id);
      P[w].fams.push(id);
      for (let k = 0; k < 2; k++) {
        const c = person(rnd() < 0.5 ? "M" : "F");
        F[F.length - 1].ch.push(P[c].id);
        P[c].famc ??= id;
        kids.push(c);
      }
      if (rnd() < 0.2 && F.length > 2) F[Math.floor(rnd() * (F.length - 1))].ch.push(P[kids[kids.length - 1]].id);
    }
    rows.push(kids.slice(0, 30));
  }
  const m = layout({ P, F });
  sound({ P, F }, m);
  expect(m.width).toBeLessThanOrEqual(P.length * GEO.PITCH);
});
