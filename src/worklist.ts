// Local worklist generator for target programs (Ancestry, RootsMagic, etc.) that do not support
// safe field-by-field GEDCOM-XREF updates (T105, D56, docs/pruefen-konsolidieren.md §11 & §16).
// Pure & 100% local: no personal data ever leave the computer.

import type { Fix } from "./backend";
import type { Data } from "./data";
import { nm } from "./select";

export interface WorklistRow {
  id: string;
  group: "place" | "person";
  target: string;
  field: string;
  from: string;
  to: string;
  certainty: string;
  reason: string;
  adopted: boolean;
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
    const isPlace = f.targetKind === "place" || f.targetKind === "place_text";
    let target = f.entity;
    if (isPlace) target = d.PLACES[f.entity]?.name ?? f.entity;
    else if (d.PI[f.entity]) target = nm(d.PI[f.entity]);
    else if (d.FI[f.entity]) {
      const fam = d.FI[f.entity];
      const names = [fam.h, fam.w].map((id) => (id && d.PI[id] ? nm(d.PI[id]) : null)).filter(Boolean);
      target = names.join(" & ") || f.entity;
    }
    rows.push({
      id: f.id,
      group: isPlace ? "place" : "person",
      target,
      field: f.targetKey ? `${f.targetKey}.${f.field}` : f.field,
      from: f.originalValue,
      to: f.newValue,
      certainty: f.certainty,
      reason: f.reasonText || f.reasonKind,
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
  const head = ["Status", "Kind", "Target", "Field", "In file", "Corrected", "Certainty", "Reason"];
  const lines = [head.map(csvCell).join(",")];
  for (const r of rows) {
    lines.push(
      [r.adopted ? "done" : "open", r.group, r.target, r.field, r.from, r.to, r.certainty, r.reason].map(csvCell).join(","),
    );
  }
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}

/** Renders the local worklist as a checkable Markdown task list. */
export function worklistToMarkdown(rows: WorklistRow[], projectName: string): string {
  const out = [`# ${projectName} – Arbeitsliste / Worklist`, ""];
  for (const r of rows) {
    const box = r.adopted ? "[x]" : "[ ]";
    const diff = r.from ? `\`${r.from}\` → **${r.to}**` : `**${r.to}**`;
    const meta = [r.field, r.certainty, r.reason].filter(Boolean).join(" · ");
    out.push(`- ${box} **${r.target}** — ${diff} _(${meta})_`);
  }
  return out.join("\n") + "\n";
}
