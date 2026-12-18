// The demo project: an invented family over ten generations, made anew at every start from a fixed
// seed. No real person. It lets every view work before the full import exists (D5, T7); real projects
// never see it. Names, places, occupations and tags are data and stay as they are in every language.

import { genMoves, type GenMove } from "../centre";

export type Sex = "M" | "F";
/** How sure a date is: exact, "about" or not given. */
export type Quality = "exact" | "abt" | "none";
export type Status = "documented" | "open" | "unclear";
export type EventType = "BIRT" | "MARR" | "RESI" | "DEAT" | "OCCU";

export interface Place {
  id: string;
  name: string;
  region: string;
  lat: number;
  lon: number;
}

export interface Ev {
  t: EventType;
  y: number;
  q?: Quality;
  /** Day and month, where the date is exact. */
  d?: [number, number];
  pl?: string | null;
  /** The family of a marriage. */
  f?: string;
  note?: string;
  /** The value of an occupation. */
  v?: string;
}

export interface Person {
  id: string;
  xref: string;
  sex: Sex;
  sur: string;
  given: string;
  famc: string | null;
  fams: string[];
  tags: string[];
  by: number;
  bp: string | null;
  bq: Quality;
  bd?: [number, number];
  dy?: number;
  dq?: Quality;
  dd?: [number, number];
  living?: boolean;
  occ: string;
  ev: Ev[];
  places: Set<string>;
  regions: Set<string>;
  /** Left the country or arrived in one. */
  emig: boolean;
  status: Status;
  /** Citations at the person, invented. */
  cites?: number;
}

export interface Family {
  id: string;
  h: string;
  w: string;
  y: number;
  place: string;
  ch: string[];
  /** Where a family from the east went in 1945/46. */
  flight?: string;
}

export interface Move {
  p: string;
  from: string;
  to: string;
  y: number;
}

export interface Demo {
  P: Person[];
  F: Family[];
  PI: Record<string, Person>;
  FI: Record<string, Family>;
  PLACES: Record<string, Place>;
  places: Place[];
  regions: string[];
  MOVES: GenMove[];
  MOVE_OF: Record<string, GenMove>;
  TRIPS: Move[];
  /** Mistakes put in on purpose, as real trees have them. */
  anomalies: { p: string; died: number; born: number }[];
}

export const THIS_YEAR = 2026;
export const FLIGHT = "Flucht";

const PL: [string, string, string, number, number][] = [
  ["ms", "Münster", "Westfalen", 51.96, 7.63], ["bi", "Bielefeld", "Westfalen", 52.02, 8.53], ["lp", "Lippstadt", "Westfalen", 51.67, 8.35], ["wa", "Warendorf", "Westfalen", 51.95, 7.99],
  ["co", "Coesfeld", "Westfalen", 51.95, 7.17], ["so", "Soest", "Westfalen", 51.57, 8.11], ["ge", "Gelsenkirchen", "Westfalen", 51.51, 7.09],
  ["mr", "Marburg", "Hessen", 50.81, 8.77], ["fd", "Fulda", "Hessen", 50.55, 9.68], ["al", "Alsfeld", "Hessen", 50.75, 9.27], ["ks", "Kassel", "Hessen", 51.31, 9.48],
  ["k", "Köln", "Rheinland", 50.94, 6.96], ["e", "Essen", "Rheinland", 51.46, 7.01], ["du", "Duisburg", "Rheinland", 51.43, 6.76], ["ob", "Oberhausen", "Rheinland", 51.47, 6.85], ["d", "Düsseldorf", "Rheinland", 51.23, 6.78],
  ["os", "Osnabrück", "Niedersachsen", 52.28, 8.05], ["h", "Hannover", "Niedersachsen", 52.37, 9.73], ["ol", "Oldenburg", "Niedersachsen", 53.14, 8.21],
  ["kb", "Königsberg", "Ostpreußen", 54.71, 20.51], ["in", "Insterburg", "Ostpreußen", 54.63, 21.81], ["as", "Allenstein", "Ostpreußen", 53.78, 20.49], ["ti", "Tilsit", "Ostpreußen", 55.08, 21.88],
  ["br", "Breslau", "Schlesien", 51.11, 17.03], ["gl", "Glatz", "Schlesien", 50.44, 16.65], ["lg", "Liegnitz", "Schlesien", 51.21, 16.16],
  ["st", "Stettin", "Pommern", 53.43, 14.55], ["kl", "Köslin", "Pommern", 54.19, 16.17],
  ["be", "Berlin", "Berlin", 52.52, 13.4], ["hh", "Hamburg", "Hamburg", 53.55, 9.99],
  ["ny", "New York", "USA", 40.71, -74.0], ["mw", "Milwaukee", "USA", 43.04, -87.91], ["ci", "Cincinnati", "USA", 39.1, -84.51], ["sl", "St. Louis", "USA", 38.63, -90.2],
];

