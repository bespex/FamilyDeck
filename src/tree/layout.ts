// Where every person of the tree stands on the canvas (docs/baum-leinwand.md section 6): one row per
// generation, couples side by side, children below their parents. A pure function of the people and
// families; the renderer reads its flat arrays. It has to end and give everybody a place for any
// file: marriages across generations, unconnected parts, somebody listed as their own ancestor.

/** Sizes in the units of the tree: a person's box, the gap inside a couple and between others, the
 *  distance from one row to the next. */
export const GEO = { W: 150, H: 56, GS: 10, GAP: 26, PITCH: 160 } as const;
/** From this many places on a part of the tree is a family tree of its own, with an area and a title. */
export const AREA_MIN = 10;

/** What the layout needs of the people and families (`Data` fits). */
export interface TreeInput {
  P: { id: string; sex: "M" | "F" | "U"; famc: string | null; fams: string[] }[];
  F: { id: string; h: string | null; w: string | null; ch: string[] }[];
}

/** People and families by number (their place in `P` and `F`); -1 stands for nobody. */
export interface TreeModel {
  /** The places in the tree. The first `people` are the people themselves, by their number; further
   *  ones are second places of people shown twice. Everything below counts in places. */
  n: number;
  people: number;
  /** The person a place shows. */
  who: Int32Array;
  /** The next place of the same person, in a ring through all of them; -1 for the usual single place. */
  twin: Int32Array;
  /** What each place is (`PLACE`). */
  kind: Uint8Array;
  /** Left edge of each place, and its row. */
  X: Float32Array;
  row: Int16Array;
  /** The place of a person within its row. */
  pos: Int32Array;
  rows: number;
  /** Per row the people from left to right and their x, for the search by position. */
  rowIds: Int32Array[];
  rowX: Float32Array[];
  /** 0 male, 1 female, 2 unknown. */
  sex: Uint8Array;
  /** The family a person is a child of, the families it is a partner in. */
  famc: Int32Array;
  fams: number[][];
  fam: {
    n: number;
    h: Int32Array;
    w: Int32Array;
    ch: number[][];
    /** The partners as they stand, left and right; `b` is -1 for one parent or partners in two rows. */
    a: Int32Array;
    b: Int32Array;
    row: Int16Array;
    maxRow: Int16Array;
    minX: Float32Array;
    maxX: Float32Array;
    /** The partners stand next to each other. */
    adj: Uint8Array;
    /** The height at which the line to the children runs: families whose lines would lie on each
     *  other get different ones, 0 is the lowest. */
    lane: Int16Array;
  };
  /** Per row how many such heights the families in it need. */
  lanes: Int16Array;
  /** The part of the tree a place stands in: with second places the tree falls into family trees
   *  that no line joins, only somebody who stands in two of them. -1 where it does not (no second
   *  places). */
  part: Int16Array;
  parts: {
    n: number;
    /** Places in the part. */
    size: Int32Array;
    /** Its number among the parts large enough for an area (`AREA_MIN`), from left to right; -1 for the small. */
    slot: Int16Array;
    /** Its first row, and from there per row where its area lies, from left edge to right edge:
     *  where its people stand, small steps from row to row evened out. In a row no part reaches
     *  into another. */
    r0: Int16Array;
    lo: Float32Array[];
    hi: Float32Array[];
  };
  width: number;
  height: number;
}

const { W, H, GS, GAP, PITCH } = GEO;
// How often the rows are sorted and settled; measured on real trees, more changes little
const ORDER_ROUNDS = 8;
/** What a place is: the person itself, its second place among the siblings (it married into another
 *  branch), its place in a further family (adopted, step-parents, or named as a child twice). */
export const PLACE = { SELF: 0, SIBLING: 1, FAMILY: 2 } as const;

export interface TreeOptions {
  /** Whoever married far from the own siblings gets a second place among them (default: yes). */
  twice?: boolean;
}

