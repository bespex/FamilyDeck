// Who belongs to the selection: a table, sortable by every column, with a search inside the selection.
// Uncertain dates are grey (P6); a click shows the person in the side bar.

import { data, type Person } from "../../data";
import { dateLabel, fmtN, nm, person, selected, STATUS } from "../../select";
import { t } from "../../i18n";
import { update, useApp } from "../../store";

/** More rows than this are not drawn until the list scrolls without a limit (T19 does it for media). */
const SHOWN = 400;

export function PeopleTools() {
  const s = useApp();
  return (
    <>
      <input className="field" placeholder={t("Search in the filtered people …")} value={s.pq} onChange={(e) => update({ pq: e.target.value })} style={{ width: 230 }} />
      <button className="act" data-plan={t("Choose columns (later)")}>
        {t("Columns")}
      </button>
      <button className="act" data-plan={t("Export as CSV (E6)")}>
        CSV
      </button>
    </>
  );
}

export function People() {
  const s = useApp();
  const { PLACES } = data();
  const deathPlace = (p: Person) => {
    const e = p.ev.find((x) => x.t === "DEAT");
    return e?.pl ? (PLACES[e.pl]?.name ?? "") : "";
  };
  const columns: [string, string, (p: Person) => string | number][] = [
    ["nm", t("Name"), (p) => `${p.sur} ${p.given}`],
    // Without a year: after all the others
    ["by", t("Born"), (p) => p.by ?? 9999],
    ["bp", t("Place of birth"), (p) => (p.bp ? (PLACES[p.bp]?.name ?? "~") : "~")],
    ["dy", t("Died"), (p) => p.dy ?? 9999],
    ["dp", t("Place of death"), deathPlace],
    ["occ", t("Occupation"), (p) => p.occ || "~"],
    ["st", t("Status"), (p) => p.status],
    ["tags", t("Tags"), (p) => p.tags.join()],
  ];
  const q = s.pq.toLowerCase().trim();
  const rows = selected().people.filter((p) => !q || nm(p).toLowerCase().includes(q) || p.occ.toLowerCase().includes(q));
  const key = (columns.find((c) => c[0] === s.sort.k) ?? columns[1])[2];
  rows.sort((a, b) => {
    const [x, y] = [key(a), key(b)];
    return (x > y ? 1 : x < y ? -1 : 0) * s.sort.d;
  });
  const cur = s.inspect?.type === "person" ? s.inspect.id : null;
  return (
    <>
      <div className="tw">
        <table>
          <thead>
            <tr>
              {columns.map(([k, label]) => (
                <th key={k} onClick={() => update({ sort: s.sort.k === k ? { k, d: s.sort.d === 1 ? -1 : 1 } : { k, d: 1 } })}>
                  {label}
                  {s.sort.k === k ? (s.sort.d > 0 ? " ▲" : " ▼") : ""}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, SHOWN).map((p) => (
              <tr key={p.id} className={p.id === cur ? "cur" : ""} {...person(p.id)}>
                <td>
                  <b>{p.sur}</b>, {p.given}
                </td>
                <td className={p.bq !== "exact" ? "unc" : ""}>{dateLabel(p.by, p.bq, p.bd)}</td>
                <td>{p.bp && PLACES[p.bp] ? PLACES[p.bp].name : <span className="unc">–</span>}</td>
                <td className={p.dq !== "exact" ? "unc" : ""}>{p.living ? t("living") : p.dy != null ? dateLabel(p.dy, p.dq, p.dd) : ""}</td>
                <td>{deathPlace(p)}</td>
                <td>{p.occ}</td>
                <td>
                  <span className={`tag st-${p.status}`}>{t(STATUS[p.status])}</span>
                </td>
                <td className="unc">{p.tags.map((x) => `#${x}`).join(" ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="foot">
        {t("{n} people", { n: fmtN(rows.length) })}
        {rows.length > SHOWN ? ` · ${t("the first {n} shown", { n: SHOWN })}` : ""} · {t("a column head sorts · grey: uncertain date")}
      </div>
    </>
  );
}
