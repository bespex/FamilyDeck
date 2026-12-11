// What I have noted: every annotation with what it hangs on and the selection that held then. They
// can be exported with that context, also as a brief for an AI (docs/konzept.md section 5).

import { Info, NotebookPen } from "lucide-react";
import { data } from "../../data";
import { evName, life, nm, person } from "../../demo/select";
import { t } from "../../i18n";
import { get, update, useApp, type Note } from "../../store";

export const NOTE_KIND: Record<Note["kind"], string> = { Figure: "Figure", Person: "Person", Fact: "Fact", Relation: "Relation", Place: "Place" };
const KIND_COLOR: Record<Note["kind"], string> = { Figure: "var(--sx-series-1)", Person: "var(--sx-series-2)", Relation: "var(--sx-series-3)", Fact: "var(--sx-series-5)", Place: "var(--sx-series-6)" };

export function NotesTools() {
  return (
    <>
      <button className="act" onClick={() => update({ dialog: "export-md" })}>
        Markdown
      </button>
      <button className="act" onClick={() => update({ dialog: "export-ai" })}>
        {t("For an AI")}
      </button>
      <button className="act" data-plan={t("FamilyDeck as an MCP server: an AI reads project and annotations directly (idea)")}>
        MCP <span className="pb">{t("idea")}</span>
      </button>
    </>
  );
}

/** The annotations as text. For an AI each person comes with their life and parents: the context the
 *  note was written in, so the reader needs no access to the data. */
export function exportText(forAi: boolean): string {
  const { P, PI, FI, PLACES } = data();
  const { notes, project } = get();
  const name = project?.name ?? "";
  const lines: string[] = forAi
    ? [`# ${t("FamilyDeck: annotations with context")}`, "", `${t("Project")}: ${name} · ${t("{n} people", { n: P.length })}`, t("Task: check the observations, propose sources and next steps of research."), ""]
    : [`# ${t("Annotations")} · ${name}`, ""];
  notes.forEach((n) => {
    lines.push(`## ${t(NOTE_KIND[n.kind])}: ${n.label}`);
    if (n.value) lines.push(`- ${t("Value")}: ${n.value}`);
    if (n.ctx) lines.push(`- ${t("Selection")}: ${n.ctx}`);
    if (n.ref && forAi) {
      const p = PI[n.ref];
      lines.push(`- ${t("Person")}: ${nm(p)}, ${life(p)}, ${p.xref}`);
      p.ev.forEach((e) => lines.push(`  - ${e.y ?? "?"} ${evName(e)}${e.pl ? ` · ${PLACES[e.pl]?.name ?? "?"}` : ""}${e.v ? `: ${e.v}` : ""}`));
      const f = p.famc ? FI[p.famc] : null;
      if (f) lines.push(`  - ${t("Parents")}: ${[f.h, f.w].filter((x): x is string => x != null && !!PI[x]).map((x) => nm(PI[x])).join(", ")}`);
    }
    lines.push(`- ${t("Date")}: ${n.date}`, "", n.text, "");
  });
  return lines.join("\n");
}

export function Notes() {
  const s = useApp();
  return (
    <>
      <div className="hint">
        <Info size={16} />
        <span>{t("Annotations hang on a figure (with selection and value), a person, a fact, a relation or a place. They survive every re-import and can be exported with their context.")}</span>
      </div>
      <section className="card">
        <h3>
          <NotebookPen size={16} />
          {t("Annotations")}{" "}
          <span className="cap">
            <span className="n">{s.notes.length}</span>
          </span>
        </h3>
        {s.notes.length ? (
          s.notes
            .slice()
            .reverse()
            .map((n) => (
              <div className="note" key={n.id}>
                <div className="meta">
                  <span className="tag" style={{ color: KIND_COLOR[n.kind] }}>
                    {t(NOTE_KIND[n.kind])}
                  </span>
                  <b className={n.ref ? "lnk" : ""} style={{ color: "var(--sx-ink)" }} {...(n.ref ? person(n.ref) : {})}>
                    {n.label}
                  </b>
                  {n.value && <span>= {n.value}</span>}
                  {n.ctx && <span>· {n.ctx}</span>}
                  <span style={{ marginLeft: "auto" }}>{n.date}</span>
                </div>
                {n.text}
              </div>
            ))
        ) : (
          <div className="empty">{t("No annotations yet. ✎ appears at every card, fact and relation.")}</div>
        )}
      </section>
    </>
  );
}
