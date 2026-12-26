// Review (D56, T113, T99, docs/pruefen-konsolidieren.md): calm single-case triage alongside the
// real right-hand Inspector (#iside). Rules live in `./review/rules.ts`, detail pane in `./review/HitDetail.tsx`.

import { ArrowLeft, Check, ChevronLeft, ChevronRight, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { govInfo, inTauri, listFixes, listReviewStates, type Fix, type ReviewState } from "../backend";
import { CompareDialog } from "../components/CompareDialog";
import { FixDialog } from "../components/FixDialog";
import { PlaceModeSwitch } from "../components/Selection";
import { data, dataRev, timeWindow } from "../data";
import { fmt, t, yearText } from "../i18n";
import {
  findingStatusOf,
  paginate,
  PROGRESS_TIER_WORD,
  REVIEW_PAGE_SIZE,
  reviewItems,
  reviewProgress,
  type FindingChange,
  type PlaceFindingCounts,
  type ReviewAreaId,
  type ReviewItem,
} from "../review";
import { addCrit, narrows, selected } from "../select";
import { explains } from "../ai/finding";
import { get, update, useApp } from "../store";
import { HitDetail } from "./review/HitDetail";
import { AREA_META, buildRules, SHIPPED, type Hit, type RuleGroup } from "./review/rules";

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


export function Review() {
  const { demo, reviewKind, reviewArea: area, reviewRuleId: ruleId, reviewHitId: hitId, reviewScopeSel, sel, rev: appRev, placeMode } = useApp();
  const d = data();
  const rev = dataRev();
  const w = timeWindow();
  const filterIds = reviewScopeSel && narrows(sel) ? selected().ids : null;

  // eslint-disable-next-line react-hooks/exhaustive-deps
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

  // eslint-disable-next-line react-hooks/exhaustive-deps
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
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRule, query, statusFilter, stateByKey]);

  const paged = useMemo(() => paginate(filteredHits, page, REVIEW_PAGE_SIZE), [filteredHits, page]);
  const activeHit = useMemo(() => filteredHits.find((h) => h.id === hitId) ?? paged.slice[0] ?? null, [filteredHits, hitId, paged.slice]);

  // Pre-select the top candidate whenever a place doubt or unsure place is opened
  useEffect(() => {
    if (activeHit?.kind === "doubt") setChoice(activeHit.candidates[0]?.id ?? activeHit.placeId);
    else if (activeHit?.kind === "unsure") setChoice(activeHit.place.options?.[0] ? String(activeHit.place.options[0].gn) : null);
    else setChoice(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeHit?.id]);
  // The explanation follows the finding: beside another one it would be taken for that one's
  useEffect(() => {
    if (get().aiFinding != null && activeHit) update({ aiFinding: activeHit.kind === "review" && explains(activeHit.item) ? activeHit.item.findingKey : "" });
  // eslint-disable-next-line react-hooks/exhaustive-deps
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
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `rev` counts every change of the data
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
                          : t("Re-import")}
                  </div>
                ) : (
                  <div className="rev-meta">
                    {ap.hardOpen > 0 ? (
                      <>
                        <span className="hard">{t("{n} surely wrong", { n: fmt(ap.hardOpen) })}</span>
                        {ap.cleared > 0 ? ` · ${fmt(ap.cleared)}/${fmt(ap.total)}` : ap.open + ap.deferred > ap.hardOpen ? ` · ${t("{n} more", { n: fmt(ap.open + ap.deferred - ap.hardOpen) })}` : ""}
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
                    {t("Nothing to decide yet: questions arise when a new version of the file is brought in.")} <span className="pb">{t("planned")}</span>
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

