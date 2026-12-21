// Pure graph analysis from the perspective of a chosen focus person (docs/graph.md):
// relationship labels, life overlap, shortest & alternate paths, common ancestors, and layouts for
// ancestors (with implex & dead ends), descendants, hourglass, ego network, and path graph.

import type { Data, Person, Sex } from "../data";
import { THIS_YEAR } from "../data";
import { t } from "../i18n";

export type GraphMode = "ancestors" | "descendants" | "hourglass" | "ego" | "path";

// ------------------------------------------------------------------ 1. Life overlap

export interface Overlap {
  years: number;
  from: number;
  to: number;
}

function lifeBounds(p: Person, thisYear: number): [number, number] | null {
  if (p.by == null || p.bq === "none") return null;
  if (p.dy != null && p.dq !== "none") return p.dy >= p.by ? [p.by, p.dy] : null;
  if (p.living || thisYear - p.by <= 100) return [p.by, thisYear];
  return null;
}

/** Years during which two people were alive at the same time, where both spans are known. */
export function lifeOverlap(a: Person | undefined, b: Person | undefined, thisYear = THIS_YEAR): Overlap | null {
  if (!a || !b || a.id === b.id) return null;
  const ba = lifeBounds(a, thisYear);
  const bb = lifeBounds(b, thisYear);
  if (!ba || !bb) return null;
  const from = Math.max(ba[0], bb[0]);
  const to = Math.min(ba[1], bb[1]);
  if (to < from) return null;
  return { years: to - from, from, to };
}

// ------------------------------------------------------------------ 2. Relationship naming

/** Distance (generations up) from `id` to every ancestor, including `id` itself at 0. */
function ancestorDepths(d: Pick<Data, "PI" | "FI">, id: string): Map<string, number> {
  const out = new Map<string, number>();
  if (!d.PI[id]) return out;
  const queue: [string, number][] = [[id, 0]];
  out.set(id, 0);
  while (queue.length) {
    const [cur, g] = queue.shift()!;
    const famc = d.PI[cur]?.famc;
    const f = famc ? d.FI[famc] : undefined;
    if (!f) continue;
    for (const par of [f.h, f.w]) {
      if (par && d.PI[par] && !out.has(par)) {
        out.set(par, g + 1);
        queue.push([par, g + 1]);
      }
    }
  }
  return out;
}

/** Shared ancestors of `a` and `b`, closest first by combined generational distance. */
export function commonAncestors(d: Pick<Data, "PI" | "FI">, a: string, b: string, maxGen = 10): { id: string; upA: number; upB: number }[] {
  const da = ancestorDepths(d, a);
  const db = ancestorDepths(d, b);
  const out: { id: string; upA: number; upB: number }[] = [];
  for (const [id, upA] of da) {
    const upB = db.get(id);
    if (upB != null && upA <= maxGen && upB <= maxGen) out.push({ id, upA, upB });
  }
  return out.sort((x, y) => x.upA + x.upB - (y.upA + y.upB) || Math.abs(x.upA - x.upB) - Math.abs(y.upA - y.upB));
}

/** Shortest upward lineage from `startId` to an ancestor `ancId` (`[startId, ..., ancId]`). */
function lineageTo(d: Pick<Data, "PI" | "FI">, startId: string, ancId: string, maxGen = 10): string[] | null {
  if (startId === ancId) return [startId];
  const queue: string[][] = [[startId]];
  const seen = new Set<string>([startId]);
  while (queue.length) {
    const path = queue.shift()!;
    if (path.length - 1 >= maxGen) continue;
    const cur = path[path.length - 1];
    const famc = d.PI[cur]?.famc;
    const f = famc ? d.FI[famc] : undefined;
    if (!f) continue;
    for (const par of [f.h, f.w]) {
      if (!par || !d.PI[par] || seen.has(par)) continue;
      const next = [...path, par];
      if (par === ancId) return next;
      seen.add(par);
      queue.push(next);
    }
  }
  return null;
}

export interface CommonAncestorInfo {
  id: string;
  upA: number;
  upB: number;
  /** How this ancestor is related to person A (e.g. "Great-grandfather"). */
  roleA: string;
  /** How this ancestor is related to person B. */
  roleB: string;
}

/** The closest common ancestor(s) of A and B (1 person, or both parents of a shared ancestral
 *  couple at the same minimal distance), together with their relation label to each person. */
export function commonAncestorInfo(d: Pick<Data, "PI" | "FI">, a: string, b: string, maxGen = 10): CommonAncestorInfo[] {
  const all = commonAncestors(d, a, b, maxGen);
  if (!all.length) return [];
  const bestDist = all[0].upA + all[0].upB;
  return all
    .filter((c) => c.upA + c.upB === bestDist)
    .slice(0, 2)
    .map((c) => ({
      ...c,
      roleA: relationLabel(d, a, c.id),
      roleB: relationLabel(d, b, c.id),
    }));
}

function directAncestorLabel(gen: number, sex: Sex): string {
  if (gen === 1) return sex === "M" ? t("Father") : sex === "F" ? t("Mother") : t("Parent");
  if (gen === 2) return sex === "M" ? t("Grandfather") : sex === "F" ? t("Grandmother") : t("Grandparent");
  if (gen === 3) return sex === "M" ? t("Great-grandfather") : sex === "F" ? t("Great-grandmother") : t("Great-grandparent");
  if (gen === 4) return sex === "M" ? t("2x great-grandfather") : sex === "F" ? t("2x great-grandmother") : t("2x great-grandparent");
  const n = gen - 2;
  return sex === "M"
    ? t("{n}x great-grandfather", { n })
    : sex === "F"
      ? t("{n}x great-grandmother", { n })
      : t("{n}x great-grandparent", { n });
}

