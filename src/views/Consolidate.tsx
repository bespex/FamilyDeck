// Consolidate (D31, D56, T72, docs/pruefen-konsolidieren.md): table workbench (Weg A), visually
// distinct from Review's single-case triage. Left workbench navigation (Stock: Places + planned
// areas; Workbench: Rules, shared Protocol, Output) beside a wide overview table, PlaceSheet
// editing and GEDCOM copy output.

import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Combine,
  Copy,
  FileText,
  HelpCircle,
  History,
  MapPin,
  MapPinOff,
  SlidersHorizontal,
  TriangleAlert,
  Type,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { listFixes, listReviewStates, listRules, type Fix, type ProjectRule, type ReviewState } from "../backend";
import { fmt } from "../components/Frame";
import { PlaceModeSwitch } from "../components/Selection";
import { data, dataRev } from "../data";
import { t } from "../i18n";
import { lonLat } from "../map/project";
import { formatPlace } from "../placeRule";
import { paginate, REVIEW_PAGE_SIZE } from "../review";
import { narrows, openPlace, selected } from "../select";
import { update, useApp, type ConsolidateTab } from "../store";
import { DatesPane, DuplicatesPane, NamesPane } from "./ConsolidateAreas";
import { GedcomOutputPane, ProtocolOutputPane, WorklistOutputPane } from "./ConsolidateOutput";
import { BatchPreviewDialog } from "./consolidate/BatchPreviewDialog";
import { LogPane, PlaceRuleDialog, RulesPane, type PlaceRow } from "./consolidate/RulesAndLog";

/** DeckHead tools for Consolidate: reading switch + inline D51 selection scope toggle. */
export function ConsolidateTools() {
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
          <span>
            {t("Filter")} {fmt(shown)}
          </span>
          <span className="mute">·</span>
          <b>{reviewScopeSel ? t("only filtered") : t("showing all {n}", { n: fmt(all) })}</b>
        </button>
      )}
    </>
  );
}

type PlaceFilter = "all" | "open" | "multi" | "fixed" | "texts";