const EAST = new Set(["Ostpreußen", "Schlesien", "Pommern"]);
const WEST_PLACES = ["ms", "bi", "os", "h", "e", "du", "k", "ks", "hh", "ol", "mr", "ge"];
const SURNAMES: Record<string, string[]> = {
  Westfalen: ["Schulte", "Brockmann", "Hölscher", "Wiewel", "Kemper", "Niehaus", "Rüther"],
  Hessen: ["Schäfer", "Wagner", "Weber", "Becker", "Pfeiffer"],
  Rheinland: ["Schmitz", "Müller", "Hoffmann", "Jansen"],
  Niedersachsen: ["Meyer", "Bruns", "Gerdes", "Lüdeke"],
  Ostpreußen: ["Kalinowski", "Gudat", "Szameitat", "Buttgereit", "Neumann"],
  Schlesien: ["Kretschmer", "Scholz", "Pohl", "Hübner"],
  Pommern: ["Krüger", "Behnke", "Lemke"],
  Berlin: ["Schulze", "Lehmann"],
  Hamburg: ["Petersen", "Hansen"],
  USA: ["Miller", "Smith", "Schneider", "Wolf"],
};
const GIVEN_M = [
  ["Johann", "Heinrich", "Friedrich", "Wilhelm", "Anton", "Franz", "Joseph", "Bernhard", "Christoph", "Georg", "Johann Heinrich"],
  ["Karl", "Wilhelm", "Otto", "Paul", "August", "Hermann", "Heinrich", "Friedrich", "Ernst", "Fritz", "Gustav"],
  ["Walter", "Hans", "Günter", "Klaus", "Peter", "Werner", "Jürgen", "Michael", "Thomas", "Stefan", "Andreas", "Jan"],
];
const GIVEN_F = [
  ["Anna", "Maria", "Catharina", "Elisabeth", "Gertrud", "Margaretha", "Christina", "Anna Maria", "Sophia"],
  ["Wilhelmine", "Emma", "Martha", "Frieda", "Hedwig", "Minna", "Bertha", "Anna", "Elise", "Auguste"],
  ["Ilse", "Ursula", "Renate", "Monika", "Sabine", "Gisela", "Karin", "Andrea", "Petra", "Claudia"],
];