function directDescendantLabel(gen: number, sex: Sex): string {
  if (gen === 1) return sex === "M" ? t("Son") : sex === "F" ? t("Daughter") : t("Child");
  if (gen === 2) return sex === "M" ? t("Grandson") : sex === "F" ? t("Granddaughter") : t("Grandchild");
  if (gen === 3) return sex === "M" ? t("Great-grandson") : sex === "F" ? t("Great-granddaughter") : t("Great-grandchild");
  return t("Descendant (gen. {n})", { n: gen });
}

function isPartner(d: Pick<Data, "PI" | "FI">, a: string, b: string): boolean {
  const pa = d.PI[a];
  if (!pa) return false;
  return pa.fams.some((fid) => {
    const f = d.FI[fid];
    return f && ((f.h === a && f.w === b) || (f.w === a && f.h === b));
  });
}

function sharedParentsCount(d: Pick<Data, "PI" | "FI">, a: string, b: string): number {
  const fa = d.PI[a]?.famc ? d.FI[d.PI[a].famc!] : undefined;
  const fb = d.PI[b]?.famc ? d.FI[d.PI[b].famc!] : undefined;
  if (!fa || !fb) return 0;
  let n = 0;
  if (fa.h && fa.h === fb.h) n++;
  if (fa.w && fa.w === fb.w) n++;
  return n;
}

const relCache = new WeakMap<object, Map<string, Map<string, string>>>();

/** Human-readable relationship of `toId` seen from `fromId`, in the active UI language.
 *  Cached per `(d, fromId)` so repeated layout passes during zoom are O(1). */
export function relationLabel(d: Pick<Data, "PI" | "FI">, fromId: string, toId: string): string {
  let byFrom = relCache.get(d);
  if (!byFrom) {
    byFrom = new Map();
    relCache.set(d, byFrom);
  }
  let byTo = byFrom.get(fromId);
  if (!byTo) {
    byTo = new Map();
    byFrom.set(fromId, byTo);
  }
  const hit = byTo.get(toId);
  if (hit !== undefined) return hit;
  const val = computeRelationLabel(d, fromId, toId);
  byTo.set(toId, val);
  return val;
}

function computeRelationLabel(d: Pick<Data, "PI" | "FI">, fromId: string, toId: string): string {
  const to = d.PI[toId];
  if (!to || !d.PI[fromId]) return "";
  if (fromId === toId) return t("Focus person");
  const sex = to.sex;

  if (isPartner(d, fromId, toId)) return sex === "M" ? t("Husband / partner") : sex === "F" ? t("Wife / partner") : t("Partner");

  // Blood relationship via closest common ancestor
  const common = commonAncestors(d, fromId, toId);
  if (common.length) {
    const { upA, upB } = common[0];
    if (upB === 0) return directAncestorLabel(upA, sex);
    if (upA === 0) return directDescendantLabel(upB, sex);
    if (upA === 1 && upB === 1) {
      const sp = sharedParentsCount(d, fromId, toId);
      if (sp === 1) return sex === "M" ? t("Half-brother") : sex === "F" ? t("Half-sister") : t("Half-sibling");
      return sex === "M" ? t("Brother") : sex === "F" ? t("Sister") : t("Sibling");
    }
    if (upA === 2 && upB === 1) return sex === "M" ? t("Uncle") : sex === "F" ? t("Aunt") : t("Uncle / aunt");
    if (upA === 3 && upB === 1) return sex === "M" ? t("Great-uncle") : sex === "F" ? t("Great-aunt") : t("Great-uncle / aunt");
    if (upA === 1 && upB === 2) return sex === "M" ? t("Nephew") : sex === "F" ? t("Niece") : t("Nephew / niece");
    if (upA === 1 && upB === 3) return sex === "M" ? t("Great-nephew") : sex === "F" ? t("Great-niece") : t("Great-nephew / niece");
    if (upA === upB) {
      const deg = upA - 1;
      if (deg === 1) return sex === "M" ? t("Cousin (m)") : sex === "F" ? t("Cousin (f)") : t("Cousin");
      if (deg <= 5) return t("Cousin ({n}th degree)", { n: deg });
      return t("Distant blood relative (+{a}/+{b} gen.)", { a: upA, b: upB });
    }
    const deg = Math.min(upA, upB) - 1;
    const rem = Math.abs(upA - upB);
    if (deg >= 1 && deg <= 5) return t("Cousin ({deg}. deg., {rem} removed)", { deg, rem });
    if (deg > 5) return t("Distant blood relative (+{a}/+{b} gen.)", { a: upA, b: upB });
    return upA > upB ? t("Collateral ancestor (+{n})", { n: upA - upB }) : t("Collateral descendant (-{n})", { n: upB - upA });
  }

  // Direct in-law relations (1 marriage step)
  const from = d.PI[fromId];
  for (const fid of from.fams) {
    const f = d.FI[fid];
    const partner = f ? (f.h === fromId ? f.w : f.h) : null;
    if (!partner || !d.PI[partner]) continue;
    const pf = d.PI[partner].famc ? d.FI[d.PI[partner].famc!] : undefined;
    if (pf && (pf.h === toId || pf.w === toId)) return sex === "M" ? t("Father-in-law") : sex === "F" ? t("Mother-in-law") : t("Parent-in-law");
    if (sharedParentsCount(d, partner, toId) > 0) return sex === "M" ? t("Brother-in-law") : sex === "F" ? t("Sister-in-law") : t("Sibling-in-law");
  }
  // Partner of a child
  for (const fid of from.fams) {
    const f = d.FI[fid];
    if (!f) continue;
    for (const cid of f.ch) {
      if (isPartner(d, cid, toId)) return sex === "M" ? t("Son-in-law") : sex === "F" ? t("Daughter-in-law") : t("Child-in-law");
    }
  }
  // Partner of a sibling
  const fromFam = from.famc ? d.FI[from.famc] : undefined;
  if (fromFam) {
    for (const sib of fromFam.ch) {
      if (sib !== fromId && isPartner(d, sib, toId)) return sex === "M" ? t("Brother-in-law") : sex === "F" ? t("Sister-in-law") : t("Sibling-in-law");
    }
  }

  // Fallback: shortest graph path length
  const paths = findPaths(d, fromId, toId, 1);
  if (paths.length) return t("Related by marriage ({n} steps)", { n: paths[0].steps.length - 1 });
  return t("Not connected");
}

