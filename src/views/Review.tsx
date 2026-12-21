// Review (D56, T113, T99, docs/pruefen-konsolidieren.md): calm single-case triage alongside the
// real right-hand Inspector (#iside). Two top layers at most (consolidated DeckHead + unified area
// strip), then a clean 2-pane split: rules / paginated hits on the left, open finding detail with
// one clear action zone on the right.

import { ArrowLeft, Check, ChevronLeft, ChevronRight, Columns2, ExternalLink, LoaderCircle, MapPin, SlidersHorizontal, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { decidePlace, locatePlace, markFinding, reopenFinding } from "../actions";
import { govInfo, inTauri, listFixes, listReviewStates, type Fix, type ReviewState } from "../backend";
import { NoteButton } from "../components/Charts";
import { CompareDialog } from "../components/CompareDialog";
import { FixDialog } from "../components/FixDialog";
import { PlaceModeSwitch } from "../components/Selection";
import { data, dataRev, fullData, timeWindow, type Data, type Place, type PlaceWhy } from "../data";
import { fmt, t, yearText } from "../i18n";
import { lonLat } from "../map/project";
import { placeAnachronisms, type PlaceAnachronism } from "../placeRule";
import {
  findingStatusOf,
  fixOptionsFor,
  paginate,
  PROGRESS_TIER_WORD,
  REVIEW_AREA_OF,
  REVIEW_HELP,
  REVIEW_KINDS,
  REVIEW_PAGE_SIZE,
  REVIEW_RULE_VERSION,
  reviewItems,
  reviewOf,
  reviewProgress,
  SEVERITIES,
  SEVERITY_WORD,
  SOFT_ONLY,
  type FindingChange,
  type PlaceFindingCounts,
  type ReviewAreaId,
  type ReviewItem,
  type Severity,
} from "../review";
import { addCrit, addFilter, life, mapServiceItems, narrows, nm, openPerson, openPlace, person, selected } from "../select";
import { update, useApp } from "../store";

/** Countries shipped in the GeoNames gazetteer (`tools/geonames.mjs`), for the Mini-GOV hint. */
const SHIPPED = ["Deutschland", "Polen", "Tschechien", "Österreich", "Niederlande", "Dänemark"];

/** Place findings from `geo.rs` (`PlaceWhy`), gravest first. */
const WHY: [PlaceWhy, string, string, Severity][] = [
  ["contradicted", "Place contradicts its text", "The land or district the text names fits no place of this name: the text may name the wrong one.", "wrong"],
  ["landscape", "Landscape does not match", "Far from the other places naming the same landscape: one spelling may name a district elsewhere.", "likely"],
  ["unknown_district", "Unknown district", "Found only a place whose district is unknown, while the text names one.", "likely"],
  ["far", "Only far places match", "The text names nothing the directories know, and the places of its name lie far from the family: no location until you choose one.", "likely"],
  ["bare", "Bare name, hamlet only", "The text names nothing the directories know, and only a hamlet carries the name: perhaps a region or a town the directories lack.", "odd"],
  ["beside", "Located at neighbour", "Missing in the place directories: lies at the place its text names next.", "odd"],
  ["district", "Located in district centre", "Missing in the place directories: lies in the middle or the town of its district.", "odd"],
];

/** Tools in the DeckHead of Review: place/reading mode + inline D51 selection scope toggle. */
export function ReviewTools() {
  const { sel, reviewScopeSel, people } = useApp();
  const filtered = people && narrows(sel);
  const all = people ? data().P.length : 0;
  const shown = filtered ? selected().people.length : all;
  return (
    <>
      <PlaceModeSwitch />
      {filtered && (
        <button
          className={`rev-scope ${reviewScopeSel ? "on" : ""}`}
          onClick={() => update({ reviewScopeSel: !reviewScopeSel })}
          title={t("Review shows everyone by default so no finding hides (D51). Click to toggle.")}
        >
          <span>{t("Filter")} {fmt(shown)}</span>
          <span className="mute">·</span>
          <b>{reviewScopeSel ? t("only filtered") : t("showing all {n}", { n: fmt(all) })}</b>
        </button>
      )}
    </>
  );
}

/** A uniform rule entry shown in the left column of an area. */
interface RuleGroup {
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

type Hit =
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
function unplacedOf(d: Data, filterIds: Set<string> | null): { id: string; name: string; n: number }[] {
  const n = new Map<string, number>();
  d.P.forEach((p) => {
    if (filterIds && !filterIds.has(p.id)) return;
    p.ev.forEach((e) => e.pl && e.t !== "OCCU" && !lonLat(d.PLACES, e.pl) && n.set(e.pl, (n.get(e.pl) ?? 0) + 1));
  });
  return [...n].map(([id, k]) => ({ id, name: d.PLACES[id]?.name ?? id, n: k })).sort((a, b) => b.n - a.n);
}

/** Builds all areas and rules from the real dataset (pure memoized builder). */
function buildRules(d: Data, demo: boolean, filterIds: Set<string> | null, w: { from: number; hidden: number } | null): RuleGroup[] {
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

const AREA_META: { id: ReviewAreaId; label: string; infoOnly?: boolean }[] = [
  { id: "places", label: "Places" },
  { id: "dates", label: "Dates & age" },
  { id: "family", label: "Family & roles" },
  { id: "import", label: "Import & window", infoOnly: true },
  { id: "gaps", label: "Gaps", infoOnly: true },
];

export function Review() {
  const { demo, reviewKind, reviewArea: area, reviewRuleId: ruleId, reviewHitId: hitId, reviewScopeSel, sel, rev: appRev, placeMode } = useApp();
  const d = data();
  const rev = dataRev();
  const w = timeWindow();
  const filterIds = reviewScopeSel && narrows(sel) ? selected().ids : null;

  const groups = useMemo(() => buildRules(d, demo, filterIds, w), [d, rev, demo, filterIds, w?.from]);

  const setArea = (v: ReviewAreaId) => update({ reviewArea: v });
  const setRuleId = (v: string | null) => update({ reviewRuleId: v });
  const setHitId = (v: string | null) => update({ reviewHitId: v });
  const [page, setPage] = useState(0);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "open" | "deferred" | "cleared">("all");
  const [choice, setChoice] = useState<string | null>(null);
  const [editing, setEditing] = useState<ReviewItem | null>(null);
  const [compare, setCompare] = useState<{ kind: "person" | "place"; leftId: string; rightId: string } | null>(null);
  const [govInstalled, setGovInstalled] = useState<boolean | null>(null);
  const [demoStates, setDemoStates] = useState<ReviewState[]>([]);
  const [demoFixes, setDemoFixes] = useState<Fix[]>([]);

  useEffect(() => {
    if (inTauri && !demo) void govInfo().then((g) => setGovInstalled(!!g));
  }, [demo]);

  // In demo/preview mode, decisions live in backend's in-memory mock; in real projects they come with `d`
  useEffect(() => {
    if (!demo) return;
    let live = true;
    void Promise.all([listReviewStates(), listFixes(false)]).then(([xs, fs]) => {
      if (!live) return;
      setDemoStates(xs);
      setDemoFixes(fs);
    });
    return () => {
      live = false;
    };
  }, [demo, appRev]);

  const reviewStates = demo ? demoStates : (d.reviewStates ?? []);
  const fixes = demo ? demoFixes : (d.fixes ?? []);

  const stateByKey = useMemo(() => {
    const m = new Map<string, ReviewState>();
    for (const st of reviewStates) m.set(st.findingKey, st);
    return m;
  }, [reviewStates]);

  const evalHit = (h: Hit): { status: "open" | "cleared" | "deferred"; change: FindingChange } => {
    if (h.kind !== "review") return { status: "open", change: "none" };
    return findingStatusOf(h.item, stateByKey);
  };
  const statusOf = (h: Hit) => evalHit(h).status;

  // Honor jumps from Overview (Say.tsx) setting `reviewKind`
  useEffect(() => {
    if (!reviewKind) return;
    const target = groups.find((g) => g.reviewKind === reviewKind);
    if (target) {
      setArea(target.area);
      setRuleId(target.id);
      setHitId(target.hits[0]?.id ?? null);
      setPage(0);
      setQuery("");
    }
    update({ reviewKind: null });
  }, [reviewKind, groups]);

  // Default to the first area with findings when opening a project
  useEffect(() => {
    if (groups.some((g) => g.area === area)) return;
    const first = AREA_META.find((m) => groups.some((g) => g.area === m.id));
    if (first) setArea(first.id);
  }, [groups, area]);

  const areaGroups = useMemo(() => groups.filter((g) => g.area === area), [groups, area]);
  const activeRule = useMemo(() => areaGroups.find((g) => g.id === ruleId) ?? null, [areaGroups, ruleId]);

  const filteredHits = useMemo(() => {
    if (!activeRule) return [];
    const q = query.trim().toLowerCase();
    return activeRule.hits
      .filter((h) => statusFilter === "all" || statusOf(h) === statusFilter)
      .filter((h) => !q || `${h.title} ${h.sub}`.toLowerCase().includes(q));
  }, [activeRule, query, statusFilter, stateByKey]);

  const paged = useMemo(() => paginate(filteredHits, page, REVIEW_PAGE_SIZE), [filteredHits, page]);
  const activeHit = useMemo(() => filteredHits.find((h) => h.id === hitId) ?? paged.slice[0] ?? null, [filteredHits, hitId, paged.slice]);

  // Pre-select the top candidate whenever a place doubt or unsure place is opened
  useEffect(() => {
    if (activeHit?.kind === "doubt") setChoice(activeHit.candidates[0]?.id ?? activeHit.placeId);
    else if (activeHit?.kind === "unsure") setChoice(activeHit.place.options?.[0] ? String(activeHit.place.options[0].gn) : null);
    else setChoice(null);
  }, [activeHit?.id]);

  // Keyboard navigation inside the hit list (ArrowUp / ArrowDown / Escape)
  useEffect(() => {
    if (!activeRule) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.key === "Escape") {
        setRuleId(null);
        setHitId(null);
        return;
      }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      const idx = paged.slice.findIndex((h) => h.id === activeHit?.id);
      const next = paged.slice[idx + (e.key === "ArrowDown" ? 1 : -1)];
      if (next) {
        e.preventDefault();
        setHitId(next.id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeRule, paged.slice, activeHit?.id]);

  // Honest clearance progress per area and overall (P4, T115, D56)
  const progress = useMemo(() => {
    const placeCounts: PlaceFindingCounts = { actionable: 0, hard: 0, soft: 0 };
    let gapCount = 0;
    let importCount = 0;
    for (const g of groups) {
      if (g.area === "gaps") gapCount += g.hits.length;
      else if (g.area === "import") importCount += g.hits.length;
      else if (g.area === "places" && g.id.startsWith("place-")) {
        if (g.softOnly) placeCounts.soft += g.hits.length;
        else {
          placeCounts.actionable += g.hits.length;
          for (const h of g.hits) if (h.sev === "wrong") placeCounts.hard++;
        }
      }
    }
    return reviewProgress({
      items: reviewItems(),
      placeCounts,
      reviewStates,
      fixes,
      correctedReading: placeMode === "corrected",
      filterIds,
      gapCount,
      importCount,
    });
  }, [groups, rev, reviewStates, fixes, placeMode, filterIds]);

  const selectArea = (id: ReviewAreaId) => {
    setArea(id);
    setRuleId(null);
    setHitId(null);
    setPage(0);
    setQuery("");
  };

  const selectRule = (g: RuleGroup) => {
    setRuleId(g.id);
    setPage(0);
    setQuery("");
    setHitId(g.hits[0]?.id ?? null);
  };

  const where = (id: string) => {
    const p = d.PLACES[id];
    return p ? [p.name, p.levels?.region, p.levels?.land].filter(Boolean).join(", ") : "?";
  };

  return (
    <div className="rev-shell">
      {/* Layer 2: Calm progress summary on the left, clearly separated from clickable folder tabs */}
      <section className="rev-band" aria-label={t("Review areas")}>
        <div
          className="rev-summary"
          title={
            progress.total > 0
              ? `${t(PROGRESS_TIER_WORD[progress.tier])}: ${t("{c} of {t} cleared", { c: fmt(progress.cleared), t: fmt(progress.total) })} · ${t("{n} open", { n: fmt(progress.open) })}${progress.deferred > 0 ? ` · ${t("{n} later", { n: fmt(progress.deferred) })}` : ""}${progress.soft > 0 ? ` · ${t("{n} hints", { n: fmt(progress.soft) })}` : ""}`
              : t("Actionable findings in this project; soft hints and gaps are counted separately.")
          }
        >
          <div className="rev-sum-head">
            <span className="rev-sum-lbl">{t("Total")}</span>
            <span className={`rev-tier t-${progress.tier}`}>{t(PROGRESS_TIER_WORD[progress.tier])}</span>
          </div>
          <div className="rev-sum-row">
            <strong className="rev-sum-val">
              {progress.total > 0 ? t("{c} of {t} cleared", { c: fmt(progress.cleared), t: fmt(progress.total) }) : fmt(0)}
            </strong>
            {progress.pct != null && <span className="rev-sum-pct">{progress.pct} %</span>}
          </div>
          {progress.total > 0 && (
            <div className="rev-bar" aria-hidden="true">
              <i className="rev-bar-ok" style={{ width: `${(progress.cleared / progress.total) * 100}%` }} />
              {progress.deferred > 0 && <i className="rev-bar-def" style={{ width: `${(progress.deferred / progress.total) * 100}%` }} />}
            </div>
          )}
          <span className="rev-sum-sub">
            {progress.hardOpen > 0 ? (
              <span className="hard">{t("{n} surely wrong", { n: fmt(progress.hardOpen) })}</span>
            ) : progress.open > 0 ? (
              t("{n} open", { n: fmt(progress.open) })
            ) : progress.total > 0 ? (
              t("all cleared")
            ) : (
              t("nothing found")
            )}
            {progress.deferred > 0 ? ` · ${t("{n} later", { n: fmt(progress.deferred) })}` : ""}
            {progress.conflicts > 0 ? (
              <>
                {" · "}
                <span className="hard">{t("{n} conflicts", { n: fmt(progress.conflicts) })}</span>
              </>
            ) : progress.resurfaced > 0 ? (
              progress.comparable ? (
                ` · ${t("{n} new since import", { n: fmt(progress.inputChanged) })}`
              ) : (
                ` · ${t("rule version changed")}`
              )
            ) : progress.soft > 0 ? (
              ` · ${t("{n} hints", { n: fmt(progress.soft) })}`
            ) : null}
          </span>
        </div>

        <div className="rev-tabs" role="tablist" aria-label={t("Review areas")}>
          {AREA_META.map((m) => {
            const ap = progress.byArea[m.id];
            const gs = groups.filter((g) => g.area === m.id);
            const rawHits = gs.reduce((s, g) => s + g.hits.length, 0);
            const empty = rawHits === 0 && ap.total === 0;
            const on = !empty && area === m.id;
            const allCleared = ap.rated && ap.total > 0 && ap.open === 0 && ap.deferred === 0;
            const shownCount = m.infoOnly ? rawHits : ap.total > 0 ? ap.open + ap.deferred : ap.soft;
            const emptyTitle =
              m.id === "import" && !demo && !w
                ? t("Nothing to decide yet: questions arise when a new version of the file is brought in.")
                : t("nothing found");
            const tabTitle = empty
              ? emptyTitle
              : ap.rated && ap.total > 0
                ? `${t(m.label)} · ${t(PROGRESS_TIER_WORD[ap.tier])}: ${t("{c} of {t} cleared", { c: fmt(ap.cleared), t: fmt(ap.total) })}${ap.deferred > 0 ? ` · ${t("{n} later", { n: fmt(ap.deferred) })}` : ""}${ap.soft > 0 ? ` · ${t("{n} hints", { n: fmt(ap.soft) })}` : ""}`
                : undefined;
            return (
              <button
                key={m.id}
                role="tab"
                aria-selected={on}
                disabled={empty}
                title={tabTitle}
                className={`rev-tab ${on ? "on" : ""} ${empty ? "empty" : ""}`}
                onClick={() => !empty && selectArea(m.id)}
              >
                <div className="rev-top">
                  <span className="rev-name">{t(m.label)}</span>
                  <span className={`rev-cnt ${allCleared ? "ok" : ""}`}>
                    {allCleared ? <Check size={13} strokeWidth={2.4} /> : fmt(shownCount)}
                  </span>
                </div>
                {m.infoOnly ? (
                  <div className="rev-meta">
                    {m.id === "gaps"
                      ? empty
                        ? t("nothing found")
                        : t("Research gaps, no error")
                      : w
                        ? t("Window from {y}", { y: yearText(w.from) })
                        : demo
                          ? t("Re-import preview")
                          : t("Re-import (E3)")}
                  </div>
                ) : (
                  <div className="rev-meta">
                    {ap.hardOpen > 0 ? (
                      <>
                        <span className="hard">{t("{n} surely wrong", { n: fmt(ap.hardOpen) })}</span>
                        {ap.cleared > 0 ? ` · ${fmt(ap.cleared)}/${fmt(ap.total)}` : ap.open + ap.deferred > ap.hardOpen ? ` · ${fmt(ap.open + ap.deferred - ap.hardOpen)}` : ""}
                      </>
                    ) : ap.total > 0 ? (
                      ap.cleared > 0 ? (
                        <>
                          {t("{c} of {t} cleared", { c: fmt(ap.cleared), t: fmt(ap.total) })}
                          {ap.deferred > 0 ? ` · ${t("{n} later", { n: fmt(ap.deferred) })}` : ""}
                        </>
                      ) : (
                        <>
                          <b>{t("{n} open", { n: fmt(ap.open) })}</b>
                          {ap.deferred > 0 ? ` · ${t("{n} later", { n: fmt(ap.deferred) })}` : ""}
                          {ap.soft > 0 ? ` · ${t("{n} hints", { n: fmt(ap.soft) })}` : ""}
                        </>
                      )
                    ) : ap.soft > 0 ? (
                      t("{n} hints", { n: fmt(ap.soft) })
                    ) : (
                      t("nothing found")
                    )}
                  </div>
                )}
                {ap.rated && ap.total > 0 && (
                  <div className="rev-tbar" aria-hidden="true">
                    <i className="rev-bar-ok" style={{ width: `${(ap.cleared / ap.total) * 100}%` }} />
                    {ap.deferred > 0 && <i className="rev-bar-def" style={{ width: `${(ap.deferred / ap.total) * 100}%` }} />}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Clean 2-pane split alongside real #iside */}
      <section className="rev-split">
        <div className="rev-list">
          <div className="rev-ltop">
            {activeRule ? (
              <>
                <button className="rev-back" onClick={() => (setRuleId(null), setHitId(null))}>
                  <ArrowLeft size={13} />
                  {t("All rules")}
                </button>
                <span className="mute">·</span>
                <strong>{activeRule.title}</strong>
                {activeRule.reviewKind && (
                  <select className="rev-sfilt" value={statusFilter} onChange={(e) => (setStatusFilter(e.target.value as typeof statusFilter), setPage(0))} aria-label={t("Status")}>
                    <option value="all">{t("All")}</option>
                    <option value="open">{t("Open")}</option>
                    <option value="deferred">{t("Later")}</option>
                    <option value="cleared">{t("Cleared")}</option>
                  </select>
                )}
              </>
            ) : (
              <span className="mute">{t("{n} rules", { n: areaGroups.length })}</span>
            )}
          </div>

          {activeRule && activeRule.hits.length > 10 && (
            <div className="rev-search">
              <input className="field" value={query} onChange={(e) => (setQuery(e.target.value), setPage(0))} placeholder={t("Filter hits …")} />
            </div>
          )}

          <div className="rev-rows">
            {!activeRule && !areaGroups.length && (
              <div className="rev-empty">
                {area === "import" && !demo ? (
                  <>
                    {t("Nothing to decide yet: questions arise when a new version of the file is brought in.")} <span className="pb">E3</span>
                  </>
                ) : (
                  t("nothing found")
                )}
              </div>
            )}

            {!activeRule &&
              areaGroups.map((g) => (
                <button key={g.id} className="rev-row rev-rule" onClick={() => selectRule(g)}>
                  <i className={`rev-dot d-${g.sev}`} />
                  <div className="rev-rbody">
                    <div className="rev-rt">
                      <b>{g.title}</b>
                    </div>
                    <div className="rev-rsub">{g.desc}</div>
                  </div>
                  <span className="rev-go">
                    <span className="rev-gonum">{fmt(g.hits.length)}</span>
                    <ChevronRight size={20} strokeWidth={1.8} />
                  </span>
                </button>
              ))}

            {activeRule && !paged.slice.length && <div className="rev-empty">{t("nothing found")}</div>}

            {activeRule &&
              paged.slice.map((h) => {
                const { status: st, change } = evalHit(h);
                const dotCls = st === "cleared" ? "ok" : st === "deferred" ? "odd" : h.sev;
                return (
                  <button key={h.id} className={`rev-row ${activeHit?.id === h.id ? "sel" : ""} ${st === "cleared" ? "done" : ""}`} onClick={() => setHitId(h.id)}>
                    <i className={`rev-dot d-${dotCls}`} />
                    <div className="rev-rbody">
                      <div className="rev-rt">
                        <b>{h.title}</b>
                        {st !== "open" ? (
                          <span>{t(st === "cleared" ? "Cleared" : "Later")}</span>
                        ) : change !== "none" ? (
                          <span className="rev-chg">{t(change === "input_changed" ? "New since import" : "Rule changed")}</span>
                        ) : null}
                      </div>
                      <div className="rev-rsub">{h.sub}</div>
                    </div>
                  </button>
                );
              })}
          </div>

          <div className="rev-lfoot">
            {activeRule ? (
              <>
                <span>
                  {paged.from}–{paged.to} / {fmt(filteredHits.length)}
                </span>
                {paged.pages > 1 && (
                  <span className="rev-pager">
                    <button className="ib" disabled={paged.page === 0} onClick={() => setPage(paged.page - 1)} title={t("Previous page")}>
                      <ChevronLeft size={14} />
                    </button>
                    <span>
                      {paged.page + 1}/{paged.pages}
                    </span>
                    <button className="ib" disabled={paged.page >= paged.pages - 1} onClick={() => setPage(paged.page + 1)} title={t("Next page")}>
                      <ChevronRight size={14} />
                    </button>
                  </span>
                )}
                {activeRule.reviewKind && (
                  <button
                    className="act"
                    onClick={() => {
                      addCrit("review", activeRule.reviewKind!);
                      update({ view: "people" });
                    }}
                  >
                    <Users size={13} />
                    {t("People")}
                  </button>
                )}
              </>
            ) : (
              <span>{t("Select a rule to inspect its hits")}</span>
            )}
          </div>
        </div>

        {/* Right Pane: Open, calm single-case focus */}
        <div className="rev-detail">
          {!activeHit ? (
            <div className="rev-dempty">
              <b>{t(AREA_META.find((m) => m.id === area)?.label ?? area)}</b>
              <p>{t("Choose a rule on the left and then a specific hit. Clicking a person or place opens their full details in the Inspector on the right.")}</p>
            </div>
          ) : (
            <HitDetail
              hit={activeHit}
              rule={activeRule!}
              d={d}
              demo={demo}
              status={evalHit(activeHit).status}
              change={evalHit(activeHit).change}
              onEdit={setEditing}
              onCompare={setCompare}
              choice={choice}
              setChoice={setChoice}
              where={where}
              govInstalled={govInstalled}
              unplacedCount={activeHit.kind === "unplaced" ? activeRule!.hits.length : 0}
              unplacedAbroad={
                activeHit.kind === "unplaced"
                  ? activeRule!.hits.filter((h) => {
                      if (h.kind !== "unplaced") return false;
                      const c = d.PLACES[h.placeId]?.levels?.country ?? d.PLACES[h.placeId]?.levels?.state;
                      return !c || !SHIPPED.includes(c);
                    }).length
                  : 0
              }
            />
          )}
        </div>
      </section>
      {editing && <FixDialog item={editing} d={d} onClose={() => setEditing(null)} />}
      {compare && <CompareDialog kind={compare.kind} leftId={compare.leftId} rightId={compare.rightId} onClose={() => setCompare(null)} />}
    </div>
  );
}

function HitDetail({
  hit,
  rule,
  d,
  demo,
  status,
  change,
  onEdit,
  onCompare,
  choice,
  setChoice,
  where,
  govInstalled,
  unplacedCount,
  unplacedAbroad,
}: {
  hit: Hit;
  rule: RuleGroup;
  d: Data;
  demo: boolean;
  status: "open" | "cleared" | "deferred";
  change: FindingChange;
  onEdit: (item: ReviewItem) => void;
  onCompare: (c: { kind: "person" | "place"; leftId: string; rightId: string }) => void;
  choice: string | null;
  setChoice: (v: string | null) => void;
  where: (id: string) => string;
  govInstalled: boolean | null;
  unplacedCount: number;
  unplacedAbroad: number;
}) {
  const sevWord = hit.sev === "place" ? t("Place assignment") : t(SEVERITY_WORD[hit.sev]);
  const canFix = hit.kind === "review" && !hit.item.softOnly && fixOptionsFor(hit.item, d).length > 0;
  const [busyAct, setBusyAct] = useState<string | null>(null);
  const runBusy = async (key: string, fn: () => Promise<unknown>) => {
    setBusyAct(key);
    try {
      await fn();
    } finally {
      setBusyAct(null);
    }
  };
  // Second person involved in two-person family findings (parent or spouse), for side-by-side comparison
  const relatedPersonId = (() => {
    if (hit.kind !== "review" || !hit.item.family) return null;
    const f = d.FI[hit.item.family];
    if (!f) return null;
    const r = hit.item.ruleId;
    if (r === "born-before-mother" || r === "mother-age-at-birth") return f.w && f.w !== hit.item.p ? f.w : null;
    if (r === "born-before-father" || r === "father-age-at-birth") return f.h && f.h !== hit.item.p ? f.h : null;
    if (r === "born-after-parent-death") {
      const target = hit.item.key.includes("mother") ? f.w : f.h;
      return target && target !== hit.item.p ? target : null;
    }
    if (r === "sex-does-not-fit-role") {
      const other = f.h === hit.item.p ? f.w : f.h;
      return other && other !== hit.item.p ? other : null;
    }
    return null;
  })();

  return (
    <div className="rev-dinner">
      <div className="rev-kicker">
        <i className={`rev-dot d-${hit.sev}`} />
        <b>{rule.title}</b>
        <span className="mute">· {sevWord}</span>
      </div>
      <h2>{hit.title}</h2>
      <p className="rev-dsub">{hit.sub}</p>

      {/* Plain prose without boxes around it */}
      <p className="rev-lead">{rule.desc}</p>
      {change !== "none" && (
        <p className="sec-note rev-reopen-note">
          {change === "input_changed"
            ? t("Reopened because the underlying data changed since your last decision.")
            : t("Reopened because the review rule was updated; earlier clearance is not directly comparable.")}
        </p>
      )}

      {hit.kind === "review" && (
        <>
          <div className="sec">
            <h4 className="cap">{t("Affected data")}</h4>
            <div className="kv">
              <span>{t("Person")}</span>
              <span>
                <button className="lnk" {...person(hit.item.p)}>
                  {nm(d.PI[hit.item.p])} <span className="unc">({life(d.PI[hit.item.p])})</span>
                </button>
              </span>
              {hit.item.place && d.PLACES[hit.item.place] && (
                <>
                  <span>{t("Place")}</span>
                  <span>
                    <button className="lnk" onClick={() => openPlace(hit.item.place!)}>
                      {d.PLACES[hit.item.place].full ?? d.PLACES[hit.item.place].name}
                    </button>
                  </span>
                </>
              )}
              <span>{t("Finding")}</span>
              <span>{t(hit.item.key, hit.item.values)}</span>
            </div>
          </div>

          <div className="sec">
            <h4 className="cap">{t("What you can do")}</h4>
            {status !== "open" ? (
              <>
                <p className="sec-note">
                  {status === "cleared" ? t("Marked as cleared. The original data in the file remain unchanged.") : t("Deferred for later. Remains visible in the counts.")}
                </p>
                <div className="rev-do">
                  <button className="btn" disabled={busyAct !== null} onClick={() => void runBusy("reopen", () => reopenFinding(hit.item.findingKey))}>
                    {busyAct === "reopen" && <LoaderCircle size={14} className="spin" />}
                    {t("Reopen")}
                  </button>
                  <button className="btn" onClick={() => openPerson(hit.item.p)}>
                    {t("Inspect person")}
                  </button>
                  {relatedPersonId && (
                    <button className="btn" onClick={() => onCompare({ kind: "person", leftId: hit.item.p, rightId: relatedPersonId })}>
                      <Columns2 size={14} />
                      {t("Compare both people")}
                    </button>
                  )}
                </div>
              </>
            ) : (
              <>
                {!canFix && <p className="sec-note">{t("Unusual or missing evidence is not a proven error; no automatic change is suggested.")}</p>}
                <div className="rev-do">
                  {canFix ? (
                    <button className="btn pri" disabled={busyAct !== null} onClick={() => onEdit(hit.item)}>
                      {t("Correct single case …")}
                    </button>
                  ) : (
                    <button className="btn pri" disabled={busyAct !== null} onClick={() => void runBusy("clear", () => markFinding(hit.item, "cleared"))}>
                      {busyAct === "clear" && <LoaderCircle size={14} className="spin" />}
                      {t("Mark as cleared")}
                    </button>
                  )}
                  {canFix && (
                    <button className="btn" disabled={busyAct !== null} onClick={() => void runBusy("clear", () => markFinding(hit.item, "cleared"))}>
                      {busyAct === "clear" && <LoaderCircle size={14} className="spin" />}
                      {t("Mark as cleared")}
                    </button>
                  )}
                  <button className="btn" disabled={busyAct !== null} onClick={() => void runBusy("defer", () => markFinding(hit.item, "deferred"))}>
                    {busyAct === "defer" && <LoaderCircle size={14} className="spin" />}
                    {t("Later")}
                  </button>
                  <button className="btn" onClick={() => openPerson(hit.item.p)}>
                    {t("Inspect person")}
                  </button>
                  {relatedPersonId && (
                    <button className="btn" onClick={() => onCompare({ kind: "person", leftId: hit.item.p, rightId: relatedPersonId })}>
                      <Columns2 size={14} />
                      {t("Compare both people")}
                    </button>
                  )}
                  {hit.item.place && (
                    <>
                      <button className="btn" onClick={() => update({ dialog: "place", sheetPlace: hit.item.place! })}>
                        <MapPin size={14} />
                        {t("All about this place …")}
                      </button>
                      <button className="btn" onClick={() => update({ view: "consolidate", consolidateTab: "places", consolidatePlace: hit.item.place! })}>
                        {t("Edit in Consolidate")}
                      </button>
                    </>
                  )}
                  {demo && <NoteButton kind="Fact" label={`${nm(d.PI[hit.item.p])}: ${t(hit.item.key, hit.item.values)}`} refId={hit.item.p} />}
                </div>
              </>
            )}
          </div>

          <div className="rev-foot">
            {t("Original data remain unchanged (D2)")} · {hit.item.ruleId} (v{REVIEW_RULE_VERSION})
          </div>
        </>
      )}

      {hit.kind === "doubt" && (
        <>
          <div className="sec">
            <h4 className="cap">{t("Affected data")}</h4>
            <div className="kv">
              <span>{t("Place text")}</span>
              <span>
                <button className="lnk" onClick={() => openPlace(hit.placeId)}>
                  {d.PLACES[hit.placeId]?.full ?? d.PLACES[hit.placeId]?.name ?? hit.placeId}
                </button>
              </span>
              <PlacePeopleRow placeId={hit.placeId} d={d} />
            </div>
          </div>

          <div className="sec">
            <h4 className="cap">{t("Choose assignment")}</h4>
            <p className="sec-note">{t("Your choice is saved in the project (usr_place) and survives every re-import.")}</p>
            <div className="rev-choices">
              {hit.candidates.map(({ id, score }, i) => {
                const cp = d.PLACES[id];
                const label = where(id);
                const full = cp?.full && cp.full !== label ? cp.full : cp?.texts?.find((x) => x !== label);
                const ppl = d.P.filter((p) => p.places.has(id)).length;
                const at = lonLat(d.PLACES, id);
                const coord = at ? `${at[1].toFixed(2)}° N, ${at[0].toFixed(2)}° E` : null;
                return (
                  <label key={id} className={`rev-choice ${choice === id ? "picked" : ""}`}>
                    <input type="radio" name="doubt" checked={choice === id} onChange={() => setChoice(id)} />
                    <span>
                      <b>{label}</b>
                      {(full || ppl > 0 || coord) && (
                        <small>
                          {full}
                          {full && ppl > 0 ? " · " : ""}
                          {ppl > 0 && (
                            <>
                              <strong className="rev-num">{fmt(ppl)}</strong> {t("people")}
                            </>
                          )}
                          {(full || ppl > 0) && coord ? " · " : ""}
                          {coord}
                        </small>
                      )}
                      {i === 0 && score > 0 && <small>{t("Proposal: the other places of these people lie there")}</small>}
                    </span>
                  </label>
                );
              })}
              <label className={`rev-choice ${choice === hit.placeId ? "picked" : ""}`}>
                <input type="radio" name="doubt" checked={choice === hit.placeId} onChange={() => setChoice(hit.placeId)} />
                <span>
                  <b>{t("a place of its own")}</b>
                  <small>{t("Keep separate from the candidates above")}</small>
                </span>
              </label>
            </div>
            <div className="rev-do">
              <button className="btn pri" disabled={!choice || busyAct !== null} onClick={() => choice && void runBusy("doubt", () => decidePlace(hit.placeId, choice))}>
                {busyAct === "doubt" && <LoaderCircle size={14} className="spin" />}
                {t("Save assignment")}
              </button>
              {choice && choice !== hit.placeId && (
                <button className="btn" onClick={() => onCompare({ kind: "place", leftId: hit.placeId, rightId: choice })}>
                  <Columns2 size={14} />
                  {t("Compare with candidate")}
                </button>
              )}
              <button className="btn" onClick={() => update({ dialog: "place", sheetPlace: hit.placeId })}>
                {t("All about this place …")}
              </button>
              <button className="btn" onClick={() => update({ view: "consolidate", consolidateTab: "places", consolidatePlace: hit.placeId })}>
                {t("Edit in Consolidate")}
              </button>
            </div>
          </div>
        </>
      )}

      {hit.kind === "unsure" && (
        <>
          <div className="sec">
            <h4 className="cap">{t("Affected data")}</h4>
            <div className="kv">
              <span>{t("Place")}</span>
              <span>
                <button className="lnk" onClick={() => openPlace(hit.place.id)}>
                  {hit.place.full ?? hit.place.name}
                </button>
              </span>
              <PlacePeopleRow placeId={hit.place.id} d={d} />
            </div>
          </div>

          <div className="sec">
            <h4 className="cap">{t("Choose location")}</h4>
            <p className="sec-note">{t("Sets only the map position (usr_place) and updates the map; the place name stays unchanged.")}</p>
            <div className="rev-choices">
              {(hit.place.options ?? []).map((o, i) => {
                const key = String(o.gn);
                const coord = `${Math.abs(o.lat).toFixed(3)}° ${o.lat >= 0 ? "N" : "S"}, ${Math.abs(o.lon).toFixed(3)}° ${o.lon >= 0 ? "E" : "W"}`;
                const osm = mapServiceItems([o.lon, o.lat])[0];
                const within = o.within.length ? o.within.join(", ") : "";
                return (
                  <label key={key} className={`rev-choice ${choice === key ? "picked" : ""}`}>
                    <input type="radio" name="unsure" checked={choice === key} onChange={() => setChoice(key)} />
                    <span>
                      <b>
                        {hit.place.name}
                        {within ? <span className="unc"> · {t("in {where}", { where: within })}</span> : ""}
                      </b>
                      <small className="rev-opt-meta">
                        <span>{coord}</span>
                        {osm && (
                          <button
                            type="button"
                            className="olink"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              osm.run();
                            }}
                          >
                            <ExternalLink size={12} />
                            {t("View on map")}
                          </button>
                        )}
                      </small>
                      {i === 0 && <small>{t("Taken for now: nearest to the family's other places")}</small>}
                    </span>
                  </label>
                );
              })}
            </div>
            <div className="rev-do">
              <button
                className="btn pri"
                disabled={!choice || busyAct !== null}
                onClick={() => {
                  const opt = hit.place.options?.find((o) => String(o.gn) === choice);
                  if (opt) void runBusy("locate", () => locatePlace(hit.place.id, [opt.lat, opt.lon]));
                }}
              >
                {busyAct === "locate" && <LoaderCircle size={14} className="spin" />}
                {t("Save location")}
              </button>
              <button className="btn" onClick={() => update({ dialog: "place", sheetPlace: hit.place.id })}>
                {t("All about this place …")}
              </button>
              <button className="btn" onClick={() => update({ view: "consolidate", consolidateTab: "places", consolidatePlace: hit.place.id })}>
                {t("Edit in Consolidate")}
              </button>
            </div>
          </div>
        </>
      )}

      {(hit.kind === "why" || hit.kind === "approx") && (
        <>
          <div className="sec">
            <h4 className="cap">{t("Affected data")}</h4>
            <div className="kv">
              <span>{t("Place")}</span>
              <span>
                <button className="lnk" onClick={() => openPlace(hit.place.id)}>
                  {hit.place.full ?? hit.place.name}
                </button>
              </span>
              <PlacePeopleRow placeId={hit.place.id} d={d} />
              {hit.place.near && (
                <>
                  <span>{t("Position")}</span>
                  <span>{t("at {p}", { p: hit.place.near })}</span>
                </>
              )}
            </div>
          </div>

          <div className="sec">
            <h4 className="cap">{t("What you can do")}</h4>
            <div className="rev-do">
              <button className="btn pri" onClick={() => update({ dialog: "place", sheetPlace: hit.place.id })}>
                {t("All about this place …")}
              </button>
              <button className="btn" onClick={() => openPlace(hit.place.id)}>
                {t("Details")}
              </button>
            </div>
          </div>
        </>
      )}

      {hit.kind === "unplaced" && (
        <>
          <div className="sec">
            <h4 className="cap">{t("Affected data")}</h4>
            <div className="kv">
              <span>{t("Place")}</span>
              <span>
                <button className="lnk" onClick={() => openPlace(hit.placeId)}>
                  {hit.name}
                </button>
              </span>
              <span>{t("Events")}</span>
              <span>{fmt(hit.events)}</span>
              <PlacePeopleRow placeId={hit.placeId} d={d} />
            </div>
          </div>

          {govInstalled === false && unplacedCount > 0 && (
            <div className="sec">
              <h4 className="cap">{t("Mini-GOV …")}</h4>
              <p className="sec-note">
                {t("Without the Mini-GOV FamilyDeck knows places in Germany, Poland, Czechia, Austria, the Netherlands and Denmark only; {n} of the missing places may lie elsewhere (the USA, France, Sweden …).", { n: unplacedAbroad })}
              </p>
              <div className="rev-do">
                <button className="btn pri" onClick={() => update({ dialog: "gov" })}>
                  {t("Set up the place directory")}
                </button>
                <button className="btn" onClick={() => update({ dialog: "place", sheetPlace: hit.placeId })}>
                  {t("All about this place …")}
                </button>
              </div>
            </div>
          )}

          {govInstalled !== false && (
            <div className="sec">
              <h4 className="cap">{t("What you can do")}</h4>
              <div className="rev-do">
                <button className="btn pri" onClick={() => update({ dialog: "place", sheetPlace: hit.placeId })}>
                  {t("All about this place …")}
                </button>
                <button className="btn" onClick={() => update({ dialog: "gov" })}>
                  {t("Mini-GOV …")}
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {hit.kind === "anachronism" && (
        <>
          <div className="sec">
            <h4 className="cap">{t("Affected data")}</h4>
            <div className="kv">
              <span>{t("Place")}</span>
              <span>
                <button className="lnk" onClick={() => openPlace(hit.place.id)}>
                  {hit.place.full ?? hit.place.name}
                </button>
              </span>
              <PlacePeopleRow placeId={hit.place.id} d={d} />
              {hit.anachronisms.map((a) => (
                <span key={`${a.level}:${a.unit}`} className="kvp">
                  <span>{a.unit}</span>
                  <span>
                    {a.from ?? "?"}–{a.to ?? ""} · {t("{n} events lie outside this span ({from}–{to})", { n: fmt(a.count), from: a.minEventYear, to: a.maxEventYear })}
                  </span>
                </span>
              ))}
            </div>
          </div>

          <div className="sec">
            <h4 className="cap">{t("What you can do")}</h4>
            <div className="rev-do">
              <button className="btn pri" onClick={() => update({ dialog: "place", sheetPlace: hit.place.id })}>
                {t("All about this place …")}
              </button>
              <button className="btn" onClick={() => update({ view: "consolidate", consolidateTab: "places", consolidatePlace: hit.place.id })}>
                {t("Edit in Consolidate")}
              </button>
            </div>
          </div>
        </>
      )}

      {hit.kind === "before" && (
        <div className="sec">
          <h4 className="cap">{t("Time window")}</h4>
          <p className="sec-note">
            {hit.personName} ({hit.personLife}): {t(hit.item.key, hit.item.values)}
          </p>
          <div className="rev-do">
            <button className="btn pri" onClick={() => update({ dialog: "window" })}>
              <SlidersHorizontal size={14} />
              {t("Change the time window …")}
            </button>
          </div>
        </div>
      )}

      {hit.kind === "gap" && (
        <div className="sec">
          <h4 className="cap">{t("What you can do")}</h4>
          <p className="sec-note">
            {fmt(hit.count)} / {fmt(hit.total)} ({hit.total ? Math.round((hit.count / hit.total) * 100) : 0} %)
          </p>
          <div className="rev-do">
            {hit.filterKey && (
              <button className="btn pri" onClick={() => addFilter("quality", hit.filterKey!, "people")}>
                <Users size={14} />
                {t("Show in People")}
              </button>
            )}
          </div>
        </div>
      )}

      {hit.kind === "reimport" && (
        <div className="sec">
          <h4 className="cap">{t("Re-import (E3)")}</h4>
          <div className="kv">
            <span>{t("so far")}</span>
            <span>
              <button className="lnk" {...person(hit.personId)}>
                {hit.title}
              </button>
            </span>
            {!hit.missing && (
              <>
                <span>{t("new file")}</span>
                <span>
                  {hit.variant} ({hit.score} %)
                </span>
              </>
            )}
          </div>
          <div className="rev-do" style={{ marginTop: 12 }}>
            {hit.missing ? (
              <>
                <button className="btn" data-plan={t("Assign to a person of the new file (E3)")}>
                  {t("assign …")}
                </button>
                <button className="btn" data-plan={t("Keep as “missing” (E3)")}>
                  {t("keep")}
                </button>
              </>
            ) : (
              <>
                <button className="btn" data-plan={t("Confirm as the same person (E3)")}>
                  {t("same")}
                </button>
                <button className="btn" data-plan={t("Keep as two different people (E3)")}>
                  {t("different")}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** Direct clickable list of people associated with a place in Review (opens in #iside or jumps to People). */
function PlacePeopleRow({ placeId, d }: { placeId: string; d: Data }) {
  const list = d.P.filter((p) => p.places.has(placeId));
  if (!list.length) return null;
  const shown = list.slice(0, 6);
  return (
    <>
      <span>
        {t("People")} (<strong className="rev-num">{fmt(list.length)}</strong>)
      </span>
      <span className="rev-ppl">
        {shown.map((p) => (
          <button key={p.id} className="lnk" {...person(p.id)}>
            {nm(p)} <span className="unc">({life(p)})</span>
          </button>
        ))}
        {list.length > shown.length && <span className="unc">+{fmt(list.length - shown.length)}</span>}
        <button className="olink" onClick={() => addFilter("place", placeId, "people")}>
          <Users size={12} />
          {t("Show in People")}
        </button>
      </span>
    </>
  );
}
