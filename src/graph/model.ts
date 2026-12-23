// Pure graph analysis from the perspective of a chosen focus person (docs/graph.md):
// relationship labels (cached), life overlap, shortest & alternate paths, common ancestors,
// progressive card density, dynamic dead-end folding, and horizontal + vertical layouts.

import type { Data, Person, Sex } from "../data";
import { THIS_YEAR } from "../data";
import { t } from "../i18n";

export type GraphMode = "ancestors" | "descendants" | "hourglass" | "ego" | "path";
export type GraphDir = "h" | "v";
export type CardDensity = "full" | "compact" | "minimal";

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
  roleA: string;
  roleB: string;
}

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

/** Column/row header label for an ancestor generation (1 = Parents, 2 = Grandparents, ...). */
export function ancestorGenTitle(gen: number): string {
  if (gen === 0) return t("Focus");
  if (gen === 1) return t("Parents");
  if (gen === 2) return t("Grandparents");
  if (gen === 3) return t("Great-grandparents");
  if (gen === 4) return t("2x great-grandparents");
  return t("{n}x great-grandparents", { n: gen - 2 });
}

export function descendantGenTitle(gen: number): string {
  if (gen === 0) return t("Focus");
  if (gen === 1) return t("Children");
  if (gen === 2) return t("Grandchildren");
  if (gen === 3) return t("Great-grandchildren");
  return t("Gen. -{n}", { n: gen });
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

/** Human-readable relationship of `toId` seen from `fromId`, cached per `(d, fromId)`. */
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

  const from = d.PI[fromId];
  for (const fid of from.fams) {
    const f = d.FI[fid];
    const partner = f ? (f.h === fromId ? f.w : f.h) : null;
    if (!partner || !d.PI[partner]) continue;
    const pf = d.PI[partner].famc ? d.FI[d.PI[partner].famc!] : undefined;
    if (pf && (pf.h === toId || pf.w === toId)) return sex === "M" ? t("Father-in-law") : sex === "F" ? t("Mother-in-law") : t("Parent-in-law");
    if (sharedParentsCount(d, partner, toId) > 0) return sex === "M" ? t("Brother-in-law") : sex === "F" ? t("Sister-in-law") : t("Sibling-in-law");
  }
  for (const fid of from.fams) {
    const f = d.FI[fid];
    if (!f) continue;
    for (const cid of f.ch) {
      if (isPartner(d, cid, toId)) return sex === "M" ? t("Son-in-law") : sex === "F" ? t("Daughter-in-law") : t("Child-in-law");
    }
  }
  const fromFam = from.famc ? d.FI[from.famc] : undefined;
  if (fromFam) {
    for (const sib of fromFam.ch) {
      if (sib !== fromId && isPartner(d, sib, toId)) return sex === "M" ? t("Brother-in-law") : sex === "F" ? t("Sister-in-law") : t("Sibling-in-law");
    }
  }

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

/** The longest lines from parent to child among `ids`. */
export interface Lines {
  /** One of them, the first ancestor first. */
  line: string[];
  /** Everybody on any line of this length: `line`, then the others by generation. */
  all: string[];
  /** How many end such a line. */
  ends: number;
}
export function longestLines(d: Pick<Data, "PI" | "FI">, ids: Iterable<string>): Lines {
  const among = new Set([...ids].filter((id) => d.PI[id]));
  const children = (id: string) => [...new Set(d.PI[id].fams.flatMap((f) => d.FI[f]?.ch ?? []))].filter((c) => among.has(c));
  // Parents before children; whoever is their own ancestor by an error of the file never gets there
  const open = new Map([...among].map((id) => [id, 0]));
  for (const id of among) for (const c of children(id)) open.set(c, open.get(c)! + 1);
  const order = [...among].filter((id) => !open.get(id));
  const up = new Map<string, number>(), down = new Map<string, number>();
  for (let i = 0; i < order.length; i++) {
    const id = order[i], n = up.get(id) ?? up.set(id, 1).get(id)!;
    for (const c of children(id)) {
      up.set(c, Math.max(up.get(c) ?? 1, n + 1));
      open.set(c, open.get(c)! - 1);
      if (!open.get(c)) order.push(c);
    }
  }
  for (const id of [...order].reverse()) down.set(id, 1 + Math.max(0, ...children(id).map((c) => down.get(c) ?? 0)));
  const long = Math.max(0, ...down.values());
  const on = order.filter((id) => up.get(id)! + down.get(id)! - 1 === long);
  const line: string[] = [];
  for (let at = on.find((id) => up.get(id) === 1); at; at = children(at).find((c) => down.get(c) === long - line.length)) line.push(at);
  const first = new Set(line);
  return { line, all: [...line, ...on.filter((id) => !first.has(id)).sort((a, b) => up.get(a)! - up.get(b)!)], ends: on.filter((id) => down.get(id) === 1).length };
}

/** Finds up to `maxPaths` shortest paths between `fromId` and `toId` using O(V + E) BFS with
 *  multi-predecessor tracking, so even distant in-law chains across large trees resolve in < 2 ms. */
export function findPaths(d: Pick<Data, "PI" | "FI">, fromId: string, toId: string, maxPaths = 4, maxLen = 30): RelPath[] {
  if (!d.PI[fromId] || !d.PI[toId]) return [];
  if (fromId === toId) return [{ steps: [{ id: fromId }] }];

  const dist = new Map<string, number>([[fromId, 0]]);
  const preds = new Map<string, { prev: string; via: EdgeKind }[]>();
  const queue: string[] = [fromId];
  let qIdx = 0;
  let targetDist: number | null = null;

  while (qIdx < queue.length) {
    const cur = queue[qIdx++];
    const dCur = dist.get(cur)!;
    if (targetDist != null && dCur >= targetDist) break;
    if (dCur >= maxLen) continue;
    for (const nb of neighbors(d, cur)) {
      const dNext = dCur + 1;
      const seenDist = dist.get(nb.id);
      if (seenDist === undefined) {
        dist.set(nb.id, dNext);
        preds.set(nb.id, [{ prev: cur, via: nb.via }]);
        if (nb.id === toId) targetDist = dNext;
        else queue.push(nb.id);
      } else if (seenDist === dNext) {
        preds.get(nb.id)!.push({ prev: cur, via: nb.via });
      }
    }
  }

  if (targetDist == null) return [];

  // Reconstruct up to `maxPaths` shortest paths from `toId` back to `fromId`
  const results: RelPath[] = [];
  const walkBack = (id: string, acc: PathStep[]) => {
    if (results.length >= maxPaths) return;
    if (id === fromId) {
      results.push({ steps: [{ id: fromId }, ...acc.slice().reverse()] });
      return;
    }
    for (const p of preds.get(id) ?? []) {
      acc.push({ id, via: p.via });
      walkBack(p.prev, acc);
      acc.pop();
      if (results.length >= maxPaths) return;
    }
  };
  walkBack(toId, []);
  return results;
}

// ------------------------------------------------------------------ 4. Card sizing & density

export interface GNode {
  key: string;
  pid: string | null;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Visual density tier: full (3 lines), compact (2 lines), minimal (name only). */
  density: CardDensity;
  /** Layout orientation of this card ("v" stacks given name over surname). */
  orient: GraphDir;
  role?: string;
  kekule?: number;
  implex?: number;
  kind?: "focus" | "target" | "common" | "partner" | "unknown";
}

export interface GEdge {
  key: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  dir?: "h" | "v";
  dashed?: boolean;
  accent?: boolean;
  label?: string;
}

export interface GHeader {
  key: string;
  x: number;
  y: number;
  text: string;
  align?: "start" | "middle";
}

export interface GraphLayout {
  nodes: GNode[];
  edges: GEdge[];
  headers?: GHeader[];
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
const GAP_X = 44;
const GAP_Y = 12;
const V_GAP_X = 12;
const V_GAP_Y = 40;
const HEADER_PAD = 28;

/** Progressive information density by 0-based generation depth:
 *  - gen 0..2 (focus, parents, grandparents): full 3-line card
 *  - gen 3..4 (great / 2x great): compact 2-line card (name + years)
 *  - gen 5+ or outermost generation when depth >= 5: minimal (name only, crisp readable font). */
export function genDensity(gen0: number, totalDepth: number): CardDensity {
  if (gen0 <= 2) return "full";
  if (gen0 >= 5 || (totalDepth >= 5 && gen0 === totalDepth - 1)) return "minimal";
  return "compact";
}

/** Card dimensions tuned to orientation and density: horizontal cards stay flat, vertical cards
 *  stay narrow (given name stacked above surname) so many branches fit cleanly side by side. */
export function cardDims(dir: GraphDir, density: CardDensity, unknown = false): { w: number; h: number } {
  if (dir === "v") {
    if (unknown) return { w: 86, h: 28 };
    if (density === "full") return { w: 146, h: 66 };
    if (density === "compact") return { w: 128, h: 52 };
    return { w: 112, h: 38 };
  }
  if (unknown) return { w: 118, h: 24 };
  if (density === "full") return { w: 210, h: 62 };
  if (density === "compact") return { w: 190, h: 44 };
  return { w: 168, h: 28 };
}

/** Target screen scale per 0-based generation (kept exported for tests/reference). */
export function genBaseScale(gen0: number): number {
  if (gen0 <= 3) return 1;
  if (gen0 === 4) return 0.85;
  if (gen0 === 5) return 0.75;
  return 0.65;
}

export function genCardScale(gen0: number, zoom = 1): number {
  const base = genBaseScale(gen0);
  if (zoom >= 1) return base;
  const eff = Math.min(zoom, base);
  return eff / Math.max(0.05, zoom);
}

// ------------------------------------------------------------------ 5. Layouts

/** Dynamic ancestor layout with progressive density and folded empty subtrees (no empty 2^g desert
 *  behind dead ends). Supports horizontal (focus left -> ancestors right) and vertical (focus
 *  bottom -> ancestors top). */
export function buildAncestors(d: Pick<Data, "PI" | "FI">, rootId: string, depth: number, dir: GraphDir = "h"): GraphLayout {
  const G = Math.max(2, Math.min(7, depth));
  const counts = new Map<string, number>();
  const deadEndSet = new Set<string>();
  let filled = 0;

  interface ATree {
    pid: string | null;
    g: number;
    kekule: number;
    density: CardDensity;
    w: number;
    h: number;
    parents: ATree[];
    /** Span along the branching axis (height for "h", width for "v"). */
    span: number;
    cx: number;
    cy: number;
  }

  const build = (pid: string | null, g: number, kekule: number): ATree => {
    const density = genDensity(g, G);
    const { w, h } = cardDims(dir, density, pid == null);
    if (pid) {
      counts.set(pid, (counts.get(pid) ?? 0) + 1);
      if (g > 0) filled++;
    }
    const parents: ATree[] = [];
    if (pid && g < G - 1) {
      const f = d.PI[pid]?.famc ? d.FI[d.PI[pid].famc!] : undefined;
      const fa = f?.h && d.PI[f.h] ? f.h : null;
      const mo = f?.w && d.PI[f.w] ? f.w : null;
      if (!fa || !mo) deadEndSet.add(pid);
      // Only expand children if at least one parent is known, OR place one compact unknown marker
      if (fa || mo) {
        parents.push(build(fa, g + 1, kekule * 2));
        parents.push(build(mo, g + 1, kekule * 2 + 1));
      } else {
        // Single folded "unknown" marker for the dead end instead of cascading empty slots
        parents.push(build(null, g + 1, kekule * 2));
      }
    }
    const gap = dir === "h" ? GAP_Y : V_GAP_X;
    const ownSpan = (dir === "h" ? h : w) + gap;
    const childSpan = parents.reduce((sum, p) => sum + p.span, 0);
    return { pid, g, kekule, density, w, h, parents, span: Math.max(ownSpan, childSpan), cx: 0, cy: 0 };
  };

  const root = build(rootId, 0, 1);

  // Compute max generation reached and column/row positions
  let maxG = 0;
  const maxDims = Array.from({ length: G }, () => ({ w: 0, h: 0 }));
  const measure = (t: ATree) => {
    maxG = Math.max(maxG, t.g);
    maxDims[t.g].w = Math.max(maxDims[t.g].w, t.w);
    maxDims[t.g].h = Math.max(maxDims[t.g].h, t.h);
    t.parents.forEach(measure);
  };
  measure(root);

  const implexMap = new Map<string, number>();
  let impIdx = 1, implex = 0;
  for (const [pid, n] of counts) {
    if (n > 1) {
      implexMap.set(pid, impIdx++);
      implex += n - 1;
    }
  }

  const nodes: GNode[] = [];
  const edges: GEdge[] = [];
  const headers: GHeader[] = [];

  if (dir === "h") {
    const colX: number[] = [16];
    for (let g = 1; g <= maxG; g++) colX.push(colX[g - 1] + maxDims[g - 1].w + GAP_X);

    for (let g = 0; g <= maxG; g++) {
      headers.push({ key: `hdr-${g}`, x: colX[g], y: 18, text: ancestorGenTitle(g), align: "start" });
    }

    const place = (t: ATree, topY: number) => {
      t.cx = colX[t.g];
      if (!t.parents.length) {
        t.cy = topY + t.span / 2;
      } else {
        let cur = topY;
        for (const p of t.parents) {
          place(p, cur);
          cur += p.span;
        }
        t.cy = (t.parents[0].cy + t.parents[t.parents.length - 1].cy) / 2;
      }
      nodes.push({
        key: `a-${t.g}-${t.kekule}`,
        pid: t.pid,
        x: t.cx,
        y: t.cy - t.h / 2,
        w: t.w,
        h: t.h,
        density: t.density,
        orient: "h",
        kekule: t.kekule,
        implex: t.pid ? implexMap.get(t.pid) : undefined,
        kind: t.g === 0 ? "focus" : t.pid == null ? "unknown" : undefined,
        role: t.pid ? relationLabel(d, rootId, t.pid) : undefined,
      });
      for (const p of t.parents) {
        edges.push({
          key: `e-${t.g}-${t.kekule}-${p.kekule}`,
          x1: t.cx + t.w,
          y1: t.cy,
          x2: p.cx,
          y2: p.cy,
          dir: "h",
          dashed: p.pid == null,
        });
      }
    };
    place(root, HEADER_PAD + 8);

    return {
      nodes,
      edges,
      headers,
      width: colX[maxG] + maxDims[maxG].w + 24,
      height: Math.max(root.span + HEADER_PAD + 24, 140),
      stats: { possible: 2 ** G - 2, filled, implex, deadEnds: deadEndSet.size, deadEndIds: [...deadEndSet] },
    };
  }

  // Vertical: ancestors at the top (g = maxG at top -> g = 0 focus at bottom)
  const rowY: number[] = Array(maxG + 1).fill(0);
  let yCur = 20;
  for (let g = maxG; g >= 0; g--) {
    rowY[g] = yCur;
    yCur += maxDims[g].h + V_GAP_Y;
  }

  const placeV = (t: ATree, leftX: number) => {
    t.cy = rowY[t.g];
    if (!t.parents.length) {
      t.cx = leftX + t.span / 2;
    } else {
      let cur = leftX;
      for (const p of t.parents) {
        placeV(p, cur);
        cur += p.span;
      }
      t.cx = (t.parents[0].cx + t.parents[t.parents.length - 1].cx) / 2;
    }
    nodes.push({
      key: `a-${t.g}-${t.kekule}`,
      pid: t.pid,
      x: t.cx - t.w / 2,
      y: t.cy,
      w: t.w,
      h: t.h,
      density: t.density,
      orient: "v",
      kekule: t.kekule,
      implex: t.pid ? implexMap.get(t.pid) : undefined,
      kind: t.g === 0 ? "focus" : t.pid == null ? "unknown" : undefined,
      role: t.pid ? relationLabel(d, rootId, t.pid) : undefined,
    });
    for (const p of t.parents) {
      edges.push({
        key: `e-${t.g}-${t.kekule}-${p.kekule}`,
        x1: t.cx,
        y1: t.cy,
        x2: p.cx,
        y2: p.cy + p.h,
        dir: "v",
        dashed: p.pid == null,
      });
    }
  };
  const labelMargin = 110;
  placeV(root, labelMargin);

  for (let g = 0; g <= maxG; g++) {
    headers.push({ key: `hdr-${g}`, x: 12, y: rowY[g] + maxDims[g].h / 2 + 4, text: ancestorGenTitle(g), align: "start" });
  }

  return {
    nodes,
    edges,
    headers,
    width: Math.max(labelMargin + root.span + 24, 420),
    height: Math.max(yCur - V_GAP_Y + 24, 180),
    stats: { possible: 2 ** G - 2, filled, implex, deadEnds: deadEndSet.size, deadEndIds: [...deadEndSet] },
  };
}

/** Descendant tree layout: horizontal (focus left -> right) or vertical (focus top -> bottom). */
export function buildDescendants(d: Pick<Data, "PI" | "FI">, rootId: string, depth: number, dir: GraphDir = "h"): GraphLayout {
  const G = Math.max(2, Math.min(6, depth));

  interface DTree {
    pid: string;
    g: number;
    density: CardDensity;
    w: number;
    h: number;
    kids: DTree[];
    span: number;
    cx: number;
    cy: number;
  }

  const seen = new Set<string>();
  const build = (pid: string, g: number): DTree => {
    seen.add(pid);
    const density = genDensity(g, G);
    const { w, h } = cardDims(dir, density, false);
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
    const gap = dir === "h" ? GAP_Y : V_GAP_X;
    const ownSpan = (dir === "h" ? h : w) + gap;
    const childSpan = kids.reduce((sum, k) => sum + k.span, 0);
    return { pid, g, density, w, h, kids, span: Math.max(ownSpan, childSpan), cx: 0, cy: 0 };
  };

  const root = build(rootId, 0);
  let maxG = 0;
  const maxDims = Array.from({ length: G }, () => ({ w: 0, h: 0 }));
  const measure = (t: DTree) => {
    maxG = Math.max(maxG, t.g);
    maxDims[t.g].w = Math.max(maxDims[t.g].w, t.w);
    maxDims[t.g].h = Math.max(maxDims[t.g].h, t.h);
    t.kids.forEach(measure);
  };
  measure(root);

  const nodes: GNode[] = [];
  const edges: GEdge[] = [];
  const headers: GHeader[] = [];

  if (dir === "h") {
    const colX: number[] = [16];
    for (let g = 1; g <= maxG; g++) colX.push(colX[g - 1] + maxDims[g - 1].w + GAP_X);
    for (let g = 0; g <= maxG; g++) {
      headers.push({ key: `dhdr-${g}`, x: colX[g], y: 18, text: descendantGenTitle(g), align: "start" });
    }
    const place = (t: DTree, topY: number) => {
      t.cx = colX[t.g];
      if (!t.kids.length) {
        t.cy = topY + t.span / 2;
      } else {
        let cur = topY;
        for (const k of t.kids) {
          place(k, cur);
          cur += k.span;
        }
        t.cy = (t.kids[0].cy + t.kids[t.kids.length - 1].cy) / 2;
      }
      nodes.push({
        key: `d-${t.pid}`,
        pid: t.pid,
        x: t.cx,
        y: t.cy - t.h / 2,
        w: t.w,
        h: t.h,
        density: t.density,
        orient: "h",
        kind: t.g === 0 ? "focus" : undefined,
        role: relationLabel(d, rootId, t.pid),
      });
      for (const k of t.kids) {
        edges.push({ key: `de-${t.pid}-${k.pid}`, x1: t.cx + t.w, y1: t.cy, x2: k.cx, y2: k.cy, dir: "h" });
      }
    };
    place(root, HEADER_PAD + 8);
    return {
      nodes,
      edges,
      headers,
      width: colX[maxG] + maxDims[maxG].w + 24,
      height: Math.max(root.span + HEADER_PAD + 24, 140),
    };
  }

  // Vertical: focus at top, descendants growing downward
  const rowY: number[] = [20];
  for (let g = 1; g <= maxG; g++) rowY.push(rowY[g - 1] + maxDims[g - 1].h + V_GAP_Y);
  const labelMargin = 96;
  const placeV = (t: DTree, leftX: number) => {
    t.cy = rowY[t.g];
    if (!t.kids.length) {
      t.cx = leftX + t.span / 2;
    } else {
      let cur = leftX;
      for (const k of t.kids) {
        placeV(k, cur);
        cur += k.span;
      }
      t.cx = (t.kids[0].cx + t.kids[t.kids.length - 1].cx) / 2;
    }
    nodes.push({
      key: `d-${t.pid}`,
      pid: t.pid,
      x: t.cx - t.w / 2,
      y: t.cy,
      w: t.w,
      h: t.h,
      density: t.density,
      orient: "v",
      kind: t.g === 0 ? "focus" : undefined,
      role: relationLabel(d, rootId, t.pid),
    });
    for (const k of t.kids) {
      edges.push({ key: `de-${t.pid}-${k.pid}`, x1: t.cx, y1: t.cy + t.h, x2: k.cx, y2: k.cy, dir: "v" });
    }
  };
  placeV(root, labelMargin);
  for (let g = 0; g <= maxG; g++) {
    headers.push({ key: `dhdr-${g}`, x: 12, y: rowY[g] + maxDims[g].h / 2 + 4, text: descendantGenTitle(g), align: "start" });
  }
  return {
    nodes,
    edges,
    headers,
    width: Math.max(labelMargin + root.span + 24, 420),
    height: Math.max(rowY[maxG] + maxDims[maxG].h + 24, 180),
  };
}

/** Hourglass layout:
 *  - Horizontal: ancestors left <- focus center -> descendants right
 *  - Vertical: ancestors top ^ focus center v descendants bottom (classic hourglass). */
export function buildHourglass(d: Pick<Data, "PI" | "FI">, rootId: string, upDepth: number, downDepth: number, dir: GraphDir = "h"): GraphLayout {
  const anc = buildAncestors(d, rootId, upDepth, dir);
  const desc = buildDescendants(d, rootId, downDepth, dir);
  const focusAnc = anc.nodes.find((n) => n.kind === "focus")!;
  const focusDesc = desc.nodes.find((n) => n.kind === "focus")!;

  const nodes: GNode[] = [];
  const edges: GEdge[] = [];

  if (dir === "h") {
    const ancRight = Math.max(...anc.nodes.map((n) => n.x + n.w));
    const H = Math.max(anc.height, desc.height);
    const centerY = Math.max(focusAnc.y + (H - anc.height) / 2, focusDesc.y + (H - desc.height) / 2);
    const dyAnc = centerY - focusAnc.y;
    const dyDesc = centerY - focusDesc.y;
    const mirrorX = (x: number, w: number) => ancRight - (x + w) + 16;
    const focusX = mirrorX(focusAnc.x, focusAnc.w);

    for (const n of anc.nodes) nodes.push({ ...n, key: `h-${n.key}`, x: mirrorX(n.x, n.w), y: n.y + dyAnc });
    for (const e of anc.edges) edges.push({ ...e, key: `h-${e.key}`, x1: ancRight - e.x1 + 16, y1: e.y1 + dyAnc, x2: ancRight - e.x2 + 16, y2: e.y2 + dyAnc });

    const dxDesc = focusX - focusDesc.x;
    for (const n of desc.nodes) {
      if (n.kind === "focus") continue;
      nodes.push({ ...n, key: `h-${n.key}`, x: n.x + dxDesc, y: n.y + dyDesc });
    }
    for (const e of desc.edges) edges.push({ ...e, key: `h-${e.key}`, x1: e.x1 + dxDesc, y1: e.y1 + dyDesc, x2: e.x2 + dxDesc, y2: e.y2 + dyDesc });
  } else {
    // Vertical: ancestors already sit above focusAnc, descendants sit below focusDesc -> align centres!
    const W = Math.max(anc.width, desc.width);
    const centerX = Math.max(focusAnc.x + (W - anc.width) / 2, focusDesc.x + (W - desc.width) / 2);
    const dxAnc = centerX - focusAnc.x;
    const dxDesc = centerX - focusDesc.x;
    const dyDesc = focusAnc.y - focusDesc.y;

    for (const n of anc.nodes) nodes.push({ ...n, key: `h-${n.key}`, x: n.x + dxAnc });
    for (const e of anc.edges) edges.push({ ...e, key: `h-${e.key}`, x1: e.x1 + dxAnc, x2: e.x2 + dxAnc });
    for (const n of desc.nodes) {
      if (n.kind === "focus") continue;
      nodes.push({ ...n, key: `h-${n.key}`, x: n.x + dxDesc, y: n.y + dyDesc });
    }
    for (const e of desc.edges) edges.push({ ...e, key: `h-${e.key}`, x1: e.x1 + dxDesc, y1: e.y1 + dyDesc, x2: e.x2 + dxDesc, y2: e.y2 + dyDesc });
  }

  const minX = Math.min(...nodes.map((n) => n.x));
  const minY = Math.min(...nodes.map((n) => n.y));
  const padX = minX < 16 ? 16 - minX : 0;
  const padY = minY < 16 ? 16 - minY : 0;
  if (padX || padY) {
    nodes.forEach((n) => ((n.x += padX), (n.y += padY)));
    edges.forEach((e) => ((e.x1 += padX), (e.x2 += padX), (e.y1 += padY), (e.y2 += padY)));
  }
  return {
    nodes,
    edges,
    width: Math.max(...nodes.map((n) => n.x + n.w)) + 24,
    height: Math.max(...nodes.map((n) => n.y + n.h)) + 24,
    stats: anc.stats,
  };
}

/** Ego network: immediate family around the focus person (parents above, siblings left, partners
 *  right, children below). */
export function buildEgo(d: Pick<Data, "PI" | "FI">, rootId: string): GraphLayout {
  const p = d.PI[rootId];
  if (!p) return { nodes: [], edges: [], width: 400, height: 240 };

  const famc = p.famc ? d.FI[p.famc] : undefined;
  const parents = [famc?.h, famc?.w].filter((id): id is string => !!id && !!d.PI[id]);

  const sibSet = new Set<string>();
  for (const parId of parents) {
    for (const fid of d.PI[parId]?.fams ?? []) {
      for (const cid of d.FI[fid]?.ch ?? []) {
        if (cid !== rootId && d.PI[cid]) sibSet.add(cid);
      }
    }
  }
  const siblings = [...sibSet].sort((a, b) => (d.PI[a].by ?? 9999) - (d.PI[b].by ?? 9999));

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

  const midIds = [...siblings, rootId, ...partners.map((x) => x.id)];
  const midPos = placeRow(midIds, yMid);
  const focusPos = midPos.find((x) => x.id === rootId)!;

  const parPos = placeRow(parents, yParents);
  const parById = new Map(parPos.map((pos) => [pos.id, pos]));
  const parMidX = parPos.length ? (parPos[0].x + parPos[parPos.length - 1].x + CARD_W) / 2 : focusPos.x + CARD_W / 2;
  for (const pos of parPos) {
    nodes.push({ key: `ego-p-${pos.id}`, pid: pos.id, x: pos.x, y: pos.y, w: CARD_W, h: CARD_H, density: "full", orient: "h", role: relationLabel(d, rootId, pos.id) });
    edges.push({ key: `ee-p-${pos.id}`, x1: pos.x + CARD_W / 2, y1: pos.y + CARD_H, x2: parMidX, y2: yParents + CARD_H + rowGap / 2, dir: "v" });
  }
  if (parPos.length) {
    edges.push({ key: `ee-p-focus`, x1: parMidX, y1: yParents + CARD_H + rowGap / 2, x2: focusPos.x + CARD_W / 2, y2: focusPos.y, dir: "v" });
  }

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
      density: "full",
      orient: "h",
      kind: isFoc ? "focus" : part ? "partner" : undefined,
      role: part
        ? `${partners.length > 1 ? `${part.idx}. ` : ""}${relationLabel(d, rootId, pos.id)}${part.year ? ` (${part.year})` : ""}`
        : relationLabel(d, rootId, pos.id),
    });
    if (part) {
      edges.push({ key: `ee-part-${pos.id}`, x1: focusPos.x + CARD_W, y1: focusPos.y + CARD_H / 2, x2: pos.x, y2: pos.y + CARD_H / 2, dir: "h", accent: true });
    } else if (!isFoc && parPos.length) {
      const sibFam = d.PI[pos.id]?.famc ? d.FI[d.PI[pos.id].famc!] : undefined;
      const shared = [sibFam?.h, sibFam?.w].filter((id): id is string => !!id && parById.has(id));
      const anchorX = shared.length === 1 ? parById.get(shared[0])!.x + CARD_W / 2 : parMidX;
      edges.push({ key: `ee-sib-${pos.id}`, x1: anchorX, y1: shared.length === 1 ? yParents + CARD_H : yParents + CARD_H + rowGap / 2, x2: pos.x + CARD_W / 2, y2: pos.y, dir: "v", dashed: shared.length === 1 });
    }
  }

  const chPos = placeRow(children, yChildren);
  for (const pos of chPos) {
    nodes.push({ key: `ego-c-${pos.id}`, pid: pos.id, x: pos.x, y: pos.y, w: CARD_W, h: CARD_H, density: "full", orient: "h", role: relationLabel(d, rootId, pos.id) });
    edges.push({ key: `ee-c-${pos.id}`, x1: focusPos.x + CARD_W / 2, y1: focusPos.y + CARD_H, x2: pos.x + CARD_W / 2, y2: pos.y, dir: "v" });
  }

  return { nodes, edges, width, height: (children.length ? yChildren + CARD_H : yMid + CARD_H) + 24 };
}