// ------------------------------------------------------------------ 3. Path finding

export type EdgeKind = "parent" | "child" | "partner" | "sibling";

export interface PathStep {
  id: string;
  via?: EdgeKind;
}

export interface RelPath {
  steps: PathStep[];
}

function neighbors(d: Pick<Data, "PI" | "FI">, id: string): { id: string; via: EdgeKind }[] {
  const p = d.PI[id];
  if (!p) return [];
  const out: { id: string; via: EdgeKind }[] = [];
  const seen = new Set<string>([id]);
  const add = (q: string | null | undefined, via: EdgeKind) => {
    if (q && d.PI[q] && !seen.has(q)) {
      seen.add(q);
      out.push({ id: q, via });
    }
  };
  if (p.famc) {
    const f = d.FI[p.famc];
    if (f) {
      add(f.h, "parent");
      add(f.w, "parent");
    }
  }
  for (const fid of p.fams) {
    const f = d.FI[fid];
    if (!f) continue;
    add(f.h === id ? f.w : f.h, "partner");
    for (const c of f.ch) add(c, "child");
  }
  return out;
}

/** Finds up to `maxPaths` simple shortest/near-shortest paths between `fromId` and `toId`. */
export function findPaths(d: Pick<Data, "PI" | "FI">, fromId: string, toId: string, maxPaths = 4, maxLen = 18): RelPath[] {
  if (!d.PI[fromId] || !d.PI[toId]) return [];
  if (fromId === toId) return [{ steps: [{ id: fromId }] }];

  const results: RelPath[] = [];
  const queue: PathStep[][] = [[{ id: fromId }]];
  let shortest: number | null = null;
  let expanded = 0;
  const MAX_EXPAND = 8000;

  while (queue.length && results.length < maxPaths && expanded < MAX_EXPAND) {
    const cur = queue.shift()!;
    expanded++;
    if (shortest != null && cur.length > shortest + 2) break;
    if (cur.length > maxLen) continue;
    const last = cur[cur.length - 1].id;
    const visited = new Set(cur.map((s) => s.id));
    for (const nb of neighbors(d, last)) {
      if (visited.has(nb.id)) continue;
      const next = [...cur, { id: nb.id, via: nb.via }];
      if (nb.id === toId) {
        if (shortest == null) shortest = next.length;
        // Avoid duplicate paths with identical node sequence
        const sig = next.map((s) => s.id).join(">");
        if (!results.some((r) => r.steps.map((s) => s.id).join(">") === sig)) results.push({ steps: next });
        if (results.length >= maxPaths) break;
      } else if (shortest == null || next.length < shortest + 2) {
        queue.push(next);
      }
    }
  }
  return results;
}

// ------------------------------------------------------------------ 4. Layouts (pure geometry)

export interface GNode {
  key: string;
  pid: string | null;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Local card scale (1 = 100%, < 1 for deeper generations). */
  scale?: number;
  /** Role badge shown on the card (e.g. "Grandmother", "2. Wife"). */
  role?: string;
  /** Kekule number in ancestor mode (1 = focus, 2 = father, 3 = mother, ...). */
  kekule?: number;
  /** Non-null when this person appears multiple times in the ancestor tree (pedigree collapse). */
  implex?: number;
  /** Highlight style. */
  kind?: "focus" | "target" | "common" | "partner" | "unknown";
}

export interface GEdge {
  key: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** "h" (default): horizontal elbow (left <-> right); "v": vertical elbow (top <-> bottom). */
  dir?: "h" | "v";
  dashed?: boolean;
  accent?: boolean;
  label?: string;
}

export interface GraphLayout {
  nodes: GNode[];
  edges: GEdge[];
  width: number;
  height: number;
  stats?: {
    possible?: number;
    filled?: number;
    implex?: number;
    deadEnds?: number;
    deadEndIds?: string[];
  };
}

export const CARD_W = 210;
export const CARD_H = 62;
const GAP_X = 46;
const GAP_Y = 14;

