// Names, Dates and Duplicates workbench panes for "Consolidate" (docs/konsolidierung.md §4.4, §4.5,
// D31, D56). Reuses the shared FixDialog, applyUserBatch and projectValues so every decision stays
// beside the GEDCOM file (D2) and appears in the shared Protocol.

import { Check, ChevronLeft, ChevronRight, Copy, RotateCcw, TriangleAlert, Unlink, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { applyUserBatch } from "../actions";
import { projectValues, setProjectValue, type FixInput } from "../backend";
import { CompareDialog } from "../components/CompareDialog";
import { FixDialog } from "../components/FixDialog";
import { fmt } from "../components/Frame";
import { Dlg } from "../components/Dlg";
import { data, dataRev, type Person } from "../data";
import { findDuplicates, personDifferences } from "../duplicates";
import { t } from "../i18n";
import { surnameGroups, toTitleCaseName, type SurnameGroup } from "../names";
import { fixOptionsFor, paginate, REVIEW_PAGE_SIZE, reviewItems, SEVERITY_WORD, type ReviewItem } from "../review";
import { addFilter, life, nm, openPerson } from "../select";
import { toast, useApp } from "../store";

// ---- 1. Names workbench (docs/konsolidierung.md §4.4) ----

type NameFilter = "all" | "variants" | "form" | "lead";

export function NamesPane({ filterIds }: { filterIds: Set<string> | null }) {
  const s = useApp();
  const d = data();
  const rev = dataRev();
  const [leads, setLeads] = useState<Record<string, string>>({});
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<NameFilter>("all");
  const [page, setPage] = useState(0);
  const [openGroup, setOpenGroup] = useState<SurnameGroup | null>(null);

  useEffect(() => {
    let live = true;
    void projectValues().then((v) => {
      if (live && v.surnameLeads && typeof v.surnameLeads === "object") setLeads(v.surnameLeads);
    });
    return () => {
      live = false;
    };
  }, [s.project?.dir]);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- `rev` counts every change of the data
  const people = useMemo(() => (filterIds ? d.P.filter((p) => filterIds.has(p.id)) : d.P), [d, rev, filterIds]);
  const groups = useMemo(() => surnameGroups(people, leads), [people, leads]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return groups.filter((g) => {
      if (filter === "variants" && !g.hasVariants) return false;
      if (filter === "form" && !g.hasFormIssue) return false;
      if (filter === "lead" && !g.lead) return false;
      if (!q) return true;
      return g.variants.some((v) => v.spelling.toLowerCase().includes(q));
    });
  }, [groups, query, filter]);

  const paged = useMemo(() => paginate(filtered, page, REVIEW_PAGE_SIZE), [filtered, page]);

  const saveLead = async (key: string, value: string | null) => {
    const next = { ...leads };
    if (value) next[key] = value;
    else delete next[key];
    setLeads(next);
    if (!s.demo) await setProjectValue("surnameLeads", next);
    toast(value ? t("Lead form saved: {name}", { name: value }) : t("Lead form cleared"));
  };

  return (
    <div className="cns-pane">
      <div className="cns-bar">
        <input
          className="field cns-search"
          value={query}
          onChange={(e) => (setQuery(e.target.value), setPage(0))}
          placeholder={t("Filter surnames …")}
        />
        <span className="seg">
          <button className={filter === "all" ? "on" : ""} onClick={() => (setFilter("all"), setPage(0))}>
            {t("All")} ({fmt(groups.length)})
          </button>
          <button className={filter === "variants" ? "on" : ""} onClick={() => (setFilter("variants"), setPage(0))}>
            {t("Variants")} ({fmt(groups.filter((g) => g.hasVariants).length)})
          </button>
          <button className={filter === "form" ? "on" : ""} onClick={() => (setFilter("form"), setPage(0))}>
            {t("ALL-CAPS")} ({fmt(groups.filter((g) => g.hasFormIssue).length)})
          </button>
          <button className={filter === "lead" ? "on" : ""} onClick={() => (setFilter("lead"), setPage(0))}>
            {t("Lead form")}
          </button>
        </span>
      </div>

      <div className="cns-scroll">
        <table className="cns-tbl">
          <thead>
            <tr>
              <th>{t("Surname")}</th>
              <th>{t("Variants")}</th>
              <th className="num">{t("People")}</th>
              <th>{t("Span")}</th>
              <th>{t("Status")}</th>
            </tr>
          </thead>
          <tbody>
            {paged.slice.map((g) => (
              <tr key={g.key} onClick={() => setOpenGroup(g)}>
                <td>
                  <div className="cns-cell-main">
                    <b>{g.lead ?? g.main}</b>
                  </div>
                  {g.hasFormIssue && <div className="cns-cell-sub">{t("Contains ALL-CAPS spelling")}</div>}
                </td>
                <td>
                  <div className="cns-cell-main">
                    {g.variants
                      .slice(0, 5)
                      .map((v) => `${v.spelling} (${v.people.length})`)
                      .join(" · ")}
                    {g.variants.length > 5 && ` · +${g.variants.length - 5}`}
                  </div>
                </td>
                <td className="num">{fmt(g.totalPeople)}</td>
                <td className="cns-time">{g.minYear != null ? `${g.minYear}–${g.maxYear ?? g.minYear}` : "—"}</td>
                <td>
                  <span className={`cns-st ${g.lead ? "ok" : g.hasVariants || g.hasFormIssue ? "open" : ""}`}>
                    {g.lead ? t("Lead form") : g.hasFormIssue ? t("ALL-CAPS") : g.hasVariants ? t("Variants") : t("Confirmed")}
                  </span>
                </td>
              </tr>
            ))}
            {!paged.slice.length && (
              <tr>
                <td colSpan={5} className="rev-empty">
                  {t("nothing found")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="rev-lfoot">
        <span>
          {paged.from}–{paged.to} / {fmt(filtered.length)}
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
        <span className="mute">{t("Click a row to set a lead form or fix typing errors")}</span>
      </div>

      {openGroup && (
        <NameSheetDialog
          group={groups.find((x) => x.key === openGroup.key) ?? openGroup}
          onSaveLead={(val) => void saveLead(openGroup.key, val)}
          onClose={() => setOpenGroup(null)}
        />
      )}
    </div>
  );
}

function NameSheetDialog({
  group,
  onSaveLead,
  onClose,
}: {
  group: SurnameGroup;
  onSaveLead: (lead: string | null) => void;
  onClose: () => void;
}) {
  const [leadInput, setLeadInput] = useState(group.lead ?? (group.variants[0]?.allCaps ? toTitleCaseName(group.main) : group.main));
  const [busy, setBusy] = useState(false);

  const fixVariant = async (fromSpelling: string, toSpelling: string, peopleIds: string[]) => {
    const target = toSpelling.trim();
    if (!target || target === fromSpelling || !peopleIds.length) return;
    setBusy(true);
    const items: FixInput[] = peopleIds.map((pid) => ({
      entity: pid,
      targetKind: "person_field",
      targetKey: "",
      field: "surname",
      originalValue: fromSpelling,
      newValue: target,
      certainty: "proven",
      reasonKind: "typo",
      reasonText: `${fromSpelling} → ${target}`,
      ruleId: null,
    }));
    await applyUserBatch(items);
    setBusy(false);
    onClose();
  };

  return (
    <Dlg
      title={t("Name sheet · {name}", { name: group.lead ?? group.main })}
      wide
      onClose={onClose}
      foot={
        <>
          <span className="info">{t("Lead form keeps the handed-down spellings; fixing a typing error updates reading “Corrected” (D2).")}</span>
          <button className="btn" onClick={onClose}>
            {t("Close")}
          </button>
        </>
      }
    >
      <div className="fix-form">
        <div className="ps-edit" style={{ marginTop: 0 }}>
          <label>{t("Lead form for this spelling group (variant stays handed down)")}</label>
          <div className="ps-row">
            <input className="field" value={leadInput} onChange={(e) => setLeadInput(e.target.value)} />
            <button className="btn pri" disabled={!leadInput.trim()} onClick={() => onSaveLead(leadInput.trim())}>
              {t("Save lead form")}
            </button>
            {group.lead && (
              <button className="btn" onClick={() => onSaveLead(null)}>
                {t("Reset")}
              </button>
            )}
          </div>
        </div>

        <div className="cns-bprev">
          {group.variants.map((v) => {
            const suggested = v.allCaps ? toTitleCaseName(v.spelling) : leadInput.trim();
            const canFix = Boolean(suggested && suggested !== v.spelling);
            return (
              <div key={v.spelling} className="cns-bprev-row">
                <span>
                  <b>{v.spelling}</b>
                  <span className="unc">
                    {" "}
                    · {t("{n} people", { n: fmt(v.people.length) })}
                    {v.minYear != null ? ` · ${v.minYear}–${v.maxYear ?? v.minYear}` : ""}
                  </span>
                </span>
                <span className="cns-acts">
                  <button className="btn" onClick={() => (addFilter("surname", v.spelling, "people"), onClose())}>
                    <Users size={12} />
                    {t("People")}
                  </button>
                  {canFix && (
                    <button className="btn" disabled={busy} onClick={() => void fixVariant(v.spelling, suggested, v.people)}>
                      {t("Fix as “{name}”", { name: suggested })}
                    </button>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </Dlg>
  );
}

// ---- 2. Dates workbench ----

export function DatesPane({ filterIds }: { filterIds: Set<string> | null }) {
  const d = data();
  const rev = dataRev();
  const [query, setQuery] = useState("");
  const [sev, setSev] = useState<"all" | "wrong" | "likely">("all");
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<ReviewItem | null>(null);

  const items = useMemo(() => {
    const DATE_RULES = new Set([
      "death-before-birth",
      "year-in-future",
      "mother-age-at-birth",
      "father-age-at-birth",
      "age-at-marriage",
      "married-after-death",
      "life-span-over-120",
      "born-before-mother",
      "born-before-father",
      "born-after-parent-death",
      "births-too-close",
    ]);
    return reviewItems()
      .filter((it) => DATE_RULES.has(it.ruleId) && !it.softOnly && (!filterIds || filterIds.has(it.p)))
      .filter((it) => sev === "all" || it.sev === sev);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `rev` counts every change of the data
  }, [rev, filterIds, sev]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((it) => {
      const p = d.PI[it.p];
      const hay = `${p ? nm(p) : it.p} ${t(it.kind)} ${t(it.key, it.values)}`.toLowerCase();
      return hay.includes(q);
    });
  }, [items, query, d]);

  const paged = useMemo(() => paginate(filtered, page, REVIEW_PAGE_SIZE), [filtered, page]);

  return (
    <div className="cns-pane">
      <div className="cns-bar">
        <input
          className="field cns-search"
          value={query}
          onChange={(e) => (setQuery(e.target.value), setPage(0))}
          placeholder={t("Filter date cases …")}
        />
        <span className="seg">
          <button className={sev === "all" ? "on" : ""} onClick={() => (setSev("all"), setPage(0))}>
            {t("All")} ({fmt(items.length)})
          </button>
          <button className={sev === "wrong" ? "on" : ""} onClick={() => (setSev("wrong"), setPage(0))}>
            {t("Surely wrong")}
          </button>
          <button className={sev === "likely" ? "on" : ""} onClick={() => (setSev("likely"), setPage(0))}>
            {t("Likely wrong")}
          </button>
        </span>
      </div>

      <div className="cns-scroll">
        <table className="cns-tbl">
          <thead>
            <tr>
              <th>{t("Person")}</th>
              <th>{t("Rule")}</th>
              <th>{t("Finding")}</th>
              <th>{t("Severity")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {paged.slice.map((it) => {
              const p = d.PI[it.p];
              const canFix = fixOptionsFor(it, d).length > 0;
              return (
                <tr key={it.findingKey} onClick={() => p && openPerson(p.id)}>
                  <td>
                    <div className="cns-cell-main">
                      <b>{p ? nm(p) : it.p}</b>
                    </div>
                    {p && <div className="cns-cell-sub">{life(p)}</div>}
                  </td>
                  <td>{t(it.kind)}</td>
                  <td>{t(it.key, it.values)}</td>
                  <td>
                    <span className={`cns-cert ${it.sev === "wrong" ? "c-wrong" : "c-unsure"}`}>{t(SEVERITY_WORD[it.sev])}</span>
                  </td>
                  <td className="num" onClick={(e) => e.stopPropagation()}>
                    {canFix && (
                      <button className="btn" onClick={() => setEditing(it)}>
                        {t("Correct …")}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
            {!paged.slice.length && (
              <tr>
                <td colSpan={5} className="rev-empty">
                  {t("nothing found")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="rev-lfoot">
        <span>
          {paged.from}–{paged.to} / {fmt(filtered.length)}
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
        <span className="mute">{t("Original data remain unchanged (D2)")}</span>
      </div>

      {editing && <FixDialog item={editing} d={d} onClose={() => setEditing(null)} />}
    </div>
  );
}

// ---- 3. Duplicates workbench (docs/konsolidierung.md §4.5, D31) ----

type DupFilter = "open" | "same" | "different" | "all";
type DupDecisionMap = Record<string, { decision: "same" | "different"; mode?: "note" | "worklist" | "merge" }>;

export function DuplicatesPane({ filterIds }: { filterIds: Set<string> | null }) {
  const s = useApp();
  const d = data();
  const rev = dataRev();
  const [decisions, setDecisions] = useState<DupDecisionMap>({});
  const [filter, setFilter] = useState<DupFilter>("open");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [comparingKey, setComparingKey] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void projectValues().then((v) => {
      if (live && v.duplicateDecisions && typeof v.duplicateDecisions === "object") setDecisions(v.duplicateDecisions);
    });
    return () => {
      live = false;
    };
  }, [s.project?.dir]);

  const candidates = useMemo(() => {
    const all = findDuplicates(d);
    return filterIds ? all.filter((c) => filterIds.has(c.a) || filterIds.has(c.b)) : all;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `rev` counts every change of the data
  }, [d, rev, filterIds]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return candidates.filter((c) => {
      const dec = decisions[c.key]?.decision;
      if (filter === "open" && dec) return false;
      if (filter === "same" && dec !== "same") return false;
      if (filter === "different" && dec !== "different") return false;
      if (!q) return true;
      const pa = d.PI[c.a];
      const pb = d.PI[c.b];
      return `${pa ? nm(pa) : c.a} ${pb ? nm(pb) : c.b}`.toLowerCase().includes(q);
    });
  }, [candidates, decisions, filter, query, d]);

  const paged = useMemo(() => paginate(filtered, page, REVIEW_PAGE_SIZE), [filtered, page]);

  const decide = async (key: string, decision: "same" | "different" | null) => {
    const next: DupDecisionMap = { ...decisions };
    if (decision) next[key] = { decision, ...(decision === "same" ? { mode: "note" } : {}) };
    else delete next[key];
    setDecisions(next);
    if (!s.demo) await setProjectValue("duplicateDecisions", next);
    toast(decision === "same" ? t("Marked as same person") : decision === "different" ? t("Marked as different people") : t("Decision taken back"));
  };

  const describe = (p: Person | undefined) => {
    if (!p) return "—";
    const bp = p.bp && d.PLACES[p.bp] ? d.PLACES[p.bp].name : null;
    return [life(p), bp].filter(Boolean).join(" · ");
  };

  return (
    <div className="cns-pane">
      <div className="cns-bar">
        <input
          className="field cns-search"
          value={query}
          onChange={(e) => (setQuery(e.target.value), setPage(0))}
          placeholder={t("Filter duplicate candidates …")}
        />
        <span className="seg">
          <button className={filter === "open" ? "on" : ""} onClick={() => (setFilter("open"), setPage(0))}>
            {t("Open")} ({fmt(candidates.filter((c) => !decisions[c.key]).length)})
          </button>
          <button className={filter === "same" ? "on" : ""} onClick={() => (setFilter("same"), setPage(0))}>
            {t("Same person")} ({fmt(candidates.filter((c) => decisions[c.key]?.decision === "same").length)})
          </button>
          <button className={filter === "different" ? "on" : ""} onClick={() => (setFilter("different"), setPage(0))}>
            {t("Different")}
          </button>
          <button className={filter === "all" ? "on" : ""} onClick={() => (setFilter("all"), setPage(0))}>
            {t("All")} ({fmt(candidates.length)})
          </button>
        </span>
      </div>

      <div className="cns-scroll">
        <table className="cns-tbl cns-log">
          <thead>
            <tr>
              <th>{t("Person A")}</th>
              <th>{t("Person B")}</th>
              <th className="num">{t("Match")}</th>
              <th>{t("Status")}</th>
            </tr>
          </thead>
          <tbody>
            {paged.slice.map((c) => {
              const pa = d.PI[c.a];
              const pb = d.PI[c.b];
              const dec = decisions[c.key]?.decision;
              return (
                <tr key={c.key} style={{ cursor: "pointer" }} onClick={() => setComparingKey(c.key)}>
                  <td>
                    <button
                      className="lnk"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (pa) openPerson(pa.id);
                      }}
                    >
                      <b>{pa ? nm(pa) : c.a}</b>
                    </button>
                    <div className="cns-cell-sub">{describe(pa)}</div>
                  </td>
                  <td>
                    <button
                      className="lnk"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (pb) openPerson(pb.id);
                      }}
                    >
                      <b>{pb ? nm(pb) : c.b}</b>
                    </button>
                    <div className="cns-cell-sub">{describe(pb)}</div>
                  </td>
                  <td className="num">
                    <div className="cns-cell-main">{c.score} %</div>
                    <div className="cns-cell-sub">{c.reasons.map((r) => t(r)).slice(0, 2).join(" · ")}</div>
                  </td>
                  <td>
                    <span className={`cns-st ${dec === "same" ? "ok" : !dec ? "open" : ""}`}>
                      {dec === "same" ? (
                        <>
                          <Check size={12} style={{ verticalAlign: "middle", marginRight: 3 }} />
                          {t("Same person")}
                        </>
                      ) : dec === "different" ? (
                        t("Different")
                      ) : (
                        t("Open")
                      )}
                    </span>
                  </td>
                </tr>
              );
            })}
            {!paged.slice.length && (
              <tr>
                <td colSpan={4} className="rev-empty">
                  {t("No probable duplicates found (necronym siblings are automatically excluded).")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="rev-lfoot">
        <span>
          {paged.from}–{paged.to} / {fmt(filtered.length)}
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
        <span className="mute">{t("Click a row to compare both people side by side")}</span>
      </div>

      {(() => {
        const pair = comparingKey ? candidates.find((c) => c.key === comparingKey) : null;
        if (!pair) return null;
        const dec = decisions[pair.key]?.decision;
        const pa = d.PI[pair.a];
        const pb = d.PI[pair.b];
        const diffs = pa && pb ? personDifferences(pa, pb, d.PLACES) : [];
        const formatDiff = (s: string) => {
          const i = s.indexOf(": ");
          return i > 0 ? `${t(s.slice(0, i))}: ${s.slice(i + 2)}` : t(s);
        };
        return (
          <CompareDialog
            kind="person"
            leftId={pair.a}
            rightId={pair.b}
            note={
              <div className="cmp-summary">
                <div className="cmp-sum-line ok">
                  <Check size={14} />
                  <span>
                    <b>{pair.score} %</b> · {pair.reasons.map((r) => t(r)).join(" · ")}
                  </span>
                </div>
                <div className={`cmp-sum-line ${diffs.length ? "diff" : "mute"}`}>
                  <TriangleAlert size={14} />
                  <span>
                    {diffs.length ? diffs.map(formatDiff).join(" · ") : t("No contradicting fields found")}
                  </span>
                </div>
              </div>
            }
            onClose={() => setComparingKey(null)}
            foot={
              dec ? (
                <button className="btn" onClick={() => (void decide(pair.key, null), setComparingKey(null))}>
                  <RotateCcw size={13} />
                  {t("Reopen")}
                </button>
              ) : (
                <>
                  <button className="btn pri" onClick={() => (void decide(pair.key, "same"), setComparingKey(null))}>
                    <Copy size={13} />
                    {t("Same person")}
                  </button>
                  <button className="btn on" onClick={() => (void decide(pair.key, "different"), setComparingKey(null))}>
                    <Unlink size={13} />
                    {t("Different")}
                  </button>
                </>
              )
            }
          />
        );
      })()}
    </div>
  );
}
