// The centre of a life and the moves of the generations (D44, docs/orte.md section 5): where a person
// lived as a grown-up, told by the strongest evidence there is, and a move from where the parents lived
// to where the person lived. A wedding places a person who has nothing else, but never makes a move by
// itself: a marriage in the bride's village with the children born at home is no move. Pure: read by
// the map's arcs, the overview, the trend and the filter "move", so all of them count the same moves.

/** What the rules read of a person, a family and a place; the real data and the demo both have it. */
interface Ev {
  t: string;
  y: number | null;
  pl?: string | null;
}
interface Who {
  id: string;
  famc: string | null;
  fams: string[];
  ev: Ev[];
}
interface Fam {
  h: string | null;
  w: string | null;
  ch: string[];
}
type Places = Record<string, object | undefined>;

/** What tells the centre of a life, strongest first. */
export type CentreBy = "children" | "residence" | "death" | "marriage";
export interface Centre {
  pl: string;
  /** The first year the evidence names that place. */
  y: number | null;
  by: CentreBy;
}

/** A move of a generation: from the centre of the parents' life (or, without one, from the person's
 *  birth or baptism) to the centre of the person's own. */
export interface GenMove {
  p: string;
  from: string;
  to: string;
  y: number;
  /** What tells the end. */
  by: CentreBy;
  /** Where the start comes from: the parents' centre or the person's own birth or baptism. */
  start: "parents" | "origin";
}

const BIRTH = new Set(["BIRT"]);
const BAPTISM = new Set(["baptism"]);
const RESIDENCE = new Set(["RESI"]);
const END = new Set(["DEAT", "burial", "cremation", "funeral"]);
const MARRIAGE = new Set(["MARR"]);

/** The place most of the evidence names, the earliest on a tie; places that are only a region count
 *  only where nothing sharper is there. */
function most(evidence: { pl: string; y: number | null }[], PLACES: Places): { pl: string; y: number | null } | null {
  const vague = (pl: string) => !!(PLACES[pl] as { vague?: boolean } | undefined)?.vague;
  const sharp = evidence.filter((e) => PLACES[e.pl] && !vague(e.pl));
  const use = sharp.length ? sharp : evidence.filter((e) => PLACES[e.pl]);
  if (!use.length) return null;
  const by = new Map<string, { n: number; y: number | null }>();
  for (const e of use) {
    const x = by.get(e.pl) ?? { n: 0, y: null };
    x.n++;
    if (e.y != null && (x.y == null || e.y < x.y)) x.y = e.y;
    by.set(e.pl, x);
  }
  const [pl, x] = [...by].sort((a, b) => b[1].n - a[1].n || (a[1].y ?? Infinity) - (b[1].y ?? Infinity))[0];
  return { pl, y: x.y };
}

const placed = (ev: Ev[], kinds: Set<string>) => ev.filter((e) => e.pl && kinds.has(e.t)).map((e) => ({ pl: e.pl!, y: e.y }));

/** Where a person was born, else baptised. */
export function originOf(p: Who, PLACES: Places): { pl: string; y: number | null } | null {
  return most(placed(p.ev, BIRTH), PLACES) ?? most(placed(p.ev, BAPTISM), PLACES);
}

/** Where a person lived as a grown-up: where the children were born, else where the person lived,
 *  else where the life ended, else where the wedding was. */
// Kept per data set (by its index of people): a parent's centre is asked once for the parent and once
// for each child's move, which made it the largest cost of the moves of 200,000 people (finding 13).
// A person whose events were replaced (only tests do that) is worked out again
const centres = new WeakMap<object, Map<string, { ev: Ev[]; c: Centre | null }>>();
export function centreOf(p: Who, PI: Record<string, Who | undefined>, FI: Record<string, Fam | undefined>, PLACES: Places): Centre | null {
  let known = centres.get(PI);
  if (!known) centres.set(PI, (known = new Map()));
  const had = known.get(p.id);
  if (had && had.ev === p.ev) return had.c;
  const c = centreNow(p, PI, FI, PLACES);
  known.set(p.id, { ev: p.ev, c });
  return c;
}

function centreNow(p: Who, PI: Record<string, Who | undefined>, FI: Record<string, Fam | undefined>, PLACES: Places): Centre | null {
  const children = p.fams.flatMap((f) => FI[f]?.ch ?? []).flatMap((c) => {
    const child = PI[c];
    const o = child && originOf(child, PLACES);
    return o ? [o] : [];
  });
  const tiers: [CentreBy, { pl: string; y: number | null }[]][] = [
    ["children", children],
    ["residence", placed(p.ev, RESIDENCE)],
    ["death", placed(p.ev, END)],
    ["marriage", placed(p.ev, MARRIAGE)],
  ];
  for (const [by, evidence] of tiers) {
    const m = most(evidence, PLACES);
    if (m) return { ...m, by };
  }
  return null;
}

/** The centre of the parents' life: the father's, else the mother's; one told by a wedding alone is
 *  too weak to start a move from. */
function parentsCentre(p: Who, PI: Record<string, Who | undefined>, FI: Record<string, Fam | undefined>, PLACES: Places): Centre | null {
  const fam = p.famc ? FI[p.famc] : undefined;
  for (const id of [fam?.h, fam?.w]) {
    const parent = id ? PI[id] : undefined;
    const c = parent && centreOf(parent, PI, FI, PLACES);
    if (c && c.by !== "marriage") return c;
  }
  return null;
}

/** Where a person's generation started and where it arrived, with no year needed: the start is the
 *  parents' centre (or, without one, the person's own birth or baptism), the end the person's own
 *  centre. None where the end is told by a wedding alone, or start and end are one place. */
export interface Way {
  from: { pl: string; y: number | null };
  to: Centre;
  start: GenMove["start"];
}
export function wayOf(p: Who, PI: Record<string, Who | undefined>, FI: Record<string, Fam | undefined>, PLACES: Places): Way | null {
  const to = centreOf(p, PI, FI, PLACES);
  if (!to || to.by === "marriage") return null;
  const parents = parentsCentre(p, PI, FI, PLACES);
  const from = parents ?? originOf(p, PLACES);
  if (!from || from.pl === to.pl) return null;
  return { from: { pl: from.pl, y: from.y }, to, start: parents ? "parents" : "origin" };
}

/** The move of a person's generation, if there is one, dated by the arrival (else the start). */
export function genMove(p: Who, PI: Record<string, Who | undefined>, FI: Record<string, Fam | undefined>, PLACES: Places): GenMove | null {
  const w = wayOf(p, PI, FI, PLACES);
  const y = w && (w.to.y ?? w.from.y);
  if (!w || y == null) return null;
  return { p: p.id, from: w.from.pl, to: w.to.pl, y, by: w.to.by, start: w.start };
}

/** The moves of all generations, one per person at most. */
export function genMoves(P: Who[], PI: Record<string, Who | undefined>, FI: Record<string, Fam | undefined>, PLACES: Places): GenMove[] {
  return P.map((p) => genMove(p, PI, FI, PLACES)).filter((m): m is GenMove => !!m);
}