/** `start`: the person the tree is read from; without one, the first of the file. */
export function layout(d: TreeInput, start?: string | null, { twice = true }: TreeOptions = {}): TreeModel {
  const n = d.P.length;
  const m = d.F.length;
  const pi = new Map(d.P.map((p, i) => [p.id, i]));
  const at = (id: string | null) => (id == null ? -1 : (pi.get(id) ?? -1));

  // The relations by number, without what the file names but does not have
  const fh = new Int32Array(m), fw = new Int32Array(m);
  const fch: number[][] = [];
  d.F.forEach((f, i) => {
    fh[i] = at(f.h);
    fw[i] = at(f.w);
    if (fw[i] === fh[i]) fw[i] = -1;
    fch.push([...new Set(f.ch.map(at))].filter((c) => c >= 0 && c !== fh[i] && c !== fw[i]));
  });
  // Room for further places per person (step 3b): one among the siblings, one per further family
  const cap = 2 * n + fch.reduce((k, ch) => k + ch.length, 0);
  const famc = new Int32Array(cap).fill(-1);
  const fams: number[][] = d.P.map(() => []);
  // A child counts for one family: the one the data puts first (by birth, where the file tells
  // adoption and step-parents apart), unless that one has no parent in the file and another has.
  // The further families get a place of their own for the child later.
  const fi = new Map(d.F.map((f, i) => [f.id, i]));
  const withParent = (f: number) => fh[f] >= 0 || fw[f] >= 0;
  const listed: number[][] = d.P.map(() => []);
  fch.forEach((ch, f) => ch.forEach((c) => listed[c].push(f)));
  const further: [number, number][] = [];
  listed.forEach((list, c) => {
    if (!list.length) return;
    const first = fi.get(d.P[c].famc ?? "") ?? -1;
    let main = list.includes(first) ? first : list[0];
    if (!withParent(main)) main = list.find(withParent) ?? main;
    famc[c] = main;
    for (const f of list) if (f !== main && withParent(f)) further.push([c, f]);
  });
  fch.forEach((ch, f) => (fch[f] = ch.filter((c) => famc[c] === f)));
  for (let f = 0; f < m; f++) for (const q of [fh[f], fw[f]]) if (q >= 0) fams[q].push(f);
  const spouse = (f: number, p: number) => (fh[f] === p ? fw[f] : fh[f]);

  // 1. Generations. First by walking the relations from the start person: partners share one,
  //    children are one below, parents one above. Where the file contradicts that (a marriage across
  //    generations or between relatives), the first answer won. Afterwards whoever stands too low
  //    moves up: parents above their highest child, a partner to the higher partner. Moving up
  //    reaches only the ancestors of the one marriage, and the cost is one family whose children
  //    stand in two rows. Moving down instead took every descendant along, and with each of them a
  //    partner who then stood below their own siblings, all the way down to the start person.
  const NONE = -32768;
  const gen = new Int16Array(cap).fill(NONE);
  const comps: number[][] = [];
  const s0 = at(start ?? null);
  for (let i = s0 >= 0 ? -1 : 0; i < n; i++) {
    const first = i < 0 ? s0 : i;
    if (gen[first] !== NONE) continue;
    const comp = [first];
    gen[first] = 0;
    const put = (q: number, v: number) => {
      if (q >= 0 && gen[q] === NONE) {
        gen[q] = v;
        comp.push(q);
      }
    };
    for (let j = 0; j < comp.length; j++) {
      const p = comp[j], g = gen[p];
      for (const f of fams[p]) {
        put(spouse(f, p), g);
        for (const c of fch[f]) put(c, g + 1);
      }
      if (famc[p] >= 0) {
        put(fh[famc[p]], g - 1);
        put(fw[famc[p]], g - 1);
      }
    }
    comps.push(comp);
  }
  // The limit ends a file in which somebody is their own ancestor: there no order is right
  const limit = Math.min(n, 400);
  for (let round = 0, changed = true; changed && round < limit; round++) {
    changed = false;
    for (let f = 0; f < m; f++) {
      const h = fh[f], w = fw[f];
      let g = 32767;
      for (const c of fch[f]) if (gen[c] - 1 < g) g = gen[c] - 1;
      if (h >= 0 && gen[h] < g) g = gen[h];
      if (w >= 0 && gen[w] < g) g = gen[w];
      if (h >= 0 && gen[h] > g) (gen[h] = g), (changed = true);
      if (w >= 0 && gen[w] > g) (gen[w] = g), (changed = true);
    }
  }
  // Then whoever stands lower than needed moves up too, with partners and, in turn, children:
  // directly below the parents (below the lower pair, where both partners have parents). Else the
  // parents who moved up leave their other children two rows below, and the lines to them run
  // through a row in which other people's children stand.
  {
    const group = Int32Array.from({ length: n }, (_, p) => p);
    const find = (p: number) => {
      while (group[p] !== p) p = group[p] = group[group[p]];
      return p;
    };
    for (let f = 0; f < m; f++) if (fh[f] >= 0 && fw[f] >= 0 && gen[fh[f]] === gen[fw[f]]) group[find(fh[f])] = find(fw[f]);
    const need = new Int16Array(n);
    for (let round = 0, changed = true; changed && round < limit; round++) {
      changed = false;
      need.fill(NONE);
      for (let p = 0; p < n; p++) {
        const f = famc[p];
        if (f < 0) continue;
        const g = Math.max(fh[f] >= 0 ? gen[fh[f]] : NONE, fw[f] >= 0 ? gen[fw[f]] : NONE);
        if (g !== NONE && g + 1 > need[find(p)]) need[find(p)] = g + 1;
      }
      for (let p = 0; p < n; p++) {
        const g = need[find(p)];
        if (g !== NONE && gen[p] > g) (gen[p] = g), (changed = true);
      }
    }
  }
  let R = 0;
  for (const comp of comps) {
    let min = 32767;
    for (const p of comp) if (gen[p] < min) min = gen[p];
    for (const p of comp) if ((gen[p] -= min) + 1 > R) R = gen[p] + 1;
  }

  // 2. Order in the rows, as units: a person with its partners. The walk starts at the start person
  //    and reads the tree like a pedigree, from left to right: what belongs to the father's side
  //    comes before the couple, what belongs to the mother's side after it, in every row. So the
  //    start person stands in the middle below its ancestors instead of at one edge. The walk keeps
  //    its own list of what is still to do: a long chain of marriages must not end in a stack overflow.
  const unit = new Int32Array(cap), off = new Float32Array(cap);
  const unitM: number[][] = [];
  const rowUnits: number[][] = Array.from({ length: R }, () => []);
  const claimed = new Uint8Array(n);
  const chainOf = (p: number) => {
    claimed[p] = 1;
    const left: number[] = [], right: number[] = [];
    // Further partners of a partner stand beyond that partner
    const grow = (q: number, list: number[]) => {
      for (const f of fams[q]) {
        const s = spouse(f, q);
        if (s >= 0 && !claimed[s] && gen[s] === gen[p]) {
          claimed[s] = 1;
          list.push(s);
          grow(s, list);
        }
      }
    };
    let toRight = true;
    for (const f of fams[p]) {
      const s = spouse(f, p);
      if (s < 0 || claimed[s] || gen[s] !== gen[p]) continue;
      claimed[s] = 1;
      const list = toRight ? right : left;
      toRight = !toRight;
      list.push(s);
      grow(s, list);
    }
    const chain = [...left.reverse(), p, ...right];
    // A couple reads father, mother: then his ancestors stand left and hers right
    if (chain.length === 2 && d.P[chain[0]].sex === "F" && d.P[chain[1]].sex === "M") chain.reverse();
    return chain;
  };
  // The start person's ancestors, and everybody who descends from one of them. Such a relative who
  // married into another branch must not open the way up to its own parents there: they are
  // ancestors' kin too and get their place when the walk comes to their side of the pedigree.
  // Otherwise half of the mother's side would stand in the middle of the father's.
  const direct = new Uint8Array(cap), blood = new Uint8Array(n);
  if (s0 >= 0) {
    const list = [s0];
    direct[s0] = 1;
    for (let i = 0; i < list.length; i++) {
      const f = famc[list[i]];
      if (f >= 0) for (const q of [fh[f], fw[f]]) if (q >= 0 && !direct[q]) (direct[q] = 1), list.push(q);
    }
    for (const q of list) blood[q] = 1;
    for (let i = 0; i < list.length; i++)
      for (const f of fams[list[i]]) for (const c of fch[f]) if (!blood[c]) (blood[c] = 1), list.push(c);
  }
  const todo: (() => void)[] = [];
  // `lean` says where the parents of a unit's members go: -1 all to the left of it, 1 all to the
  // right, 0 those of the left partners left and of the right partners right. The parents of the
  // start person are the middle (0); everything above the father leans left, above the mother
  // right. This is only where the sorting below starts from.
  const START = 2;
  const run = (p: number, lean: number) => {
    if (p < 0 || claimed[p]) return;
    const chain = chainOf(p), k = chain.length;
    const steps: (() => void)[] = [];
    const before = (i: number) => (lean === -1 ? true : lean === 1 ? false : i * 2 < k);
    // The parents of somebody, with them the siblings and everything further up
    const origin = (q: number, i: number) => () => {
      const f = famc[q];
      if (f < 0 || (blood[q] && !direct[q])) return;
      const up = lean === START ? 0 : lean !== 0 ? lean : before(i) ? -1 : 1;
      todo.push(() => run(fw[f], up), () => run(fh[f], up));
    };
    chain.forEach((q, i) => before(i) && steps.push(origin(q, i)));
    steps.push(() => {
      const u = unitM.length;
      unitM.push(chain);
      rowUnits[gen[p]].push(u);
      chain.forEach((q, i) => {
        unit[q] = u;
        off[q] = i * (W + GS);
      });
    });
    // An ancestor of the start person is placed on the way up from its own child, never on the way
    // down from its parents: where the mother descends from an ancestor of the father, her line
    // stays on her side, and one line crosses over to the common ancestors.
    for (const q of chain) for (const f of fams[q]) for (const c of fch[f]) steps.push(() => direct[c] || run(c, 0));
    chain.forEach((q, i) => before(i) || steps.push(origin(q, i)));
    for (let i = steps.length - 1; i >= 0; i--) todo.push(steps[i]);
  };
  const walk = (p: number, lean: number) => {
    run(p, lean);
    while (todo.length) todo.pop()!();
  };
  walk(s0, START);
  for (let p = 0; p < n; p++) if (famc[p] < 0) walk(p, 0);
  for (let p = 0; p < n; p++) walk(p, 0);

  // 3. Fewer crossings: in turns, each row is sorted by where the row above stands (the parents),
  //    then by where the row below stands (the children). A unit nobody pulls keeps its place.
  //    Without this, relatives stand far from each other, and the positions below tear the rows
  //    apart to bring them together: wide gaps and a tree several times as wide as its widest row.
  const uw = unitM.map((c) => c.length * (W + GS) - GS);
  const ux = new Float64Array(uw.length + cap);
  const pack = (r: number) => {
    let x = 0;
    for (const u of rowUnits[r]) {
      ux[u] = x;
      x += uw[u] + GAP;
    }
  };
  const cx = (p: number) => ux[unit[p]] + off[p] + W / 2;
  const coupleC = (f: number) => (fh[f] >= 0 && fw[f] >= 0 ? (cx(fh[f]) + cx(fw[f])) / 2 : cx(fh[f] >= 0 ? fh[f] : fw[f]));
  for (let r = 0; r < R; r++) pack(r);
  const reorder = (r: number, byParents: boolean) => {
    const list = rowUnits[r], k = list.length;
    const key = new Float64Array(k), keyed: number[] = [], loose = new Int8Array(k);
    for (let i = 0; i < k; i++) {
      let sum = 0, cnt = 0;
      for (const p of unitM[list[i]]) {
        if (byParents) {
          const f = famc[p];
          if (f >= 0 && (fh[f] >= 0 || fw[f] >= 0)) {
            sum += coupleC(f);
            cnt++;
          }
        } else
          for (const f of fams[p])
            for (const c of fch[f]) {
              sum += cx(c);
              cnt++;
            }
      }
      if (cnt) key[i] = sum / cnt;
      else loose[i] = 1;
      if (cnt || byParents) keyed.push(i);
    }
    if (byParents) {
      // Whom no parents place goes along with the siblings to the left, behind them: left where it
      // is, it could stand in the middle of a row of siblings. The first ones go before the next
      let last = NaN;
      for (const i of keyed) {
        if (!loose[i]) last = key[i];
        else key[i] = last;
      }
      last = NaN;
      for (let j = keyed.length - 1; j >= 0; j--) {
        const i = keyed[j];
        if (!loose[i]) last = key[i];
        else if (Number.isNaN(key[i])) (key[i] = last), (loose[i] = -1);
      }
      if (Number.isNaN(last)) keyed.length = 0;
    }
    const sorted = keyed.slice().sort((a, b) => key[a] - key[b] || loose[a] - loose[b] || a - b);
    const out = list.slice();
    keyed.forEach((slot, j) => (out[slot] = list[sorted[j]]));
    rowUnits[r] = out;
    pack(r);
  };
  const order = () => {
    for (let round = 0; round < ORDER_ROUNDS; round++) {
      for (let r = R - 2; r >= 0; r--) reorder(r, false);
      // Last by the parents: siblings share that place and end up side by side
      for (let r = 1; r < R; r++) reorder(r, true);
    }
  };
  order();

  // 3b. Further places. Siblings stand side by side, always: only then the lines from parents to
  //     children stay short and apart, and one can follow them. Who has parents in the tree and a
  //     partner who has parents too belongs to two rows of siblings. That fits where the two rows
  //     meet and the couple stands between them. Where it does not, one of the two gets a second
  //     place among the own siblings, which takes the line to the parents; the person itself goes
  //     on with partner and children, among the partner's siblings. That holds for the ancestors
  //     of the start person too.
  //     A child of a further family (adopted, step-parents) gets a place below those parents too.
  const who = new Int32Array(cap), twin = new Int32Array(cap).fill(-1), kind = new Uint8Array(cap);
  for (let p = 0; p < n; p++) who[p] = p;
  const famcTrue = famc.slice();
  let N = n;
  const place = (q: number, f: number, what: number, row: number) => {
    const k = N++, u = unitM.length;
    who[k] = q;
    kind[k] = what;
    twin[k] = twin[q] >= 0 ? twin[q] : q;
    twin[q] = k;
    famc[k] = famcTrue[k] = f;
    gen[k] = row;
    fams.push([]);
    unitM.push([k]);
    uw.push(W);
    unit[k] = u;
    while (R <= row) rowUnits.push([]), R++;
    const list = rowUnits[row], next = fch[f].find((c) => c !== q && gen[c] === row);
    list.splice(next === undefined ? list.length : list.indexOf(unit[next]) + 1, 0, u);
    return k;
  };
  for (const [c, f] of further) fch[f].push(place(c, f, PLACE.FAMILY, Math.max(fh[f] >= 0 ? gen[fh[f]] : 0, fw[f] >= 0 ? gen[fw[f]] : 0) + 1));
  const away = new Uint8Array(n);
  const PASSES = 8;
  const at2 = new Int32Array(unitM.length + cap);
  for (let pass = 0; pass <= PASSES; pass++) {
    if (pass || further.length) {
      for (let r = 0; r < R; r++) pack(r);
      order();
    }
    if (!twice || pass === PASSES) break;
    const picks: number[] = [];
    for (let r = 0; r < R; r++) {
      const list = rowUnits[r];
      list.forEach((u, i) => (at2[u] = i));
      const holds = (i: number, f: number) => i >= 0 && i < list.length && unitM[list[i]].some((x) => famc[x] === f);
      const siblings = (q: number) => fch[famc[q]].filter((c) => c !== q && gen[c] === r);
      for (let i = 0; i < list.length; i++) {
        const u = list[i];
        const from = unitM[u].filter((q) => q < n && !away[q] && famc[q] >= 0 && withParent(famc[q]));
        if (from.length < 2) continue;
        // Two partners with parents fit without a second place where the two rows of siblings meet
        // and the couple stands between them, whichever of the two rows is on which side
        const a = from[0], b = from[from.length - 1];
        const meet = (x: number, y: number) => (!siblings(x).length || holds(i - 1, famc[x])) && (!siblings(y).length || holds(i + 1, famc[y]));
        if (from.length === 2 && (meet(a, b) || meet(b, a))) continue;
        // Else one of them gets the second place among the own siblings: the wife, so that the
        // children stand with the father's family and a line of one surname stays in one piece;
        // where that does not decide, the one farthest from the own siblings
        let best = -1, far = -1;
        for (const q of from) {
          let dist = 0;
          const sib = siblings(q);
          if (sib.length) dist = Math.min(...sib.map((c) => Math.abs(at2[unit[c]] - i)));
          if (fams[q].some((f) => fw[f] === q && from.includes(fh[f]))) dist += 1e6;
          if (dist > far) (best = q), (far = dist);
        }
        if (best >= 0) picks.push(best);
      }
    }
    if (!picks.length) break;
    for (const q of picks) {
      const f = famc[q];
      away[q] = 1;
      fch[f][fch[f].indexOf(q)] = place(q, f, PLACE.SIBLING, gen[q]);
      famc[q] = -1;
    }
  }

  // 3c. The lines side by side. With second places the tree falls into parts that no line joins:
  //     a husband's family with all who stand with it, his wife's own family around her second
  //     place. Their order is free, and left to the sorting above, the part with the start person
  //     ends up at one edge and the parts stand in each other. So they are put in order, like a
  //     pedigree with the start person's own line taken to the middle: to its left the family of
  //     the father's mother, then that of his father's mother and so on; to its right the
  //     mother's, each with what hangs on it beyond it. The rows are not sorted again afterwards:
  //     measured on real trees, that mixes the parts again and tears rows of siblings apart.
  let leftSide: Uint8Array | null = null;
  let partOf: Int32Array | null = null, partN = 0;
  if (away.includes(1)) {
    const U = unitM.length;
    const root = Int32Array.from({ length: U }, (_, u) => u);
    const find = (u: number) => {
      while (root[u] !== u) u = root[u] = root[root[u]];
      return u;
    };
    for (let f = 0; f < m; f++) {
      const a = fh[f] >= 0 ? fh[f] : fw[f] >= 0 ? fw[f] : (fch[f][0] ?? -1);
      if (a < 0) continue;
      for (const q of [fw[f], ...fch[f]]) if (q >= 0) root[find(unit[q])] = find(unit[a]);
    }
    const part = (p: number) => find(unit[p]);
    // How wide a part is: its widest row
    const weight = new Float64Array(U), inRow = new Float64Array(U);
    for (const list of rowUnits) {
      for (const u of list) inRow[find(u)] += uw[u] + GAP;
      for (const u of list) {
        const c = find(u);
        if (inRow[c] > weight[c]) weight[c] = inRow[c];
        inRow[c] = 0;
      }
    }
    // Parts hang on each other where somebody stands in both
    type Tie = { to: number; via: number };
    const hang = new Map<number, Tie[]>();
    const tie = (a: number, b: number, via: number) => (hang.get(a) ?? hang.set(a, []).get(a)!).push({ to: b, via });
    for (let q = 0; q < n; q++)
      for (let k = twin[q]; k >= 0 && k !== q; k = twin[k])
        if (part(k) !== part(q)) tie(part(q), part(k), q), tie(part(k), part(q), q);
    // Each part hangs on one other, from the middle outwards. First along the start person's
    // ancestors, the nearest ancestor first: her family is found from the couple she married into,
    // not by a detour through in-laws, and a family with ancestors of both sides in it goes to the
    // side of the nearer one. Then everything else, on the part it is closest to.
    const c0 = part(s0 >= 0 ? s0 : 0);
    const seen = new Uint8Array(U), kids = new Map<number, Tie[]>();
    const found = [c0];
    seen[c0] = 1;
    const take = (from: number, e: Tie) => {
      seen[e.to] = 1;
      found.push(e.to);
      (kids.get(from) ?? kids.set(from, []).get(from)!).push(e);
    };
    const offers: [number, Tie][] = [];
    const offer = (x: number) => {
      for (const e of hang.get(x) ?? []) if (direct[e.via] && !seen[e.to]) offers.push([x, e]);
    };
    offer(c0);
    while (offers.length) {
      let best = 0;
      for (let j = 1; j < offers.length; j++) if (gen[offers[j][1].via] > gen[offers[best][1].via]) best = j;
      const [from, e] = offers[best];
      offers[best] = offers[offers.length - 1];
      offers.pop();
      if (seen[e.to]) continue;
      take(from, e);
      offer(e.to);
    }
    for (let i = 0; i < found.length; i++) for (const e of hang.get(found[i]) ?? []) if (!seen[e.to]) take(found[i], e);
    // Beyond a part come the families of its farthest ancestors first, as a pedigree has them,
    // then the rest
    const far = (a: Tie, b: Tie) => direct[b.via] - direct[a.via] || (direct[a.via] ? gen[a.via] - gen[b.via] : 0);
    for (const list of kids.values()) list.sort(far);
    const withAll = (c: number) => {
      const out: number[] = [], stack = [c];
      while (stack.length) {
        const x = stack.pop()!;
        out.push(x);
        const next = kids.get(x) ?? [];
        for (let i = next.length - 1; i >= 0; i--) stack.push(next[i].to);
      }
      return out;
    };
    const mother = s0 >= 0 && famcTrue[s0] >= 0 ? fw[famcTrue[s0]] : -1;
    // Both sides from the middle outwards
    const left: number[][] = [], right: number[][] = [], rest: number[][] = [];
    const sum = (lists: number[][]) => lists.reduce((k, list) => k + list.reduce((j, c) => j + weight[c], 0), 0);
    for (const { to, via } of kids.get(c0) ?? []) (!direct[via] ? rest : via === mother ? right : left).push(withAll(to));
    // The father's side was found from the farthest ancestor to the nearest
    left.reverse();
    // What hangs on the middle part otherwise (a family a relative married into) goes to the
    // lighter side, the widest first
    for (const all of rest.sort((a, b) => sum([b]) - sum([a]))) (sum(left) <= sum(right) ? left : right).push(all);
    // Whatever hangs on nothing stays behind, as it stood
    const rank = new Int32Array(U).fill(-1);
    let next = 0;
    for (const c of [...left.flat().reverse(), c0, ...right.flat()]) rank[c] = next++;
    for (const list of rowUnits) for (const u of list) if (rank[find(u)] < 0) rank[find(u)] = next++;
    for (let r = 0; r < R; r++) {
      const list = rowUnits[r];
      list.forEach((u, i) => (at2[u] = i));
      list.sort((a, b) => rank[find(a)] - rank[find(b)] || at2[a] - at2[b]);
      pack(r);
    }
    leftSide = Uint8Array.from({ length: U }, (_, u) => (rank[find(u)] < rank[c0] ? 1 : 0));
    partOf = Int32Array.from({ length: U }, (_, u) => rank[find(u)]);
    partN = next;
  }
  const rows = rowUnits.map((list) => list.flatMap((u) => unitM[u]));

  // 4. Positions: parents stand above their children, and the tree is as wide as that takes. A line
  //    to the children then runs above these children only, and the lines of neighbouring families
  //    lie beside each other instead of on each other. (Before, the rows were kept close and every
  //    unit got the place nearest to what pulled it: in rows without a gap, parents stood up to nine
  //    places beside their children, and four and more lines ran above each other.)
  //    Everything starts at the left and only ever moves right, until three rules hold:
  //    - a unit stands right of its neighbour in the row,
  //    - parents stand at least above the middle of their children,
  //    - the last child stands at least half a row of siblings to the right of the parents: a row
  //      that stands close is then centred below them.
  //    With rows in the same order as the rows above them this ends, at the narrowest such tree.
  //    Then the rows of siblings close up, from the right (see below).
  const U = unitM.length;
  const famUnit = Int32Array.from({ length: m }, (_, f) => (fh[f] >= 0 ? unit[fh[f]] : fw[f] >= 0 ? unit[fw[f]] : -1));
  const idx = new Int32Array(U);
  rowUnits.forEach((list) => list.forEach((u, i) => (idx[u] = i)));
  const inTree = (p: number) => famc[p] >= 0 && famUnit[famc[p]] >= 0;
  // The children a family's line ends at: the first and the last in the row most of them stand in
  const firstChild = new Int32Array(m).fill(-1), lastChild = new Int32Array(m).fill(-1);
  const before = (a: number, b: number) => idx[unit[a]] < idx[unit[b]] || (unit[a] === unit[b] && off[a] < off[b]);
  for (let f = 0; f < m; f++) {
    if (famUnit[f] < 0 || !fch[f].length) continue;
    const count = new Map<number, number>();
    for (const c of fch[f]) count.set(gen[c], (count.get(gen[c]) ?? 0) + 1);
    let main = -1;
    for (const [r, k] of count) if (main < 0 || k > count.get(main)! || (k === count.get(main)! && r > main)) main = r;
    for (const c of fch[f]) {
      if (gen[c] !== main) continue;
      if (firstChild[f] < 0 || before(c, firstChild[f])) firstChild[f] = c;
      if (lastChild[f] < 0 || before(lastChild[f], c)) lastChild[f] = c;
    }
  }
  // Somebody with children from two partners
  const lines = new Uint8Array(U);
  for (let f = 0; f < m; f++) if (famUnit[f] >= 0 && fch[f].length && lines[famUnit[f]] < 2) lines[famUnit[f]]++;
  // What the rules read and write: the rows, where a person stands within its unit, the units'
  // positions, and per family the last child with how far it stands beyond the parents at least
  interface Side {
    rows: number[][];
    o: Float32Array;
    x: Float64Array;
    last: Int32Array;
    reach: Float64Array;
  }
  // Half of what the row of siblings takes when it stands close. Less where that cannot hold: a
  // couple in which both have parents stands below two couples, who cannot both stand above it
  // (they may stand beside the last child by as much as the couple is wide); somebody with
  // children from two partners stands with both partners closer than the two rows of children
  // can (by as much as they are wide).
  const reach = new Float64Array(m);
  for (let f = 0; f < m; f++) {
    const c = lastChild[f];
    if (c < 0) continue;
    const list = rowUnits[gen[c]];
    let close = off[c] - off[firstChild[f]];
    for (let i = idx[unit[firstChild[f]]]; i < idx[unit[c]]; i++) close += uw[list[i]] + GAP;
    reach[f] = close / 2;
    if (unitM[unit[c]].filter(inTree).length > 1) reach[f] = -(uw[unit[c]] + GAP);
    if (lines[famUnit[f]] > 1) reach[f] = Math.min(reach[f], -uw[famUnit[f]]);
  }
  const main: Side = { rows: rowUnits, o: off, x: ux, last: lastChild, reach };
  const centre = (s: Side, p: number) => s.x[unit[p]] + s.o[p] + W / 2;
  const pcOff = (s: Side, f: number) => {
    const h = fh[f], w = fw[f];
    if (h >= 0 && w >= 0 && unit[h] === unit[w]) return (s.o[h] + s.o[w]) / 2 + W / 2;
    return s.o[h >= 0 ? h : w] + W / 2;
  };
  // Where the parents stand at least: above the middle of their children; somebody with children
  // from two partners cannot stand above the middle of both rows, there the first child is enough
  const mid = (s: Side, f: number) => {
    let lo = Infinity, hi = -Infinity;
    for (const c of fch[f]) {
      const x = centre(s, c);
      if (x < lo) lo = x;
      if (x > hi) hi = x;
    }
    return lines[famUnit[f]] > 1 ? lo : (lo + hi) / 2;
  };
  const packed = (s: Side) => {
    for (const list of s.rows) {
      let x = 0;
      for (const u of list) {
        s.x[u] = x;
        x += uw[u] + GAP;
      }
    }
  };
  // A family the rules cannot hold for (its children stand the other way round than the parents,
  // somebody is their own ancestor) would move the tree to the right for ever: such a family is
  // left out, and its line runs as far as it has to
  const out = new Uint8Array(m);
  // Known beforehand: families of one row whose children stand in another order than they do. Of
  // those the most that agree with each other stay in (the longest run that rises)
  {
    const place = (p: number) => idx[unit[p]] * 64 + off[p] / (W + GS);
    const groups = new Map<number, { f: number; at: number; kids: number }[]>();
    for (let f = 0; f < m; f++) {
      const c = lastChild[f];
      if (c < 0) continue;
      const key = gen[unitM[famUnit[f]][0]] * 65536 + gen[c];
      let first = c;
      for (const x of fch[f]) if (gen[x] === gen[c] && place(x) < place(first)) first = x;
      (groups.get(key) ?? groups.set(key, []).get(key)!).push({ f, at: idx[famUnit[f]] * 64 + pcOff(main, f) / (W + GS), kids: place(first) });
    }
    for (const list of groups.values()) {
      list.sort((a, b) => a.at - b.at);
      // Patience sorting, with the way back to read the run off
      const tails: number[] = [], prev = new Int32Array(list.length).fill(-1);
      list.forEach((e, i) => {
        let lo = 0, hi = tails.length;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (list[tails[mid]].kids <= e.kids) lo = mid + 1;
          else hi = mid;
        }
        prev[i] = lo ? tails[lo - 1] : -1;
        tails[lo] = i;
      });
      const keep = new Uint8Array(list.length);
      for (let i = tails.length ? tails[tails.length - 1] : -1; i >= 0; i = prev[i]) keep[i] = 1;
      list.forEach((e, i) => keep[i] || (out[e.f] = 1));
    }
  }
  // What is not known beforehand shows as a circle: units that push each other to the right for
  // ever (half-siblings with another family's children between them, a marriage across rows).
  // Then the way the last push came is followed back until it meets itself, the family on it with
  // the fewest children is left out, and everything starts again.
  const SWEEPS = 8 * R + 100, TRIES = 200;
  const stamp = new Int32Array(U), from = new Int32Array(U), rule = new Int32Array(U);
  // A file with many such circles must not take minutes: after this much work the tree stays as it is
  const WORK = 5e7;
  let tries = 0, work = 0, tick = 0, latest = -1;
  // Moves everything right until the rules hold or `SWEEPS` are used up; says whether it came to
  // rest. Only the stretch of a row in which something may have to move is gone through (from
  // `stirLo` to `stirHi`, and on while units still push their neighbours): when a unit moves, its
  // parents and children are marked. Rows are long, and most moves are local.
  const stirLo = new Int32Array(R).fill(1 << 30), stirHi = new Int32Array(R).fill(-1);
  const mark = (u: number) => {
    const r = gen[unitM[u][0]];
    if (idx[u] < stirLo[r]) stirLo[r] = idx[u];
    if (idx[u] > stirHi[r]) stirHi[r] = idx[u];
  };
  const touch = (u: number) => {
    for (const p of unitM[u]) {
      if (famc[p] >= 0 && famUnit[famc[p]] >= 0) mark(famUnit[famc[p]]);
      if (p < n) for (const g of fams[p]) for (const c of fch[g]) mark(unit[c]);
    }
  };
  // `undo`: takes down what moved and where it stood, to put it back
  let undo: number[] | null = null;
  // No tree that keeps the rules is wider than all units side by side: whoever stands beyond that
  // was pushed round a circle. The try ends there instead of after all sweeps. In a royal house with
  // many marriages among kin each try found one circle only after millions of steps, the work ran
  // out after a dozen tries, and the tree stayed as far as it had wandered (Queen: 448,000 boxes
  // wide for 4,700 people; with the limit 5,100 and twice as fast)
  let total = 0;
  for (let u = 0; u < U; u++) total += uw[u] + GAP;
  let bound = Infinity;
  const settle = (s: Side) => {
    let changed = true, sweeps = 0;
    for (; changed && sweeps < SWEEPS; sweeps++) {
      changed = false;
      for (let i = 0; i < R; i++) {
        const r = sweeps % 2 ? R - 1 - i : i;
        if (stirHi[r] < 0) continue;
        const list = s.rows[r], lo = stirLo[r], hi = stirHi[r];
        stirLo[r] = 1 << 30;
        stirHi[r] = -1;
        for (let j = lo, pushed = false; j < list.length && (j <= hi || pushed); j++) {
          const u = list[j];
          work++;
          pushed = false;
          // `by`: the family whose rule moves the unit, as f for "below the parents" and -f - 2
          // for "above the children"; -1 for the neighbour
          let x = j ? s.x[list[j - 1]] + uw[list[j - 1]] + GAP : s.x[u], by = -1;
          for (const p of unitM[u]) {
            const f = famc[p];
            if (f >= 0 && !out[f] && s.last[f] === p && famUnit[f] >= 0) {
              const need = s.x[famUnit[f]] + pcOff(s, f) - s.o[p] - W / 2 + s.reach[f];
              if (need > x) (x = need), (by = f);
            }
            if (p < n)
              for (const g of fams[p])
                if (!out[g] && famUnit[g] === u && fch[g].length) {
                  const need = mid(s, g) - pcOff(s, g);
                  if (need > x) (x = need), (by = -g - 2);
                }
          }
          if (x > s.x[u] + 0.01) {
            if (undo) undo.push(u, s.x[u]);
            s.x[u] = x;
            changed = pushed = true;
            touch(u);
            stamp[u] = ++tick;
            rule[u] = by;
            from[u] = by === -1 ? list[j - 1] : -1;
            latest = u;
            if (x > bound) return false;
          }
        }
      }
    }
    return !changed;
  };
  // `floor`: where everything but the father's side starts
  const solve = (s: Side, floor: number) => {
    for (; tries < TRIES; tries++) {
      packed(s);
      stirLo.fill(0);
      stirHi.fill(1 << 30);
      if (floor && leftSide) for (let u = 0; u < U; u++) if (!leftSide[u] && s.x[u] < floor) s.x[u] = floor;
      bound = floor + total;
      stamp.fill(0);
      tick = 0;
      latest = -1;
      if (settle(s)) return true;
      if (work > WORK) break;
      const cause = (u: number) => {
        const by = rule[u];
        if (by === -1) return from[u];
        if (by >= 0) return famUnit[by];
        // Above the children: the outer child that moved last
        let lo = -1, hi = -1;
        for (const c of fch[-by - 2]) {
          if (lo < 0 || centre(s, c) < centre(s, lo)) lo = c;
          if (hi < 0 || centre(s, c) > centre(s, hi)) hi = c;
        }
        return lines[u] > 1 || stamp[unit[lo]] > stamp[unit[hi]] ? unit[lo] : unit[hi];
      };
      const seen = new Int32Array(U).fill(-1), path: number[] = [];
      let u = latest;
      while (u >= 0 && stamp[u] && seen[u] < 0) {
        seen[u] = path.length;
        path.push(u);
        u = cause(u);
      }
      let drop = -1;
      if (u >= 0 && seen[u] >= 0)
        for (const v of path.slice(seen[u])) {
          const f = rule[v] >= 0 ? rule[v] : rule[v] < -1 ? -rule[v] - 2 : -1;
          if (f >= 0 && (drop < 0 || fch[f].length < fch[drop].length)) drop = f;
        }
      if (drop < 0) break;
      out[drop] = 1;
    }
    return false;
  };
  solve(main, 0);
  // Once more, with everything but the father's side to the right of where that side ended. In
  // each row the sides stand in order anyway, but a side with nobody in the lower rows would leave
  // the start person's line below it, at the left edge of the tree.
  if (leftSide) {
    let end = 0;
    for (let u = 0; u < U; u++) if (leftSide[u] && ux[u] + uw[u] + GAP > end) end = ux[u] + uw[u] + GAP;
    if (end) solve(main, end);
  }

  // Now the rows of siblings close up. So far everybody stands as far left as the rules allow: of
  // a row whose last child was moved right, below the parents, the others were left behind, with
  // a gap. From the right, each moves up to the sibling or partner beside it; that moves its own
  // children along, and the parents above the middle again, so the rules are settled anew and the
  // next gaps close, row by row downwards.
  // Who moves up: a sibling or partner of somebody in the unit to the right. Not a couple in which
  // both have parents: it belongs to two rows of siblings, and closing one opens the other,
  // without end where the two pairs of parents stand far from each other.
  const snug = new Uint8Array(U), apart = new Float64Array(U);
  for (const list of rowUnits)
    for (let i = 0; i + 1 < list.length; i++) {
      const u = list[i], v = list[i + 1];
      if (unitM[u].filter(inTree).length > 1) continue;
      const kin = (p: number) => (famc[p] >= 0 && unitM[v].some((x) => famc[x] === famc[p])) || fams[p]?.some((f) => spouse(f, p) >= 0 && unit[spouse(f, p)] === v);
      if (unitM[u].some(kin)) snug[u] = 1;
    }
  // Two siblings cannot stand closer than their children below them allow. How close that is, the
  // outlines tell: for each unit, how far its descendants reach to the left and right of it in
  // every row below, when each row of siblings stands as close as the outlines of its members
  // allow and the parents above its middle (as tree drawings are made: Reingold and Tilford).
  // Worked out from the bottom row upwards. A couple with two pairs of parents counts for the
  // first of them.
  {
    const kidsOf: number[][] = Array.from({ length: U }, () => []);
    const owned = new Uint8Array(U);
    for (let f = 0; f < m; f++) {
      const u = famUnit[f];
      if (u < 0 || out[f]) continue;
      for (const c of fch[f]) if (gen[c] > gen[unitM[u][0]] && !owned[unit[c]]) (owned[unit[c]] = 1), kidsOf[u].push(unit[c]);
    }
    // Per unit and row below it: left and right end of all its descendants there, from its own left edge
    const lo: Float64Array[] = new Array(U), hi: Float64Array[] = new Array(U);
    for (let r = R - 1; r >= 0; r--)
      for (const u of rowUnits[r]) {
        const kids = kidsOf[u].sort((a, b) => gen[unitM[a][0]] - gen[unitM[b][0]] || idx[a] - idx[b]);
        let deep = 1;
        for (const c of kids) deep = Math.max(deep, gen[unitM[c][0]] - r + lo[c].length);
        const l = new Float64Array(deep).fill(Infinity), h = new Float64Array(deep).fill(-Infinity);
        // The children from left to right, each against the outline of those before it
        const x = new Float64Array(kids.length);
        let first = Infinity, last = -Infinity;
        kids.forEach((c, k) => {
          const d0 = gen[unitM[c][0]] - r;
          let at = -Infinity;
          for (let d = 0; d < lo[c].length; d++) if (h[d0 + d] > -Infinity) at = Math.max(at, h[d0 + d] + GAP - lo[c][d]);
          x[k] = at > -Infinity ? at : k ? x[k - 1] : 0;
          for (let d = 0; d < lo[c].length; d++) {
            l[d0 + d] = Math.min(l[d0 + d], x[k] + lo[c][d]);
            h[d0 + d] = Math.max(h[d0 + d], x[k] + hi[c][d]);
          }
          if (k && gen[unitM[kids[k - 1]][0]] === gen[unitM[c][0]] && idx[kids[k - 1]] + 1 === idx[c]) apart[kids[k - 1]] = Math.max(0, x[k] - x[k - 1] - uw[kids[k - 1]] - GAP);
          first = Math.min(first, x[k]);
          last = Math.max(last, x[k] + uw[c]);
        });
        // The unit itself above the middle of them
        const shift = kids.length ? (first + last) / 2 - uw[u] / 2 : 0;
        for (let d = 1; d < deep; d++) (l[d] -= shift), (h[d] -= shift);
        l[0] = 0;
        h[0] = uw[u];
        lo[u] = l;
        hi[u] = h;
      }
  }
  // Row by row from the top, and in a row from the right, one at a time: what moves, moves the
  // rows below along, and only alone does it show whether the step holds. It does not where
  // moving one up moves the other away (the rules here are not quite those of the outlines: a
  // couple below two pairs of parents, children in two rows, the sides of the tree); taken
  // together such steps let the tree wander off to the right. So a step after which the gap is
  // open again is put back. The whole a few times: a row can only close once those below it have
  // made room.
  for (let pass = 0, any = true; any && pass < 3; pass++) {
    any = false;
    for (let r = 0; r < R && work <= WORK; r++) {
      const list = rowUnits[r];
      for (let j = list.length - 2; j >= 0; j--) {
        const u = list[j], v = list[j + 1], x = ux[v] - uw[u] - GAP - apart[u];
        if (!snug[u] || x <= ux[u] + 1) continue;
        undo = [u, ux[u]];
        ux[u] = x;
        touch(u);
        const rest = settle(main);
        if (rest && ux[v] - uw[u] - GAP - apart[u] <= ux[u] + 1) any = true;
        else {
          for (let k = undo.length - 2; k >= 0; k -= 2) ux[undo[k]] = undo[k + 1];
          stirLo.fill(1 << 30);
          stirHi.fill(-1);
        }
        undo = null;
      }
    }
  }

  // 4b. Uncross couples with both pairs of parents in the tree: if a couple sits further left than
  //     its left partner's parents while free space is available to its right (without pushing any
  //     neighbour), slide it toward the middle between both parent couples — and slide its direct
  //     children row along into free space so they stay centred underneath.
  for (let r = 0; r < R; r++) {
    const list = rowUnits[r];
    for (let j = 0; j < list.length; j++) {
      const u = list[j];
      const both = unitM[u].filter(inTree);
      if (both.length !== 2) continue;
      const [a, b] = off[both[0]] <= off[both[1]] ? [both[0], both[1]] : [both[1], both[0]];
      const fa = famc[a], fb = famc[b];
      const paX = ux[famUnit[fa]] + pcOff(main, fa);
      const pbX = ux[famUnit[fb]] + pcOff(main, fb);
      if (paX >= pbX) continue;
      // Only act when the left partner stands left of its own parents (causing a line crossing)
      const curA = ux[u] + off[a] + W / 2;
      if (curA >= paX - 0.5) continue;
      // Ideal: centred between both parent couples, at least aligned under the left parents
      const target = Math.max(paX - off[a] - W / 2, (paX + pbX) / 2 - uw[u] / 2);
      const maxX = j + 1 < list.length ? ux[list[j + 1]] - uw[u] - GAP : Infinity;
      const nextX = Math.min(target, maxX);
      const dx = nextX - ux[u];
      if (dx <= 0.5) continue;
      ux[u] = nextX;

      // Slide direct children in row r + 1 along into free space so they stay centred under the couple
      if (r + 1 < R) {
        const nextRow = rowUnits[r + 1];
        const childUnits = new Set<number>();
        for (const p of unitM[u]) {
          if (p < n) for (const g of fams[p]) if (famUnit[g] === u) for (const c of fch[g]) if (gen[c] === r + 1) childUnits.add(unit[c]);
        }
        if (childUnits.size) {
          const idxs = [...childUnits].map((cu) => idx[cu]).sort((x, y) => x - y);
          // Only shift if the children form a contiguous run in row r + 1 with free room to the right
          const contiguous = idxs[idxs.length - 1] - idxs[0] + 1 === idxs.length;
          if (contiguous) {
            const lastCu = nextRow[idxs[idxs.length - 1]];
            const after = idxs[idxs.length - 1] + 1 < nextRow.length ? nextRow[idxs[idxs.length - 1] + 1] : -1;
            const room = after >= 0 ? ux[after] - (ux[lastCu] + uw[lastCu] + GAP) : Infinity;
            const shift = Math.min(dx, Math.max(0, room));
            if (shift > 0.5) for (const ci of idxs) ux[nextRow[ci]] += shift;
          }
        }
      }
    }
  }

  // 4c. Pull leaf children of multi-family parent units right into free space under their own parent
  //     anchor (right-to-left so the rightmost child clears room for the one beside it).
  for (let r = 1; r < R; r++) {
    const list = rowUnits[r];
    for (let j = list.length - 1; j >= 0; j--) {
      const u = list[j];
      const from = unitM[u].filter(inTree);
      if (from.length !== 1) continue;
      const p = from[0], f = famc[p];
      if (lines[famUnit[f]] <= 1 || firstChild[f] !== p || lastChild[f] !== p) continue;
      // Only move units without children of their own below, so nothing underneath loses alignment
      const hasKids = unitM[u].some((q) => q < n && fams[q].some((g) => fch[g].length > 0));
      if (hasKids) continue;
      const target = ux[famUnit[f]] + pcOff(main, f) - off[p] - W / 2;
      if (target <= ux[u] + 0.5) continue;
      const maxX = j + 1 < list.length ? ux[list[j + 1]] - uw[u] - GAP : Infinity;
      if (maxX > ux[u] + 0.5) ux[u] = Math.min(target, maxX);
    }
  }

  // 5. The model the renderer reads: flat arrays, each row sorted by x.
  let minX = Infinity, maxX = -Infinity;
  const X = new Float32Array(N);
  for (let p = 0; p < N; p++) {
    X[p] = ux[unit[p]] + off[p];
    if (X[p] < minX) minX = X[p];
    if (X[p] > maxX) maxX = X[p];
  }
  for (let p = 0; p < N; p++) X[p] -= minX;
  const rowIds = rows.map((ids) => Int32Array.from(ids));
  const rowX = rowIds.map((ids) => Float32Array.from(ids, (p) => X[p]));
  const pos = new Int32Array(N);
  rowIds.forEach((ids) => ids.forEach((p, i) => (pos[p] = i)));

  const fam = { n: m, h: fh, w: fw, ch: fch, a: new Int32Array(m), b: new Int32Array(m), row: new Int16Array(m), maxRow: new Int16Array(m), minX: new Float32Array(m), maxX: new Float32Array(m), adj: new Uint8Array(m), lane: new Int16Array(m) };
  const bars: number[][] = Array.from({ length: R }, () => []);
  for (let f = 0; f < m; f++) {
    let a = fh[f] >= 0 ? fh[f] : fw[f], b = fh[f] >= 0 ? fw[f] : -1;
    if (a < 0) {
      // Children without a parent in the file: nothing to draw from
      fam.a[f] = fam.b[f] = -1;
      fam.row[f] = fam.maxRow[f] = -1;
      continue;
    }
    if (b >= 0 && gen[b] !== gen[a]) b = -1;
    if (b >= 0 && X[b] < X[a]) [a, b] = [b, a];
    fam.a[f] = a;
    fam.b[f] = b;
    fam.row[f] = gen[a];
    fam.adj[f] = b >= 0 && X[b] - X[a] - W <= GS + 0.5 ? 1 : 0;
    let lo = X[a], hi = b >= 0 ? X[b] : X[a], mr = gen[a];
    for (const c of fch[f]) {
      if (X[c] < lo) lo = X[c];
      if (X[c] > hi) hi = X[c];
      if (gen[c] > mr) mr = gen[c];
    }
    fam.minX[f] = lo;
    fam.maxX[f] = hi + W;
    fam.maxRow[f] = mr;
    if (fch[f].length) bars[gen[a]].push(f);
  }
  // The lines to the children of one row: on one height, those of neighbouring families run into
  // each other and nobody can tell whose child is whose. From left to right each family takes the
  // lowest height that is free there.
  const lanes = new Int16Array(R);
  bars.forEach((list, r) => {
    const end: number[] = [];
    for (const f of list.sort((x, y) => fam.minX[x] - fam.minX[y])) {
      let lane = 0;
      while (lane < end.length && end[lane] > fam.minX[f] - GS) lane++;
      end[lane] = fam.maxX[f];
      fam.lane[f] = lane;
    }
    lanes[r] = end.length;
  });
  // The parts as areas: per row from the first to the last of their people. A row in which a part
  // has nobody (children two rows below their parents) takes the row above, so the area stays whole.
  const part = Int16Array.from({ length: N }, (_, p) => (partOf ? partOf[unit[p]] : -1));
  const parts = { n: partN, size: new Int32Array(partN), slot: new Int16Array(partN).fill(-1), r0: new Int16Array(partN).fill(R), lo: [] as Float32Array[], hi: [] as Float32Array[] };
  if (partN) {
    // A small part beside the family tree it married into counts to it: the parents and siblings
    // of a wife, say, who alone would be too few for an area and would look like loose ends next
    // to it. Only where nobody else stands between the two, in every row they share.
    const size0 = new Int32Array(partN), members: number[][] = Array.from({ length: partN }, () => []);
    const span = new Map<number, [number, number]>();
    const grow = (k: number, r: number, a: number, b: number) => {
      const e = span.get(k * R + r);
      if (!e) span.set(k * R + r, [a, b]);
      else (e[0] = Math.min(e[0], a)), (e[1] = Math.max(e[1], b));
    };
    for (let p = 0; p < N; p++) {
      size0[part[p]]++;
      members[part[p]].push(p);
      grow(part[p], gen[p], X[p], X[p] + W);
    }
    for (let k = 0; k < partN; k++) {
      if (!size0[k] || size0[k] >= AREA_MIN) continue;
      const into = new Set<number>();
      for (const p of members[k]) for (let q = twin[p], i = 0; q >= 0 && q !== p && i < 8; q = twin[q], i++) if (part[q] !== k && size0[part[q]] >= AREA_MIN) into.add(part[q]);
      for (const b of into) {
        let shared = 0, clear = true;
        for (const p of members[k]) {
          const r = gen[p], own = span.get(k * R + r)!, other = span.get(b * R + r);
          if (!other) continue;
          shared++;
          const from = Math.min(own[0], other[0]), to = Math.max(own[1], other[1]);
          const xs = rowX[r], ids = rowIds[r];
          for (let i = 0; i < xs.length && xs[i] < to && clear; i++) if (xs[i] + W > from && part[ids[i]] !== k && part[ids[i]] !== b) clear = false;
          if (!clear) break;
        }
        if (!shared || !clear) continue;
        for (const p of members[k]) {
          part[p] = b;
          members[b].push(p);
          grow(b, gen[p], X[p], X[p] + W);
        }
        size0[b] += size0[k];
        size0[k] = 0;
        break;
      }
    }
    const r1 = new Int16Array(partN).fill(-1);
    for (let p = 0; p < N; p++) {
      const k = part[p];
      parts.size[k]++;
      if (gen[p] < parts.r0[k]) parts.r0[k] = gen[p];
      if (gen[p] > r1[k]) r1[k] = gen[p];
    }
    let slot = 0;
    for (let k = 0; k < partN; k++) {
      const rowsK = Math.max(0, r1[k] - parts.r0[k] + 1);
      parts.lo.push(new Float32Array(rowsK).fill(Infinity));
      parts.hi.push(new Float32Array(rowsK).fill(-Infinity));
      if (parts.size[k] >= AREA_MIN) parts.slot[k] = slot++;
    }
    for (let p = 0; p < N; p++) {
      const k = part[p], i = gen[p] - parts.r0[k];
      if (X[p] < parts.lo[k][i]) parts.lo[k][i] = X[p];
      if (X[p] + W > parts.hi[k][i]) parts.hi[k][i] = X[p] + W;
    }
    for (let k = 0; k < partN; k++)
      for (let i = 1; i < parts.lo[k].length; i++)
        if (parts.lo[k][i] === Infinity) (parts.lo[k][i] = parts.lo[k][i - 1]), (parts.hi[k][i] = parts.hi[k][i - 1]);
    // Small steps are evened out: an edge that ends within a place of the row above or below
    // takes that row's edge, or the outline looks torn. Only into room that is free for a whole
    // place beyond it, so two neighbours evening out towards each other still do not meet.
    const STEP = W + GAP;
    const free = (r: number, a: number, b: number) => {
      const xs = rowX[r];
      let lo = 0, hi = xs.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (xs[mid] + W <= a) lo = mid + 1;
        else hi = mid;
      }
      return lo >= xs.length || xs[lo] >= b;
    };
    for (let k = 0; k < partN; k++) {
      if (parts.slot[k] < 0) continue;
      const lo = parts.lo[k], hi = parts.hi[k];
      for (let pass = 0; pass < 2; pass++)
        for (let i = 1; i < lo.length; i++) {
          if (lo[i] !== lo[i - 1] && Math.abs(lo[i] - lo[i - 1]) < STEP) {
            const j = lo[i] > lo[i - 1] ? i : i - 1, to = Math.min(lo[i], lo[i - 1]);
            if (free(parts.r0[k] + j, to - STEP - GAP, lo[j])) lo[j] = to;
          }
          if (hi[i] !== hi[i - 1] && Math.abs(hi[i] - hi[i - 1]) < STEP) {
            const j = hi[i] < hi[i - 1] ? i : i - 1, to = Math.max(hi[i], hi[i - 1]);
            if (free(parts.r0[k] + j, hi[j], to + STEP + GAP)) hi[j] = to;
          }
        }
    }
  }
  const sex = Uint8Array.from(who.subarray(0, N), (p) => (d.P[p].sex === "M" ? 0 : d.P[p].sex === "F" ? 1 : 2));
  return { n: N, people: n, who: who.slice(0, N), twin: twin.slice(0, N), kind: kind.slice(0, N), X, row: gen.slice(0, N), pos, rows: R, rowIds, rowX, sex, famc: famcTrue.slice(0, N), fams, fam, lanes, part, parts, width: N ? maxX - minX + W : 0, height: R ? (R - 1) * PITCH + H : 0 };
}
