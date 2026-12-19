// Over time (T77): the map played through the decades, and below it the figures that changed, all on
// the same axis. One decade is the cursor: pointing at a chart moves it, the map and the figures of
// the decade follow. Pure numbers come from src/trend/model.ts.

import { Pause, Play } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { lines, MIN_LINE, type Line } from "../lines";
import { go } from "../actions";
import { Card, useSize, yearEvery } from "../components/Charts";
import { LevelSwitch, PlaceModeSwitch } from "../components/Selection";
import { data, dataRev } from "../data";
import { fmt, t, yearSpan, yearText } from "../i18n";
import { MiniMap } from "../map/Mini";
import { mapData, mapDecades } from "../map/model";
import { atLevel, filter, LEVEL_NAME, one, selected } from "../select";
import { useApp } from "../store";
import { MIN_MEAN, MIN_SHARE, STEP, trend, WINDOW, type Counts, type Means, type Shares } from "../trend/model";
import { marriagesOff } from "../stats/model";
import { leap } from "../overview/Say";

export function TrendTools() {
  return (
    <>
      <PlaceModeSwitch />
      <LevelSwitch />
    </>
  );
}

const SERIES = (i: number, of: number, other: boolean) => (other && i === of - 1 ? "color-mix(in srgb, var(--sx-ink-3) 45%, var(--sx-field))" : `var(--sx-series-${(i % 6) + 1})`);
const span = (d: number) => yearSpan(d, d + STEP - 1);

