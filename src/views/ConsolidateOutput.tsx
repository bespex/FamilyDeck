// Focused Output panes for "Consolidate › Output" (T105, D56): each output path is its own
// top-level item in the left workbench sidebar (Worklist, GEDCOM copy, Research protocol) so there
// is zero extra tab/card nesting and each path gets the full stage for options + live preview.

import { Check, Combine, Copy, Download, FolderOpen, Minus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  exportPlan,
  exportWrite,
  pickSaveGedcom,
  projectValues,
  reveal,
  setProjectValue,
  type ExportOptions,
  type ExportPlan,
  type Fix,
  type ProjectRule,
  type ReviewState,
} from "../backend";
import { fmt } from "../components/Frame";
import { data } from "../data";
import { lang, t, tError } from "../i18n";
import { toast, update, useApp } from "../store";
import {
  buildWorklist,
  protocolToJson,
  protocolToMarkdown,
  worklistToCsv,
  worklistToHtml,
  worklistToMarkdown,
} from "../worklist";

function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

async function copyText(content: string) {
  try {
    await navigator.clipboard.writeText(content);
    toast(t("Copied to clipboard"));
  } catch {
    toast(t("Could not copy to clipboard"));
  }
}

// ---- 1. Local Worklist (existing trees in Ancestry, RootsMagic, etc.) ----