/** Target screen scale per 0-based generation (gen 1..4 -> 100%, 5th -> 85%, 6th -> 75%, 7th+ -> 65%). */
export function genBaseScale(gen0: number): number {
  if (gen0 <= 3) return 1;
  if (gen0 === 4) return 0.85;
  if (gen0 === 5) return 0.75;
  return 0.65;
}

/** Local card scale inside a canvas transformed by `zoom`:
 *  - at zoom = 1: 1.0 / 0.85 / 0.75 / 0.65
 *  - zooming out (zoom < 1): effective screen scale is `min(zoom, base)`, so deeper generations
 *    hold their step until `zoom` drops below it, then shrink together
 *  - zooming in (zoom > 1): scales proportionally with `zoom`. */
export function genCardScale(gen0: number, zoom = 1): number {
  const base = genBaseScale(gen0);
  if (zoom >= 1) return base;
  const eff = Math.min(zoom, base);
  return eff / Math.max(0.05, zoom);
}

/** Ancestor pedigree layout (focus on left, generations growing right), with dead ends, implex
 *  and progressive compact scaling from the 5th generation onward. */
export function buildAncestors(d: Pick<Data, "PI" | "FI">, rootId: string, depth: number, zoom = 1): GraphLayout {
  const G = Math.max(2, Math.min(7, depth));
  const sc = Array.from({ length: G }, (_, g) => genCardScale(g, zoom));
  const colX: number[] = [16];
  for (let g = 1; g < G; g++) {
    colX.push(colX[g - 1] + CARD_W * sc[g - 1] + Math.round(GAP_X * Math.min(sc[g - 1], sc[g])));
  }
  let H = 0;
  for (let g = 0; g < G; g++) {
    H = Math.max(H, 2 ** g * (CARD_H + GAP_Y) * sc[g]);
  }

  interface Slot {
    pid: string | null;
    g: number;
    i: number;
    kekule: number;
    x: number;
    y: number;
    scale: number;
  }
  const slots: Slot[] = [];
  const counts = new Map<string, number>();

  const walk = (pid: string | null, g: number, i: number, kekule: number) => {
    const x = colX[g];
    const y = ((i + 0.5) * H) / 2 ** g;
    slots.push({ pid, g, i, kekule, x, y, scale: sc[g] });
    if (pid) counts.set(pid, (counts.get(pid) ?? 0) + 1);
    if (g < G - 1) {
      const f = pid && d.PI[pid]?.famc ? d.FI[d.PI[pid].famc!] : undefined;
      walk(f?.h && d.PI[f.h] ? f.h : null, g + 1, i * 2, kekule * 2);
      walk(f?.w && d.PI[f.w] ? f.w : null, g + 1, i * 2 + 1, kekule * 2 + 1);
    }
  };
  walk(rootId, 0, 0, 1);

  // Assign stable implex group numbers to people who appear > 1 time
  const implexMap = new Map<string, number>();
  let impIdx = 1;
  for (const [pid, n] of counts) if (n > 1) implexMap.set(pid, impIdx++);

  const slotMap = new Map(slots.map((s) => [`${s.g}-${s.i}`, s]));
  const edges: GEdge[] = [];
  for (const s of slots) {
    if (s.g === 0) continue;
    const par = slotMap.get(`${s.g - 1}-${Math.floor(s.i / 2)}`)!;
    edges.push({
      key: `e-${s.g}-${s.i}`,
      x1: par.x + CARD_W * par.scale,
      y1: par.y,
      x2: s.x,
      y2: s.y,
      dashed: s.pid == null,
    });
  }

  let possible = 0, filled = 0, implex = 0;
  const deadEndSet = new Set<string>();
  const nodes: GNode[] = slots.map((s) => {
    if (s.g > 0) {
      possible++;
      if (s.pid) filled++;
    }
    if (s.pid && s.g < G - 1) {
      const f = d.PI[s.pid]?.famc ? d.FI[d.PI[s.pid].famc!] : undefined;
      if (!f || !f.h || !d.PI[f.h] || !f.w || !d.PI[f.w]) deadEndSet.add(s.pid);
    }
    const imp = s.pid ? implexMap.get(s.pid) : undefined;
    const w = CARD_W * s.scale;
    const h = CARD_H * s.scale;
    return {
      key: `a-${s.g}-${s.i}`,
      pid: s.pid,
      x: s.x,
      y: s.y - h / 2,
      w,
      h,
      scale: s.scale,
      kekule: s.kekule,
      implex: imp,
      kind: s.g === 0 ? "focus" : s.pid == null ? "unknown" : undefined,
      role: s.pid ? relationLabel(d, rootId, s.pid) : undefined,
    };
  });
  for (const [, n] of counts) if (n > 1) implex += n - 1;

  return {
    nodes,
    edges,
    width: colX[G - 1] + CARD_W * sc[G - 1] + 16,
    height: Math.max(H + 20, CARD_H + 40),
    stats: { possible, filled, implex, deadEnds: deadEndSet.size, deadEndIds: [...deadEndSet] },
  };
}

