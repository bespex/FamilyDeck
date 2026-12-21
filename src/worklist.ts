// Local worklist & research protocol generators for "Consolidate › Output" (T105, D56,
// docs/pruefen-konsolidieren.md §11 & §16). Pure & 100% local: no personal data leave the computer.

import type { Fix, ProjectRule, ReviewState } from "./backend";
import type { Data } from "./data";
import { nm } from "./select";

export interface WorklistRow {
  id: string;
  group: "place" | "person";
  target: string;
  xref: string;
  field: string;
  from: string;
  to: string;
  certainty: string;
  reason: string;
  adopted: boolean;
}

function resolveTarget(f: Fix, d: Pick<Data, "PI" | "FI" | "PLACES">): { group: "place" | "person"; target: string; xref: string } {
  const isPlace = f.targetKind === "place" || f.targetKind === "place_text";
  if (isPlace) {
    return { group: "place", target: d.PLACES[f.entity]?.name ?? f.entity, xref: "PLAC" };
  }
  if (d.PI[f.entity]) {
    const p = d.PI[f.entity];
    return { group: "person", target: nm(p), xref: p.xref };
  }
  if (d.FI[f.entity]) {
    const fam = d.FI[f.entity];
    const names = [fam.h, fam.w].map((id) => (id && d.PI[id] ? nm(d.PI[id]) : null)).filter(Boolean);
    return { group: "person", target: names.join(" & ") || f.entity, xref: fam.id };
  }
  return { group: "person", target: f.entity, xref: f.entity };
}

const FIELD_LABELS: Record<string, string> = {
  corrected: "Ortsname",
  location: "Kartenlage",
  same_as: "Ortszuordnung",
  "birth:0.date": "Geburtsdatum",
  "death:0.date": "Sterbedatum",
  "marriage:0.date": "Heiratsdatum",
  date: "Datum",
  sex: "Geschlecht",
  surname: "Nachname",
  given: "Vorname",
};

const CERT_LABELS: Record<string, string> = {
  proven: "belegt",
  likely: "wahrscheinlich",
  guess: "Vermutung",
};

const REASON_LABELS: Record<string, string> = {
  typo: "Tippfehler",
  wrong_place: "falscher Ort gleichen Namens",
  swapped_roles: "vertauschte Rollen",
  source_evidence: "durch Quelle belegt",
  place_choice: "Ortswahl",
  standard_form: "Ortsregel / Standardform",
  rule: "Projektregel",
  manual: "manuell berichtigt",
};

/** Human-readable label for a fix field, certainty or reason code (never raw internal keys). */
export function humanField(field: string): string {
  return FIELD_LABELS[field] ?? field;
}
export function humanCertainty(c: string): string {
  return CERT_LABELS[c] ?? c;
}
export function humanReason(reasonText: string, reasonKind: string): string {
  const txt = reasonText.trim();
  if (txt) return txt;
  return REASON_LABELS[reasonKind] ?? reasonKind;
}

/** Builds worklist rows from active/resolved `usr_fix` decisions, ordered by `groupBy`. */
export function buildWorklist(
  fixes: Fix[],
  d: Pick<Data, "PI" | "FI" | "PLACES">,
  adoptedIds: Set<string>,
  groupBy: "place" | "person" = "place",
): WorklistRow[] {
  const rows: WorklistRow[] = [];
  for (const f of fixes) {
    if (f.status !== "active" && f.status !== "resolved") continue;
    const { group, target, xref } = resolveTarget(f, d);
    const rawField = f.targetKey ? `${f.targetKey}.${f.field}` : f.field;
    rows.push({
      id: f.id,
      group,
      target,
      xref,
      field: humanField(rawField),
      from: f.originalValue,
      to: f.newValue,
      certainty: humanCertainty(f.certainty),
      reason: humanReason(f.reasonText, f.reasonKind),
      adopted: f.status === "resolved" || adoptedIds.has(f.id),
    });
  }
  return rows.sort((a, b) => {
    const ga = a.group === groupBy ? 0 : 1;
    const gb = b.group === groupBy ? 0 : 1;
    return ga - gb || Number(a.adopted) - Number(b.adopted) || a.target.localeCompare(b.target);
  });
}

