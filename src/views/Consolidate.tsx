// Consolidate (D31, D56, T72, docs/pruefen-konsolidieren.md): table workbench (Weg A), visually
// distinct from Review's single-case triage. Left workbench navigation (Stock: Places + planned
// areas; Workbench: Rules, shared Protocol, Output) beside a wide overview table, PlaceSheet
// editing and GEDCOM copy output.

import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Combine,
  Copy,
  Download,
  FileOutput,
  FolderOpen,
  HelpCircle,
  History,
  MapPin,
  MapPinOff,
  Minus,
  Plus,
  SlidersHorizontal,
  Trash2,
  TriangleAlert,
  Type,
  Undo2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { addProjectRule, applyUserBatch, removeProjectRule, reopenFinding, revertUserBatch, revertUserFix, savePlaceRule, setProjectRuleActive } from "../actions";
import { exportPlan, exportWrite, listFixes, listReviewStates, listRules, pickSaveGedcom, projectValues, reveal, setProjectValue, type ExportOptions, type ExportPlan, type Fix, type FixInput, type ProjectRule, type ReviewState } from "../backend";
import { fmt } from "../components/Frame";
import { Dlg } from "../components/Overlays";
import { PlaceModeSwitch } from "../components/Selection";
import { data, dataRev, type Place } from "../data";
import { t, tError } from "../i18n";
import { lonLat } from "../map/project";
import { formatPlace, type PlaceBelonging, type PlaceLanguage, type PlaceLevelKey, type PlacePrefixMode, type PlaceRule } from "../placeRule";
import { paginate, REVIEW_PAGE_SIZE } from "../review";
import { narrows, nm, openPerson, openPlace, selected } from "../select";
import { toast, update, useApp, type ConsolidateTab } from "../store";
import { buildWorklist, worklistToCsv, worklistToMarkdown } from "../worklist";
import { DatesPane, DuplicatesPane, NamesPane } from "./ConsolidateAreas";

/** What a later copy will carry, once P6 (T105) is built. */
const LATER = [
  "Corrections made by hand (E10)",
  "One spelling for each place, after the place rule of the project (E10)",
  "Levels the text leaves out: district, province, state (E10)",
  "The form as handed down, as a note at the event (E10)",
];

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

interface PlaceRow {
  id: string;
  place: Place;
  inFile: string;
  spellings: number;
  preview: string;
  modernFallback: boolean;
  sub: string;
  events: number;
  people: number;
  certainty: "sure" | "unsure" | "wrong" | "approx" | "unplaced";
  certaintyLabel: string;
  needsReview: boolean;
  fixed: boolean;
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
          <button className={`cns-ni ${tab === "output" ? "on" : ""}`} onClick={() => setTab("output")}>
            <FileOutput size={14} />
            <span>{t("Output")}</span>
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
        {tab === "output" && <OutputPane fixes={allFixes} />}
      </section>
    </div>
  );
}

function isBatchable(r: PlaceRow): boolean {
  return r.certainty === "sure" && !r.fixed && r.preview !== r.inFile;
}