/** Descendant tree layout (focus on left, generations growing right). */
export function buildDescendants(d: Pick<Data, "PI" | "FI">, rootId: string, depth: number, zoom = 1): GraphLayout {
  const G = Math.max(2, Math.min(6, depth));
  const sc = Array.from({ length: G }, (_, g) => genCardScale(g, zoom));
  const colX: number[] = [16];
  for (let g = 1; g < G; g++) {
    colX.push(colX[g - 1] + CARD_W * sc[g - 1] + Math.round(GAP_X * Math.min(sc[g - 1], sc[g])));
  }

  interface DTree {
    pid: string;
    g: number;
    kids: DTree[];
    subH: number;
    x: number;
    y: number;
  }

  const seen = new Set<string>();
  const build = (pid: string, g: number): DTree => {
    seen.add(pid);
    const kids: DTree[] = [];
    if (g < G - 1) {
      const p = d.PI[pid];
      for (const fid of p?.fams ?? []) {
        const f = d.FI[fid];
        if (!f) continue;
        for (const cid of f.ch) {
          if (d.PI[cid] && !seen.has(cid)) kids.push(build(cid, g + 1));
        }
      }
    }
    const ownH = (CARD_H + GAP_Y) * sc[g];
    const subH = kids.length ? Math.max(ownH, kids.reduce((sum, k) => sum + k.subH, 0)) : ownH;
    return { pid, g, kids, subH, x: 0, y: 0 };
  };

  const root = build(rootId, 0);
  const nodes: GNode[] = [];
  const edges: GEdge[] = [];
  let maxG = 0;

  const place = (t: DTree, topY: number) => {
    maxG = Math.max(maxG, t.g);
    const s = sc[t.g];
    const w = CARD_W * s;
    const h = CARD_H * s;
    t.x = colX[t.g];
    if (!t.kids.length) {
      t.y = topY + t.subH / 2;
    } else {
      let curY = topY;
      for (const k of t.kids) {
        place(k, curY);
        curY += k.subH;
      }
      t.y = (t.kids[0].y + t.kids[t.kids.length - 1].y) / 2;
    }
    nodes.push({
      key: `d-${t.pid}`,
      pid: t.pid,
      x: t.x,
      y: t.y - h / 2,
      w,
      h,
      scale: s,
      kind: t.g === 0 ? "focus" : undefined,
      role: relationLabel(d, rootId, t.pid),
    });
    for (const k of t.kids) {
      edges.push({
        key: `de-${t.pid}-${k.pid}`,
        x1: t.x + w,
        y1: t.y,
        x2: k.x,
        y2: k.y,
      });
    }
  };
  place(root, 12);

  return {
    nodes,
    edges,
    width: colX[maxG] + CARD_W * sc[maxG] + 16,
    height: Math.max(root.subH + 24, CARD_H + 40),
  };
}

/** Hourglass layout: ancestors grow left, focus sits in the middle, descendants grow right. */
export function buildHourglass(d: Pick<Data, "PI" | "FI">, rootId: string, upDepth: number, downDepth: number, zoom = 1): GraphLayout {
  const anc = buildAncestors(d, rootId, upDepth, zoom);
  const desc = buildDescendants(d, rootId, downDepth, zoom);

  // Mirror ancestor x around the right edge of the ancestor layout so ancestors grow leftward
  const ancRight = Math.max(...anc.nodes.map((n) => n.x + n.w));
  const focusAnc = anc.nodes.find((n) => n.kind === "focus")!;
  const focusDesc = desc.nodes.find((n) => n.kind === "focus")!;

  const H = Math.max(anc.height, desc.height);
  const ancShiftY = (H - anc.height) / 2;
  const descShiftY = (H - desc.height) / 2;
  const centerY = Math.max(focusAnc.y + ancShiftY, focusDesc.y + descShiftY);
  const dyAnc = centerY - focusAnc.y;
  const dyDesc = centerY - focusDesc.y;
  const mirrorX = (x: number, w: number) => ancRight - (x + w) + 16;
  const focusX = mirrorX(focusAnc.x, focusAnc.w);

  const nodes: GNode[] = [];
  const edges: GEdge[] = [];

  for (const n of anc.nodes) {
    nodes.push({ ...n, key: `h-${n.key}`, x: mirrorX(n.x, n.w), y: n.y + dyAnc });
  }
  for (const e of anc.edges) {
    // Mirror edge endpoints across the same axis
    edges.push({ ...e, key: `h-${e.key}`, x1: ancRight - e.x1 + 16, y1: e.y1 + dyAnc, x2: ancRight - e.x2 + 16, y2: e.y2 + dyAnc });
  }

  // Descendants on the right (skip duplicate focus node)
  const dxDesc = focusX - focusDesc.x;
  for (const n of desc.nodes) {
    if (n.kind === "focus") continue;
    nodes.push({ ...n, key: `h-${n.key}`, x: n.x + dxDesc, y: n.y + dyDesc });
  }
  for (const e of desc.edges) {
    edges.push({ ...e, key: `h-${e.key}`, x1: e.x1 + dxDesc, y1: e.y1 + dyDesc, x2: e.x2 + dxDesc, y2: e.y2 + dyDesc });
  }

  const minY = Math.min(...nodes.map((n) => n.y));
  const padY = minY < 16 ? 16 - minY : 0;
  if (padY) {
    nodes.forEach((n) => (n.y += padY));
    edges.forEach((e) => {
      e.y1 += padY;
      e.y2 += padY;
    });
  }
  const width = Math.max(...nodes.map((n) => n.x + n.w)) + 24;
  const height = Math.max(...nodes.map((n) => n.y + n.h)) + 24;
  return { nodes, edges, width, height, stats: anc.stats };
}

/** Ego network: immediate family around the focus person (parents above, siblings left, partners
 *  right, children below) — cleanly readable even with multiple marriages and half-siblings. */