export function Trend() {
  const s = useApp();
  const rev = dataRev();
  const sel = selected();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const tr = useMemo(() => trend(data(), sel.people), [sel, rev, s.regionLevel]);
  const marrOff = useMemo(() => marriagesOff(data(), sel.ids), [tr]);
  const decs = tr.decades;
  // The map of every decade at once: playing is a step through them, and circles compare across them
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const maps = useMemo(() => mapDecades(data(), sel.people, decs, STEP), [tr]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const all = useMemo(() => mapData(data(), sel.people, { kinds: null, window: null }), [tr]);
  const maxN = Math.max(1, ...maps.flatMap((m) => m.spots.map((sp) => sp.n)));

  // Starts at the decade with the most births: there is something to see
  const [cur, setCur] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [play, setPlay] = useState(false);
  const busiest = tr.births.n.indexOf(Math.max(...tr.births.n));
  const at = Math.min(decs.length - 1, Math.max(0, hover ?? cur ?? busiest));
  useEffect(() => {
    if (!play) return;
    const id = setInterval(() => setCur((c) => Math.min(decs.length - 1, (c ?? -1) + 1)), 750);
    return () => clearInterval(id);
  }, [play, decs.length]);
  useEffect(() => {
    if (play && cur === decs.length - 1) setPlay(false);
  }, [play, cur, decs.length]);

  // The lines with most people in the filter, at most eight
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const shown = useMemo(() => lines(data()).map((l) => ({ l, n: l.people.filter((id) => sel.ids.has(id)).length })).filter((x) => x.n >= MIN_LINE && x.l.way.length).sort((a, b) => b.n - a.n).slice(0, 8).map((x) => x.l), [tr]);
  if (!decs.length) return <div className="empty">{t("The filtered people have no dated events.")}</div>;
  const d = decs[at];
  const md = maps[at];
  const onMap = all.spots.length > 0;
  const pick = (i: number) => (setPlay(false), setCur(i));
  const axis = { decs, at, onHover: setHover, onPick: pick };
  const meanAt = (m: Means, unit: string) => (m.v[at] == null ? "–" : `${one(m.v[at])} ${unit}`);

  return (
    <div className="trend">
      <div className="trendbar">
        <button className="ib" onClick={() => (cur === decs.length - 1 && setCur(0), setPlay(!play))} title={play ? t("Stop") : t("Play through the decades")}>
          {play ? <Pause size={16} /> : <Play size={16} />}
        </button>
        <b className="dec">{span(d)}</b>
        <input type="range" min={0} max={decs.length - 1} value={at} onChange={(e) => pick(Number(e.target.value))} aria-label={t("Decade")} />
        <span className="ends">{yearSpan(decs[0], decs[decs.length - 1] + STEP - 1)}</span>
        <button className="btn" {...filter("range", [d, d + STEP - 1])} title={t("Narrow down: lived {a}–{b}", { a: yearText(d), b: yearText(d + STEP - 1) })}>
          {t("Narrow down: lived {a}–{b}", { a: yearText(d), b: yearText(d + STEP - 1) })}
        </button>
      </div>
      <div className="grid">
        {onMap ? (
          <Card title={t("Where they lived {a}–{b}", { a: yearText(d), b: yearText(d + STEP - 1) })} span="s8" note={t("Where they lived {a}–{b}", { a: yearText(d), b: yearText(d + STEP - 1) })} foot={t("Events with a place in the decade; the size of a circle compares across all decades.")} fixed>
            <div className="mapbox trendmap">
              <MiniMap md={md} frameOf={all} maxN={maxN} onOpen={() => go("map")} title={t("Open in Map & time")} />
            </div>
          </Card>
        ) : (
          <Card title={t("Where they lived")} span="s8" note={t("Where they lived")} foot={t("A map needs places with coordinates.")} fixed>
            <Stack sh={tr.regions} {...axis} pick={(r) => filter("region", atLevel(r))} tall />
          </Card>
        )}
        <Card title={t("The decade {a}–{b}", { a: yearText(d), b: yearText(d + STEP - 1) })} span="s4" fixed>
          <dl className="decade">
            <Row k={t("Born")} v={tr.births.n[at]} />
            {/* The line below always stands, so the card does not change its height between decades */}
            <Row k={t("Moves")} v={tr.moves.n[at]} sub={t("{n} abroad", { n: tr.moves.abroad[at] })} />
            <Row k={t("Most frequent region")} v={<span title={top(tr.regions, at) ?? undefined}>{top(tr.regions, at) ?? "–"}</span>} />
            <Row k={t("Most frequent occupation")} v={<span title={top(tr.jobs, at) ?? undefined}>{top(tr.jobs, at) ?? "–"}</span>} />
            <Row k={t("Life span")} v={meanAt(tr.life, t("years"))} pale={tr.life.n[at] < MIN_MEAN} sub={t("born {a}–{b}", { a: d + STEP / 2 - WINDOW / 2, b: d + STEP / 2 + WINDOW / 2 - 1 })} />
            <Row k={t("Age at marriage")} v={meanAt(tr.marriage, t("years"))} pale={tr.marriage.n[at] < MIN_MEAN} />
            <Row k={t("Children per family")} v={tr.kids.v[at] == null ? "–" : one(tr.kids.v[at])} pale={tr.kids.n[at] < MIN_MEAN} />
          </dl>
        </Card>
      </div>
      <div className="grid">
        {onMap && (
          <Card title={`${t("Regions")} · ${t(LEVEL_NAME[s.regionLevel])}`} span="s6" note={`${t("Regions")} · ${t(LEVEL_NAME[s.regionLevel])}`} foot={t("Events per region in each decade, as shares; the five most frequent by name. Pale: fewer than {n} events.", { n: MIN_SHARE })} fixed>
            <Stack sh={tr.regions} {...axis} pick={(r) => filter("region", atLevel(r))} />
          </Card>
        )}
        <Card title={t("Occupations")} span={onMap ? "s6" : "s12"} note={t("Occupations")} foot={t("Occupations named in each decade, as shares. Pale: fewer than {n}.", { n: MIN_SHARE })} fixed>
          {tr.jobs.names.length ? <Stack sh={tr.jobs} {...axis} pick={(o) => filter("occ", o)} /> : <div className="small">{t("The file names no dated occupations.")}</div>}
        </Card>
      </div>
      {shown.length > 0 && (
        <div className="grid">
          <Card title={t("Lines and their regions")} span="s12" note={t("Lines and their regions")} foot={t("Each family line (one descent, one surname, at least {n} people) with the region of most births and deaths in each of its generations; a narrow band marks a detour. Click a name to narrow down to the line, a band to its region.", { n: MIN_LINE })} fixed>
            <LineBands lines={shown} decs={decs} at={at} />
          </Card>
        </div>
      )}
      <div className="grid">
        <Card title={t("Born")} span="s4" note={t("Born")} foot={t("People born in each decade.")} fixed>
          <Bars c={tr.births} {...axis} />
        </Card>
        <Card title={t("Moves")} span="s4" note={t("Moves")} foot={t("Born or baptised in one region, died, buried or last living in another; by the year of arrival.")} fixed>
          <Bars c={tr.moves} dark={tr.moves.abroad} {...axis} />
          <div className="tlegend">
            <span title={t("Moves within the country")}>
              <i className="b-in" />
              {t("within the country")}
              <b>{tr.moves.n[at] - tr.moves.abroad[at]}</b>
            </span>
            <span title={t("Moves into another country, where the places name it")}>
              <i className="b-out" />
              {t("abroad")}
              <b>{tr.moves.abroad[at]}</b>
            </span>
          </div>
        </Card>
        <Card title={t("Life span")} span="s4" note={t("Life span")} foot={t("Age at death of those who reached five, by the year of birth, over {w} years. Pale: fewer than {n}.", { w: WINDOW, n: MIN_MEAN })} fixed>
          <Line m={tr.life} {...axis} unit={t("years")} />
        </Card>
      </div>
      <div className="grid">
        <Card title={t("Age at marriage")} span="s6" note={t("Age at marriage")} foot={<>{t("Age of both partners at the marriage, by its year, over {w} years. Pale: fewer than {n}.", { w: WINDOW, n: MIN_MEAN })}{marrOff > 0 && <>{" "}<button className="lnk" {...leap({ review: "Age at marriage" })}>{t("{n} ages at marriage left out", { n: fmt(marrOff) })}</button></>}</>} fixed>
          <Line m={tr.marriage} {...axis} unit={t("years")} />
        </Card>
        <Card title={t("Children per family")} span="s6" note={t("Children per family")} foot={t("Children of families with at least one on record, by the year of the marriage, over {w} years. Pale: fewer than {n} families.", { w: WINDOW, n: MIN_MEAN })} fixed>
          <Line m={tr.kids} {...axis} />
        </Card>
      </div>
    </div>
  );
}

/** The most frequent name of a decade, among all it held. */
function top(sh: Shares, at: number): string | null {
  const best = Object.entries(sh.all[at] ?? {}).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  return best ? best[0] : null;
}

function Row({ k, v, sub, pale }: { k: string; v: ReactNode; sub?: string; pale?: boolean }) {
  return (
    <>
      <dt>{k}</dt>
      <dd style={pale ? { opacity: 0.45 } : undefined} title={pale ? t("Too few to say much") : undefined}>
        {v}
        {sub && <span className="sub">{sub}</span>}
      </dd>
    </>
  );
}

// ---- Charts on the one axis ----

interface Axis {
  decs: number[];
  at: number;
  onHover: (i: number | null) => void;
  onPick: (i: number) => void;
}
const H = 120, TOPPAD = 14, BOT = 16;

/** The frame every chart shares: the decades as bands, the cursor, labels of the axis, and the
 *  pointer that moves the cursor. */
function Frame({ decs, at, onHover, onPick, children, label }: Axis & { children: (bw: number, w: number) => ReactNode; label?: ReactNode; tall?: boolean }) {
  const [ref, { w }] = useSize<HTMLDivElement>();
  const bw = w / Math.max(1, decs.length);
  const idx = (e: React.MouseEvent) => Math.max(0, Math.min(decs.length - 1, Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left) / bw)));
  // Labels where they have room, at round years
  const every = yearEvery(bw / STEP, decs[0] < 0, 50);
  const marks = decs.map((d, i) => [d, i] as const).filter(([d]) => d % every === 0);
  return (
    <div className="tchart" ref={ref}>
      {label}
      {w > 0 && (
        <svg width={w} height={H} onMouseMove={(e) => onHover(idx(e))} onMouseLeave={() => onHover(null)} onClick={(e) => onPick(idx(e))}>
          {children(bw, w)}
          <line x1={0} x2={w} y1={H - BOT} y2={H - BOT} className="base" />
          {marks.map(([d, i]) => (
            <text key={d} x={i * bw + 1} y={H - 3} className="tick">
              {yearText(d)}
            </text>
          ))}
          <rect x={at * bw} y={0} width={Math.max(2, bw)} height={H - BOT} className="cursor" />
        </svg>
      )}
    </div>
  );
}

