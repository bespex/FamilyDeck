// Project rules, PlaceRuleDialog and shared Protocol pane for Consolidate (split out of Consolidate.tsx).

import { Plus, Trash2, Undo2 } from "lucide-react";
import { useMemo, useState } from "react";
import { addProjectRule, removeProjectRule, reopenFinding, revertUserBatch, revertUserFix, savePlaceRule, setProjectRuleActive } from "../../actions";
import type { Fix, ProjectRule, ReviewState } from "../../backend";
import { fmt } from "../../components/Frame";
import { Dlg } from "../../components/Dlg";
import { data, type Place } from "../../data";
import { t } from "../../i18n";
import { type PlaceBelonging, type PlaceLanguage, type PlaceLevelKey, type PlacePrefixMode, type PlaceRule } from "../../placeRule";
import { nm, openPerson, openPlace } from "../../select";
import { DECEASED_RULE } from "../../share/living";
import { update } from "../../store";
import { BatchPreviewDialog, type BatchCandidate } from "./BatchPreviewDialog";

export interface PlaceRow {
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


export function RulesPane({ rules, rows }: { rules: ProjectRule[]; rows: PlaceRow[] }) {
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

  // eslint-disable-next-line react-hooks/exhaustive-deps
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

  // eslint-disable-next-line react-hooks/exhaustive-deps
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
export function PlaceRuleDialog({ rule, onClose }: { rule: PlaceRule; onClose: () => void }) {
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

export function LogPane({ fixes, states }: { fixes: Fix[]; states: ReviewState[] }) {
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
  // eslint-disable-next-line react-hooks/exhaustive-deps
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
                    <td>{st.ruleId === DECEASED_RULE ? t("Deceased") : st.ruleId}</td>
                    <td>
                      <div className="cns-cell-main">{t(st.ruleId === DECEASED_RULE ? "Noted as deceased" : st.state === "cleared" ? "Marked as cleared" : "Deferred for later")}</div>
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

