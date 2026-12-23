// Honest statistics (docs/statistik.md): only figures that are largely free from ancestor-tree
// geometry, survival bias and right-censoring. Under every chart stands what is counted (P6).

import { useState } from "react";
import { useAnchor } from "../looks/open";
import { Completeness } from "../components/Complete";
import { BarChart, Card, carries, Few, HBars, Legend, type BarGroup } from "../components/Charts";
import { data, NO_REGION, THIS_YEAR } from "../data";
import { MIN_GROUP, MIN_MOVE, MIN_THIN } from "../overview/model";
import { leap } from "../overview/Say";
import { completeness } from "../stats/complete";
import { LevelSwitch, PlaceModeSwitch } from "../components/Selection";
import { atLevel, filter, fmtN, nm, selected, setSel, startPerson } from "../select";
import { ancestorCoverage, birthIntervals, marriageAges, marriagesOff, parentAges, seasonality, spread, STEP } from "../stats/model";
import { decadeText, fmt, t, yearSpan, yearText } from "../i18n";
import { go } from "../actions";
import { update } from "../store";

export function StatsTools() {
  return (
    <>
      <PlaceModeSwitch />
      <LevelSwitch />
    </>
  );
}

const ERAS: [number, number][] = [[1650, 1799], [1800, 1869], [1870, 1918], [1919, 1960], [1961, 2026]];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function Stats() {
  useAnchor();
  const d = data();
  const { PI, MOVES, PLACES } = d;
  const { people: ps, ids } = selected();
  const start = startPerson();
  const [seasonKind, setSeasonKind] = useState<"births" | "marriages" | "deaths">("births");
  const [nameSex, setNameSex] = useState<"all" | "F" | "M">("all");

  const range = (b: number): ["range", [number, number]] => ["range", [b, b + STEP - 1]];
  const span = (b: number) => yearSpan(b, b + STEP - 1);
  const cases = (n: number) => t("{n} cases", { n: fmtN(n) });
  const yearOf = (id: string) => PI[id]?.by ?? 0;
  const dots = (people: string[], tip: (id: string) => string) =>
    people.map((id) => ({ x: yearOf(id), id, tip: `${PI[id] ? nm(PI[id]) : id} · ${tip(id)}` }));

  // 1. Completeness of the record
  const comp = completeness(d, ps, THIS_YEAR);

  // 2. Ancestor coverage & brick walls (from start person)
  const cov = ancestorCoverage(d, start?.id, 8);
  const covBars: BarGroup[] = cov.gens.map((g) => {
    const pct = Math.round((g.filled / g.possible) * 100);
    return {
      label: `G${g.gen}`,
      // No `ns`: a share of known places, not a statement from few cases. Two parents are all there are
      vals: [pct],
      on: start
        ? {
            onClick: () =>
              setSel(
                { anc: start.id, ...(g.brickWalls.length ? { crit: { "no-parents": { v: true } } } : {}) },
                "people",
              ),
          }
        : undefined,
      tip: `${t("Generation {n}", { n: g.gen })}: ${g.filled} / ${fmtN(g.possible)} (${pct} %) · ${t("{n} distinct", { n: fmtN(g.unique) })}${g.implex ? ` · ${t("{n} implex", { n: fmtN(g.implex) })}` : ""}${g.brickWalls.length ? ` · ${t("{n} dead ends", { n: fmtN(g.brickWalls.length) })}` : ""}`,
    };
  });

  // 3. Age at marriage: median and middle half per sex, by year of marriage
  const sexes = [
    { name: t("Men"), color: "var(--sx-series-1)" },
    { name: t("Women"), color: "var(--sx-series-2)" },
  ];
  const marr = marriageAges(d, ids);
  const off = marriagesOff(d, ids);
  const marrNote = off > 0 && (
    <>
      {" · "}
      <button className="lnk" {...leap({ review: "Age at marriage" })}>
        {t("{n} ages at marriage left out", { n: fmtN(off) })}
      </button>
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

  // 4. Parents' age at birth (generation gap): mothers & fathers separately
  const parentSeries = [
    { name: t("Fathers"), color: "var(--sx-series-1)" },
    { name: t("Mothers"), color: "var(--sx-series-2)" },
  ];
  const par = parentAges(d, ids);
  const parBars: BarGroup[] = par.map((x) => {
    const [fa, mo] = [spread(x.fathers.ages), spread(x.mothers.ages)];
    return {
      label: yearText(x.b),
      vals: [fa?.mid ?? null, mo?.mid ?? null],
      range: [fa ? [fa.lo, fa.hi] : null, mo ? [mo.lo, mo.hi] : null],
      ns: [x.fathers.ages.length, x.mothers.ages.length],
      f: range(x.b),
      tip: `${span(x.b)}: ${t("Fathers")} ${fa ? Math.round(fa.mid) : "–"} (${cases(x.fathers.ages.length)}), ${t("Mothers")} ${mo ? Math.round(mo.mid) : "–"} (${cases(x.mothers.ages.length)})`,
    };
  });
  const parPeople = par.flatMap((x) => [...x.fathers.people, ...x.mothers.people]);

  // 5. Seasonality (months Jan..Dec)
  const seas = seasonality(d, ps, ids);
  const seasCounts = seas[seasonKind];
  const seasTotal = seas.totals[seasonKind];
  const seasBars: BarGroup[] = MONTHS.map((m, i) => ({
    label: t(m),
    vals: [seasCounts[i]],
    tip: `${t(m)}: ${fmtN(seasCounts[i])}${seasTotal ? ` (${Math.round((seasCounts[i] / seasTotal) * 100)} %)` : ""}`,
  }));

  // 6. Birth intervals between siblings
  const bi = birthIntervals(d, ids);
  const biBars: BarGroup[] = bi.bands.map((b) => ({
    label: t(b.label),
    vals: [b.n],
    on: b.people.length
      ? {
          onClick: () => {
            update({ inspect: { type: "person", id: b.people[0] } });
          },
        }
      : undefined,
    tip: `${t(b.label)}: ${fmtN(b.n)}${bi.total ? ` (${Math.round((b.n / bi.total) * 100)} %)` : ""}${b.id === "60+" ? ` · ${t("Large gap — possible unrecorded child")}` : ""}`,
  }));

  // 7. Moves between regions
  const moves: Record<string, number> = {};
  MOVES.forEach((m) => {
    if (!ids.has(m.p)) return;
    const [a, b] = [PLACES[m.from]?.region, PLACES[m.to]?.region];
    if (a && b && a !== NO_REGION && b !== NO_REGION && a !== b) moves[`${a} → ${b}`] = (moves[`${a} → ${b}`] ?? 0) + 1;
  });
  const bigMoves = Object.entries(moves)
    .filter(([, n]) => n >= MIN_MOVE)
    .sort((a, b) => b[1] - a[1]);
  const fewMoves = Object.values(moves).filter((n) => n < MIN_MOVE).length;

  // 8. Occupations by era
  const occ: Record<string, number[]> = {};
  ps.forEach((p) => {
    if (!p.occ || p.by == null) return;
    const i = ERAS.findIndex(([a, b]) => p.by! + 25 >= a && p.by! + 25 <= b);
    if (i >= 0) (occ[p.occ] ??= [0, 0, 0, 0, 0])[i]++;
  });
  const sum = (v: number[]) => v.reduce((x, y) => x + y, 0);
  const top = Object.entries(occ)
    .sort((a, b) => sum(b[1]) - sum(a[1]))
    .slice(0, 9);
  const perEra = ERAS.map((_, i) => Object.values(occ).reduce((n, v) => n + v[i], 0));
  const share = (n: number, i: number) => (perEra[i] ? n / perEra[i] : 0);
  const maxShare = Math.max(0.01, ...top.flatMap(([, v]) => v.map(share)));

  // 9. Fashions in first names (by sex, clickable to People)
  const names: Record<number, Record<string, number>> = {};
  ps.forEach((p) => {
    if (p.by == null || !p.given) return;
    if (nameSex !== "all" && p.sex !== nameSex) return;
    const c = Math.floor(p.by / 100) * 100;
    (names[c] ??= {})[p.given] = (names[c][p.given] ?? 0) + 1;
  });
  const namesIn = (c: string) => Object.values(names[Number(c)]).reduce((a, b) => a + b, 0);
  const openName = (given: string, century: number) => {
    setSel({ born: [century, century + 99], ...(nameSex !== "all" ? { sex: nameSex } : {}) }, "people");
    update({ pq: given });
    go("people");
  };
  const plain = { cursor: "default", background: "none" } as const;

  return (
    <div className="grid">
      <Card
        title={t("How complete the record is")}
        span="s6"
        note={t("How complete the record is")}
        foot={`${t("share of the people of each {n} years, by the first year on record · without death only who can no longer live · pale: fewer than {min} people · a click shows who lacks it", { n: comp.step, min: MIN_THIN })}${comp.outside ? ` · ${t("{n} people without a year", { n: fmtN(comp.outside) })}` : ""}`}
      >
        <Completeness c={comp} />
      </Card>

      <Card
        title={t("Ancestor coverage & dead ends")}
        span="s6"
        note={t("Ancestor coverage & dead ends")}
        foot={
          start && cov.gens.length
            ? t("from {name}: {filled} of {slots} slots filled · {implex} implex · {dead} dead ends · click shows ancestors without parents", {
                name: nm(PI[start.id]),
                filled: fmtN(cov.totalFilled),
                slots: fmtN(cov.totalSlots),
                implex: fmtN(cov.totalImplex),
                dead: fmtN(cov.totalBrickWalls),
              })
            : t("Choose a home person to measure ancestor coverage per generation.")
        }
      >
        {covBars.length ? (
          <BarChart groups={covBars} series={[{ color: "var(--sx-accent)" }]} h={140} labelEvery={1} format={(v) => `${Math.round(v)} %`} />
        ) : (
          <p className="unc">{t("No ancestors recorded for the current home person.")}</p>
        )}
      </Card>

      <Card
        id="card-marriage"
        title={t("Age at marriage")}
        span="s6"
        note={t("Age at marriage")}
        foot={
          <>
            {t("median and middle half per sex, by year of the marriage · cases under each bar")}
            {marrNote}
          </>
        }
      >
        {carries(marrBars) ? (
          <>
            <Legend series={sexes} />
            <BarChart groups={marrBars} series={sexes} h={130} grouped labelEvery={1} format={(v) => String(Math.round(v))} />
          </>
        ) : (
          <Few
            text={t("Too few cases for a statement: {n} marriages with the age of a partner. The cases one by one:", { n: fmtN(marrPeople.length) })}
            points={dots(marrPeople, (id) => t("born {y}", { y: yearOf(id) }))}
          />
        )}
      </Card>

      <Card
        id="card-parents"
        title={t("Parents' age at birth")}
        span="s6"
        note={t("Parents' age at birth")}
        foot={t("median and middle half of mothers and fathers at a child's birth (generation gap), by the child's birth year")}
      >
        {carries(parBars) ? (
          <>
            <Legend series={parentSeries} />
            <BarChart groups={parBars} series={parentSeries} h={130} grouped labelEvery={1} format={(v) => String(Math.round(v))} />
          </>
        ) : (
          <Few
            text={t("Too few cases for a statement: {n} dated parent-child ages. The cases one by one:", { n: fmtN(parPeople.length) })}
            points={dots(parPeople, (id) => t("born {y}", { y: yearOf(id) }))}
          />
        )}
      </Card>

      <Card
        title={t("Seasonality by month")}
        span="s6"
        note={t("Seasonality by month")}
        foot={
          <>
            {t("exact dates with month ({n} events) · largely free of tree-geometry bias", { n: fmtN(seasTotal) })}{" "}
            <span className="seg mini">
              <button className={seasonKind === "births" ? "on" : undefined} onClick={() => setSeasonKind("births")}>
                {t("Births")}
              </button>
              <button className={seasonKind === "marriages" ? "on" : undefined} onClick={() => setSeasonKind("marriages")}>
                {t("Marriages")}
              </button>
              <button className={seasonKind === "deaths" ? "on" : undefined} onClick={() => setSeasonKind("deaths")}>
                {t("Deaths")}
              </button>
            </span>
          </>
        }
      >
        {seasTotal >= MIN_THIN ? (
          <BarChart groups={seasBars} series={[{ color: "var(--sx-series-3)" }]} h={136} labelEvery={1} />
        ) : (
          <p className="unc">{t("Too few exact dates with a month for this event type.")}</p>
        )}
      </Card>

      <Card
        title={t("Birth intervals between siblings")}
        span="s6"
        note={t("Birth intervals between siblings")}
        foot={
          bi.total
            ? `${t("{n} intervals, median {m} months · twins skipped ({tw})", { n: fmtN(bi.total), m: fmtN(bi.medianMonths ?? 0), tw: fmtN(bi.twinsSkipped) })} · ${t("gaps of 5+ years often hint at an unrecorded child")}`
            : t("Needs families with at least two dated children.")
        }
      >
        {bi.total >= MIN_THIN ? (
          <BarChart groups={biBars} series={[{ color: "var(--sx-series-4)" }]} h={136} labelEvery={1} />
        ) : (
          <p className="unc">{t("Too few sibling birth intervals with dates.")}</p>
        )}
      </Card>

      <Card
        title={t("Moves between regions")}
        span="s6"
        note={t("Moves between regions")}
        foot={`${t("from the parents' centre of life to the person's own, at most one move each")} · ${t("only moves of at least {n} people", { n: MIN_MOVE })}${fewMoves ? ` · ${t("{n} more ways with fewer", { n: fmtN(fewMoves) })}` : ""}`}
      >
        {bigMoves.length ? (
          <HBars items={bigMoves.slice(0, 10).map(([k, n]) => ({ label: k, n, f: ["region", atLevel(k.split(" → ")[1])], tip: t("Click: the region of arrival as filter") }))} />
        ) : (
          <p className="unc">{t("No way between two regions was taken by {n} people or more.", { n: MIN_MOVE })}</p>
        )}
      </Card>

      <Card
        id="card-jobs"
        title={t("Occupations by era")}
        span="s6"
        note={t("Occupations by era")}
        foot={t("share of the people with an occupation in the era, by the title; eras under {n} cases stay pale", { n: MIN_GROUP })}
      >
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
                  <td
                    key={i}
                    title={`${o}: ${n} / ${perEra[i]}`}
                    style={{
                      background:
                        perEra[i] >= MIN_GROUP ? `color-mix(in oklab, var(--sx-accent) ${Math.round((share(n, i) / maxShare) * 55)}%, transparent)` : undefined,
                    }}
                  >
                    {n ? `${Math.round(share(n, i) * 100)} %` : ""}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card
        id="card-names"
        title={t("Fashions in first names")}
        span="s12"
        note={t("Fashions in first names")}
        foot={
          <>
            {t("click a name to open the people of that century")}{" "}
            <span className="seg mini">
              <button className={nameSex === "all" ? "on" : undefined} onClick={() => setNameSex("all")}>
                {t("All")}
              </button>
              <button className={nameSex === "F" ? "on" : undefined} onClick={() => setNameSex("F")}>
                {t("Women")}
              </button>
              <button className={nameSex === "M" ? "on" : undefined} onClick={() => setNameSex("M")}>
                {t("Men")}
              </button>
            </span>
          </>
        }
      >
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10, fontSize: 13 }}>
          {Object.keys(names)
            .sort()
            .map((c) => (
              <div key={c}>
                <div className="cap" style={{ marginBottom: 4 }} title={cases(namesIn(c))}>
                  {decadeText(Number(c), 100)}{" "}
                  <span className={`cases ${namesIn(c) < MIN_GROUP ? "thin" : ""}`}>
                    n={fmt(namesIn(c))}
                    {namesIn(c) < MIN_GROUP ? ` · ${t("thin")}` : ""}
                  </span>
                </div>
                {Object.entries(names[Number(c)])
                  .sort((a, b) => b[1] - a[1])
                  .slice(0, 6)
                  .map(([g, n]) => (
                    <div key={g}>
                      <span className="lnk" onClick={() => openName(g, Number(c))} title={t("Show people with this first name")}>
                        {g}
                      </span>{" "}
                      <span className="unc">{n}</span>
                    </div>
                  ))}
              </div>
            ))}
        </div>
      </Card>
    </div>
  );
}
