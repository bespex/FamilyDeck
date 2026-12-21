// Focused Output panes for "Consolidate › Output" (T105, D56): each output path is its own
// item in the left workbench sidebar (Worklist, GEDCOM copy, Protocol) with a clean 2-column
// layout: settings & action on the left, live preview / structured balance on the right.

import { CheckSquare, Combine, Copy, Download, FolderOpen } from "lucide-react";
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
import { Dlg } from "../components/Overlays";
import { data } from "../data";
import { t, tError } from "../i18n";
import { toast, update, useApp } from "../store";
import {
  buildWorklist,
  humanField,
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

// ---- 1. Local Worklist (manual maintenance in Ancestry, RootsMagic, etc.) ----

export function WorklistOutputPane({ fixes }: { fixes: Fix[] }) {
  const s = useApp();
  const d = data();
  const [format, setFormat] = useState<"md" | "csv" | "html">("md");
  const [groupBy, setGroupBy] = useState<"place" | "person">("place");
  const [scope, setScope] = useState<"open" | "all" | "proven">("open");
  const [includeMeta, setIncludeMeta] = useState(true);
  const [adopted, setAdopted] = useState<Set<string>>(() => new Set());
  const [checkOpen, setCheckOpen] = useState(false);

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
    if (scope === "proven") return allRows.filter((r) => r.certainty === "belegt");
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
    <div className="out-split">
      <div className="out-side">
        <div>
          <h2>{t("Work list")}</h2>
          <p className="rev-lead">
            {t("Exports a document that helps you enter your corrections manually into your genealogy program (such as Ancestry or RootsMagic).")}
          </p>
        </div>

        <div className="out-field">
          <label>{t("Format")}</label>
          <span className="seg">
            <button className={format === "md" ? "on" : ""} onClick={() => setFormat("md")}>
              Markdown
            </button>
            <button className={format === "csv" ? "on" : ""} onClick={() => setFormat("csv")}>
              CSV
            </button>
            <button className={format === "html" ? "on" : ""} onClick={() => setFormat("html")}>
              {t("Print")}
            </button>
          </span>
        </div>

        <div className="out-field">
          <label>{t("Order")}</label>
          <span className="seg">
            <button className={groupBy === "place" ? "on" : ""} onClick={() => setGroupBy("place")}>
              {t("Places first")}
            </button>
            <button className={groupBy === "person" ? "on" : ""} onClick={() => setGroupBy("person")}>
              {t("People first")}
            </button>
          </span>
        </div>

        <div className="out-field">
          <label>{t("Scope")}</label>
          <select className="field" value={scope} onChange={(e) => setScope(e.target.value as typeof scope)}>
            <option value="open">{t("Not yet adopted ({n})", { n: fmt(allRows.length - doneCount) })}</option>
            <option value="all">{t("All active ({n})", { n: fmt(allRows.length) })}</option>
            <option value="proven">{t("Proven only ({n})", { n: fmt(allRows.filter((r) => r.certainty === "belegt").length) })}</option>
          </select>
        </div>

        {format === "md" && (
          <label className="cns-chk">
            <input type="checkbox" checked={includeMeta} onChange={(e) => setIncludeMeta(e.target.checked)} />
            <span>{t("Include reason")}</span>
          </label>
        )}

        <div className="out-acts">
          <button className="btn pri" disabled={!rows.length} onClick={save}>
            <Download size={14} />
            {t("Save work list")}
          </button>
          <button className="btn" disabled={!rows.length} onClick={() => void copyText(previewText)}>
            <Copy size={14} />
            {t("Copy")}
          </button>
        </div>

        {allRows.length > 0 && (
          <div className="out-sep">
            <div className="unc" style={{ fontSize: 12 }}>
              {t("{d} of {n} adopted", { d: fmt(doneCount), n: fmt(allRows.length) })}
            </div>
            <button className="btn" onClick={() => setCheckOpen(true)}>
              <CheckSquare size={14} />
              {t("Check off adopted items …")}
            </button>
          </div>
        )}
      </div>

      <div className="out-preview">
        <div className="out-phead">
          <b>{t("File preview")}</b>
          <span className="unc">{t("{n} entries", { n: fmt(rows.length) })}</span>
        </div>
        {!rows.length ? (
          <div className="rev-empty">{t("No active corrections yet. Corrections saved in Review or Consolidate appear here.")}</div>
        ) : (
          <pre className="out-code">{previewText}</pre>
        )}
      </div>

      {checkOpen && (
        <Dlg
          title={t("Check off adopted items")}
          wide
          onClose={() => setCheckOpen(false)}
          foot={
            <>
              <span className="info">{t("{d} of {n} adopted", { d: fmt(doneCount), n: fmt(allRows.length) })}</span>
              <button className="btn pri" onClick={() => setCheckOpen(false)}>
                {t("Close")}
              </button>
            </>
          }
        >
          <div className="cns-bprev" style={{ maxHeight: "60vh" }}>
            {allRows.map((r) => (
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
          </div>
        </Dlg>
      )}
    </div>
  );
}

// ---- 2. Consolidated GEDCOM Copy (new tree) ----

const OMIT_REASON: Record<string, string> = {
  "not representable as a single GEDCOM field (e.g. map coordinates or grouping)": "Keine einzelne GEDCOM-Zeile (z. B. Kartenlage oder Gruppierung)",
  "anchor not found in GEDCOM lines": "Stelle in der GEDCOM-Datei nicht gefunden",
  "no matching place text in file": "Kein passender Ortstext in der Datei",
};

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
    exportPlan({ legacyForm, includeFixes })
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
      await exportWrite(dest, { legacyForm, includeFixes });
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
    <div className="out-split">
      <div className="out-side">
        <div>
          <h2>{t("GEDCOM copy")}</h2>
          <p className="rev-lead">
            {t("Creates a complete new GEDCOM file beside the original with your corrections applied. All other data stay unchanged. Suited for starting a new tree; existing trees in Ancestry or RootsMagic cannot be updated automatically this way.")}
          </p>
        </div>

        <div className="out-field">
          <label>{t("Original form:")}</label>
          <select className="field" value={legacyForm} onChange={(e) => setLegacyForm(e.target.value as ExportOptions["legacyForm"])}>
            <option value="note">{t("As a note at the event (default)")}</option>
            <option value="none">{t("Omit original form")}</option>
          </select>
        </div>

        <label className="cns-chk">
          <input type="checkbox" checked={includeFixes} onChange={(e) => setIncludeFixes(e.target.checked)} />
          <span>{t("Include active user corrections")}</span>
        </label>

        <div className="out-acts">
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
        {plan && !hasChanges && <div className="unc" style={{ fontSize: 12.5 }}>{t("Nothing to correct yet: the copy would equal the original.")}</div>}
      </div>

      <div className="out-preview">
        <div className="out-phead">
          <b>{t("Summary of the copy")}</b>
          {plan && <span className="unc mono">UTF-8{plan.charsetFrom ? ` ← ${plan.charsetFrom}` : ""}</span>}
        </div>

        {plan === undefined && <div className="unc">{t("Working out what the copy changes …")}</div>}
        {plan === null && <div className="unc">{s.demo ? t("The demo project has no file of its own.") : t("Not available.")}</div>}

        {plan && (
          <div className="out-balance">
            <div className="sec">
              <h4 className="cap">{t("Included in the copy")}</h4>
              <div className="kv">
                <span>{t("Active corrections")}</span>
                <span>
                  <b>{fmt(plan.fixLines)}</b> {t("lines")}
                  {plan.notesAdded > 0 ? ` · ${fmt(plan.notesAdded)} ${t("notes")}` : ""}
                  {plan.fixChanges.length > 0 && (
                    <>
                      {" "}
                      <button className="lnk" onClick={() => setOpenFixes(!openFixes)}>
                        {openFixes ? t("Hide the list") : t("Show the list")}
                      </button>
                    </>
                  )}
                </span>
                <span>{t("Mended place letters")}</span>
                <span>
                  <b>{fmt(plan.lines)}</b> {t("lines")}
                  {plan.changes.length > 0 && (
                    <>
                      {" "}
                      <button className="lnk" onClick={() => setOpenMend(!openMend)}>
                        {openMend ? t("Hide the list") : t("Show the list")}
                      </button>
                    </>
                  )}
                </span>
                <span>{t("Unchanged")}</span>
                <span>
                  <b>{fmt(unchanged)}</b> {t("lines")}
                </span>
                {(plan.placesLeft > 0 || plan.otherLeft > 0) && (
                  <>
                    <span>{t("Still damaged")}</span>
                    <span>{t("{places} places · {other} other", { places: fmt(plan.placesLeft), other: fmt(plan.otherLeft) })}</span>
                  </>
                )}
              </div>

              {openFixes && plan.fixChanges.length > 0 && (
                <div className="cons-list" style={{ marginTop: 10 }}>
                  {plan.fixChanges.slice(0, 200).map((c) => (
                    <div key={`${c.from}->${c.to}`} className="kvp">
                      <span>
                        <span className="unc">{c.from}</span> → <b>{c.to}</b>
                      </span>
                      <span className="n">{fmt(c.lines)}</span>
                    </div>
                  ))}
                </div>
              )}

              {openMend && plan.changes.length > 0 && (
                <div className="cons-list" style={{ marginTop: 10 }}>
                  {plan.changes.slice(0, 500).map((c) => (
                    <div key={c.from} className="kvp">
                      <span>
                        <span className="unc">{c.from}</span> → <b>{c.to}</b>
                      </span>
                      <span className="n">{fmt(c.lines)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {plan.omitted.length > 0 && (
              <div className="sec">
                <h4 className="cap">{t("Omitted from the GEDCOM copy")}</h4>
                <p className="sec-note">
                  {t("{n} decisions cannot be written into a single GEDCOM line (for example map coordinates). They stay in the project and in your work list.", { n: fmt(plan.omitted.length) })}{" "}
                  <button className="lnk" onClick={() => setOpenOmitted(!openOmitted)}>
                    {openOmitted ? t("Hide the list") : t("Show the list")}
                  </button>
                </p>
                {openOmitted && (
                  <div className="cons-list" style={{ marginBottom: 10 }}>
                    {plan.omitted.slice(0, 100).map((o) => (
                      <div key={o.id} className="kvp">
                        <span>
                          <b>{humanField(o.field)}</b>: {o.value}
                        </span>
                        <span className="unc">{OMIT_REASON[o.reason] ?? o.reason}</span>
                      </div>
                    ))}
                  </div>
                )}
                <button className="btn" onClick={() => update({ consolidateTab: "out-worklist" })}>
                  {t("Open in work list")}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ---- 3. Consolidation Protocol (complete audit log / archive) ----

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
    <div className="out-split">
      <div className="out-side">
        <div>
          <h2>{t("Consolidation protocol")}</h2>
          <p className="rev-lead">
            {t("Complete documentation of your entire data-cleaning work — including already adopted fixes, cleared review findings and project rules — for archiving or sharing with fellow researchers.")}
          </p>
        </div>

        <div className="out-field">
          <label>{t("Format")}</label>
          <span className="seg">
            <button className={format === "md" ? "on" : ""} onClick={() => setFormat("md")}>
              Markdown (.md)
            </button>
            <button className={format === "json" ? "on" : ""} onClick={() => setFormat("json")}>
              JSON (.json)
            </button>
          </span>
        </div>

        <div className="out-field">
          <label>{t("Include")}</label>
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

        <div className="out-acts">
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

      <div className="out-preview">
        <div className="out-phead">
          <b>{t("File preview")}</b>
          <span className="unc mono">{format === "json" ? `${stem}-protocol.json` : `${stem}-protocol.md`}</span>
        </div>
        <pre className="out-code">{text}</pre>
      </div>
    </div>
  );
}
