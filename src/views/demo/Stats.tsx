// How lives and families changed: figures over the years of birth, in steps of 50 years. Under every
// chart stands what is not counted (P6).

import { Plus } from "lucide-react";
import { BarChart, Card, HBars, Legend } from "../../components/Charts";
import { data, NO_REGION } from "../../data";
import { centuryColor, deathAges } from "../../overview/modules/life";
import { LevelSwitch, PlaceModeSwitch } from "../../components/Selection";
import { addCrit, atLevel, avg, byBucket, filter, lifeSpan, one, selected } from "../../select";
import { t } from "../../i18n";

export function StatsTools() {
  return (
    <>
    <PlaceModeSwitch />
    <LevelSwitch />
    <span className="seg">
      <button className="on">{t("per 50 years")}</button>
      <button data-plan={t("Steps of 25 years or per generation (later)")}>{t("per generation")}</button>
    </span>
    </>
  );
}

const ERAS: [number, number][] = [[1650, 1799], [1800, 1869], [1870, 1918], [1919, 1960], [1961, 2026]];

export function Stats() {
  const { F, PI, MOVES, PLACES } = data();
  const { people: ps, ids } = selected();
  const range = (b: number): ["range", [number, number]] => ["range", [b, b + 49]];
  const span = (b: number) => `${b}–${b + 49}`;

  const spans = byBucket(ps, 50, lifeSpan);
  // Ages at death as recorded: no rate of child mortality, the files seldom hold all children
  const deaths = deathAges(selected());
  const centuries = deaths.centuries.map((c, i) => ({ name: t("born {c}–{d}", { c, d: c + 99 }), color: centuryColor(i, deaths.centuries.length) }));

  // Families by the year of the marriage
  const fam: Record<number, { m: number[]; w: number[]; k: number[] }> = {};
  F.forEach((f) => {
    const [h, w] = [f.h != null ? PI[f.h] : undefined, f.w != null ? PI[f.w] : undefined];
    // A family without a dated marriage has no place on this axis
    if (f.y == null || !((h && ids.has(h.id)) || (w && ids.has(w.id)))) return;
    const o = (fam[Math.floor(f.y / 50) * 50] ??= { m: [], w: [], k: [] });
    if (h?.by != null && h.bq !== "none") o.m.push(f.y - h.by);
    if (w?.by != null && w.bq !== "none") o.w.push(f.y - w.by);
    o.k.push(f.ch.length);
  });
  const fk = Object.keys(fam).map(Number).sort((a, b) => a - b);
  const sexes = [
    { name: t("Men"), color: "var(--sx-series-1)" },
    { name: t("Women"), color: "var(--sx-series-2)" },
  ];

  const moves: Record<string, number> = {};
  MOVES.forEach((m) => {
    if (!ids.has(m.p)) return;
    const [a, b] = [PLACES[m.from]?.region, PLACES[m.to]?.region];
    // A move between regions needs both to be known on this level (docs/orte.md section 5)
    if (a && b && a !== NO_REGION && b !== NO_REGION && a !== b) moves[`${a} → ${b}`] = (moves[`${a} → ${b}`] ?? 0) + 1;
  });

  // Occupations by the era in which a person was about 25
  const occ: Record<string, number[]> = {};
  ps.forEach((p) => {
    if (!p.occ || p.by == null) return;
    const i = ERAS.findIndex(([a, b]) => p.by! + 25 >= a && p.by! + 25 <= b);
    if (i >= 0) (occ[p.occ] ??= [0, 0, 0, 0, 0])[i]++;
  });
  const sum = (v: number[]) => v.reduce((x, y) => x + y, 0);
  const top = Object.entries(occ).sort((a, b) => sum(b[1]) - sum(a[1])).slice(0, 9);
  const maxOcc = Math.max(1, ...top.flatMap((x) => x[1]));

  const names: Record<number, Record<string, number>> = {};
  ps.forEach((p) => {
    if (p.by == null || !p.given) return;
    const c = Math.floor(p.by / 100) * 100;
    (names[c] ??= {})[p.given] = (names[c][p.given] ?? 0) + 1;
  });
  const plain = { cursor: "default", background: "none" } as const;

  return (
    <div className="grid">
      <Card title={t("Life span Ø (who reached the age of 5)")} span="s6" note={t("Life span Ø")} foot={t("by year of birth · without uncertain dates of death")}>
        <BarChart groups={spans.map((x) => ({ label: String(x.b), vals: [x.v], f: range(x.b), tip: `${span(x.b)}: ${t("{n} years", { n: one(x.v) })}` }))} series={[{ color: "var(--sx-accent)" }]} h={140} labelEvery={1} format={(v) => String(Math.round(v))} />
      </Card>
      <Card title={t("Age at death")} span="s6" note={t("Age at death")} foot={t("everyone whose years of birth and death are known")}>
        {centuries.length > 1 && <Legend series={centuries} />}
        <BarChart groups={deaths.bars.map((x) => { const range = x.hi >= 130 ? `${x.lo}+` : `${x.lo}–${x.hi}`; return { label: range, vals: x.by, on: { onClick: () => addCrit("age", [x.lo, x.hi]) }, tip: t("Died at {range} years: {n}", { range, n: x.n }) }; })} series={centuries} h={124} labelEvery={1} />
      </Card>
      <Card title={t("Age at marriage Ø")} span="s6" note={t("Age at marriage")} foot={t("by year of the marriage")}>
        <Legend series={sexes} />
        <BarChart groups={fk.map((b) => ({ label: String(b), vals: [avg(fam[b].m), avg(fam[b].w)], f: range(b), tip: `${span(b)}: ${t("Men")} ${one(avg(fam[b].m))}, ${t("Women")} ${one(avg(fam[b].w))}` }))} series={sexes} h={130} grouped labelEvery={1} />
      </Card>
      <Card title={t("Children per family Ø")} span="s6" note={t("Children per family")} foot={t("only children who are in the tree")}>
        <BarChart groups={fk.map((b) => ({ label: String(b), vals: [avg(fam[b].k)], f: range(b), tip: `${span(b)}: ${t("{n} children", { n: one(avg(fam[b].k)) })}` }))} series={[{ color: "var(--marr)" }]} h={130} labelEvery={1} format={(v) => one(v)} />
      </Card>
      <Card title={t("Moves between regions")} span="s6" note={t("Moves between regions")} foot={t("from consecutive places of one person: stations on record, not the route")}>
        <HBars items={Object.entries(moves).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, n]) => ({ label: k, n, f: ["region", atLevel(k.split(" → ")[1])], tip: t("Click: the region of arrival as filter") }))} />
      </Card>
      <Card title={t("Occupations by era")} span="s6" note={t("Occupations by era")}>
        <table>
          <thead>
            <tr>
              <th style={plain}>{t("Occupation")}</th>
              {ERAS.map((e) => (
                <th key={e[0]} style={plain}>
                  {e[0]}–{String(e[1]).slice(2)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {top.map(([o, v]) => (
              <tr key={o} {...filter("occ", o)}>
                <td>{o}</td>
                {v.map((n, i) => (
                  <td key={i} style={{ background: `color-mix(in oklab, var(--sx-accent) ${Math.round((n / maxOcc) * 55)}%, transparent)` }}>
                    {n || ""}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card title={t("Fashions in first names")} span="s6" note={t("Fashions in first names")}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10, fontSize: 13 }}>
          {Object.keys(names).sort().map((c) => (
            <div key={c}>
              <div className="cap" style={{ marginBottom: 4 }}>
                {t("{c}s", { c })}
              </div>
              {Object.entries(names[Number(c)]).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([g, n]) => (
                <div key={g}>
                  {g} <span className="unc">{n}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </Card>
      <section className="card add s6" data-plan={t("More figures: seasons of baptisms and weddings, generation gap, age gap of partners, remarriage, own query (later)")}>
        <span>
          <Plus size={14} /> {t("More figures")} <span className="pb">{t("later")}</span>
        </span>
      </section>
    </div>
  );
}
