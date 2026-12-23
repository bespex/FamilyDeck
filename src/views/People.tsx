// Who belongs to the selection: a table, sortable by every column, with a search inside the selection.
// Uncertain dates are grey (P6); a click shows the person in the side bar.

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { data, type Person } from "../data";
import { dateLabel, fmtN, nm, openPerson, person, selected, STATUS } from "../select";
import { t } from "../i18n";
import { update, useApp } from "../store";

/** Every row has this height (index.css, `.ppl`), so the list knows which rows are in sight and draws
 *  only them: thousands of people scroll like ten. */
const ROW = 31;
/** Rows drawn above and below the ones in sight. */
const SPARE = 12;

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

const deathPlace = (p: Person) => {
  const e = p.ev.find((x) => x.t === "DEAT");
  return e?.pl ? (data().PLACES[e.pl]?.name ?? "") : "";
};

/** What each column sorts by, and its share of the width: fixed, or the columns would jump with the
 *  rows in sight. */
const COLUMNS: [string, string, number, (p: Person) => string | number][] = [
  ["nm", "Name", 19, (p) => `${p.sur} ${p.given}`],
  // Without a year: after all the others
  ["by", "Born", 12, (p) => p.by ?? 9999],
  ["bp", "Place of birth", 14, (p) => (p.bp ? (data().PLACES[p.bp]?.name ?? "~") : "~")],
  ["dy", "Died", 12, (p) => p.dy ?? 9999],
  ["dp", "Place of death", 14, (p) => deathPlace(p) || "~"],
  ["occ", "Occupation", 12, (p) => p.occ || "~"],
  ["st", "Status", 10, (p) => p.status],
  ["tags", "Tags", 7, (p) => p.tags.join()],
];

export function People() {
  const s = useApp();
  const { PLACES } = data();
  const q = s.pq.toLowerCase().trim();
  const rows = useMemo(() => {
    const found = selected(s.sel).people.filter((p) => !q || nm(p).toLowerCase().includes(q) || p.occ.toLowerCase().includes(q));
    const key = (COLUMNS.find((c) => c[0] === s.sort.k) ?? COLUMNS[1])[3];
    const keys = new Map(found.map((p) => [p.id, key(p)]));
    return found.sort((a, b) => {
      const [x, y] = [keys.get(a.id)!, keys.get(b.id)!];
      return (x > y ? 1 : x < y ? -1 : 0) * s.sort.d;
    });
    // `rev` counts every change of the data
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.sel, s.rev, s.sort, s.regionLevel, q]);
  const cur = s.inspect?.type === "person" ? s.inspect.id : null;
  const at = cur ? rows.findIndex((p) => p.id === cur) : -1;

  const box = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(0);
  const [high, setHigh] = useState(600);
  useLayoutEffect(() => {
    const el = box.current!;
    const seen = new ResizeObserver(() => setHigh(el.clientHeight));
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  // Other rows or another order: from the beginning
  useEffect(() => {
    box.current!.scrollTop = 0;
  }, [rows]);
  const from = Math.max(0, Math.min(Math.floor(top / ROW) - SPARE, rows.length - 1));
  const to = Math.min(rows.length, Math.ceil((top + high) / ROW) + SPARE);

  /** The arrows go from person to person, and the details beside the list follow. */
  const keys = (e: KeyboardEvent) => {
    if (e.target !== e.currentTarget || e.altKey || e.ctrlKey || e.metaKey || !rows.length) return;
    const page = Math.max(1, Math.floor(high / ROW) - 2);
    const step: Record<string, number> = { ArrowDown: at + 1, ArrowUp: at - 1, PageDown: at + page, PageUp: at - page, Home: 0, End: rows.length - 1 };
    if (!(e.key in step)) return;
    e.preventDefault();
    const next = Math.max(0, Math.min(rows.length - 1, step[e.key]));
    openPerson(rows[next].id);
    // The head of the table lies over the first row
    const el = box.current!, y = next * ROW;
    if (y < el.scrollTop) el.scrollTop = y;
    else if (y + 2 * ROW > el.scrollTop + el.clientHeight) el.scrollTop = y + 2 * ROW - el.clientHeight;
  };
  return (
    <>
      <div
        className="tw ppl"
        ref={box}
        tabIndex={0}
        role="group"
        aria-label={t("{n} people", { n: fmtN(rows.length) })}
        aria-activedescendant={at >= from && at < to ? `ppl-${at}` : undefined}
        onKeyDown={keys}
        onScroll={(e) => setTop(e.currentTarget.scrollTop)}
      >
        <table aria-rowcount={rows.length + 1}>
          <colgroup>
            {COLUMNS.map(([k, , w]) => (
              <col key={k} style={{ width: `${w}%` }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {COLUMNS.map(([k, label]) => (
                <th key={k} aria-sort={s.sort.k !== k ? undefined : s.sort.d > 0 ? "ascending" : "descending"}>
                  <button onClick={() => update({ sort: s.sort.k === k ? { k, d: s.sort.d === 1 ? -1 : 1 } : { k, d: 1 } })}>
                    {t(label)}
                    {s.sort.k === k ? (s.sort.d > 0 ? " ▲" : " ▼") : ""}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {from > 0 && <tr className="gap" aria-hidden="true" style={{ height: from * ROW }} />}
            {rows.slice(from, to).map((p, i) => {
              const born = p.bp ? PLACES[p.bp]?.name : undefined, died = deathPlace(p);
              return (
                <tr key={p.id} id={`ppl-${from + i}`} aria-rowindex={from + i + 2} className={p.id === cur ? "cur" : ""} {...person(p.id)}>
                  <td title={nm(p)}>
                    <b>{p.sur}</b>, {p.given}
                  </td>
                  <td className={p.bq !== "exact" ? "unc" : ""}>{dateLabel(p.by, p.bq, p.bd)}</td>
                  <td title={born}>{born ?? <span className="unc">–</span>}</td>
                  <td className={p.dq !== "exact" ? "unc" : ""}>{p.living ? t("living") : p.dy != null ? dateLabel(p.dy, p.dq, p.dd) : ""}</td>
                  <td title={died || undefined}>{died}</td>
                  <td title={p.occ || undefined}>{p.occ}</td>
                  <td>
                    <span className={`tag st-${p.status}`}>{t(STATUS[p.status])}</span>
                  </td>
                  <td className="unc">{p.tags.map((x) => `#${x}`).join(" ")}</td>
                </tr>
              );
            })}
            {to < rows.length && <tr className="gap" aria-hidden="true" style={{ height: (rows.length - to) * ROW }} />}
          </tbody>
        </table>
      </div>
      <div className="foot">
        {t("{n} people", { n: fmtN(rows.length) })} · {t("a column head sorts · grey: uncertain date")} · {t("↑ ↓ from person to person")}
      </div>
    </>
  );
}