export function WorklistOutputPane({ fixes }: { fixes: Fix[] }) {
  const s = useApp();
  const d = data();
  const [format, setFormat] = useState<"md" | "csv" | "html">("md");
  const [groupBy, setGroupBy] = useState<"place" | "person">("place");
  const [scope, setScope] = useState<"open" | "all" | "proven">("open");
  const [viewMode, setViewMode] = useState<"preview" | "check">("preview");
  const [includeMeta, setIncludeMeta] = useState(true);
  const [adopted, setAdopted] = useState<Set<string>>(() => new Set());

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

  const allRows = useMemo(() => buildWorklist(fixes, d, adopted, groupBy), [fixes, d, adopted, groupBy]);
  const rows = useMemo(() => {
    if (scope === "open") return allRows.filter((r) => !r.adopted);
    if (scope === "proven") return allRows.filter((r) => r.certainty === "proven");
    return allRows;
  }, [allRows, scope]);
  const doneCount = allRows.filter((r) => r.adopted).length;

  const projectName = s.project?.name ?? "FamilyDeck";
  const stem = projectName.replace(/[^a-zA-Z0-9_-]+/g, "_");
  const previewText = useMemo(() => {
    if (format === "csv") return worklistToCsv(rows);
    if (format === "html") return worklistToHtml(rows, projectName);
    return worklistToMarkdown(rows, projectName, includeMeta);
  }, [format, rows, projectName, includeMeta]);

  const save = () => {
    if (format === "csv") downloadText(`${stem}-worklist.csv`, previewText, "text/csv;charset=utf-8");
    else if (format === "html") downloadText(`${stem}-worklist.html`, previewText, "text/html;charset=utf-8");
    else downloadText(`${stem}-worklist.md`, previewText, "text/markdown;charset=utf-8");
  };

  return (
    <div className="cns-out">
      <div className="cns-out-wide">
        <div className="out-head">
          <div>
            <h2>{t("Work list")}</h2>
            <p className="rev-lead">
              {t("For existing trees in Ancestry, RootsMagic, MyHeritage or Gramps: check off each correction manually without risking duplicates from GEDCOM re-imports. Stays completely on your computer.")}
            </p>
          </div>
          <div className="cns-acts">
            <button className="btn pri" disabled={!rows.length} onClick={save}>
              <Download size={14} />
              {t("Save work list")}
            </button>
            <button className="btn" disabled={!rows.length} onClick={() => void copyText(previewText)}>
              <Copy size={14} />
              {t("Copy")}
            </button>
          </div>
        </div>

        <div className="out-optbar">
          <span className="out-opt">
            <span className="unc">{t("Format")}</span>
            <span className="seg">
              <button className={format === "md" ? "on" : ""} onClick={() => setFormat("md")}>
                Markdown (.md)
              </button>
              <button className={format === "csv" ? "on" : ""} onClick={() => setFormat("csv")}>
                CSV (.csv)
              </button>
              <button className={format === "html" ? "on" : ""} onClick={() => setFormat("html")}>
                {t("Print (.html)")}
              </button>
            </span>
          </span>
          <span className="out-opt">
            <span className="unc">{t("Order")}</span>
            <span className="seg">
              <button className={groupBy === "place" ? "on" : ""} onClick={() => setGroupBy("place")}>
                {t("Places first")}
              </button>
              <button className={groupBy === "person" ? "on" : ""} onClick={() => setGroupBy("person")}>
                {t("People first")}
              </button>
            </span>
          </span>
          <span className="out-opt">
            <span className="unc">{t("Scope")}</span>
            <select className="field" value={scope} onChange={(e) => setScope(e.target.value as typeof scope)}>
              <option value="open">
                {t("Not yet adopted ({n})", { n: fmt(allRows.length - doneCount) })}
              </option>
              <option value="all">
                {t("All active ({n})", { n: fmt(allRows.length) })}
              </option>
              <option value="proven">
                {t("Proven only ({n})", { n: fmt(allRows.filter((r) => r.certainty === "proven").length) })}
              </option>
            </select>
          </span>
          {format === "md" && (
            <label className="cns-chk">
              <input type="checkbox" checked={includeMeta} onChange={(e) => setIncludeMeta(e.target.checked)} />
              <span>{t("Include reason & reference")}</span>
            </label>
          )}
        </div>

        <div className="out-phead">
          <span>
            <b>{t(viewMode === "preview" ? "File preview" : "Check off as adopted")}</b>
            <span className="unc">
              {" "}
              · {t("{n} entries", { n: fmt(rows.length) })}
              {allRows.length > 0 ? ` · ${t("{d} of {n} adopted", { d: fmt(doneCount), n: fmt(allRows.length) })}` : ""}
            </span>
          </span>
          <span className="seg">
            <button className={viewMode === "preview" ? "on" : ""} onClick={() => setViewMode("preview")}>
              {t("File preview")}
            </button>
            <button className={viewMode === "check" ? "on" : ""} onClick={() => setViewMode("check")}>
              {t("Check off")}
            </button>
          </span>
        </div>

        {!rows.length ? (
          <div className="rev-empty">{t("No active corrections yet. Corrections saved in Review or Consolidate appear here.")}</div>
        ) : viewMode === "preview" ? (
          <pre className="out-code">{previewText}</pre>
        ) : (
          <div className="cns-bprev" style={{ maxHeight: "none" }}>
            {rows.slice(0, 200).map((r) => (
              <label key={r.id} className="cns-bprev-row" style={{ cursor: "pointer" }}>
                <span className="cns-chk">
                  <input type="checkbox" checked={r.adopted} onChange={() => void toggleAdopted(r.id)} />
                  <span style={{ textDecoration: r.adopted ? "line-through" : undefined, opacity: r.adopted ? 0.6 : 1 }}>
                    <b>{r.target}</b> · {r.from ? <span className="unc">{r.from} → </span> : null}
                    <b>{r.to}</b>
                    <span className="unc"> · {r.xref}</span>
                  </span>
                </span>
                <span className="unc">{r.field}</span>
              </label>
            ))}
            {rows.length > 200 && <div className="unc">{t("and {n} more", { n: fmt(rows.length - 200) })}</div>}
          </div>
        )}
      </div>
    </div>
  );
}

// ---- 2. Consolidated GEDCOM Copy (new tree) ----