export function buildEgo(d: Pick<Data, "PI" | "FI">, rootId: string): GraphLayout {
  const p = d.PI[rootId];
  if (!p) return { nodes: [], edges: [], width: 400, height: 240 };

  const famc = p.famc ? d.FI[p.famc] : undefined;
  const parents = [famc?.h, famc?.w].filter((id): id is string => !!id && !!d.PI[id]);

  // Full and half siblings
  const sibSet = new Set<string>();
  for (const parId of parents) {
    for (const fid of d.PI[parId]?.fams ?? []) {
      for (const cid of d.FI[fid]?.ch ?? []) {
        if (cid !== rootId && d.PI[cid]) sibSet.add(cid);
      }
    }
  }
  const siblings = [...sibSet].sort((a, b) => (d.PI[a].by ?? 9999) - (d.PI[b].by ?? 9999));

  // Partners (with marriage year) and children
  const partners: { id: string; year: number | null; idx: number }[] = [];
  const childSet = new Set<string>();
  p.fams.forEach((fid, idx) => {
    const f = d.FI[fid];
    if (!f) return;
    const other = f.h === rootId ? f.w : f.h;
    if (other && d.PI[other]) partners.push({ id: other, year: f.y, idx: idx + 1 });
    for (const cid of f.ch) if (d.PI[cid]) childSet.add(cid);
  });
  const children = [...childSet].sort((a, b) => (d.PI[a].by ?? 9999) - (d.PI[b].by ?? 9999));

  const colW = CARD_W + 24;
  const rowGap = 44;
  const midRowCount = siblings.length + 1 + partners.length;
  const maxCols = Math.max(parents.length, midRowCount, children.length, 1);
  const width = Math.max(maxCols * colW + 32, 520);

  const nodes: GNode[] = [];
  const edges: GEdge[] = [];

  const placeRow = (ids: string[], y: number) => {
    const totalW = ids.length * CARD_W + Math.max(0, ids.length - 1) * 24;
    const startX = (width - totalW) / 2;
    return ids.map((id, i) => ({ id, x: startX + i * (CARD_W + 24), y }));
  };

  const yParents = 20;
  const yMid = parents.length ? yParents + CARD_H + rowGap : 24;
  const yChildren = yMid + CARD_H + rowGap;

  // Middle row: siblings | FOCUS | partners
  const midIds = [...siblings, rootId, ...partners.map((x) => x.id)];
  const midPos = placeRow(midIds, yMid);
  const focusPos = midPos.find((x) => x.id === rootId)!;

  // Parents
  const parPos = placeRow(parents, yParents);
  const parById = new Map(parPos.map((pos) => [pos.id, pos]));
  const parMidX = parPos.length ? (parPos[0].x + parPos[parPos.length - 1].x + CARD_W) / 2 : focusPos.x + CARD_W / 2;
  for (const pos of parPos) {
    nodes.push({
      key: `ego-p-${pos.id}`,
      pid: pos.id,
      x: pos.x,
      y: pos.y,
      w: CARD_W,
      h: CARD_H,
      role: relationLabel(d, rootId, pos.id),
    });
    edges.push({
      key: `ee-p-${pos.id}`,
      x1: pos.x + CARD_W / 2,
      y1: pos.y + CARD_H,
      x2: parMidX,
      y2: yParents + CARD_H + rowGap / 2,
      dir: "v",
    });
  }
  if (parPos.length) {
    // Drop from the parents' junction to the focus person
    edges.push({
      key: `ee-p-focus`,
      x1: parMidX,
      y1: yParents + CARD_H + rowGap / 2,
      x2: focusPos.x + CARD_W / 2,
      y2: focusPos.y,
      dir: "v",
    });
  }

  // Middle row nodes
  for (const pos of midPos) {
    const isFoc = pos.id === rootId;
    const part = partners.find((x) => x.id === pos.id);
    nodes.push({
      key: `ego-m-${pos.id}`,
      pid: pos.id,
      x: pos.x,
      y: pos.y,
      w: CARD_W,
      h: CARD_H,
      kind: isFoc ? "focus" : part ? "partner" : undefined,
      role: part
        ? `${partners.length > 1 ? `${part.idx}. ` : ""}${relationLabel(d, rootId, pos.id)}${part.year ? ` (${part.year})` : ""}`
        : relationLabel(d, rootId, pos.id),
    });
    if (part) {
      edges.push({
        key: `ee-part-${pos.id}`,
        x1: focusPos.x + CARD_W,
        y1: focusPos.y + CARD_H / 2,
        x2: pos.x,
        y2: pos.y + CARD_H / 2,
        accent: true,
      });
    } else if (!isFoc && parPos.length) {
      // Connect sibling cleanly upward to the shared parent(s) instead of across the card top
      const sibFam = d.PI[pos.id]?.famc ? d.FI[d.PI[pos.id].famc!] : undefined;
      const shared = [sibFam?.h, sibFam?.w].filter((id): id is string => !!id && parById.has(id));
      const anchorX = shared.length === 1 ? parById.get(shared[0])!.x + CARD_W / 2 : parMidX;
      edges.push({
        key: `ee-sib-${pos.id}`,
        x1: anchorX,
        y1: shared.length === 1 ? yParents + CARD_H : yParents + CARD_H + rowGap / 2,
        x2: pos.x + CARD_W / 2,
        y2: pos.y,
        dir: "v",
        dashed: shared.length === 1,
      });
    }
  }

  // Children
  const chPos = placeRow(children, yChildren);
  for (const pos of chPos) {
    nodes.push({
      key: `ego-c-${pos.id}`,
      pid: pos.id,
      x: pos.x,
      y: pos.y,
      w: CARD_W,
      h: CARD_H,
      role: relationLabel(d, rootId, pos.id),
    });
    edges.push({
      key: `ee-c-${pos.id}`,
      x1: focusPos.x + CARD_W / 2,
      y1: focusPos.y + CARD_H,
      x2: pos.x + CARD_W / 2,
      y2: pos.y,
      dir: "v",
    });
  }

  const height = (children.length ? yChildren + CARD_H : yMid + CARD_H) + 24;
  return { nodes, edges, width, height };
}