function build(): Demo {
  // A small generator with a fixed seed: the same family at every start
  let seed = 20261211;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const ri = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  const pick = <T,>(a: T[]): T => a[Math.floor(rnd() * a.length)];

  const PLACES: Record<string, Place> = {};
  PL.forEach(([id, name, region, lat, lon]) => (PLACES[id] = { id, name, region, lat, lon }));
  const byRegion = (r: string) => PL.filter((p) => p[2] === r).map((p) => p[0]);
  const reg = (pl: string) => PLACES[pl].region;
  const dayMonth = (): [number, number] => [ri(1, 28), ri(1, 12)];

  const P: Person[] = [];
  const F: Family[] = [];
  const PI: Record<string, Person> = {};
  const FI: Record<string, Family> = {};

  const given = (sex: Sex, by: number) => pick((sex === "M" ? GIVEN_M : GIVEN_F)[by < 1820 ? 0 : by < 1925 ? 1 : 2]);
  const occupation = (sex: Sex, by: number, pl: string) => {
    const r = reg(pl);
    if (rnd() < 0.3) return "";
    if (sex === "M") {
      if (by < 1830) return pick(["Bauer", "Tagelöhner", "Schmied", "Weber", "Schneider", "Knecht", "Müller", "Kötter"]);
      if (by < 1910) return (r === "Rheinland" || r === "Westfalen") && rnd() < 0.35 ? "Bergmann" : pick(["Landwirt", "Fabrikarbeiter", "Schlosser", "Kaufmann", "Lehrer", "Eisenbahner", "Tischler", "Bauer"]);
      return pick(["Angestellter", "Ingenieur", "Beamter", "Elektriker", "Kaufmann", "Lehrer", "Kfz-Mechaniker"]);
    }
    if (by < 1890) return pick(["", "Magd", "Näherin", ""]);
    if (by < 1940) return pick(["Hausfrau", "Verkäuferin", "Näherin", "", "Hausfrau"]);
    return pick(["Lehrerin", "Angestellte", "Krankenschwester", "Ärztin", "Hausfrau"]);
  };

  const person = (sex: Sex, by: number, pl: string, sur: string, famc: string | null, minAge = 0): Person => {
    const n = P.length;
    const p: Person = {
      id: `I${n + 1}`, xref: `@I${28041700000 + n * 7919}@`, sex, sur, given: given(sex, by), famc, fams: [], tags: [], by,
      bp: rnd() < 0.07 ? null : pl, bq: "exact", occ: "", ev: [], places: new Set(), regions: new Set(), emig: false, status: "open",
      // Citations without a draw of chance, so the rest of the invented family stays as it was
      cites: n % 5 === 0 || n % 7 === 0 ? 0 : 1 + (n % 3),
    };
    const r = rnd();
    p.bq = r < 0.05 ? "none" : r < 0.18 ? "abt" : "exact";
    if (p.bq === "exact") p.bd = dayMonth();
    const infant = by < 1800 ? 0.3 : by < 1880 ? 0.24 : by < 1920 ? 0.14 : by < 1950 ? 0.05 : 0.015;
    let dy: number;
    if (!minAge && rnd() < infant) dy = by + ri(0, 4);
    else {
      const base = by < 1800 ? 30 : by < 1880 ? 38 : by < 1920 ? 48 : 62;
      dy = by + Math.max(minAge + ri(0, 25), Math.min(99, base + Math.round(rnd() * 42)));
    }
    if (dy > THIS_YEAR) p.living = true;
    else {
      p.dy = dy;
      const r2 = rnd();
      p.dq = r2 < 0.1 ? "none" : r2 < 0.25 ? "abt" : "exact";
      if (p.dq === "exact") p.dd = dayMonth();
    }
    p.occ = occupation(sex, by, pl);
    P.push(p);
    PI[p.id] = p;
    return p;
  };

  const queue: Family[] = [];
  const family = (h: Person, w: Person, y: number, place: string): Family => {
    const f: Family = { id: `F${F.length + 1}`, h: h.id, w: w.id, y, place, ch: [] };
    F.push(f);
    FI[f.id] = f;
    h.fams.push(f.id);
    w.fams.push(f.id);
    queue.push(f);
    return f;
  };

  // The great movements of the time, roughly: emigration to America, from the east to the Ruhr, flight in 1945
  const moveFrom = (pl: string, y: number): string => {
    const r = reg(pl);
    if (EAST.has(r) && y >= 1945) return pick(WEST_PLACES);
    if (r === "USA") return rnd() < 0.3 ? pick(byRegion("USA")) : pl;
    if (y >= 1840 && y <= 1895 && ["Westfalen", "Hessen", "Niedersachsen"].includes(r) && rnd() < 0.08) return pick(byRegion("USA"));
    if (y >= 1860 && y <= 1914 && EAST.has(r) && rnd() < 0.16) return pick(["e", "ge", "du", "ob", "ge"]);
    if (y >= 1870 && rnd() < 0.03) return pick(["be", "hh"]);
    if (rnd() < 0.2) return pick(byRegion(r));
    return pl;
  };

  ["Westfalen", "Westfalen", "Hessen", "Ostpreußen", "Ostpreußen", "Schlesien", "Pommern", "Niedersachsen"].forEach((r) => {
    const pl = pick(byRegion(r));
    const hb = ri(1630, 1665);
    const my = hb + ri(22, 30);
    const h = person("M", hb, pl, r === "Westfalen" && !P.length ? "Schulte" : pick(SURNAMES[r]), null, my - hb + 5);
    const w = person("F", hb + ri(-2, 6), pick(byRegion(r)), pick(SURNAMES[r]), null, my - hb + 5);
    family(h, w, my, pl);
  });

  while (queue.length) {
    queue.sort((a, b) => a.y - b.y);
    const f = queue.shift()!;
    if (f.y > 1995) continue;
    const h = PI[f.h];
    const w = PI[f.w];
    const n = f.y < 1900 ? ri(1, 8) : f.y < 1960 ? ri(1, 4) : ri(1, 3);
    const end = Math.min(h.dy ?? 3000, w.dy ?? 3000);
    let y = f.y + ri(0, 1);
    for (let i = 0; i < n; i++) {
      y += i ? ri(1, 3) : 1;
      if (y > w.by + 45 || y > end + 1 || y > 2008) break;
      let pl = f.place;
      if (EAST.has(reg(pl)) && y >= 1946) {
        f.flight = f.flight ?? pick(WEST_PLACES);
        pl = f.flight;
      }
      const c = person(rnd() < 0.5 ? "M" : "F", y, pl, h.sur, f.id);
      f.ch.push(c.id);
      const life = c.dy ? c.dy - c.by : 99;
      // A steady front of active families, so every century is populated
      const marries = queue.length < 26 ? 0.85 : queue.length < 50 ? 0.42 : 0.1;
      if (life >= 21 && y <= 1985 && rnd() < marries && P.length < 3000) {
        const my = y + ri(c.sex === "M" ? 23 : 19, c.sex === "M" ? 32 : 28);
        if (c.dy && my >= c.dy) continue;
        const fp = moveFrom(pl, my);
        const r = reg(fp);
        const sb = c.sex === "F" ? y + ri(0, 6) : y - ri(0, 5);
        const s = person(c.sex === "M" ? "F" : "M", sb, rnd() < 0.6 ? fp : pick(byRegion(r)), pick(SURNAMES[r]), null, my - sb + 2);
        family(c.sex === "M" ? c : s, c.sex === "M" ? s : c, my, fp);
      }
    }
  }

  // Marriages between the branches: so far whoever married in had no parents in the file, and nothing
  // in the tree stood twice. A few wives get a family of another branch, so the tree canvas has family
  // trees to tell apart (D27). Without a draw of chance: the rest of the invented family stays as it was.
  const founders = (p: Person): string => {
    let f = p.famc;
    for (let up = f; up; up = PI[FI[up].h].famc ?? PI[FI[up].w].famc) f = up;
    return f ?? p.id;
  };
  const fitsParents = (g: Family, f: Family, w: Person, far: boolean): boolean => {
    const v = PI[g.h], m = PI[g.w];
    return (
      g !== f && g.y > 1690 && w.by > g.y && w.by < g.y + 18 && w.by - m.by < 43 &&
      (m.dy ?? 3000) > w.by && (v.dy ?? 3000) > w.by &&
      g.ch.length > 1 && g.ch.length < 8 && g.ch.every((c) => PI[c].by !== w.by) &&
      !!v.famc && founders(v) !== founders(PI[f.h]) && (far || reg(g.place) === reg(f.place))
    );
  };
  let joined = 0;
  F.filter((f) => PI[f.h].famc && !PI[f.w].famc && f.y >= 1720).forEach((f, i) => {
    if (i % 9 || joined >= 8) return;
    const w = PI[f.w];
    const home = F.find((g) => fitsParents(g, f, w, joined % 3 === 0));
    if (!home) return;
    w.sur = PI[home.h].sur;
    w.famc = home.id;
    w.bp = home.place;
    home.ch.push(w.id);
    home.ch.sort((a, b) => PI[a].by - PI[b].by);
    joined++;
  });

  // Events, flight, residences, death
  const lastPlace = (p: Person, y: number) => {
    let last: string | null = null;
    p.ev.forEach((e) => {
      if (e.pl && e.y <= y) last = e.pl;
    });
    return last as string | null;
  };
  P.forEach((p) => {
    p.ev = [{ t: "BIRT", y: p.by, q: p.bq, d: p.bd, pl: p.bp }];
    p.fams.forEach((fid) => {
      const f = FI[fid];
      p.ev.push({ t: "MARR", y: f.y, pl: f.place, f: fid });
      if (f.flight && (!p.dy || p.dy > 1946) && f.y < 1946) p.ev.push({ t: "RESI", y: 1946, pl: f.flight, note: FLIGHT });
    });
    p.ev.sort((a, b) => a.y - b.y);
  });
  P.forEach((p) => {
    if (p.by > 1944 || (p.dy && p.dy < 1946) || p.ev.some((e) => e.note)) return;
    const l = lastPlace(p, 1945);
    if (!l || !EAST.has(reg(l))) return;
    if (rnd() < 0.85) p.ev.push({ t: "RESI", y: ri(1945, 1947), pl: pick(WEST_PLACES), note: FLIGHT });
  });
  P.forEach((p) => {
    if (rnd() < 0.32) {
      const y = p.by + ri(25, 50);
      const l = lastPlace(p, y);
      if (l && !((p.dy && y >= p.dy) || y > 2020)) p.ev.push({ t: "RESI", y, pl: rnd() < 0.22 ? moveFrom(l, y) : l });
    }
    if (p.occ) p.ev.push({ t: "OCCU", y: p.by + ri(20, 28), v: p.occ });
    p.ev.sort((a, b) => a.y - b.y);
    if (p.dy) p.ev.push({ t: "DEAT", y: p.dy, q: p.dq, d: p.dd, pl: rnd() < 0.1 ? null : lastPlace(p, p.dy) });
    p.places = new Set(p.ev.filter((e) => e.pl).map((e) => e.pl!));
    p.regions = new Set([...p.places].map(reg));
    if (p.regions.has("USA")) p.tags.push("Auswanderer");
    p.emig = p.regions.has("USA");
    if (p.ev.some((e) => e.note === FLIGHT)) p.tags.push("Flucht 1945");
    if (p.occ === "Bergmann") p.tags.push("Bergbau");
    const r = rnd();
    p.status = r < 0.34 ? "documented" : r < 0.84 ? "open" : "unclear";
  });

  const anomalies: Demo["anomalies"] = [];
  [ri(300, 600), ri(800, 1100)].forEach((i) => {
    const p = P[i];
    if (!p?.dy) return;
    const wrong = p.by - ri(12, 30);
    p.dy = wrong;
    p.ev.find((e) => e.t === "DEAT")!.y = wrong;
    anomalies.push({ p: p.id, died: wrong, born: p.by });
  });

  const TRIPS: Move[] = [];
  P.forEach((p) => {
    let prev: Ev | null = null;
    p.ev.forEach((e) => {
      if (!e.pl) return;
      if (prev && prev.pl !== e.pl && e.y >= prev.y) TRIPS.push({ p: p.id, from: prev.pl!, to: e.pl, y: e.y });
      prev = e;
    });
  });
  // The moves of the generations, by the same rules as a real project (src/centre.ts)
  const MOVES = genMoves(P, PI, FI, PLACES);
  const MOVE_OF = Object.fromEntries(MOVES.map((m) => [m.p, m]));

  return { P, F, PI, FI, PLACES, places: Object.values(PLACES), regions: [...new Set(PL.map((p) => p[2]))], MOVES, MOVE_OF, TRIPS, anomalies };
}

let made: Demo | null = null;

/** The invented family; built at the first call (a few milliseconds), so real projects never pay for it. */
export function demo(): Demo {
  return (made ??= build());
}