function Bars({ c, dark, ...axis }: Axis & { c: Counts; dark?: number[] }) {
  const max = Math.max(1, ...c.n);
  const y = (n: number) => H - BOT - (n / max) * (H - BOT - TOPPAD);
  return (
    <Frame {...axis} label={<div className="tval">{c.n[axis.at]}</div>}>
      {(bw) => (
        <>
          <text x={0} y={10} className="tick">
            {max}
          </text>
          {c.n.map((n, i) => n > 0 && <rect key={i} x={i * bw + bw * 0.12} width={bw * 0.76} y={y(n)} height={H - BOT - y(n)} className="bar" />)}
          {dark?.map((n, i) => n > 0 && <rect key={i} x={i * bw + bw * 0.12} width={bw * 0.76} y={y(n)} height={H - BOT - y(n)} className="bar dark" />)}
        </>
      )}
    </Frame>
  );
}

function Line({ m, unit, ...axis }: Axis & { m: Means; unit?: string }) {
  const vs = m.v.filter((v): v is number => v != null);
  const lo = vs.length ? Math.min(...vs) : 0, hi = vs.length ? Math.max(...vs) : 1;
  const pad = Math.max(0.5, (hi - lo) * 0.15);
  const [a, b] = [Math.max(0, lo - pad), hi + pad];
  const y = (v: number) => H - BOT - ((v - a) / (b - a)) * (H - BOT - TOPPAD);
  const v = m.v[axis.at];
  return (
    <Frame {...axis} label={<div className="tval" style={m.n[axis.at] < MIN_MEAN ? { opacity: 0.45 } : undefined}>{v == null ? "–" : `${one(v)}${unit ? " " + unit : ""}`}<span className="sub">n = {m.n[axis.at]}</span></div>}>
      {(bw) => {
        const x = (i: number) => i * bw + bw / 2;
        const seg: ReactNode[] = [];
        for (let i = 1; i < m.v.length; i++) {
          const [p, q] = [m.v[i - 1], m.v[i]];
          if (p == null || q == null) continue;
          const firm = m.n[i - 1] >= MIN_MEAN && m.n[i] >= MIN_MEAN;
          seg.push(<line key={i} x1={x(i - 1)} y1={y(p)} x2={x(i)} y2={y(q)} className={`ln ${firm ? "" : "pale"}`} />);
        }
        return (
          <>
            <text x={0} y={10} className="tick">
              {Math.round(b)}
            </text>
            <text x={0} y={H - BOT - 3} className="tick">
              {Math.round(a)}
            </text>
            {seg}
            {v != null && <circle cx={x(axis.at)} cy={y(v)} r={3.5} className="dot" />}
          </>
        );
      }}
    </Frame>
  );
}