function csvCell(v: string): string {
  if (/[",\r\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}

/** Renders the local worklist as RFC-4180 CSV (UTF-8 with BOM for Excel compatibility). */
export function worklistToCsv(rows: WorklistRow[]): string {
  const head = ["Status", "Kind", "Target", "Reference", "Field", "In file", "Corrected", "Certainty", "Reason"];
  const lines = [head.map(csvCell).join(",")];
  for (const r of rows) {
    lines.push(
      [r.adopted ? "done" : "open", r.group, r.target, r.xref, r.field, r.from, r.to, r.certainty, r.reason].map(csvCell).join(","),
    );
  }
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}

/** Renders the local worklist as a checkable Markdown task list, grouped by Places and People. */
export function worklistToMarkdown(rows: WorklistRow[], projectName: string, includeMeta = true): string {
  const out = [`# ${projectName} – Arbeitsliste / Worklist`, ""];
  const places = rows.filter((r) => r.group === "place");
  const people = rows.filter((r) => r.group === "person");
  const firstIsPlace = rows[0]?.group !== "person";
  const sections: [string, WorklistRow[]][] = firstIsPlace
    ? [["## Orte / Places", places], ["## Personen & Ereignisse / People", people]]
    : [["## Personen & Ereignisse / People", people], ["## Orte / Places", places]];

  for (const [heading, list] of sections) {
    if (!list.length) continue;
    out.push(heading, "");
    for (const r of list) {
      const box = r.adopted ? "[x]" : "[ ]";
      const diff = r.from ? `\`${r.from}\` → **${r.to}**` : `**${r.to}**`;
      const ref = r.xref && r.xref !== "PLAC" ? ` (${r.xref})` : "";
      out.push(`- ${box} **${r.target}**${ref} — ${r.field}: ${diff}`);
      if (includeMeta && (r.reason || r.certainty)) {
        out.push(`  - _Begründung: ${[r.reason, r.certainty].filter(Boolean).join(", ")}_`);
      }
    }
    out.push("");
  }
  return out.join("\n");
}

function escHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Renders a clean, self-contained printable offline HTML checklist. */
export function worklistToHtml(rows: WorklistRow[], projectName: string): string {
  const body = rows
    .map(
      (r) => `<tr>
        <td>${r.adopted ? "☑" : "☐"}</td>
        <td><b>${escHtml(r.target)}</b><br><small>${escHtml(r.xref)} · ${escHtml(r.field)}</small></td>
        <td>${escHtml(r.from)}</td>
        <td><b>${escHtml(r.to)}</b></td>
        <td>${escHtml(r.certainty)}<br><small>${escHtml(r.reason)}</small></td>
      </tr>`,
    )
    .join("\n");
  return `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>${escHtml(projectName)} – Arbeitsliste</title>
<style>body{font:13px/1.45 system-ui,sans-serif;margin:28px;color:#222}h1{font-size:18px;margin:0 0 12px}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:7px 9px;border-bottom:1px solid #ddd;vertical-align:top}th{font-size:11px;text-transform:uppercase;color:#666}small{color:#666}@media print{body{margin:12mm}}</style>
</head><body><h1>${escHtml(projectName)} – Arbeitsliste (${rows.length})</h1>
<table><thead><tr><th></th><th>Ziel</th><th>In der Datei</th><th>Berichtigt</th><th>Begründung</th></tr></thead><tbody>${body}</tbody></table></body></html>`;
}

export interface ProtocolInput {
  projectName: string;
  fixes: Fix[];
  states: ReviewState[];
  rules: ProjectRule[];
  d: Pick<Data, "PI" | "FI" | "PLACES">;
  includeReverted?: boolean;
  includeStates?: boolean;
  includeRules?: boolean;
}

/** Renders a full, auditable research & consolidation protocol in Markdown (D56). */
export function protocolToMarkdown(input: ProtocolInput): string {
  const { projectName, fixes, states, rules, d, includeReverted = false, includeStates = true, includeRules = true } = input;
  const active = fixes.filter((f) => f.status !== "reverted");
  const reverted = fixes.filter((f) => f.status === "reverted");
  const out = [
    `# ${projectName} – Konsolidierungs- & Forschungsprotokoll`,
    `_Erzeugt aus FamilyDeck · Originaldatei unverändert (D2)_`,
    "",
    "## Zusammenfassung",
    `- **Aktive Berichtigungen:** ${active.length}`,
    ...(includeStates ? [`- **Prüfentscheidungen:** ${states.length} (${states.filter((s) => s.state === "cleared").length} geklärt, ${states.filter((s) => s.state === "deferred").length} später)`] : []),
    ...(includeRules ? [`- **Projektregeln:** ${rules.filter((r) => r.active).length} aktiv (${rules.length} gesamt)`] : []),
    "",
  ];

  if (active.length) {
    out.push("## Berichtigungen", "");
    active.forEach((f, i) => {
      const { target, xref } = resolveTarget(f, d);
      const rawField = f.targetKey ? `${f.targetKey}.${f.field}` : f.field;
      const diff = f.originalValue ? `\`${f.originalValue}\` → **${f.newValue}**` : `**${f.newValue}**`;
      const ref = xref && xref !== "PLAC" ? ` (${xref})` : "";
      const note = [humanReason(f.reasonText, f.reasonKind), humanCertainty(f.certainty)].filter(Boolean).join(", ");
      out.push(`${i + 1}. **${target}**${ref} — ${humanField(rawField)}: ${diff}${note ? ` _(${note})_` : ""}`);
    });
    out.push("");
  }

  if (includeStates && states.length) {
    out.push("## Prüfentscheidungen (ohne Datenänderung)", "");
    for (const st of states) {
      out.push(`- **${st.ruleId}** (${st.state}) · \`${st.findingKey}\`${st.note ? ` — ${st.note}` : ""}`);
    }
    out.push("");
  }

  if (includeRules && rules.length) {
    out.push("## Projektregeln", "");
    for (const r of rules) {
      out.push(`- ${r.active ? "[aktiv]" : "[inaktiv]"} \`${r.pattern}\` → \`${r.replacement}\` (${r.area})`);
    }
    out.push("");
  }

  if (includeReverted && reverted.length) {
    out.push("## Zurückgenommene Berichtigungen", "");
    for (const f of reverted) {
      const { target } = resolveTarget(f, d);
      out.push(`- _${target} · ${f.field}: \`${f.originalValue}\` → \`${f.newValue}\` (zurückgenommen)_`);
    }
    out.push("");
  }

  return out.join("\n");
}

/** Renders the full protocol as a structured JSON package for archiving or transfer. */
export function protocolToJson(input: ProtocolInput): string {
  const { projectName, fixes, states, rules, includeReverted = false, includeStates = true, includeRules = true } = input;
  return JSON.stringify(
    {
      project: projectName,
      exportedAt: new Date().toISOString(),
      fixes: includeReverted ? fixes : fixes.filter((f) => f.status !== "reverted"),
      ...(includeStates ? { reviewStates: states } : {}),
      ...(includeRules ? { rules } : {}),
    },
    null,
    2,
  );
}