export function Consolidate() {
  const { consolidateTab: tab, consolidatePlace, demo, rev: appRev, project, reviewScopeSel, sel, placeRule } = useApp();
  const d = data();
  const rev = dataRev();
  const filterIds = reviewScopeSel && narrows(sel) ? selected().ids : null;

  const [allFixes, setAllFixes] = useState<Fix[]>([]);
  const [allStates, setAllStates] = useState<ReviewState[]>([]);
  const [allRules, setAllRules] = useState<ProjectRule[]>([]);

  // Load full protocol & project rules so sidebar counts, Rules and Log panes stay live
  useEffect(() => {
    let live = true;
    void Promise.all([listFixes(false), listReviewStates(), listRules()])
      .then(([fs, ss, rs]) => {
        if (!live) return;
        setAllFixes(fs);
        setAllStates(ss);
        setAllRules(rs);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [project?.dir, demo, appRev]);

  // Honor jumps from Review ("Edit in Consolidate"): open Places tab + PlaceSheet for that place
  useEffect(() => {
    if (!consolidatePlace) return;
    const id = consolidatePlace;
    update({ consolidateTab: "places", consolidatePlace: null, dialog: "place", sheetPlace: id });
    openPlace(id);
  }, [consolidatePlace]);

  const placeRows = useMemo<PlaceRow[]>(() => {
    const evCount = new Map<string, number>();
    const evYears = new Map<string, number[]>();
    const pplMap = new Map<string, Set<string>>();
    for (const p of d.P) {
      if (filterIds && !filterIds.has(p.id)) continue;
      for (const e of p.ev) {
        if (!e.pl) continue;
        evCount.set(e.pl, (evCount.get(e.pl) ?? 0) + 1);
        if (e.y != null) {
          let ys = evYears.get(e.pl);
          if (!ys) evYears.set(e.pl, (ys = []));
          ys.push(e.y);
        }
        let set = pplMap.get(e.pl);
        if (!set) pplMap.set(e.pl, (set = new Set()));
        set.add(p.id);
      }
    }
    const doubtIds = new Set((d.placeDoubts ?? []).map((x) => x.place));
    const fixedPlaceIds = new Set(
      allFixes.filter((f) => f.status === "active" && (f.targetKind === "place" || f.targetKind === "place_text")).map((f) => f.entity),
    );
    const out: PlaceRow[] = [];
    for (const pl of d.places) {
      const events = evCount.get(pl.id) ?? 0;
      const people = pplMap.get(pl.id)?.size ?? 0;
      if (filterIds && events === 0) continue;
      const at = lonLat(d.PLACES, pl.id);
      const spellings = pl.texts?.length ?? 1;
      const inFile = pl.texts?.[0] ?? pl.full ?? pl.name;
      const formatted = formatPlace(pl, placeRule, evYears.get(pl.id) ?? []);
      const sub = [pl.levels?.region, pl.levels?.land ?? pl.levels?.country].filter(Boolean).join(", ");
      let certainty: PlaceRow["certainty"] = "sure";
      let certaintyLabel = "Sure";
      if (pl.why === "contradicted") {
        certainty = "wrong";
        certaintyLabel = "Contradiction";
      } else if (doubtIds.has(pl.id) || pl.unsure || pl.why === "landscape" || pl.why === "unknown_district" || pl.why === "far") {
        certainty = "unsure";
        certaintyLabel = "Unsure";
      } else if (!at) {
        certainty = "unplaced";
        certaintyLabel = "No coordinates";
      } else if (pl.approx || pl.why) {
        certainty = "approx";
        certaintyLabel = "Approximate";
      }
      const needsReview = certainty === "wrong" || certainty === "unsure";
      out.push({
        id: pl.id,
        place: pl,
        inFile,
        spellings,
        preview: formatted.text,
        modernFallback: formatted.modernFallback,
        sub,
        events,
        people,
        certainty,
        certaintyLabel,
        needsReview,
        fixed: fixedPlaceIds.has(pl.id),
      });
    }
    // Needs review first, then by event frequency
    const rank = { wrong: 0, unsure: 1, unplaced: 2, approx: 3, sure: 4 };
    return out.sort((a, b) => rank[a.certainty] - rank[b.certainty] || b.events - a.events || a.preview.localeCompare(b.preview));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `rev` counts every change of the data
  }, [d, rev, filterIds, allFixes, placeRule]);

  const openPlaces = useMemo(() => placeRows.filter((r) => r.needsReview).length, [placeRows]);
  const activeDecisions = useMemo(() => allFixes.filter((f) => f.status !== "reverted").length + allStates.length, [allFixes, allStates]);

  const setTab = (next: ConsolidateTab) => update({ consolidateTab: next });

  return (
    <div className="cns-shell">
      {/* Left workbench sidebar: visually distinct from Review's top tab strip (Weg A, D56) */}
      <aside className="cns-nav" aria-label={t("Areas")}>
        <div className="cns-ngrp">
          <div className="cns-nhd">{t("Stock")}</div>
          <button className={`cns-ni ${tab === "places" ? "on" : ""}`} onClick={() => setTab("places")}>
            <MapPin size={14} />
            <span>{t("Places")}</span>
            <span className="cns-ncnt">{fmt(placeRows.length)}</span>
          </button>
          <button className={`cns-ni ${tab === "names" ? "on" : ""}`} onClick={() => setTab("names")}>
            <Type size={14} />
            <span>{t("Names")}</span>
          </button>
          <button className={`cns-ni ${tab === "dates" ? "on" : ""}`} onClick={() => setTab("dates")}>
            <Calendar size={14} />
            <span>{t("Dates")}</span>
          </button>
          <button className={`cns-ni ${tab === "duplicates" ? "on" : ""}`} onClick={() => setTab("duplicates")}>
            <Copy size={14} />
            <span>{t("Duplicates")}</span>
          </button>
        </div>

        <div className="cns-ngrp">
          <div className="cns-nhd">{t("Workbench")}</div>
          <button className={`cns-ni ${tab === "rules" ? "on" : ""}`} onClick={() => setTab("rules")}>
            <SlidersHorizontal size={14} />
            <span>{t("Rules")}</span>
            <span className="cns-ncnt">{fmt(allRules.filter((r) => r.active).length)}</span>
          </button>
          <button className={`cns-ni ${tab === "log" ? "on" : ""}`} onClick={() => setTab("log")}>
            <History size={14} />
            <span>{t("Log")}</span>
            <span className="cns-ncnt">{fmt(activeDecisions)}</span>
          </button>
        </div>

        <div className="cns-ngrp">
          <div className="cns-nhd">{t("Output")}</div>
          <button className={`cns-ni ${tab === "out-worklist" ? "on" : ""}`} onClick={() => setTab("out-worklist")}>
            <ClipboardList size={14} />
            <span>{t("Work list")}</span>
            <span className="cns-ncnt">{fmt(allFixes.filter((f) => f.status === "active").length)}</span>
          </button>
          <button className={`cns-ni ${tab === "out-gedcom" ? "on" : ""}`} onClick={() => setTab("out-gedcom")}>
            <Combine size={14} />
            <span>{t("GEDCOM copy")}</span>
          </button>
          <button className={`cns-ni ${tab === "out-protocol" ? "on" : ""}`} onClick={() => setTab("out-protocol")}>
            <FileText size={14} />
            <span>{t("Protocol export")}</span>
          </button>
        </div>

        <div className="cns-nfoot">
          <button className="act" onClick={() => update({ view: "review" })}>
            <TriangleAlert size={13} />
            <span>{t("View open review findings")}</span>
          </button>
        </div>
      </aside>

      {/* Main workbench stage */}
      <section className="cns-main">
        {tab === "places" && <PlacesPane rows={placeRows} openPlaces={openPlaces} />}
        {tab === "names" && <NamesPane filterIds={filterIds} />}
        {tab === "dates" && <DatesPane filterIds={filterIds} />}
        {tab === "duplicates" && <DuplicatesPane filterIds={filterIds} />}
        {tab === "rules" && <RulesPane rules={allRules} rows={placeRows} />}
        {tab === "log" && <LogPane fixes={allFixes} states={allStates} />}
        {tab === "out-worklist" && <WorklistOutputPane fixes={allFixes} />}
        {tab === "out-gedcom" && <GedcomOutputPane />}
        {tab === "out-protocol" && <ProtocolOutputPane fixes={allFixes} states={allStates} rules={allRules} />}
      </section>
    </div>
  );
}

function isBatchable(r: PlaceRow): boolean {
  return r.certainty === "sure" && !r.fixed && r.preview !== r.inFile;
}

function PlacesPane({ rows, openPlaces }: { rows: PlaceRow[]; openPlaces: number }) {
  const { placeRule } = useApp();
  const d = data();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<PlaceFilter>("all");
  const [page, setPage] = useState(0);
  const [ruleOpen, setRuleOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [batchOpen, setBatchOpen] = useState(false);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const texts = d.placeTexts ?? [];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter === "open" && !r.needsReview) return false;
      if (filter === "multi" && r.spellings < 2) return false;
      if (filter === "fixed" && !r.fixed) return false;
      if (!q) return true;
      const hay = `${r.inFile} ${r.preview} ${r.sub} ${(r.place.texts ?? []).join(" ")}`.toLowerCase();
      return hay.includes(q);
    });
  }, [rows, query, filter]);

  const filteredTexts = useMemo(() => {
    if (filter !== "texts") return [];
    const q = query.trim().toLowerCase();
    return texts.filter((x) => !q || `${x.text} ${x.name}`.toLowerCase().includes(q));
  }, [texts, query, filter]);

  const pagedRows = useMemo(() => paginate(filtered, page, REVIEW_PAGE_SIZE), [filtered, page]);
  const pagedTexts = useMemo(() => paginate(filteredTexts, page, REVIEW_PAGE_SIZE), [filteredTexts, page]);
  const paged = filter === "texts" ? pagedTexts : pagedRows;

  const batchableOnPage = useMemo(() => pagedRows.slice.filter(isBatchable), [pagedRows.slice]);
  const allPageSelected = batchableOnPage.length > 0 && batchableOnPage.every((r) => selectedIds.has(r.id));
  const selectedRows = useMemo(() => rows.filter((r) => selectedIds.has(r.id) && isBatchable(r)), [rows, selectedIds]);
  const excludedUncertain = useMemo(() => filtered.filter((r) => r.certainty !== "sure").length, [filtered]);

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const togglePage = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allPageSelected) batchableOnPage.forEach((r) => next.delete(r.id));
      else batchableOnPage.forEach((r) => next.add(r.id));
      return next;
    });
  };

  const pickFilter = (f: PlaceFilter) => {
    setFilter(f);
    setPage(0);
  };

  return (
    <div className="cns-pane">
      <div className="cns-bar">
        <input
          className="field cns-search"
          value={query}
          onChange={(e) => (setQuery(e.target.value), setPage(0))}
          placeholder={t("Filter places or spellings …")}
        />
        <span className="seg">
          <button className={filter === "all" ? "on" : ""} onClick={() => pickFilter("all")}>
            {t("All")} ({fmt(rows.length)})
          </button>
          <button className={filter === "open" ? "on" : ""} onClick={() => pickFilter("open")}>
            {t("Needs review")} ({fmt(openPlaces)})
          </button>
          <button className={filter === "multi" ? "on" : ""} onClick={() => pickFilter("multi")}>
            {t("Multiple spellings")}
          </button>
          <button className={filter === "fixed" ? "on" : ""} onClick={() => pickFilter("fixed")}>
            {t("Corrected")}
          </button>
          {texts.length > 0 && (
            <button className={filter === "texts" ? "on" : ""} onClick={() => pickFilter("texts")}>
              {t("Place texts")} ({fmt(texts.length)})
            </button>
          )}
        </span>
        <button className="btn" style={{ marginLeft: "auto" }} onClick={() => setRuleOpen(true)}>
          <SlidersHorizontal size={13} />
          {t("Place rule …")}
        </button>
      </div>

      {filter !== "texts" && selectedRows.length > 0 && (
        <div className="cns-batchbar">
          <span>
            <b>{t("{n} proven places selected", { n: fmt(selectedRows.length) })}</b>
            <span className="mute"> · {t("{n} events", { n: fmt(selectedRows.reduce((s, r) => s + r.events, 0)) })}</span>
          </span>
          <span className="cns-acts">
            <button className="btn pri" onClick={() => setBatchOpen(true)}>
              {t("Batch preview …")}
            </button>
            <button className="btn" onClick={() => setSelectedIds(new Set())}>
              {t("Clear selection")}
            </button>
          </span>
        </div>
      )}

      <div className="cns-scroll">
        {filter === "texts" ? (
          <table className="cns-tbl">
            <thead>
              <tr>
                <th>{t("Place text in the file")}</th>
                <th>{t("Assigned place")}</th>
              </tr>
            </thead>
            <tbody>
              {pagedTexts.slice.map((x) => (
                <tr
                  key={x.id}
                  onClick={() => {
                    openPlace(x.place);
                    update({ dialog: "place", sheetPlace: x.place });
                  }}
                >
                  <td>{x.text}</td>
                  <td>
                    <b>{x.name}</b>
                  </td>
                </tr>
              ))}
              {!paged.slice.length && (
                <tr>
                  <td colSpan={2} className="rev-empty">
                    {t("nothing found")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        ) : (
          <table className="cns-tbl">
            <thead>
              <tr>
                <th className="cns-chkcol">
                  <input
                    type="checkbox"
                    checked={allPageSelected}
                    disabled={batchableOnPage.length === 0}
                    onChange={togglePage}
                    title={t("Select proven suggestions on this page")}
                    aria-label={t("Select proven suggestions on this page")}
                  />
                </th>
                <th>{t("In the file")}</th>
                <th>{t("Preview in “Corrected”")}</th>
                <th className="num">{t("Events")}</th>
                <th>{t("Certainty")}</th>
                <th>{t("Status")}</th>
              </tr>
            </thead>
            <tbody>
              {pagedRows.slice.map((r) => {
                const canBatch = isBatchable(r);
                const CertIcon =
                  r.certainty === "wrong"
                    ? TriangleAlert
                    : r.certainty === "unsure"
                      ? HelpCircle
                      : r.certainty === "sure"
                        ? Check
                        : r.certainty === "unplaced"
                          ? MapPinOff
                          : MapPin;
                return (
                  <tr
                    key={r.id}
                    onClick={() => {
                      openPlace(r.id);
                      update({ dialog: "place", sheetPlace: r.id });
                    }}
                  >
                    <td className="cns-chkcol" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selectedIds.has(r.id) && canBatch}
                        disabled={!canBatch}
                        onChange={() => toggleOne(r.id)}
                        title={
                          canBatch
                            ? t("Include in batch")
                            : r.fixed
                              ? t("Already corrected")
                              : r.certainty !== "sure"
                                ? t("Only proven suggestions can be applied in a batch (D56)")
                                : t("Matches standard form already")
                        }
                      />
                    </td>
                    <td>
                      <div className="cns-cell-main">{r.inFile}</div>
                      {r.spellings > 1 && <div className="cns-cell-sub">{t("{n} spellings", { n: r.spellings })}</div>}
                    </td>
                    <td>
                      <div className="cns-cell-main">
                        <b>{r.preview}</b>
                        {r.modernFallback && (
                          <span className="ps-tag" title={t("No historical unit covering all events is known offline; showing modern unit.")}>
                            {t("today")}
                          </span>
                        )}
                      </div>
                      {r.sub && r.preview === r.place.name && <div className="cns-cell-sub">{r.sub}</div>}
                    </td>
                    <td className="num">
                      <div className="cns-cell-main">{t("{n} events", { n: fmt(r.events) })}</div>
                      <div className="cns-cell-sub">{t("{n} people", { n: fmt(r.people) })}</div>
                    </td>
                    <td>
                      <span className={`cns-cert c-${r.certainty}`}>
                        <CertIcon size={13} />
                        {t(r.certaintyLabel)}
                      </span>
                    </td>
                    <td>
                      <span className={`cns-st ${r.fixed ? "ok" : r.needsReview ? "open" : ""}`}>
                        {r.fixed ? t("Corrected") : r.needsReview ? t("Open") : t("Confirmed")}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {!paged.slice.length && (
                <tr>
                  <td colSpan={6} className="rev-empty">
                    {t("nothing found")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      <div className="rev-lfoot">
        <span>
          {paged.from}–{paged.to} / {fmt(filter === "texts" ? filteredTexts.length : filtered.length)}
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
        <span className="mute">{t("Click a row to open the place sheet")}</span>
      </div>
      {ruleOpen && <PlaceRuleDialog rule={placeRule} onClose={() => setRuleOpen(false)} />}
      {batchOpen && (
        <BatchPreviewDialog
          title={t("Apply proven place forms as a batch")}
          candidates={selectedRows.map((r) => ({
            entity: r.id,
            originalValue: r.inFile,
            newValue: r.preview,
            events: r.events,
            people: r.people,
            reasonKind: "standard_form",
            reasonText: t("Standard form (place rule)"),
          }))}
          excludedUncertain={excludedUncertain}
          onClose={() => setBatchOpen(false)}
          onApplied={() => {
            setSelectedIds(new Set());
            setBatchOpen(false);
          }}
        />
      )}
    </div>
  );
}

