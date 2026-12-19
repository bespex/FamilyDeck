// How lives and families changed: figures over the years of birth, in steps of 50 years. Under every
// chart stands what is not counted (P6).

import { useState } from "react";
import { Plus } from "lucide-react";
import { MAX_AGE, tooLong } from "../../age";
import { Completeness } from "../../components/Complete";
import { BarChart, Card, carries, Few, HBars, Legend, type BarGroup } from "../../components/Charts";
import { data, NO_REGION, THIS_YEAR } from "../../data";
import { centuryColor, deathAges } from "../../overview/modules/life";
import { MIN_GROUP, MIN_MOVE, MIN_THIN } from "../../overview/model";
import { leap } from "../../overview/Say";
import { TOO_LONG } from "../../review";
import { completeness } from "../../stats/complete";
import { LevelSwitch, PlaceModeSwitch } from "../../components/Selection";
import { addCrit, atLevel, filter, fmtN, nm, selected, startPerson } from "../../select";
import { familySizes, lifeSpans, marriageAges, marriagesOff, SIZES, spread, STEP } from "../../stats/model";
import { decadeText, fmt, t, yearSpan, yearText } from "../../i18n";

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

/** The direct ancestors of a person, the person left out. */
function ancestorsOf(id: string | undefined): Set<string> {
  const { PI, FI } = data();
  const out = new Set<string>();
  const todo = id ? [id] : [];
  while (todo.length) {
    const f = FI[PI[todo.pop()!]?.famc ?? ""];
    for (const q of [f?.h, f?.w]) if (q && PI[q] && !out.has(q)) (out.add(q), todo.push(q));
  }
  return out;
}