/** Shares as stacked areas, each decade to a hundred percent; the legend narrows the filter down. */
function Stack({ sh, pick, tall, ...axis }: Axis & { sh: Shares; pick: (name: string) => object; tall?: boolean }) {
  const other = sh.names[sh.names.length - 1] === null;
  const inner = H - BOT - 2;
  const tot = sh.total[axis.at] || 0;
  const SLOTS = 6;
  const grey = "color-mix(in srgb, var(--sx-ink-3) 45%, var(--sx-field))";
  const ranked = Object.entries(sh.all[axis.at] ?? {}).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const named = ranked.slice(0, SLOTS - 1);
  const rest = ranked.slice(SLOTS - 1).reduce((n, x) => n + x[1], 0);
  const pct = (n: number) => (tot ? Math.round((n / tot) * 100) : 0);
  const legend: ({ name: string | null; color: string; pct: number } | null)[] = [
    ...named.map(([name, n]) => {
      const j = sh.names.indexOf(name);
      return { name, color: j >= 0 ? SERIES(j, sh.names.length, other) : grey, pct: pct(n) };
    }),
    ...(rest ? [{ name: null, color: grey, pct: pct(rest) }] : []),
  ];
  while (legend.length < SLOTS) legend.push(null);
  return (
    <div className={tall ? "tall" : undefined}>
      <Frame {...axis}>
        {(bw) => {
          const x = (i: number) => i * bw + bw / 2;
          const base = sh.rows.map(() => 0);
          const paths = sh.names.map((_, j) => {
            const lo = base.slice();
            sh.rows.forEach((r, i) => (base[i] += sh.total[i] ? r[j] / sh.total[i] : 0));
            const top = sh.rows.map((_, i) => `${x(i)},${2 + inner * (1 - base[i])}`);
            const bot = sh.rows.map((_, i) => `${x(i)},${2 + inner * (1 - lo[i])}`).reverse();
            return <polygon key={j} points={[...top, ...bot].join(" ")} fill={SERIES(j, sh.names.length, other)} />;
          });
          return (
            <>
              {paths}
              {sh.total.map((n, i) => n < MIN_SHARE && <rect key={i} x={i * bw} width={bw} y={0} height={H - BOT} className="thin" />)}
            </>
          );
        }}
      </Frame>
      {/* What the decade held, most first: the stacked names in their colour, others grey. Always
          the same number of rows, so the card keeps its height while the decade moves */}
      <div className="tlegend fixed">
        {legend.map((e, k) =>
          e ? (
            <span key={k} className={e.name ? "go" : undefined} {...(e.name ? pick(e.name) : {})} title={e.name ? `${e.name} · ${t("Narrow down: {v}", { v: e.name })}` : undefined}>
              <i style={{ background: e.color }} />
              <em>{e.name ?? t("other")}</em>
              <b>{e.pct} %</b>
            </span>
          ) : (
            <span key={k} aria-hidden="true" />
          ),
        )}
      </div>
    </div>
  );
}