/** Horizontal blood-lineage layout between `fromId` and `toId` where parents ALWAYS stand to the
 *  right and children to the left, aligned by generation column.
 *  - Direct ancestor/descendant: one clean horizontal chain (younger left -> ancestor right).
 *  - Collateral relatives (siblings, cousins, great-cousins, ...): lineage A on top, lineage B
 *    below, both converging into the shared ancestor (or ancestral couple) on the right. */
export function buildBloodConnectionGraph(d: Pick<Data, "PI" | "FI">, fromId: string, toId: string, maxGen = 10): GraphLayout | null {
  const ca = commonAncestorInfo(d, fromId, toId, maxGen);
  if (!ca.length) return null;
  const primary = ca[0];
  const lineA = lineageTo(d, fromId, primary.id, maxGen);
  const lineB = lineageTo(d, toId, primary.id, maxGen);
  if (!lineA || !lineB) return null;

  const colW = CARD_W + GAP_X;
  const rowGap = 44;
  const nodes: GNode[] = [];
  const edges: GEdge[] = [];

  // Case 1: direct line (one is ancestor of the other)
  if (primary.upA === 0 || primary.upB === 0) {
    const chain = primary.upA === 0 ? lineB : lineA; // younger at index 0 (left) -> ancestor at end (right)
    const y = 32;
    chain.forEach((pid, i) => {
      const x = 16 + i * colW;
      nodes.push({
        key: `bc-d-${i}-${pid}`,
        pid,
        x,
        y,
        w: CARD_W,
        h: CARD_H,
        kind: pid === fromId ? "focus" : pid === toId ? "target" : undefined,
        role: relationLabel(d, fromId, pid),
      });
      if (i > 0) {
        edges.push({
          key: `bce-d-${i}`,
          x1: x - GAP_X,
          y1: y + CARD_H / 2,
          x2: x,
          y2: y + CARD_H / 2,
          accent: true,
        });
      }
    });
    return {
      nodes,
      edges,
      width: Math.max(32 + chain.length * colW - GAP_X, 420),
      height: CARD_H + 72,
    };
  }

  // Case 2: two lineages converging into the common ancestor(s) on the right
  // Generation column `col = maxDepth - distFromCommon`, so parents always stand right of children
  const maxDepth = Math.max(primary.upA, primary.upB);
  const yTop = 28;
  const yBot = yTop + CARD_H + rowGap;
  const yMid = (yTop + yBot) / 2;

  const colX = (distFromCommon: number) => 16 + (maxDepth - distFromCommon) * colW;
  // Slightly wider gap before a shared ancestral couple so the sibling fork and couple bracket read clearly
  const coupleExtra = ca.length === 2 ? 22 : 0;
  const commonX = colX(0) + coupleExtra;

  // Place common ancestor(s) on the right (1 card centred, or couple stacked vertically)
  const commonPos: { id: string; x: number; y: number }[] =
    ca.length === 2
      ? [
          { id: ca[0].id, x: commonX, y: yTop },
          { id: ca[1].id, x: commonX, y: yBot },
        ]
      : [{ id: ca[0].id, x: commonX, y: yMid }];

  for (const cp of commonPos) {
    nodes.push({
      key: `bc-ca-${cp.id}`,
      pid: cp.id,
      x: cp.x,
      y: cp.y,
      w: CARD_W,
      h: CARD_H,
      kind: "common",
      role: relationLabel(d, fromId, cp.id),
    });
  }

  // Place lineage A (excluding the common ancestor at the end) along yTop
  const branchA = lineA.slice(0, -1);
  branchA.forEach((pid, i) => {
    const dist = primary.upA - i;
    const x = colX(dist);
    nodes.push({
      key: `bc-a-${i}-${pid}`,
      pid,
      x,
      y: yTop,
      w: CARD_W,
      h: CARD_H,
      kind: pid === fromId ? "focus" : undefined,
      role: relationLabel(d, fromId, pid),
    });
    if (i > 0) {
      edges.push({
        key: `bce-a-${i}`,
        x1: colX(primary.upA - (i - 1)) + CARD_W,
        y1: yTop + CARD_H / 2,
        x2: x,
        y2: yTop + CARD_H / 2,
        accent: true,
      });
    }
  });
  // Place lineage B (excluding the common ancestor at the end) along yBot
  const branchB = lineB.slice(0, -1);
  branchB.forEach((pid, i) => {
    const dist = primary.upB - i;
    const x = colX(dist);
    nodes.push({
      key: `bc-b-${i}-${pid}`,
      pid,
      x,
      y: yBot,
      w: CARD_W,
      h: CARD_H,
      kind: pid === toId ? "target" : undefined,
      role: relationLabel(d, fromId, pid),
    });
    if (i > 0) {
      edges.push({
        key: `bce-b-${i}`,
        x1: colX(primary.upB - (i - 1)) + CARD_W,
        y1: yBot + CARD_H / 2,
        x2: x,
        y2: yBot + CARD_H / 2,
        accent: true,
      });
    }
  });

  // Clean symmetric parent-child junction:
  // Both sibling branches merge at the midpoint between children and common ancestor(s),
  // and from there branch cleanly to the single common ancestor or the shared parental couple.
  const childRightX = colX(1) + CARD_W;
  const midX = (childRightX + commonX) / 2;
  const midY = yMid + CARD_H / 2;

  if (branchA.length) {
    edges.push({
      key: `bce-a-junction`,
      x1: childRightX,
      y1: yTop + CARD_H / 2,
      x2: midX,
      y2: midY,
      accent: true,
    });
  }
  if (branchB.length) {
    edges.push({
      key: `bce-b-junction`,
      x1: childRightX,
      y1: yBot + CARD_H / 2,
      x2: midX,
      y2: midY,
      accent: true,
    });
  }
  if (commonPos.length === 1) {
    edges.push({
      key: `bce-junction-ca`,
      x1: midX,
      y1: midY,
      x2: commonPos[0].x,
      y2: commonPos[0].y + CARD_H / 2,
      accent: true,
    });
  } else {
    for (const cp of commonPos) {
      edges.push({
        key: `bce-junction-ca-${cp.id}`,
        x1: midX,
        y1: midY,
        x2: cp.x,
        y2: cp.y + CARD_H / 2,
        accent: true,
      });
    }
  }

  return {
    nodes,
    edges,
    width: Math.max(commonX + CARD_W + 16, 420),
    height: yBot + CARD_H + 32,
  };
}

