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
export function commonAncestors(d: Pick<Data, "PI" | "FI">, a: string, b: string): { id: string; upA: number; upB: number }[] {
  const da = ancestorDepths(d, a);
  const db = ancestorDepths(d, b);
  const out: { id: string; upA: number; upB: number }[] = [];
  for (const [id, upA] of da) {
    const upB = db.get(id);
    if (upB != null) out.push({ id, upA, upB });
  }
  return out.sort((x, y) => x.upA + x.upB - (y.upA + y.upB) || Math.abs(x.upA - x.upB) - Math.abs(y.upA - y.upB));
}

function directAncestorLabel(gen: number, sex: Sex): string {
  if (gen === 1) return sex === "M" ? t("Father") : sex === "F" ? t("Mother") : t("Parent");
  if (gen === 2) return sex === "M" ? t("Grandfather") : sex === "F" ? t("Grandmother") : t("Grandparent");
  if (gen === 3) return sex === "M" ? t("Great-grandfather") : sex === "F" ? t("Great-grandmother") : t("Great-grandparent");
  if (gen === 4) return sex === "M" ? t("2x great-grandfather") : sex === "F" ? t("2x great-grandmother") : t("2x great-grandparent");
  return t("Ancestor (gen. {n})", { n: gen });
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

/** Human-readable relationship of `toId` seen from `fromId`, in the active UI language. */
export function relationLabel(d: Pick<Data, "PI" | "FI">, fromId: string, toId: string): string {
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
      return t("Cousin ({n}th degree)", { n: deg });
    }
    const deg = Math.min(upA, upB) - 1;
    const rem = Math.abs(upA - upB);
    if (deg >= 1) return t("Cousin ({deg}. deg., {rem} removed)", { deg, rem });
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

/** Ancestor pedigree layout (focus on left, generations growing right), with dead ends & implex. */
export function buildAncestors(d: Pick<Data, "PI" | "FI">, rootId: string, depth: number): GraphLayout {
  const G = Math.max(2, Math.min(7, depth));
  const rowH = CARD_H + GAP_Y;
  const colW = CARD_W + GAP_X;
  const H = 2 ** (G - 1) * rowH;

  interface Slot {
    pid: string | null;
    g: number;
    i: number;
    kekule: number;
    x: number;
    y: number;
  }
  const slots: Slot[] = [];
  const counts = new Map<string, number>();

  const walk = (pid: string | null, g: number, i: number, kekule: number) => {
    const x = 16 + g * colW;
    const y = ((i + 0.5) * H) / 2 ** g;
    slots.push({ pid, g, i, kekule, x, y });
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
      x1: par.x + CARD_W,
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
    return {
      key: `a-${s.g}-${s.i}`,
      pid: s.pid,
      x: s.x,
      y: s.y - CARD_H / 2,
      w: CARD_W,
      h: CARD_H,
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
    width: 32 + G * colW - GAP_X,
    height: Math.max(H + 20, CARD_H + 40),
    stats: { possible, filled, implex, deadEnds: deadEndSet.size, deadEndIds: [...deadEndSet] },
  };
}

/** Descendant tree layout (focus on left, generations growing right). */
export function buildDescendants(d: Pick<Data, "PI" | "FI">, rootId: string, depth: number): GraphLayout {
  const G = Math.max(2, Math.min(6, depth));
  const rowH = CARD_H + GAP_Y;
  const colW = CARD_W + GAP_X;

  interface DTree {
    pid: string;
    g: number;
    kids: DTree[];
    leaves: number;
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
    const leaves = kids.length ? kids.reduce((sum, k) => sum + k.leaves, 0) : 1;
    return { pid, g, kids, leaves, x: 0, y: 0 };
  };

  const root = build(rootId, 0);
  const nodes: GNode[] = [];
  const edges: GEdge[] = [];
  let maxG = 0;

  const place = (t: DTree, topY: number) => {
    maxG = Math.max(maxG, t.g);
    t.x = 16 + t.g * colW;
    if (!t.kids.length) {
      t.y = topY + rowH / 2;
    } else {
      let curY = topY;
      for (const k of t.kids) {
        place(k, curY);
        curY += k.leaves * rowH;
      }
      t.y = (t.kids[0].y + t.kids[t.kids.length - 1].y) / 2;
    }
    nodes.push({
      key: `d-${t.pid}`,
      pid: t.pid,
      x: t.x,
      y: t.y - CARD_H / 2,
      w: CARD_W,
      h: CARD_H,
      kind: t.g === 0 ? "focus" : undefined,
      role: relationLabel(d, rootId, t.pid),
    });
    for (const k of t.kids) {
      edges.push({
        key: `de-${t.pid}-${k.pid}`,
        x1: t.x + CARD_W,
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
    width: 32 + (maxG + 1) * colW - GAP_X,
    height: Math.max(root.leaves * rowH + 24, CARD_H + 40),
  };
}

/** Hourglass layout: ancestors grow left, focus sits in the middle, descendants grow right. */
export function buildHourglass(d: Pick<Data, "PI" | "FI">, rootId: string, upDepth: number, downDepth: number): GraphLayout {
  const anc = buildAncestors(d, rootId, upDepth);
  const desc = buildDescendants(d, rootId, downDepth);

  // Mirror ancestor x so ancestors grow leftward from the focus node
  const ancMaxX = Math.max(...anc.nodes.map((n) => n.x));
  const focusAnc = anc.nodes.find((n) => n.kind === "focus")!;
  const focusDesc = desc.nodes.find((n) => n.kind === "focus")!;

  const H = Math.max(anc.height, desc.height);
  const ancShiftY = (H - anc.height) / 2;
  const descShiftY = (H - desc.height) / 2;
  // Align both focus nodes vertically to the middle of the combined canvas
  const centerY = Math.max(focusAnc.y + ancShiftY, focusDesc.y + descShiftY);
  const dyAnc = centerY - focusAnc.y;
  const dyDesc = centerY - focusDesc.y;
  const focusX = ancMaxX + 16;

  const nodes: GNode[] = [];
  const edges: GEdge[] = [];

  for (const n of anc.nodes) {
    const mx = focusX - (n.x - 16);
    nodes.push({ ...n, key: `h-${n.key}`, x: mx, y: n.y + dyAnc });
  }
  for (const e of anc.edges) {
    const x1 = focusX - (e.x1 - 16) + CARD_W;
    const x2 = focusX - (e.x2 - 16) + CARD_W;
    // Swap endpoints cleanly so connector attaches to left side of focus / right side of parent
    edges.push({ ...e, key: `h-${e.key}`, x1: x1 - CARD_W, y1: e.y1 + dyAnc, x2: x2 - CARD_W, y2: e.y2 + dyAnc });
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
      x2: focusPos.x + CARD_W / 2,
      y2: focusPos.y,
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
    } else if (!isFoc) {
      edges.push({
        key: `ee-sib-${pos.id}`,
        x1: pos.x + CARD_W / 2,
        y1: pos.y,
        x2: focusPos.x + CARD_W / 2,
        y2: focusPos.y,
        dashed: true,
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
    });
  }

  const height = (children.length ? yChildren + CARD_H : yMid + CARD_H) + 24;
  return { nodes, edges, width, height };
}

/** Visualizes one or more connection paths between `fromId` and `toId`. */
export function buildPathGraph(d: Pick<Data, "PI" | "FI">, fromId: string, toId: string, paths: RelPath[]): GraphLayout {
  if (!paths.length) return { nodes: [], edges: [], width: 400, height: 160 };
  const common = new Set(commonAncestors(d, fromId, toId).slice(0, 2).map((c) => c.id));
  const colW = CARD_W + 52;
  const rowH = CARD_H + 30;
  const nodes: GNode[] = [];
  const edges: GEdge[] = [];

  const viaLabel = (v?: EdgeKind) =>
    v === "parent" ? t("Parent") : v === "child" ? t("Child") : v === "partner" ? t("Partner") : "";

  paths.forEach((path, pi) => {
    const y = 24 + pi * rowH;
    path.steps.forEach((step, si) => {
      const x = 16 + si * colW;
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
        edges.push({
          key: `pe-${pi}-${si}`,
          x1: x - 52,
          y1: y + CARD_H / 2,
          x2: x,
          y2: y + CARD_H / 2,
          accent: pi === 0,
          label: viaLabel(step.via),
        });
      }
    });
  });

  const maxSteps = Math.max(...paths.map((p) => p.steps.length));
  return {
    nodes,
    edges,
    width: Math.max(32 + maxSteps * colW - 52, 420),
    height: Math.max(48 + paths.length * rowH - 30, 140),
  };
}
