// Rule builders and types for the Review view (split out of Review.tsx).

import { fullData, type Data, type Place, type PlaceWhy } from "../../data";
import { fmt, t, yearText } from "../../i18n";
import { lonLat } from "../../map/project";
import { placeAnachronisms, type PlaceAnachronism } from "../../placeRule";
import {
  REVIEW_AREA_OF,
  REVIEW_HELP,
  REVIEW_KINDS,
  reviewItems,
  reviewOf,
  SEVERITIES,
  SOFT_ONLY,
  type ReviewAreaId,
  type ReviewItem,
  type Severity,
} from "../../review";
import { life, nm } from "../../select";

/** Countries shipped in the GeoNames gazetteer (`tools/geonames.mjs`), for the Mini-GOV hint. */
export const SHIPPED = ["Deutschland", "Polen", "Tschechien", "Österreich", "Niederlande", "Dänemark"];

/** Place findings from `geo.rs` (`PlaceWhy`), gravest first. */
export const WHY: [PlaceWhy, string, string, Severity][] = [
  ["contradicted", "Place contradicts its text", "The land or district the text names fits no place of this name: the text may name the wrong one.", "wrong"],
  ["landscape", "Landscape does not match", "Far from the other places naming the same landscape: one spelling may name a district elsewhere.", "likely"],
  ["unknown_district", "Unknown district", "Found only a place whose district is unknown, while the text names one.", "likely"],
  ["far", "Only far places match", "The text names nothing the directories know, and the places of its name lie far from the family: no location until you choose one.", "likely"],
  ["bare", "Bare name, hamlet only", "The text names nothing the directories know, and only a hamlet carries the name: perhaps a region or a town the directories lack.", "odd"],
  ["beside", "Located at neighbour", "Missing in the place directories: lies at the place its text names next.", "odd"],
  ["district", "Located in district centre", "Missing in the place directories: lies in the middle or the town of its district.", "odd"],
];


/** A uniform rule entry shown in the left column of an area. */
export interface RuleGroup {
  id: string;
  area: ReviewAreaId;
  title: string;
  desc: string;
  sev: Severity | "place";
  softOnly?: boolean;
  /** Original `review.ts` kind when this group comes from `reviewOf`, for "Show in People". */
  reviewKind?: string;
  hits: Hit[];
}

export type Hit =
  | { kind: "review"; id: string; title: string; sub: string; sev: Severity; item: ReviewItem }
  | { kind: "doubt"; id: string; title: string; sub: string; sev: "place"; placeId: string; candidates: { id: string; score: number }[] }
  | { kind: "unsure"; id: string; title: string; sub: string; sev: "place"; place: Place; people: number }
  | { kind: "approx"; id: string; title: string; sub: string; sev: "odd"; place: Place }
  | { kind: "why"; id: string; title: string; sub: string; sev: Severity; why: PlaceWhy; place: Place; people: number }
  | { kind: "unplaced"; id: string; title: string; sub: string; sev: "odd"; placeId: string; name: string; events: number }
  | { kind: "anachronism"; id: string; title: string; sub: string; sev: "odd"; place: Place; anachronisms: PlaceAnachronism[] }
  | { kind: "before"; id: string; title: string; sub: string; sev: Severity; item: ReviewItem; personName: string; personLife: string }
  | { kind: "gap"; id: string; title: string; sub: string; sev: "odd"; count: number; total: number; filterKey?: "nobirth" | "noplace" }
  | { kind: "reimport"; id: string; title: string; sub: string; sev: "likely"; personId: string; score: number; variant: string; missing?: boolean };

/** Counts events per unplaced place, most frequent first. */
export function unplacedOf(d: Data, filterIds: Set<string> | null): { id: string; name: string; n: number }[] {
  const n = new Map<string, number>();
  d.P.forEach((p) => {
    if (filterIds && !filterIds.has(p.id)) return;
    p.ev.forEach((e) => e.pl && e.t !== "OCCU" && !lonLat(d.PLACES, e.pl) && n.set(e.pl, (n.get(e.pl) ?? 0) + 1));
  });
  return [...n].map(([id, k]) => ({ id, name: d.PLACES[id]?.name ?? id, n: k })).sort((a, b) => b.n - a.n);
}

