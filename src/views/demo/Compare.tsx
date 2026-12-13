// How two groups differ: A is always the selection, B a region, a saved group or anything picked with
// the right button ("Compare with the filtered people").

import { Bookmark, Plus } from "lucide-react";
import { NoteButton } from "../../components/Charts";
import { LevelSwitch } from "../../components/Selection";
import { data } from "../../data";
import { atLevel, fmtN, match, metrics, one, pct, sameSel, selected, selText, type Metrics } from "../../select";
import { t } from "../../i18n";
import { update, useApp } from "../../store";

export function CompareTools() {
  return (
    <>
      <LevelSwitch />
      <button className="act" data-plan={t("Add a third group (later)")}>
        <Plus size={16} />
        {t("Group")}
      </button>
      <button className="act" data-plan={t("The comparison as a course over time (later)")}>
        {t("over time")}
      </button>
    </>
  );
}

export function Compare() {
  const s = useApp();
  const { P, regions } = data();
  const a = metrics(selected().people);
  const b = metrics(P.filter((p) => match(p, s.cmpB)));
  const num = (v: number | null) => (v == null ? "–" : fmtN(v));
  const rows: [string, keyof Metrics, (v: never) => string][] = [
    [t("People"), "n", num],
    [t("Families"), "fam", num],
    [t("Life span Ø (from the age of 5)"), "life", one],
    [t("Child mortality"), "infant", pct],
    [t("Age at marriage, men"), "marrM", one],
    [t("Age at marriage, women"), "marrF", one],
    [t("Children per family"), "kids", one],
    [t("moved at least once"), "moved", pct],
    [t("Emigrants"), "emig", pct],
    [t("most frequent first names"), "names", (v: string) => v],
    [t("most frequent occupations"), "occ", (v: string) => v],
  ];
  const plain = { cursor: "default" } as const;
  return (
    <div className="grid">
      <section className="card s12">
        <h3>{t("Choose B")}</h3>
        <div className="line">
          {/* The regions most people lived in; a real file names dozens, in several spellings */}
          {regions.slice(0, 12).map((r) => (
            <button key={r} className={`btn ${sameSel(s.cmpB, { region: atLevel(r) }) ? "on" : ""}`} onClick={() => update({ cmpB: { region: atLevel(r) } })}>
              {r}
            </button>
          ))}
          {s.groups.map((g) => (
            <button key={g.name} className={`btn ${sameSel(s.cmpB, g.sel) ? "on" : ""}`} onClick={() => update({ cmpB: g.sel })}>
              <Bookmark size={14} />
              {g.name}
            </button>
          ))}
        </div>
        <div className="foot">{t("A is always the filtered people above. Right click on a value anywhere: “Compare with the filtered people”.")}</div>
      </section>
      <section className="card s12" style={{ padding: 0 }}>
        <table>
          <thead>
            <tr>
              <th style={{ ...plain, width: "26%" }}>{t("Figure")}</th>
              <th style={plain}>
                <span style={{ color: "var(--sx-accent-ink)" }}>A</span> · {selText(s.sel)}
              </th>
              <th style={plain}>
                <span style={{ color: "var(--sx-series-2)" }}>B</span> · {selText(s.cmpB)}
              </th>
              <th style={{ ...plain, width: 40 }} />
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, k, f]) => {
              const [va, vb] = [a[k], b[k]];
              const both = typeof va === "number" && typeof vb === "number";
              const max = both ? Math.max(va, vb) || 1 : 1;
              const cell = (v: typeof va, color: string) => (
                <td>
                  {v == null ? "–" : f(v as never)}
                  {both && <div style={{ height: 5, borderRadius: 3, marginTop: 3, width: `${((v as number) / max) * 100}%`, background: color }} />}
                </td>
              );
              return (
                <tr key={k} style={plain}>
                  <td>{label}</td>
                  {cell(va, "var(--sx-accent)")}
                  {cell(vb, "var(--sx-series-2)")}
                  <td>
                    <NoteButton kind="Figure" label={`${label} A/B`} value={both ? `${f(va as never)} / ${f(vb as never)}` : undefined} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