interface BatchCandidate {
  entity: string;
  originalValue: string;
  newValue: string;
  events: number;
  people: number;
  reasonKind: string;
  reasonText: string;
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

/** Mandatory confirmation preview before any batch change (T104, D56, docs/pruefen-konsolidieren.md §6). */
function BatchPreviewDialog({
  title,
  candidates,
  excludedUncertain,
  onClose,
  onApplied,
}: {
  title: string;
  candidates: BatchCandidate[];
  excludedUncertain: number;
  onClose: () => void;
  onApplied: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const totalEvents = candidates.reduce((s, c) => s + c.events, 0);
  const totalPeople = candidates.reduce((s, c) => s + c.people, 0);

  const apply = async () => {
    setBusy(true);
    const items: FixInput[] = candidates.map((c) => ({
      entity: c.entity,
      targetKind: "place",
      targetKey: "",
      field: "corrected",
      originalValue: c.originalValue,
      newValue: c.newValue,
      certainty: "proven",
      reasonKind: c.reasonKind,
      reasonText: c.reasonText,
      ruleId: null,
    }));
    const res = await applyUserBatch(items);
    setBusy(false);
    if (res) onApplied();
  };

  return (
    <Dlg
      title={title}
      wide
      onClose={onClose}
      foot={
        <>
          <span className="info">{t("Can be taken back together in one step in the Log (D56).")}</span>
          <button className="btn" onClick={onClose}>
            {t("Cancel")}
          </button>
          <button className="btn pri" disabled={busy || candidates.length === 0} onClick={() => void apply()}>
            {t("Apply {n} corrections", { n: fmt(candidates.length) })}
          </button>
        </>
      }
    >
      <div className="fix-form">
        <div className="fix-orig">
          <b>
            {t("{n} places", { n: fmt(candidates.length) })} · {t("{n} events", { n: fmt(totalEvents) })} · {t("{n} people", { n: fmt(totalPeople) })}
          </b>
          <span className="unc">{t("Certainty: Proven · Reading “Corrected” only; the GEDCOM file stays unchanged.")}</span>
        </div>

        {excludedUncertain > 0 && (
          <p className="sec-note" style={{ margin: 0 }}>
            {t("{n} uncertain or open places in this view remain explicitly excluded from batch application.", { n: fmt(excludedUncertain) })}
          </p>
        )}

        <div className="cns-bprev">
          {candidates.slice(0, 120).map((c) => (
            <div key={c.entity} className="cns-bprev-row">
              <span>
                <span className="unc">{c.originalValue}</span> → <b>{c.newValue}</b>
              </span>
              <span className="unc">{t("{n} events", { n: fmt(c.events) })}</span>
            </div>
          ))}
          {candidates.length > 120 && <div className="unc">{t("and {n} more", { n: fmt(candidates.length - 120) })}</div>}
        </div>
      </div>
    </Dlg>
  );
}

/** Reusable project rules (`usr_rule`, T104): create, toggle on/off, preview hits and apply proven hits as a batch. */
function RulesPane({ rules, rows }: { rules: ProjectRule[]; rows: PlaceRow[] }) {
  const [pattern, setPattern] = useState("");
  const [replacement, setReplacement] = useState("");
  const [previewRule, setPreviewRule] = useState<ProjectRule | null>(null);

  const matchRows = (pat: string, rep: string): { proven: BatchCandidate[]; uncertain: number } => {
    const p = pat.trim();
    if (!p) return { proven: [], uncertain: 0 };
    const proven: BatchCandidate[] = [];
    let uncertain = 0;
    for (const r of rows) {
      if (!r.inFile.includes(p)) continue;
      const next = r.inFile.split(p).join(rep);
      if (next === r.inFile) continue;
      if (r.certainty === "sure") {
        proven.push({
          entity: r.id,
          originalValue: r.inFile,
          newValue: next,
          events: r.events,
          people: r.people,
          reasonKind: "rule",
          reasonText: `${p} → ${rep}`,
        });
      } else {
        uncertain++;
      }
    }
    return { proven, uncertain };
  };

  const draftMatch = useMemo(() => matchRows(pattern, replacement), [pattern, replacement, rows]);

  const create = async () => {
    if (!pattern.trim()) return;
    const saved = await addProjectRule({
      area: "places",
      kind: "replace",
      pattern: pattern.trim(),
      replacement: replacement.trim(),
      active: true,
    });
    if (saved) {
      setPattern("");
      setReplacement("");
    }
  };

  const activePreview = useMemo(() => (previewRule ? matchRows(previewRule.pattern, previewRule.replacement) : null), [previewRule, rows]);

  return (
    <div className="cns-out">
      <div className="cns-out-inner">
        <h2>{t("Rules")}</h2>
        <p className="rev-lead">{t("Reusable replacement rules for place names in this project (usr_rule). Rules never apply silently: every batch requires preview and confirmation.")}</p>

        <div className="cns-rform">
          <input className="field" value={pattern} onChange={(e) => setPattern(e.target.value)} placeholder={t("Find text (e.g. Kr. or Allemagne)")} />
          <span className="mute">→</span>
          <input className="field" value={replacement} onChange={(e) => setReplacement(e.target.value)} placeholder={t("Replace with (e.g. Kreis or Deutschland)")} />
          <button className="btn pri" disabled={!pattern.trim()} onClick={() => void create()}>
            <Plus size={14} />
            {t("Add rule")}
          </button>
        </div>
        {pattern.trim() && (
          <div className="cns-cell-sub">
            {t("Preview: {n} proven places match", { n: fmt(draftMatch.proven.length) })}
            {draftMatch.uncertain > 0 ? ` · ${t("{n} uncertain excluded", { n: fmt(draftMatch.uncertain) })}` : ""}
          </div>
        )}

        {!rules.length ? (
          <div className="rev-empty">{t("No project rules defined yet.")}</div>
        ) : (
          <div className="cns-rlist">
            {rules.map((r) => {
              const m = matchRows(r.pattern, r.replacement);
              return (
                <div key={r.id} className={`cns-ritem ${r.active ? "" : "off"}`}>
                  <label className="cns-chk">
                    <input type="checkbox" checked={r.active} onChange={(e) => void setProjectRuleActive(r.id, e.target.checked)} />
                    <span>
                      <span className="unc">{r.pattern}</span> → <b>{r.replacement || "∅"}</b>
                    </span>
                  </label>
                  <span className="cns-cell-sub">
                    {t("{n} proven hits", { n: fmt(m.proven.length) })}
                    {m.uncertain > 0 ? ` · ${t("{n} uncertain excluded", { n: fmt(m.uncertain) })}` : ""}
                  </span>
                  <span className="cns-acts" style={{ marginLeft: "auto" }}>
                    <button className="btn" disabled={!r.active || m.proven.length === 0} onClick={() => setPreviewRule(r)}>
                      {t("Preview batch …")}
                    </button>
                    <button className="ib" title={t("Delete rule")} onClick={() => void removeProjectRule(r.id)}>
                      <Trash2 size={14} />
                    </button>
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {previewRule && activePreview && (
        <BatchPreviewDialog
          title={t("Apply rule: {from} → {to}", { from: previewRule.pattern, to: previewRule.replacement || "∅" })}
          candidates={activePreview.proven}
          excludedUncertain={activePreview.uncertain}
          onClose={() => setPreviewRule(null)}
          onApplied={() => setPreviewRule(null)}
        />
      )}
    </div>
  );
}

/** Dialog for configuring the project's place rule (T73, D31, docs/konsolidierung.md §4.3). */
function PlaceRuleDialog({ rule, onClose }: { rule: PlaceRule; onClose: () => void }) {
  const [draft, setDraft] = useState<PlaceRule>(rule);
  const toggleLevel = (lv: PlaceLevelKey) => {
    if (lv === "place") return;
    const has = draft.levels.includes(lv);
    const order: PlaceLevelKey[] = ["place", "region", "land", "state"];
    const next = order.filter((x) => (x === lv ? !has : draft.levels.includes(x)));
    setDraft({ ...draft, levels: next });
  };
  return (
    <Dlg
      title={t("Place rule of this project")}
      onClose={onClose}
      foot={
        <>
          <span className="info">{t("Where historical years are missing offline, units are honestly marked as “today”.")}</span>
          <button className="btn" onClick={onClose}>
            {t("Cancel")}
          </button>
          <button
            className="btn pri"
            onClick={() => {
              void savePlaceRule(draft);
              onClose();
            }}
          >
            {t("Save rule")}
          </button>
        </>
      }
    >
      <div className="fix-form">
        <div className="fix-group">
          <label>{t("Belonging")}</label>
          <select className="field" value={draft.belonging} onChange={(e) => setDraft({ ...draft, belonging: e.target.value as PlaceBelonging })}>
            <option value="historical">{t("At the time of the event where known (default)")}</option>
            <option value="modern">{t("Today's units only")}</option>
            <option value="both">{t("Historical and today's units")}</option>
          </select>
        </div>

        <div className="fix-group">
          <label>{t("Levels in the standard form")}</label>
          <div className="rev-do">
            {(["place", "region", "land", "state"] as PlaceLevelKey[]).map((lv) => (
              <label key={lv} className="cns-chk">
                <input type="checkbox" checked={draft.levels.includes(lv)} disabled={lv === "place"} onChange={() => toggleLevel(lv)} />
                <span>{t(lv === "place" ? "Place" : lv === "region" ? "District" : lv === "land" ? "Province / Land" : "State")}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="fix-row2">
          <div className="fix-group">
            <label>{t("District prefix")}</label>
            <select className="field" value={draft.prefix} onChange={(e) => setDraft({ ...draft, prefix: e.target.value as PlacePrefixMode })}>
              <option value="keep">{t("Write out (Landkreis / Kreis)")}</option>
              <option value="short">{t("Abbreviate (Lkr. / Kr.)")}</option>
              <option value="drop">{t("Omit prefix")}</option>
            </select>
          </div>
          <div className="fix-group">
            <label>{t("Language of names")}</label>
            <select className="field" value={draft.language} onChange={(e) => setDraft({ ...draft, language: e.target.value as PlaceLanguage })}>
              <option value="de">{t("German")}</option>
              <option value="local">{t("Local language")}</option>
              <option value="period">{t("As at the time")}</option>
            </select>
          </div>
        </div>

        <label className="cns-chk">
          <input type="checkbox" checked={draft.emptySlots} onChange={(e) => setDraft({ ...draft, emptySlots: e.target.checked })} />
          <span>{t("Keep empty levels as empty comma slots")}</span>
        </label>
      </div>
    </Dlg>
  );
}

type LogFilter = "all" | "fixes" | "states" | "active";

interface LogEntry {
  key: string;
  kind: "fix" | "state";
  at: number;
  active: boolean;
  fix?: Fix;
  state?: ReviewState;
}

function LogPane({ fixes, states }: { fixes: Fix[]; states: ReviewState[] }) {
  const d = data();
  const [filter, setFilter] = useState<LogFilter>("all");
  const [query, setQuery] = useState("");

  const entries = useMemo<LogEntry[]>(() => {
    const out: LogEntry[] = [
      ...fixes.map((f): LogEntry => ({ key: `fix:${f.id}`, kind: "fix", at: f.changed || f.created, active: f.status !== "reverted", fix: f })),
      ...states.map((s): LogEntry => ({ key: `st:${s.findingKey}`, kind: "state", at: s.changed, active: true, state: s })),
    ];
    return out.sort((a, b) => b.at - a.at);
  }, [fixes, states]);

  const batchCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const f of fixes) {
      if (f.batchId && (f.status === "active" || f.status === "tentative")) m.set(f.batchId, (m.get(f.batchId) ?? 0) + 1);
    }
    return m;
  }, [fixes]);

  const labelOfEntity = (id: string, targetKind: string) => {
    if (targetKind === "place" || targetKind === "place_text") return d.PLACES[id]?.name ?? id;
    if (d.PI[id]) return nm(d.PI[id]);
    if (d.FI[id]) {
      const f = d.FI[id];
      const names = [f.h, f.w].map((x) => (x && d.PI[x] ? nm(d.PI[x]) : null)).filter(Boolean);
      return names.join(" & ") || id;
    }
    return id;
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      if (filter === "fixes" && e.kind !== "fix") return false;
      if (filter === "states" && e.kind !== "state") return false;
      if (filter === "active" && !e.active) return false;
      if (!q) return true;
      if (e.fix) {
        const hay = `${labelOfEntity(e.fix.entity, e.fix.targetKind)} ${e.fix.originalValue} ${e.fix.newValue} ${e.fix.reasonText} ${e.fix.field}`.toLowerCase();
        return hay.includes(q);
      }
      if (e.state) {
        const hay = `${e.state.ruleId} ${e.state.findingKey} ${e.state.note} ${e.state.state}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [entries, filter, query, d]);

  const formatTime = (sec: number) => (sec ? new Date(sec * 1000).toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" }) : "—");

  return (
    <div className="cns-pane">
      <div className="cns-bar">
        <input className="field cns-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Filter log …")} />
        <span className="seg">
          <button className={filter === "all" ? "on" : ""} onClick={() => setFilter("all")}>
            {t("All")} ({fmt(entries.length)})
          </button>
          <button className={filter === "fixes" ? "on" : ""} onClick={() => setFilter("fixes")}>
            {t("Corrections")} ({fmt(fixes.length)})
          </button>
          <button className={filter === "states" ? "on" : ""} onClick={() => setFilter("states")}>
            {t("Review decisions")} ({fmt(states.length)})
          </button>
          <button className={filter === "active" ? "on" : ""} onClick={() => setFilter("active")}>
            {t("Active only")}
          </button>
        </span>
      </div>

      <div className="cns-scroll">
        {!filtered.length ? (
          <div className="rev-empty">{t("No decisions recorded yet. Decisions from Review and Consolidate appear here and can be taken back.")}</div>
        ) : (
          <table className="cns-tbl cns-log">
            <thead>
              <tr>
                <th>{t("When")}</th>
                <th>{t("Kind")}</th>
                <th>{t("Affected")}</th>
                <th>{t("Change")}</th>
                <th>{t("Status")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((e) => {
                if (e.fix) {
                  const f = e.fix;
                  const isPlace = f.targetKind === "place" || f.targetKind === "place_text";
                  const label = labelOfEntity(f.entity, f.targetKind);
                  const batchN = f.batchId ? (batchCounts.get(f.batchId) ?? 0) : 0;
                  return (
                    <tr key={e.key} className={f.status === "reverted" ? "reverted" : ""}>
                      <td className="cns-time">{formatTime(e.at)}</td>
                      <td>{isPlace ? t("Place decision") : t("Correction")}</td>
                      <td>
                        <button
                          className="lnk"
                          onClick={() => (isPlace ? (openPlace(f.entity), update({ dialog: "place", sheetPlace: f.entity })) : d.PI[f.entity] && openPerson(f.entity))}
                        >
                          {label}
                        </button>
                      </td>
                      <td>
                        <div className="cns-cell-main">
                          {f.originalValue ? (
                            <>
                              <span className="unc">{f.originalValue}</span> → <b>{f.newValue}</b>
                            </>
                          ) : (
                            <b>{f.newValue}</b>
                          )}
                        </div>
                        <div className="cns-cell-sub">
                          {f.field}
                          {f.reasonText ? ` · ${f.reasonText}` : ""}
                        </div>
                      </td>
                      <td>
                        <span className={`cns-st ${f.status === "active" ? "ok" : f.status === "conflict" ? "open" : ""}`}>
                          {t(f.status === "active" ? "Active" : f.status === "reverted" ? "Taken back" : f.status === "conflict" ? "Conflict" : f.status)}
                        </span>
                      </td>
                      <td className="num">
                        {f.status !== "reverted" && (
                          <span className="cns-acts">
                            <button className="btn" onClick={() => void revertUserFix(f.id)}>
                              <Undo2 size={13} />
                              {t("Undo")}
                            </button>
                            {f.batchId && batchN > 1 && (
                              <button className="btn" onClick={() => void revertUserBatch(f.batchId!)}>
                                {t("Undo batch ({n})", { n: batchN })}
                              </button>
                            )}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                }
                const st = e.state!;
                return (
                  <tr key={e.key}>
                    <td className="cns-time">{formatTime(e.at)}</td>
                    <td>{t("Review decision")}</td>
                    <td>{st.ruleId}</td>
                    <td>
                      <div className="cns-cell-main">{t(st.state === "cleared" ? "Marked as cleared" : "Deferred for later")}</div>
                      <div className="cns-cell-sub">{st.note || st.findingKey}</div>
                    </td>
                    <td>
                      <span className="cns-st ok">{t(st.state === "cleared" ? "Cleared" : "Later")}</span>
                    </td>
                    <td className="num">
                      <button className="btn" onClick={() => void reopenFinding(st.findingKey)}>
                        <Undo2 size={13} />
                        {t("Reopen")}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function OutputPane({ fixes }: { fixes: Fix[] }) {
  const s = useApp();
  const d = data();
  const [legacyForm, setLegacyForm] = useState<ExportOptions["legacyForm"]>("note");
  const [plan, setPlan] = useState<ExportPlan | null | undefined>(undefined);
  const [written, setWritten] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [groupBy, setGroupBy] = useState<"place" | "person">("place");
  const [adopted, setAdopted] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    let live = true;
    exportPlan({ legacyForm, includeFixes: true })
      .then((p) => live && setPlan(p))
      .catch((e) => {
        if (live) setPlan(null);
        toast(tError(String(e)));
      });
    return () => {
      live = false;
    };
  }, [s.project?.dir, s.rev, legacyForm]);

  useEffect(() => {
    let live = true;
    void projectValues().then((v) => {
      if (live && Array.isArray(v.adoptedFixes)) setAdopted(new Set(v.adoptedFixes));
    });
    return () => {
      live = false;
    };
  }, [s.project?.dir]);

  const toggleAdopted = async (id: string) => {
    const next = new Set(adopted);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setAdopted(next);
    if (!s.demo) await setProjectValue("adoptedFixes", [...next]);
  };

  const worklist = useMemo(() => buildWorklist(fixes, d, adopted, groupBy), [fixes, d, adopted, groupBy]);
  const doneCount = worklist.filter((r) => r.adopted).length;

  const p = s.project;
  const write = async () => {
    if (!p) return;
    const stem = p.gedcom.replace(/\.[^.]+$/, "");
    const dest = await pickSaveGedcom(t("Save the corrected copy"), `${p.dir}/${stem} (${t("corrected")}).ged`);
    if (!dest) return;
    setBusy(true);
    try {
      await exportWrite(dest, { legacyForm, includeFixes: true });
      setWritten(dest);
      toast(t("Copy written: {path}", { path: dest }));
    } catch (e) {
      toast(tError(String(e)));
    } finally {
      setBusy(false);
    }
  };

  const hasChanges = Boolean(plan && (plan.lines || plan.fixLines || plan.charsetFrom));
  const stem = (p?.name || "familydeck").replace(/[^a-zA-Z0-9_-]+/g, "_");

  return (
    <div className="cns-out">
      <div className="cns-out-inner">
        <h2>{t("Output")}</h2>
        <p className="rev-lead">
          {t("The project's GEDCOM file stays as it is. Target programs like Ancestry or RootsMagic do not offer safe field-by-field updates via GEDCOM-XREF: choose between a consolidated copy for a new tree and a local worklist for an existing tree (D56).")}
        </p>

        {/* Path 1: Consolidated GEDCOM copy */}
        <div className="cons-way on">
          <b>{t("1. Consolidated GEDCOM copy (for a new tree)")}</b>
          <p className="unc">{t("Made from the lines of the original; carries mended place letters and active corrections. Unknown tags stay unchanged (D6).")}</p>

          <div className="line" style={{ margin: "6px 0 8px", gap: 10, flexWrap: "wrap" }}>
            <label className="cns-chk">
              <span className="unc">{t("Original form:")}</span>
              <select className="field" value={legacyForm} onChange={(e) => setLegacyForm(e.target.value as ExportOptions["legacyForm"])}>
                <option value="note">{t("As a note at the event (default)")}</option>
                <option value="none">{t("Omit original form")}</option>
              </select>
            </label>
            <button className="btn pri" disabled={!plan || busy || !hasChanges} onClick={() => void write()}>
              <Combine size={14} />
              {t("Write the copy …")}
            </button>
            {written && (
              <button className="btn" onClick={() => void reveal(written)} title={written}>
                <FolderOpen size={14} />
                {t("Show the copy")}
              </button>
            )}
          </div>
          {plan && !hasChanges && <div className="unc">{t("Nothing to correct yet: the copy would equal the original.")}</div>}
          {plan === undefined && <div className="unc">{t("Working out what the copy changes …")}</div>}
          {plan === null && <div className="unc">{s.demo ? t("The demo project has no file of its own.") : t("Not available.")}</div>}
          {plan && <Contents plan={plan} />}
        </div>

        {/* Path 2: Local worklist for Ancestry / RootsMagic / etc. */}
        <div className="cons-way on">
          <b>{t("2. Local worklist (for an existing tree in Ancestry, RootsMagic, etc.)")}</b>
          <p className="unc">
            {t("Stays completely on your computer. Check off items once adopted in your target program; the next re-import also reconciles them automatically.")}
          </p>
          <div className="line" style={{ margin: "6px 0 10px", gap: 8, flexWrap: "wrap" }}>
            <span className="seg">
              <button className={groupBy === "place" ? "on" : ""} onClick={() => setGroupBy("place")}>
                {t("Places first")}
              </button>
              <button className={groupBy === "person" ? "on" : ""} onClick={() => setGroupBy("person")}>
                {t("People first")}
              </button>
            </span>
            <button
              className="btn"
              disabled={!worklist.length}
              onClick={() => downloadText(`${stem}-worklist.md`, worklistToMarkdown(worklist, p?.name ?? "FamilyDeck"), "text/markdown;charset=utf-8")}
            >
              <Download size={13} />
              Markdown (.md)
            </button>
            <button
              className="btn"
              disabled={!worklist.length}
              onClick={() => downloadText(`${stem}-worklist.csv`, worklistToCsv(worklist), "text/csv;charset=utf-8")}
            >
              <Download size={13} />
              CSV (.csv)
            </button>
            {worklist.length > 0 && (
              <span className="unc" style={{ marginLeft: "auto" }}>
                {t("{d} of {n} adopted", { d: fmt(doneCount), n: fmt(worklist.length) })}
              </span>
            )}
          </div>

          {!worklist.length ? (
            <div className="unc">{t("No active corrections yet. Corrections saved in Review or Consolidate appear here.")}</div>
          ) : (
            <div className="cns-bprev">
              {worklist.slice(0, 100).map((r) => (
                <label key={r.id} className="cns-bprev-row" style={{ cursor: "pointer" }}>
                  <span className="cns-chk">
                    <input type="checkbox" checked={r.adopted} onChange={() => void toggleAdopted(r.id)} />
                    <span style={{ textDecoration: r.adopted ? "line-through" : undefined, opacity: r.adopted ? 0.6 : 1 }}>
                      <b>{r.target}</b> · {r.from ? <span className="unc">{r.from} → </span> : null}
                      <b>{r.to}</b>
                    </span>
                  </span>
                  <span className="unc">{r.field}</span>
                </label>
              ))}
              {worklist.length > 100 && <div className="unc">{t("and {n} more", { n: fmt(worklist.length - 100) })}</div>}
            </div>
          )}
        </div>

        <div className="cons-way" data-plan={t("Work the corrections into the project's file, with preview, backup and re-import (E10)")}>
          <b>{t("Into the project's file")}</b>
        </div>
      </div>
    </div>
  );
}

/** What the copy contains, exactly: each change with its numbers, omitted decisions, and what stays. */
function Contents({ plan }: { plan: ExportPlan }) {
  const [open, setOpen] = useState(false);
  const [openFixes, setOpenFixes] = useState(false);
  const [openOmitted, setOpenOmitted] = useState(false);
  const texts = plan.changes.length;
  const readAs = !/^Utf8/.test(plan.encoding);
  const unchanged = Math.max(0, plan.totalLines - plan.lines - plan.fixLines - (plan.charsetFrom ? 1 : 0));
  return (
    <div className="cons-contents">
      <h4>{t("The copy contains")}</h4>
      <div className={`cons-item ${plan.fixLines ? "" : "off"}`}>
        {plan.fixLines ? <Check size={14} /> : <Minus size={14} />}
        <div>
          {plan.fixLines
            ? t("Active corrections written: {n} lines ({notes} legacy notes added).", { n: fmt(plan.fixLines), notes: fmt(plan.notesAdded) })
            : t("No active user corrections to write into GEDCOM lines.")}
          {plan.fixChanges.length > 0 && (
            <>
              {" "}
              <span className="lnk" onClick={() => setOpenFixes(!openFixes)}>
                {openFixes ? t("Hide the list") : t("Show the list")}
              </span>
              {openFixes && (
                <div className="cons-list">
                  {plan.fixChanges.slice(0, 200).map((c) => (
                    <div key={`${c.from}->${c.to}`} className="kvp">
                      <span>
                        <span className="unc">{c.from}</span> → {c.to}
                      </span>
                      <span className="n">{fmt(c.lines)}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
      {plan.omitted.length > 0 && (
        <div className="cons-item warn">
          <Minus size={14} />
          <div>
            {t("Omitted from GEDCOM copy: {n} decisions (kept in the project and worklist).", { n: fmt(plan.omitted.length) })}{" "}
            <span className="lnk" onClick={() => setOpenOmitted(!openOmitted)}>
              {openOmitted ? t("Hide the list") : t("Show the list")}
            </span>
            {openOmitted && (
              <div className="cons-list">
                {plan.omitted.slice(0, 100).map((o) => (
                  <div key={o.id} className="kvp">
                    <span>
                      <b>{o.field}</b>: {o.value} <span className="unc">({o.reason})</span>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      <div className={`cons-item ${plan.lines ? "" : "off"}`}>
        {plan.lines ? <Check size={14} /> : <Minus size={14} />}
        <div>
          {plan.lines
            ? t("Lost letters found again in place names: {texts} place names in {lines} lines.", { texts: fmt(texts), lines: fmt(plan.lines) })
            : t("No place name with lost letters that could be found again.")}
          {plan.lines > 0 && (
            <>
              {" "}
              <span className="lnk" onClick={() => setOpen(!open)}>
                {open ? t("Hide the list") : t("Show the list")}
              </span>
              {open && (
                <div className="cons-list">
                  {plan.changes.slice(0, 500).map((c) => (
                    <div key={c.from} className="kvp">
                      <span>
                        <span className="unc">{c.from}</span> → {c.to}
                      </span>
                      <span className="n">{fmt(c.lines)}</span>
                    </div>
                  ))}
                  {texts > 500 && <div className="unc">{t("and {n} more", { n: fmt(texts - 500) })}</div>}
                </div>
              )}
            </>
          )}
        </div>
      </div>
      {plan.charsetFrom && (
        <div className="cons-item">
          <Check size={14} />
          <div>{t("Character set in the header: {from} becomes UTF-8, as the copy is written.", { from: plan.charsetFrom })}</div>
        </div>
      )}
      {readAs && (
        <div className="cons-item">
          <Check size={14} />
          <div>{t("Written as UTF-8; the original was read as {encoding}.", { encoding: plan.encoding })}</div>
        </div>
      )}
      <div className="cons-item">
        <Minus size={14} />
        <div>{t("Unchanged: the other {n} lines, character for character, unknown tags included.", { n: fmt(unchanged) })}</div>
      </div>
      {(plan.placesLeft > 0 || plan.otherLeft > 0) && (
        <div className="cons-item warn">
          <Minus size={14} />
          <div>{t("Still damaged: {places} lines of places and {other} other lines (names, notes) keep their \uFFFD.", { places: fmt(plan.placesLeft), other: fmt(plan.otherLeft) })}</div>
        </div>
      )}
      {LATER.map((l) => (
        <div key={l} className="cons-item" data-plan={t(l)}>
          <Minus size={14} />
          <div>{t(l)}</div>
        </div>
      ))}
    </div>
  );
}