/** Generation-aligned horizontal layout for general (including in-law) paths between A and B:
 *  parent steps move right (+1 col), child steps move left (-1 col), partner steps stay in the
 *  same column and step down a row so generations remain visually readable. */
export function buildPathGraph(d: Pick<Data, "PI" | "FI">, fromId: string, toId: string, paths: RelPath[]): GraphLayout {
  if (!paths.length) return { nodes: [], edges: [], width: 400, height: 160 };
  const common = new Set(commonAncestors(d, fromId, toId).slice(0, 2).map((c) => c.id));
  const colW = CARD_W + GAP_X;
  const rowH = CARD_H + 28;
  const nodes: GNode[] = [];
  const edges: GEdge[] = [];

  const viaLabel = (v?: EdgeKind) =>
    v === "parent" ? t("Parent") : v === "child" ? t("Child") : v === "partner" ? t("Partner") : "";

  let baseRow = 0;
  let globalMaxCol = 0;

  paths.forEach((path, pi) => {
    // Assign generation columns: parent -> +1 (right), child -> -1 (left), partner -> 0
    const rawCols: number[] = [0];
    for (let i = 1; i < path.steps.length; i++) {
      const v = path.steps[i].via;
      rawCols.push(rawCols[i - 1] + (v === "parent" ? 1 : v === "child" ? -1 : 0));
    }
    const minCol = Math.min(...rawCols);
    const cols = rawCols.map((c) => c - minCol);
    globalMaxCol = Math.max(globalMaxCol, ...cols);

    // Avoid overlapping cards in the same column by bumping row on column revisit
    const usedInCol = new Map<number, number>();
    const coords = path.steps.map((_, i) => {
      const col = cols[i];
      const slot = usedInCol.get(col) ?? 0;
      usedInCol.set(col, slot + 1);
      return { col, row: baseRow + slot };
    });
    const maxRowUsed = Math.max(...coords.map((c) => c.row));

    path.steps.forEach((step, si) => {
      const { col, row } = coords[si];
      const x = 16 + col * colW;
      const y = 24 + row * rowH;
      nodes.push({
        key: `p-${pi}-${si}-${step.id}`,
        pid: step.id,
        x,
        y,
        w: CARD_W,
        h: CARD_H,
        kind: step.id === fromId ? "focus" : step.id === toId ? "target" : common.has(step.id) ? "common" : undefined,
        role: relationLabel(d, fromId, step.id),
      });
      if (si > 0) {
        const prev = coords[si - 1];
        const px = 16 + prev.col * colW;
        const py = 24 + prev.row * rowH;
        const goRight = col > prev.col;
        const goLeft = col < prev.col;
        edges.push({
          key: `pe-${pi}-${si}`,
          x1: goRight ? px + CARD_W : goLeft ? px : px + CARD_W / 2,
          y1: goRight || goLeft ? py + CARD_H / 2 : py + CARD_H,
          x2: goRight ? x : goLeft ? x + CARD_W : x + CARD_W / 2,
          y2: goRight || goLeft ? y + CARD_H / 2 : y,
          dir: goRight || goLeft ? "h" : "v",
          accent: pi === 0,
          label: viaLabel(step.via),
        });
      }
    });
    baseRow = maxRowUsed + 1.4;
  });

  return {
    nodes,
    edges,
    width: Math.max(32 + (globalMaxCol + 1) * colW - GAP_X, 420),
    height: Math.max(48 + Math.ceil(baseRow) * rowH, 160),
  };
}