export function Stats() {
  const d = data();
  const { PI, MOVES, PLACES } = d;
  const { people: ps, ids } = selected();
  const [noAncestors, setNoAncestors] = useState(false);
  const range = (b: number): ["range", [number, number]] => ["range", [b, b + STEP - 1]];
  const span = (b: number) => yearSpan(b, b + STEP - 1);
  const cases = (n: number) => t("{n} cases", { n: fmtN(n) });
  const yearOf = (id: string) => PI[id]?.by ?? 0;
  const dots = (people: string[], tip: (id: string) => string) => people.map((id) => ({ x: yearOf(id), id, tip: `${PI[id] ? nm(PI[id]) : id} · ${tip(id)}` }));

  // Life span: median and middle half of who reached 5, by year of birth
  const anc = noAncestors ? ancestorsOf(startPerson()?.id) : undefined;
  const spans = lifeSpans(ps, anc);
  const spanBars: BarGroup[] = spans.map((x) => ({
    label: yearText(x.b),
    vals: [x.mid],
    range: [x.range],
    ns: [x.people.length],
    f: range(x.b),
    tip: `${span(x.b)}: ${t("median {m} years, middle half {a}–{b}", { m: Math.round(x.mid ?? 0), a: Math.round(x.range?.[0] ?? 0), b: Math.round(x.range?.[1] ?? 0) })} · ${cases(x.people.length)}`,
  }));
  // Lives too long to be true: no figure counts them, the review names them
  const long = tooLong(ps);
  const longNote = long > 0 && (
    <>
      {" · "}
      <button className="lnk" {...leap({ review: TOO_LONG })}>{t("{n} lives over {max} years left out", { n: fmtN(long), max: MAX_AGE })}</button>
    </>
  );
  const comp = completeness(d, ps, THIS_YEAR);
  const lifeAge = (id: string) => t("{n} years", { n: (PI[id]?.dy ?? 0) - (PI[id]?.by ?? 0) });

  // Ages at death as recorded: no rate of child mortality, the files seldom hold all children
  const deaths = deathAges(selected());
  const centuries = deaths.centuries.map((c, i) => ({ name: t("born {c}–{d}", { c: yearText(c), d: yearText(c + 99) }), color: centuryColor(i, deaths.centuries.length) }));

  // Age at marriage: median and middle half per sex, by year of the marriage
  const sexes = [
    { name: t("Men"), color: "var(--sx-series-1)" },
    { name: t("Women"), color: "var(--sx-series-2)" },
  ];
  const marr = marriageAges(d, ids);
  // Marriages at an age that cannot be true: no figure counts them, the review names them
  const off = marriagesOff(d, ids);
  const marrNote = off > 0 && (
    <>
      {" · "}
      <button className="lnk" {...leap({ review: "Age at marriage" })}>{t("{n} ages at marriage left out", { n: fmtN(off) })}</button>
    </>
  );
  const marrBars: BarGroup[] = marr.map((x) => {
    const [m, w] = [spread(x.men.ages), spread(x.women.ages)];
    return {
      label: yearText(x.b),
      vals: [m?.mid ?? null, w?.mid ?? null],
      range: [m ? [m.lo, m.hi] : null, w ? [w.lo, w.hi] : null],
      ns: [x.men.ages.length, x.women.ages.length],
      f: range(x.b),
      tip: `${span(x.b)}: ${t("Men")} ${m ? Math.round(m.mid) : "–"} (${cases(x.men.ages.length)}), ${t("Women")} ${w ? Math.round(w.mid) : "–"} (${cases(x.women.ages.length)})`,
    };
  });
  const marrPeople = marr.flatMap((x) => [...x.men.people, ...x.women.people]);

  // Children per family as shares of four sizes, of families whose wife reached 45
  const sizes = familySizes(d, ids, new Date().getFullYear());
  const sizeSeries = SIZES.map(([a, z], i) => ({ name: z === 0 ? t("none") : z >= 99 ? `${a}+` : `${a}–${z}`, color: `var(--sx-series-${i + 1})` }));
  const sizeBars: BarGroup[] = sizes.map((x) => {
    const all = x.n.reduce((a, b) => a + b, 0);
    return {
      label: yearText(x.b),
      vals: x.n.map((k) => (100 * k) / all),
      ns: [all],
      f: range(x.b),
      tip: `${span(x.b)}: ${sizeSeries.map((sz, i) => `${sz.name} ${Math.round((100 * x.n[i]) / all)} %`).join(", ")} · ${t("{n} families", { n: fmtN(all) })}`,
    };
  });
  const famWives = sizes.flatMap((x) => x.wives);

  const moves: Record<string, number> = {};
  MOVES.forEach((m) => {
    if (!ids.has(m.p)) return;
    const [a, b] = [PLACES[m.from]?.region, PLACES[m.to]?.region];
    // A move between regions needs both to be known on this level (docs/orte.md section 5)
    if (a && b && a !== NO_REGION && b !== NO_REGION && a !== b) moves[`${a} → ${b}`] = (moves[`${a} → ${b}`] ?? 0) + 1;
  });

  const bigMoves = Object.entries(moves).filter(([, n]) => n >= MIN_MOVE).sort((a, b) => b[1] - a[1]);
  const fewMoves = Object.values(moves).filter((n) => n < MIN_MOVE).length;

  // Occupations by the era in which a person was about 25
  const occ: Record<string, number[]> = {};
  ps.forEach((p) => {
    if (!p.occ || p.by == null) return;
    const i = ERAS.findIndex(([a, b]) => p.by! + 25 >= a && p.by! + 25 <= b);
    if (i >= 0) (occ[p.occ] ??= [0, 0, 0, 0, 0])[i]++;
  });
  const sum = (v: number[]) => v.reduce((x, y) => x + y, 0);
  const top = Object.entries(occ).sort((a, b) => sum(b[1]) - sum(a[1])).slice(0, 9);
  // A share within its era: eras hold very different numbers of people with an occupation
  const perEra = ERAS.map((_, i) => Object.values(occ).reduce((n, v) => n + v[i], 0));
  const share = (n: number, i: number) => (perEra[i] ? n / perEra[i] : 0);
  const maxShare = Math.max(0.01, ...top.flatMap(([, v]) => v.map(share)));

  const names: Record<number, Record<string, number>> = {};
  ps.forEach((p) => {
    if (p.by == null || !p.given) return;
    const c = Math.floor(p.by / 100) * 100;
    (names[c] ??= {})[p.given] = (names[c][p.given] ?? 0) + 1;
  });
  const namesIn = (c: string) => Object.values(names[Number(c)]).reduce((a, b) => a + b, 0);
  const plain = { cursor: "default", background: "none" } as const;

  return (
    <div className="grid">
      <Card title={t("Life span (who reached the age of 5)")} span="s6" note={t("Life span")} foot={
          <>
            {t("median and middle half, by year of birth · without uncertain dates of death · direct ancestors all lived to have children and lift the figures")}{longNote}{" "}
            <span className="seg mini">
              <button className={noAncestors ? undefined : "on"} onClick={() => setNoAncestors(false)}>{t("all")}</button>
              <button className={noAncestors ? "on" : undefined} onClick={() => setNoAncestors(true)}>{t("without direct ancestors")}</button>
            </span>
          </>
        }>
        {carries(spanBars) ? (
          <BarChart groups={spanBars} series={[{ color: "var(--sx-accent)" }]} h={140} labelEvery={1} format={(v) => String(Math.round(v))} />
        ) : (
          <Few text={t("Too few cases for a statement: {n} lives with both years. The cases one by one:", { n: fmtN(spans.reduce((n, x) => n + x.people.length, 0)) })} points={dots(spans.flatMap((x) => x.people), lifeAge)} />
        )}
      </Card>
      <Card title={t("Age at death")} span="s6" note={t("Age at death")} foot={<>{t("everyone whose years of birth and death are known")}{longNote}</>}>
        {centuries.length > 1 && <Legend series={centuries} />}
        <BarChart groups={deaths.bars.map((x) => { const range = x.hi >= MAX_AGE ? `${x.lo}+` : `${x.lo}–${x.hi}`; return { label: range, vals: x.by, on: { onClick: () => addCrit("age", [x.lo, x.hi]) }, tip: t("Died at {range} years: {n}", { range, n: x.n }) }; })} series={centuries} h={124} labelEvery={1} />
      </Card>
      <Card title={t("Age at marriage")} span="s6" note={t("Age at marriage")} foot={<>{t("median and middle half per sex, by year of the marriage · cases under each bar")}{marrNote}</>}>
        {carries(marrBars) ? (
          <>
            <Legend series={sexes} />
            <BarChart groups={marrBars} series={sexes} h={130} grouped labelEvery={1} format={(v) => String(Math.round(v))} />
          </>
        ) : (
          <Few text={t("Too few cases for a statement: {n} marriages with the age of a partner. The cases one by one:", { n: fmtN(marrPeople.length) })} points={dots(marrPeople, (id) => t("born {y}", { y: yearOf(id) }))} />
        )}
      </Card>
      <Card title={t("Children per family")} span="s6" note={t("Children per family")} foot={t("share of the families of each size, by year of the marriage · only families whose wife reached 45 · only children who are in the tree")}>
        {carries(sizeBars) ? (
          <>
            <Legend series={sizeSeries} />
            <BarChart groups={sizeBars} series={sizeSeries} h={130} labelEvery={1} format={(v) => `${Math.round(v)} %`} />
          </>
        ) : (
          <Few text={t("Too few cases for a statement: {n} families whose wife reached 45. The cases one by one:", { n: fmtN(famWives.length) })} points={dots(famWives, (id) => t("born {y}", { y: yearOf(id) }))} />
        )}
      </Card>
      <Card title={t("How complete the record is")} span="s6" note={t("How complete the record is")} foot={`${t("share of the people of each {n} years, by the first year on record · without death only who can no longer live · pale: fewer than {min} people · a click shows who lacks it", { n: comp.step, min: MIN_THIN })}${comp.outside ? ` · ${t("{n} people without a year", { n: fmtN(comp.outside) })}` : ""}`}>
        <Completeness c={comp} />
      </Card>
      <Card title={t("Moves between regions")} span="s6" note={t("Moves between regions")} foot={`${t("from the parents' centre of life to the person's own, at most one move each")} · ${t("only moves of at least {n} people", { n: MIN_MOVE })}${fewMoves ? ` · ${t("{n} more ways with fewer", { n: fmtN(fewMoves) })}` : ""}`}>
        {bigMoves.length ? (
          <HBars items={bigMoves.slice(0, 10).map(([k, n]) => ({ label: k, n, f: ["region", atLevel(k.split(" → ")[1])], tip: t("Click: the region of arrival as filter") }))} />
        ) : (
          <p className="unc">{t("No way between two regions was taken by {n} people or more.", { n: MIN_MOVE })}</p>
        )}
      </Card>
      <Card title={t("Occupations by era")} span="s6" note={t("Occupations by era")} foot={t("share of the people with an occupation in the era, by the title; eras under {n} cases stay pale", { n: MIN_GROUP })}>
        <table>
          <thead>
            <tr>
              <th style={plain}>{t("Occupation")}</th>
              {ERAS.map((e, i) => (
                <th key={e[0]} style={plain} title={cases(perEra[i])}>
                  {e[0]}–{String(e[1]).slice(2)}
                  <div className={`cases ${perEra[i] < MIN_GROUP ? "thin" : ""}`}>n={fmt(perEra[i])}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {top.map(([o, v]) => (
              <tr key={o} {...filter("occ", o)}>
                <td>{o}</td>
                {v.map((n, i) => (
                  <td key={i} title={`${o}: ${n} / ${perEra[i]}`} style={{ background: perEra[i] >= MIN_GROUP ? `color-mix(in oklab, var(--sx-accent) ${Math.round((share(n, i) / maxShare) * 55)}%, transparent)` : undefined }}>
                    {n ? `${Math.round(share(n, i) * 100)} %` : ""}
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
              <div className="cap" style={{ marginBottom: 4 }} title={cases(namesIn(c))}>
                {decadeText(Number(c), 100)} <span className={`cases ${namesIn(c) < MIN_GROUP ? "thin" : ""}`}>n={fmt(namesIn(c))}{namesIn(c) < MIN_GROUP ? ` · ${t("thin")}` : ""}</span>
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