/** Where a line's emigrants went, as long as the room allows: every state, the first and how many
 *  more, or only the number of people. */
function abroadText(l: Line, room: number): string {
  const [first, ...more] = l.abroad;
  const all = `→ ${l.abroad.map((a) => `${a.to} ${a.n}`).join(", ")}`;
  const fits = (s: string) => s.length * 6.3 <= room;
  if (fits(all)) return all;
  const short = `→ ${first.to} ${first.n}${more.length ? ` +${more.reduce((n, a) => n + a.n, 0)}` : ""}`;
  return fits(short) ? short : `→ ${l.abroad.reduce((n, a) => n + a.n, 0)}`;
}

/** Each line as a row of bands on the axis of decades: one band per stretch of its way, from the
 *  start of its generations to the start of the next stretch. */
function LineBands({ lines: ls, decs, at }: { lines: Line[]; decs: number[]; at: number }) {
  const [ref, { w }] = useSize<HTMLDivElement>();
  // Emigrants stand behind the last band of their line; the margin holds at least their number
  const LABEL = 150, ROW = 26, MARGIN = ls.some((l) => l.abroad.length) ? 44 : 0;
  const y0 = decs[0], span = decs.length * STEP, inner = Math.max(1, w - LABEL - MARGIN);
  const x = (y: number) => LABEL + Math.max(0, Math.min(1, (y - y0) / span)) * inner;
  // One colour per region over all rows, so the same region looks the same in every line
  const regions = [...new Set(ls.flatMap((l) => l.way.map((s) => s.region)))];
  const color = (r: string) => `var(--sx-series-${(regions.indexOf(r) % 6) + 1})`;
  return (
    <div className="lbands" ref={ref}>
      {w > 0 && (
        <svg width={w} height={ls.length * ROW + 4}>
          {ls.map((l, i) => {
            const top = i * ROW + 2;
            const way = l.way.filter((s) => s.y0 != null);
            const last = way[way.length - 1];
            const end = last ? x(Math.max(last.y1! + 30, last.y0! + 20)) : LABEL;
            return (
              <g key={l.id}>
                <text x={0} y={top + 16} className="lname go" {...filter("line", l.id)}>
                  <title>{t("Narrow down: line {v}", { v: l.name })}</title>
                  {l.name.length > 22 ? l.name.slice(0, 21) + "…" : l.name}
                </text>
                {way.map((s, k) => {
                  const a = x(s.y0!), b = x(k + 1 < way.length ? way[k + 1].y0! : Math.max(s.y1! + 30, s.y0! + 20));
                  const wd = Math.max(2, b - a - 1);
                  return (
                    <g key={k} className="go" {...filter("region", atLevel(s.region))}>
                      <title>{`${s.region} · ${t("generation {a}–{b}", { a: s.g0, b: s.g1 })} · ${s.y0}–${s.y1}${s.detour ? " · " + t("detour") : ""}`}</title>
                      <rect x={a} y={top + (s.detour ? 6 : 2)} width={wd} height={s.detour ? 12 : 20} rx={3} fill={color(s.region)} opacity={s.detour ? 0.55 : 0.85} />
                      {wd > s.region.length * 6.2 + 8 && !s.detour && (
                        <text x={a + 5} y={top + 16} className="lreg">
                          {s.region}
                        </text>
                      )}
                    </g>
                  );
                })}
                {l.abroad.length > 0 && (
                  <text x={end + 5} y={top + 16} className="labroad">
                    <title>{abroadText(l, Infinity)}</title>
                    {abroadText(l, w - end - 5)}
                  </text>
                )}
              </g>
            );
          })}
          <rect x={x(decs[at])} y={0} width={Math.max(2, (STEP / span) * inner)} height={ls.length * ROW + 4} className="lcursor" />
        </svg>
      )}
    </div>
  );
}