/** Builds all areas and rules from the real dataset (pure memoized builder). */
export function buildRules(d: Data, demo: boolean, filterIds: Set<string> | null, w: { from: number; hidden: number } | null): RuleGroup[] {
  const groups: RuleGroup[] = [];
  const { P, PI, PLACES, placeDoubts = [], places } = d;
  const peopleOfPlace = new Map<string, number>();
  P.forEach((p) => {
    if (filterIds && !filterIds.has(p.id)) return;
    p.places.forEach((pl) => peopleOfPlace.set(pl, (peopleOfPlace.get(pl) ?? 0) + 1));
  });
  const touchesPlace = (id: string) => !filterIds || (peopleOfPlace.get(id) ?? 0) > 0;

  // 1. Place determination findings (real projects)
  if (!demo) {
    if (placeDoubts.length) {
      const hits: Hit[] = placeDoubts
        .filter((x) => touchesPlace(x.place))
        .map((x) => {
          const levels = P.filter((p) => p.places.has(x.place)).flatMap((p) => [...p.places].filter((o) => o !== x.place).map((o) => PLACES[o]?.levels ?? {}));
          const ranked = [...new Set(x.candidates)]
            .map((c) => {
              const lv = PLACES[c]?.levels ?? {};
              const score = levels.filter((o) => (lv.region && o.region === lv.region) || (lv.land && o.land === lv.land)).length;
              return { id: c, score };
            })
            .sort((a, b) => b.score - a.score);
          const pl = PLACES[x.place];
          return {
            kind: "doubt",
            id: `doubt:${x.place}`,
            title: pl?.full ?? pl?.name ?? x.place,
            sub: t("{n} candidates", { n: ranked.length }),
            sev: "place",
            placeId: x.place,
            candidates: ranked,
          };
        });
      if (hits.length) {
        groups.push({
          id: "place-doubts",
          area: "places",
          title: t("Places to check"),
          desc: t("Place texts that fit several places; confirm which place is meant."),
          sev: "place",
          hits,
        });
      }
    }

    const unsure = places
      .filter((p) => p.unsure && p.options?.length && touchesPlace(p.id))
      .map((p) => ({ p, n: peopleOfPlace.get(p.id) ?? 0 }))
      .sort((a, b) => b.n - a.n);
    if (unsure.length) {
      groups.push({
        id: "place-unsure",
        area: "places",
        title: t("Where does it lie?"),
        desc: t("Several places of this name exist in the directory; confirm the location."),
        sev: "place",
        hits: unsure.map(({ p, n }) => ({
          kind: "unsure",
          id: `unsure:${p.id}`,
          title: p.full ?? p.name,
          sub: `${t("{n} people", { n })} · ${t("{n} candidates", { n: p.options!.length })}`,
          sev: "place",
          place: p,
          people: n,
        })),
      });
    }

    for (const [why, title, say, sev] of WHY) {
      const rows = places
        .filter((p) => p.why === why && touchesPlace(p.id))
        .map((p) => ({ p, n: peopleOfPlace.get(p.id) ?? 0 }))
        .sort((a, b) => b.n - a.n);
      if (!rows.length) continue;
      groups.push({
        id: `place-why:${why}`,
        area: "places",
        title: t(title),
        desc: t(say),
        sev,
        softOnly: sev === "odd",
        hits: rows.map(({ p, n }) => ({
          kind: "why",
          id: `why:${why}:${p.id}`,
          title: p.name,
          sub: `${t("{n} people", { n })}${p.near ? ` · ${t("at {p}", { p: p.near })}` : ""}`,
          sev,
          why,
          place: p,
          people: n,
        })),
      });
    }

    const near = places.filter((p) => p.approx && touchesPlace(p.id));
    if (near.length) {
      groups.push({
        id: "place-approx",
        area: "places",
        title: t("Read with a near name"),
        desc: t("A part of the place text was matched by a similar spelling."),
        sev: "odd",
        softOnly: true,
        hits: near.map((p) => ({
          kind: "approx",
          id: `approx:${p.id}`,
          title: p.full ?? p.name,
          sub: [p.levels?.region, p.levels?.land].filter(Boolean).join(", ") || "?",
          sev: "odd",
          place: p,
        })),
      });
    }

    const off = unplacedOf(d, filterIds);
    if (off.length) {
      groups.push({
        id: "place-unplaced",
        area: "places",
        title: t("Places without coordinates"),
        desc: t("Named by events, but missing in the shipped place directories."),
        sev: "odd",
        softOnly: true,
        hits: off.map((x) => ({
          kind: "unplaced",
          id: `unplaced:${x.id}`,
          title: x.name,
          sub: t("{n} events", { n: x.n }),
          sev: "odd",
          placeId: x.id,
          name: x.name,
          events: x.n,
        })),
      });
    }

    // Temporal place findings (T73): units that did not yet exist at the time of dated events
    const yearsByPlace = new Map<string, number[]>();
    P.forEach((p) => {
      if (filterIds && !filterIds.has(p.id)) return;
      p.ev.forEach((e) => {
        if (!e.pl || e.y == null) return;
        let arr = yearsByPlace.get(e.pl);
        if (!arr) yearsByPlace.set(e.pl, (arr = []));
        arr.push(e.y);
      });
    });
    const anachHits: Hit[] = [];
    for (const pl of places) {
      if (!touchesPlace(pl.id)) continue;
      const ys = yearsByPlace.get(pl.id);
      if (!ys?.length) continue;
      const bad = placeAnachronisms(pl, ys);
      if (!bad.length) continue;
      const top = bad[0];
      anachHits.push({
        kind: "anachronism",
        id: `anach:${pl.id}`,
        title: pl.name,
        sub: `${top.unit} (${top.from ?? "?"}–${top.to ?? ""}): ${t("{n} events", { n: top.count })} (${top.minEventYear}–${top.maxEventYear})`,
        sev: "odd",
        place: pl,
        anachronisms: bad,
      });
    }
    if (anachHits.length) {
      anachHits.sort((a, b) => (b.kind === "anachronism" ? b.anachronisms[0].count : 0) - (a.kind === "anachronism" ? a.anachronisms[0].count : 0));
      groups.push({
        id: "place-anachronism",
        area: "places",
        title: t("Unit did not exist at the time"),
        desc: t("The place text names an administrative unit (such as a modern state or district) that did not exist in the year of the event."),
        sev: "odd",
        softOnly: true,
        hits: anachHits,
      });
    }
  }

  // 2. All 19 rule-based findings from `review.ts` (grouped by rule, mapped to real area)
  const items = reviewItems().filter((i) => !filterIds || filterIds.has(i.p));
  const byKind = new Map<string, ReviewItem[]>();
  items.forEach((it) => {
    const arr = byKind.get(it.kind);
    if (arr) arr.push(it);
    else byKind.set(it.kind, [it]);
  });
  for (const kind of REVIEW_KINDS) {
    const list = byKind.get(kind);
    if (!list?.length) continue;
    // Gravest hit decides the rule's headline severity dot
    let sev: Severity = "odd";
    for (const it of list) if (SEVERITIES.indexOf(it.sev) < SEVERITIES.indexOf(sev)) sev = it.sev;
    const sorted = [...list].sort((a, b) => SEVERITIES.indexOf(a.sev) - SEVERITIES.indexOf(b.sev));
    groups.push({
      id: `rule:${sorted[0].ruleId}`,
      area: REVIEW_AREA_OF[kind] ?? "dates",
      title: t(kind),
      desc: t(REVIEW_HELP[kind] ?? ""),
      sev,
      softOnly: SOFT_ONLY.has(kind),
      reviewKind: kind,
      hits: sorted.map((it) => {
        const p = PI[it.p];
        return {
          kind: "review",
          id: it.findingKey,
          title: p ? nm(p) : it.p,
          sub: t(it.key, it.values),
          sev: it.sev,
          item: it,
        };
      }),
    });
  }

  // 3. Import & Time Window (E3 demo preview + T111 BeforeWindow)
  if (demo) {
    const cands = [P[120], P[640], P[1210]].filter(Boolean);
    if (cands.length) {
      groups.push({
        id: "reimport-uncertain",
        area: "import",
        title: t("Match uncertain"),
        desc: t("From the last import. Confirmed matches also hold for later imports."),
        sev: "likely",
        hits: cands.map((p, i) => ({
          kind: "reimport",
          id: `reimp:${p.id}`,
          title: nm(p),
          sub: `${life(p)} · ${[78, 64, 71][i]} %`,
          sev: "likely",
          personId: p.id,
          score: [78, 64, 71][i],
          variant: `${p.given.split(" ")[0]} ${p.sur}${i === 1 ? "-Hölscher" : ""}`,
        })),
      });
    }
    if (P[333]) {
      groups.push({
        id: "reimport-missing",
        area: "import",
        title: t("Missing from the new file"),
        desc: t("Probably merged in Ancestry."),
        sev: "likely",
        hits: [
          {
            kind: "reimport",
            id: `missing:${P[333].id}`,
            title: nm(P[333]),
            sub: `${life(P[333])} · ${t("has 1 annotation and a tag of yours; both are kept")}`,
            sev: "likely",
            personId: P[333].id,
            score: 0,
            variant: "",
            missing: true,
          },
        ],
      });
    }
  }
  if (w) {
    const allFull = fullData();
    const hidden = reviewOf(allFull).filter((i) => !PI[i.p]);
    if (hidden.length) {
      groups.push({
        id: "before-window",
        area: "import",
        title: t("Before {year} (hidden)", { year: yearText(w.from) }),
        desc: t("{n} findings about people the time window hides:", { n: hidden.length }),
        sev: "odd",
        softOnly: true,
        hits: hidden.map((it) => {
          const p = allFull.PI[it.p];
          return {
            kind: "before",
            id: `before:${it.findingKey}`,
            title: p ? nm(p) : it.p,
            sub: t(it.key, it.values),
            sev: it.sev,
            item: it,
            personName: p ? nm(p) : it.p,
            personLife: p ? life(p) : "",
          };
        }),
      });
    }
  }

  // 4. Gaps (research gaps — never counted as errors)
  const ps = filterIds ? P.filter((p) => filterIds.has(p.id)) : P;
  const nobirth = ps.filter((p) => p.bq === "none").length;
  const noplace = ps.filter((p) => !p.bp).length;
  const approxDate = ps.filter((p) => p.bq === "abt").length;
  const gapHits: Hit[] = (
    [
      { kind: "gap", id: "gap:nobirth", title: t("without date of birth"), sub: `${fmt(nobirth)} / ${fmt(ps.length)}`, sev: "odd", count: nobirth, total: ps.length, filterKey: "nobirth" },
      { kind: "gap", id: "gap:noplace", title: t("without place of birth"), sub: `${fmt(noplace)} / ${fmt(ps.length)}`, sev: "odd", count: noplace, total: ps.length, filterKey: "noplace" },
      { kind: "gap", id: "gap:abt", title: t("only an approximate date"), sub: `${fmt(approxDate)} / ${fmt(ps.length)}`, sev: "odd", count: approxDate, total: ps.length },
    ] satisfies Hit[]
  ).filter((g) => g.count > 0);
  if (gapHits.length) {
    groups.push({
      id: "gaps-recorded",
      area: "gaps",
      title: t("Gaps"),
      desc: t("Missing information in the file: research work, not a data error."),
      sev: "odd",
      softOnly: true,
      hits: gapHits,
    });
  }

  return groups;
}

export const AREA_META: { id: ReviewAreaId; label: string; infoOnly?: boolean }[] = [
  { id: "places", label: "Places" },
  { id: "dates", label: "Dates & age" },
  { id: "family", label: "Family & roles" },
  { id: "import", label: "Import & window", infoOnly: true },
  { id: "gaps", label: "Gaps", infoOnly: true },
];