/** Blood-lineage connection graph:
 *  - Horizontal: children left -> common ancestor(s) right (symmetric couple bracket)
 *  - Vertical: common ancestor(s) top -> lineage A left, lineage B right downward. */
export function buildBloodConnectionGraph(d: Pick<Data, "PI" | "FI">, fromId: string, toId: string, maxGen = 10, dir: GraphDir = "h"): GraphLayout | null {
  const ca = commonAncestorInfo(d, fromId, toId, maxGen);
  if (!ca.length) return null;
  const primary = ca[0];
  const lineA = lineageTo(d, fromId, primary.id, maxGen);
  const lineB = lineageTo(d, toId, primary.id, maxGen);
  if (!lineA || !lineB) return null;

  const nodes: GNode[] = [];
  const edges: GEdge[] = [];

  // Vertical mode: common ancestor(s) on top, A down the left, B down the right
  if (dir === "v") {
    const cw = 152, ch = 64, gx = 36, gy = 40;
    if (primary.upA === 0 || primary.upB === 0) {
      const chain = (primary.upA === 0 ? lineB : lineA).slice().reverse(); // ancestor top -> younger bottom
      const x = 40;
      chain.forEach((pid, i) => {
        const y = 24 + i * (ch + gy);
        nodes.push({ key: `bcv-d-${i}-${pid}`, pid, x, y, w: cw, h: ch, density: "full", orient: "v", kind: pid === fromId ? "focus" : pid === toId ? "target" : undefined, role: relationLabel(d, fromId, pid) });
        if (i > 0) edges.push({ key: `bcve-d-${i}`, x1: x + cw / 2, y1: y - gy, x2: x + cw / 2, y2: y, dir: "v", accent: true });
      });
      return { nodes, edges, width: cw + 80, height: 48 + chain.length * (ch + gy) - gy };
    }

    const xLeft = 24;
    const xRight = xLeft + cw + gx;
    const xMid = (xLeft + xRight + cw) / 2;
    const yTop = 24;
    const coupleExtra = ca.length === 2 ? 16 : 0;
    const commonPos =
      ca.length === 2
        ? [
            { id: ca[0].id, x: xLeft, y: yTop },
            { id: ca[1].id, x: xRight, y: yTop },
          ]
        : [{ id: ca[0].id, x: xMid - cw / 2, y: yTop }];

    for (const cp of commonPos) {
      nodes.push({ key: `bcv-ca-${cp.id}`, pid: cp.id, x: cp.x, y: cp.y, w: cw, h: ch, density: "full", orient: "v", kind: "common", role: relationLabel(d, fromId, cp.id) });
    }

    const rowY = (distFromCommon: number) => yTop + coupleExtra + distFromCommon * (ch + gy);
    const branchA = lineA.slice(0, -1).reverse(); // closest to common ancestor first
    const branchB = lineB.slice(0, -1).reverse();

    branchA.forEach((pid, i) => {
      const y = rowY(i + 1);
      nodes.push({ key: `bcv-a-${i}-${pid}`, pid, x: xLeft, y, w: cw, h: ch, density: "full", orient: "v", kind: pid === fromId ? "focus" : undefined, role: relationLabel(d, fromId, pid) });
      if (i > 0) edges.push({ key: `bcve-a-${i}`, x1: xLeft + cw / 2, y1: rowY(i) + ch, x2: xLeft + cw / 2, y2: y, dir: "v", accent: true });
    });
    branchB.forEach((pid, i) => {
      const y = rowY(i + 1);
      nodes.push({ key: `bcv-b-${i}-${pid}`, pid, x: xRight, y, w: cw, h: ch, density: "full", orient: "v", kind: pid === toId ? "target" : undefined, role: relationLabel(d, fromId, pid) });
      if (i > 0) edges.push({ key: `bcve-b-${i}`, x1: xRight + cw / 2, y1: rowY(i) + ch, x2: xRight + cw / 2, y2: y, dir: "v", accent: true });
    });

    const midY = (yTop + ch + rowY(1)) / 2;
    for (const cp of commonPos) {
      edges.push({ key: `bcve-ca-j-${cp.id}`, x1: cp.x + cw / 2, y1: cp.y + ch, x2: xMid, y2: midY, dir: "v", accent: true });
    }
    if (branchA.length) edges.push({ key: `bcve-j-a`, x1: xMid, y1: midY, x2: xLeft + cw / 2, y2: rowY(1), dir: "v", accent: true });
    if (branchB.length) edges.push({ key: `bcve-j-b`, x1: xMid, y1: midY, x2: xRight + cw / 2, y2: rowY(1), dir: "v", accent: true });

    const maxDepth = Math.max(primary.upA, primary.upB);
    return { nodes, edges, width: xRight + cw + 24, height: rowY(maxDepth) + ch + 28 };
  }

  // Horizontal mode: children left -> common ancestor(s) right
  const colW = CARD_W + GAP_X;
  const rowGap = 44;

  if (primary.upA === 0 || primary.upB === 0) {
    const chain = primary.upA === 0 ? lineB : lineA;
    const y = 32;
    chain.forEach((pid, i) => {
      const x = 16 + i * colW;
      nodes.push({ key: `bc-d-${i}-${pid}`, pid, x, y, w: CARD_W, h: CARD_H, density: "full", orient: "h", kind: pid === fromId ? "focus" : pid === toId ? "target" : undefined, role: relationLabel(d, fromId, pid) });
      if (i > 0) edges.push({ key: `bce-d-${i}`, x1: x - GAP_X, y1: y + CARD_H / 2, x2: x, y2: y + CARD_H / 2, dir: "h", accent: true });
    });
    return { nodes, edges, width: Math.max(32 + chain.length * colW - GAP_X, 420), height: CARD_H + 72 };
  }

  const maxDepth = Math.max(primary.upA, primary.upB);
  const yTop = 28;
  const yBot = yTop + CARD_H + rowGap;
  const yMid = (yTop + yBot) / 2;

  const colX = (distFromCommon: number) => 16 + (maxDepth - distFromCommon) * colW;
  const coupleExtra = ca.length === 2 ? 22 : 0;
  const commonX = colX(0) + coupleExtra;

  const commonPos =
    ca.length === 2
      ? [
          { id: ca[0].id, x: commonX, y: yTop },
          { id: ca[1].id, x: commonX, y: yBot },
        ]
      : [{ id: ca[0].id, x: commonX, y: yMid }];

  for (const cp of commonPos) {
    nodes.push({ key: `bc-ca-${cp.id}`, pid: cp.id, x: cp.x, y: cp.y, w: CARD_W, h: CARD_H, density: "full", orient: "h", kind: "common", role: relationLabel(d, fromId, cp.id) });
  }

  const branchA = lineA.slice(0, -1);
  branchA.forEach((pid, i) => {
    const x = colX(primary.upA - i);
    nodes.push({ key: `bc-a-${i}-${pid}`, pid, x, y: yTop, w: CARD_W, h: CARD_H, density: "full", orient: "h", kind: pid === fromId ? "focus" : undefined, role: relationLabel(d, fromId, pid) });
    if (i > 0) edges.push({ key: `bce-a-${i}`, x1: colX(primary.upA - (i - 1)) + CARD_W, y1: yTop + CARD_H / 2, x2: x, y2: yTop + CARD_H / 2, dir: "h", accent: true });
  });

  const branchB = lineB.slice(0, -1);
  branchB.forEach((pid, i) => {
    const x = colX(primary.upB - i);
    nodes.push({ key: `bc-b-${i}-${pid}`, pid, x, y: yBot, w: CARD_W, h: CARD_H, density: "full", orient: "h", kind: pid === toId ? "target" : undefined, role: relationLabel(d, fromId, pid) });
    if (i > 0) edges.push({ key: `bce-b-${i}`, x1: colX(primary.upB - (i - 1)) + CARD_W, y1: yBot + CARD_H / 2, x2: x, y2: yBot + CARD_H / 2, dir: "h", accent: true });
  });

  const childRightX = colX(1) + CARD_W;
  const midX = (childRightX + commonX) / 2;
  const midY = yMid + CARD_H / 2;

  if (branchA.length) edges.push({ key: `bce-a-junction`, x1: childRightX, y1: yTop + CARD_H / 2, x2: midX, y2: midY, dir: "h", accent: true });
  if (branchB.length) edges.push({ key: `bce-b-junction`, x1: childRightX, y1: yBot + CARD_H / 2, x2: midX, y2: midY, dir: "h", accent: true });
  for (const cp of commonPos) {
    edges.push({ key: `bce-junction-ca-${cp.id}`, x1: midX, y1: midY, x2: cp.x, y2: cp.y + CARD_H / 2, dir: "h", accent: true });
  }

  return { nodes, edges, width: Math.max(commonX + CARD_W + 16, 420), height: yBot + CARD_H + 32 };
}

/** Generation-aligned horizontal layout for general (including in-law) paths between A and B. */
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
    const rawCols: number[] = [0];
    for (let i = 1; i < path.steps.length; i++) {
      const v = path.steps[i].via;
      rawCols.push(rawCols[i - 1] + (v === "parent" ? 1 : v === "child" ? -1 : 0));
    }
    const minCol = Math.min(...rawCols);
    const cols = rawCols.map((c) => c - minCol);
    globalMaxCol = Math.max(globalMaxCol, ...cols);

    // Keep horizontal steps (parent/child) on the same row as their predecessor whenever that cell
    // is free, so a parent always sits directly beside its child instead of floating a row higher.
    const usedCells = new Set<string>();
    let prevRow = baseRow;
    const coords = path.steps.map((step, i) => {
      const col = cols[i];
      let row = i === 0 ? baseRow : step.via === "partner" ? prevRow + 1 : prevRow;
      while (usedCells.has(`${col}:${row}`)) row++;
      usedCells.add(`${col}:${row}`);
      prevRow = row;
      return { col, row };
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
        density: "full",
        orient: "h",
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