export function GedcomOutputPane() {
  const s = useApp();
  const [legacyForm, setLegacyForm] = useState<ExportOptions["legacyForm"]>("note");
  const [includeFixes, setIncludeFixes] = useState(true);
  const [plan, setPlan] = useState<ExportPlan | null | undefined>(undefined);
  const [written, setWritten] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [openMend, setOpenMend] = useState(false);
  const [openFixes, setOpenFixes] = useState(false);
  const [openOmitted, setOpenOmitted] = useState(false);

  useEffect(() => {
    let live = true;
    exportPlan({ legacyForm, includeFixes, lang })
      .then((p) => live && setPlan(p))
      .catch((e) => {
        if (live) setPlan(null);
        toast(tError(String(e)));
      });
    return () => {
      live = false;
    };
  }, [s.project?.dir, s.rev, legacyForm, includeFixes]);

  const p = s.project;
  const write = async () => {
    if (!p) return;
    const stem = p.gedcom.replace(/\.[^.]+$/, "");
    const dest = await pickSaveGedcom(t("Save the corrected copy"), `${p.dir}/${stem} (${t("corrected")}).ged`);
    if (!dest) return;
    setBusy(true);
    try {
      await exportWrite(dest, { legacyForm, includeFixes, lang });
      setWritten(dest);
      toast(t("Copy written: {path}", { path: dest }));
    } catch (e) {
      toast(tError(String(e)));
    } finally {
      setBusy(false);
    }
  };

  const hasChanges = Boolean(plan && (plan.lines || plan.fixLines || plan.charsetFrom));
  const unchanged = plan ? Math.max(0, plan.totalLines - plan.lines - plan.fixLines - (plan.charsetFrom ? 1 : 0)) : 0;

  return (
    <div className="cns-out">
      <div className="cns-out-wide">
        <div className="out-head">
          <div>
            <h2>{t("GEDCOM copy")}</h2>
            <p className="rev-lead">
              {t("Writes a complete new .ged file beside the original, built line by line so unknown tags stay untouched (D6). Best suited for starting a new tree; Ancestry and RootsMagic do not offer safe field-by-field updates via GEDCOM-XREF.")}
            </p>
          </div>
          <div className="cns-acts">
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
        </div>

        <div className="out-optbar">
          <span className="out-opt">
            <span className="unc">{t("Original form:")}</span>
            <select className="field" value={legacyForm} onChange={(e) => setLegacyForm(e.target.value as ExportOptions["legacyForm"])}>
              <option value="note">{t("As a note at the event (default)")}</option>
              <option value="none">{t("Omit original form")}</option>
            </select>
          </span>
          <label className="cns-chk">
            <input type="checkbox" checked={includeFixes} onChange={(e) => setIncludeFixes(e.target.checked)} />
            <span>{t("Include active user corrections")}</span>
          </label>
        </div>

        {plan === undefined && <div className="unc">{t("Working out what the copy changes …")}</div>}
        {plan === null && <div className="unc">{s.demo ? t("The demo project has no file of its own.") : t("Not available.")}</div>}
        {plan && !hasChanges && <div className="unc">{t("Nothing to correct yet: the copy would equal the original.")}</div>}

        {plan && (
          <div className="out-balance">
            <div className="sec">
              <h4 className="cap">{t("Included in the copy")}</h4>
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
              <div className={`cons-item ${plan.lines ? "" : "off"}`}>
                {plan.lines ? <Check size={14} /> : <Minus size={14} />}
                <div>
                  {plan.lines
                    ? t("Lost letters found again in place names: {texts} place names in {lines} lines.", { texts: fmt(plan.changes.length), lines: fmt(plan.lines) })
                    : t("No place name with lost letters that could be found again.")}
                  {plan.lines > 0 && (
                    <>
                      {" "}
                      <span className="lnk" onClick={() => setOpenMend(!openMend)}>
                        {openMend ? t("Hide the list") : t("Show the list")}
                      </span>
                      {openMend && (
                        <div className="cons-list">
                          {plan.changes.slice(0, 500).map((c) => (
                            <div key={c.from} className="kvp">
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
              {plan.charsetFrom && (
                <div className="cons-item">
                  <Check size={14} />
                  <div>{t("Character set in the header: {from} becomes UTF-8, as the copy is written.", { from: plan.charsetFrom })}</div>
                </div>
              )}
            </div>

            {plan.omitted.length > 0 && (
              <div className="sec">
                <h4 className="cap">{t("Omitted from the GEDCOM copy")}</h4>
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
                <div style={{ marginTop: 8 }}>
                  <button className="btn" onClick={() => update({ consolidateTab: "out-worklist" })}>
                    {t("Open in work list")}
                  </button>
                </div>
              </div>
            )}

            <div className="sec">
              <h4 className="cap">{t("Unchanged")}</h4>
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
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ---- 3. Research & Consolidation Protocol (Markdown / JSON) ----

export function ProtocolOutputPane({ fixes, states, rules }: { fixes: Fix[]; states: ReviewState[]; rules: ProjectRule[] }) {
  const s = useApp();
  const d = data();
  const [format, setFormat] = useState<"md" | "json">("md");
  const [includeStates, setIncludeStates] = useState(true);
  const [includeRules, setIncludeRules] = useState(true);
  const [includeReverted, setIncludeReverted] = useState(false);

  const projectName = s.project?.name ?? "FamilyDeck";
  const stem = projectName.replace(/[^a-zA-Z0-9_-]+/g, "_");
  const text = useMemo(() => {
    const input = { projectName, fixes, states, rules, d, includeStates, includeRules, includeReverted };
    return format === "json" ? protocolToJson(input) : protocolToMarkdown(input);
  }, [projectName, fixes, states, rules, d, includeStates, includeRules, includeReverted, format]);

  const save = () => {
    if (format === "json") downloadText(`${stem}-protocol.json`, text, "application/json;charset=utf-8");
    else downloadText(`${stem}-protocol.md`, text, "text/markdown;charset=utf-8");
  };

  return (
    <div className="cns-out">
      <div className="cns-out-wide">
        <div className="out-head">
          <div>
            <h2>{t("Consolidation protocol")}</h2>
            <p className="rev-lead">
              {t("Auditable documentation of all corrections, review decisions and project rules with reasons and certainty — for manual maintenance, archiving or sharing with fellow researchers.")}
            </p>
          </div>
          <div className="cns-acts">
            <button className="btn pri" onClick={save}>
              <Download size={14} />
              {t("Save protocol")}
            </button>
            <button className="btn" onClick={() => void copyText(text)}>
              <Copy size={14} />
              {t("Copy")}
            </button>
          </div>
        </div>

        <div className="out-optbar">
          <span className="out-opt">
            <span className="unc">{t("Format")}</span>
            <span className="seg">
              <button className={format === "md" ? "on" : ""} onClick={() => setFormat("md")}>
                Markdown (.md)
              </button>
              <button className={format === "json" ? "on" : ""} onClick={() => setFormat("json")}>
                JSON (.json)
              </button>
            </span>
          </span>
          <label className="cns-chk">
            <input type="checkbox" checked={includeStates} onChange={(e) => setIncludeStates(e.target.checked)} />
            <span>{t("Review decisions")}</span>
          </label>
          <label className="cns-chk">
            <input type="checkbox" checked={includeRules} onChange={(e) => setIncludeRules(e.target.checked)} />
            <span>{t("Rules")}</span>
          </label>
          <label className="cns-chk">
            <input type="checkbox" checked={includeReverted} onChange={(e) => setIncludeReverted(e.target.checked)} />
            <span>{t("Include taken-back entries")}</span>
          </label>
        </div>

        <pre className="out-code">{text}</pre>
      </div>
    </div>
  );
}
