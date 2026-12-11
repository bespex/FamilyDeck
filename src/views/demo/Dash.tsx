// The overview of the demo project: figures, events per decade, where people lived, names, regions,
// occupations. Every figure is an entry (P3); cards are modules that can be arranged from E4 on.

import type { ReactNode } from "react";
import { ChartColumn, Info, Map, Plus, X } from "lucide-react";
import { go } from "../../actions";
import { setSetting } from "../../backend";
import { BarChart, Card, HBars, Legend, NoteButton, type BarGroup } from "../../components/Charts";
import { data, THIS_YEAR } from "../../data";
import { byBucket, fmtN, lifeSpan, metrics, one, pct, reviewItems, selected, STATUS, tally } from "../../demo/select";
import { T, t } from "../../i18n";
import { update, useApp, type View } from "../../store";
import { MiniMap } from "./MapView";

function Kpi({ label, value, sub, to, plan, note }: { label: string; value: string; sub: string; to?: View; plan?: string; note: string }) {
  return (
    <section className="card kpi s2" onClick={to ? () => go(to) : undefined} data-plan={plan} style={to || plan ? undefined : { cursor: "default" }}>
      <div className="lab">
        {label}
        <NoteButton kind="Figure" label={label} value={note} />
      </div>
      <div className="v">{value}</div>
      <div className="sub">{sub}</div>
    </section>
  );
}

export function DashTools() {
  return (
    <>
      <button className="act" data-plan={t("Export the view as a report, PDF or Markdown (E6)")}>
        {t("Report")}
      </button>
      <button className="act" data-plan={t("Add a card (E4)")}>
        <Plus size={16} />
        {t("Card")}
      </button>
    </>
  );
}

const STATUS_COLOR: Record<string, string> = { documented: "var(--sx-ok)", open: "var(--sx-ink-3)", unclear: "var(--sx-warn)" };

export function Dash() {
  const s = useApp();
  const { people: ps, families: fs } = selected();
  const m = metrics(ps);
  const { PLACES } = data();
  const places = new Set<string>();
  const regions = new Set<string>();
  ps.forEach((p) => {
    p.places.forEach((x) => places.add(x));
    p.regions.forEach((x) => regions.add(x));
  });
  const years = ps.filter((p) => p.bq !== "none" && p.by != null).map((p) => p.by!);
  // Folded, not spread: a large tree has more people than a call takes arguments
  const y0 = years.reduce((a, b) => Math.min(a, b), Infinity);
  const y1 = Math.min(THIS_YEAR, ps.reduce((a, p) => Math.max(a, p.dy ?? (p.living ? THIS_YEAR : (p.by ?? -Infinity))), -Infinity));
  const full = ps.filter((p) => p.bq !== "none" && p.bp).length / Math.max(1, ps.length);

  // Births, marriages and deaths per decade
  const dec: Record<number, [number, number, number]> = {};
  const add = (y: number, i: 0 | 1 | 2) => {
    const d = Math.floor(y / 10) * 10;
    (dec[d] ??= [0, 0, 0])[i]++;
  };
  ps.forEach((p) => {
    if (p.bq !== "none" && p.by != null) add(p.by, 0);
    if (p.dy != null && p.dq !== "none") add(p.dy, 2);
  });
  fs.forEach((f) => f.y != null && add(f.y, 1));
  const keys = Object.keys(dec).map(Number).sort((a, b) => a - b);
  const decades: BarGroup[] = [];
  if (keys.length)
    for (let d = keys[0]; d <= keys[keys.length - 1]; d += 10) {
      const v = dec[d] ?? [0, 0, 0];
      decades.push({ label: d % 50 === 0 ? String(d) : "", vals: v, f: ["range", [d, d + 9]], tip: t("{d}s: {b} births, {m} marriages, {x} deaths", { d, b: v[0], m: v[1], x: v[2] }) });
    }
  const series = [
    { name: t("Births"), color: "var(--birth)" },
    { name: t("Marriages"), color: "var(--marr)" },
    { name: t("Deaths"), color: "var(--death)" },
  ];
  const spans = byBucket(ps, 50, lifeSpan);
  const hint = (text: string, b: ReactNode): ReactNode => (
    <span>
      <T text={text} b={<b>{b}</b>} />
    </span>
  );

  return (
    <>
      {s.showHints && (
        <div className="hint">
          <Info size={16} />
          {hint("{b} narrows the selection", t("Click"))}
          {hint("{b} shows the people", t("Shift+click"))}
          {hint("{b} for more", t("Right click"))}
          {hint("{b} notes an observation", "✎")}
          {hint("{b} searches", t("Ctrl+K"))}
          <button
            className="ib"
            title={t("Hide")}
            onClick={() => {
              update({ showHints: false });
              void setSetting("showHints", false);
            }}
          >
            <X size={14} />
          </button>
        </div>
      )}
      <div className="grid">
        <Kpi label={t("People")} value={fmtN(m.n)} sub={t("{n} living", { n: fmtN(ps.filter((p) => p.living).length) })} to="people" note={fmtN(m.n)} />
        <Kpi label={t("Families")} value={fmtN(fs.length)} sub={t("Ø {n} children", { n: one(m.kids) })} plan={t("List of families (E4)")} note={fmtN(fs.length)} />
        <Kpi label={t("Places")} value={fmtN(places.size)} sub={t("in {n} regions", { n: regions.size })} to={s.demo ? "map" : undefined} note={fmtN(places.size)} />
        <Kpi label={t("Time span")} value={isFinite(y0) ? `${y0}–${y1}` : "–"} sub={t("{n} generations", { n: isFinite(y0) ? Math.max(1, Math.round((y1 - y0) / 30)) : 0 })} note={`${y0}–${y1}`} />
        <Kpi label={t("Life span")} value={`Ø ${one(m.life)}`} sub={t("years (who reached 5)")} to="stats" note={t("{n} years", { n: one(m.life) })} />
        <Kpi label={t("Data quality")} value={pct(full)} sub={t("with date and place of birth")} to="review" note={pct(full)} />

        <Card title={t("Events per decade")} icon={<ChartColumn size={16} />} span="s8" note={t("Events per decade")} foot={t("{n} births without a date not counted · a click on a decade narrows the lifetime", { n: fmtN(ps.filter((p) => p.bq === "none").length) })}>
          <Legend series={series} />
          <BarChart groups={decades} series={series} h={170} labelEvery={1} />
        </Card>
        {s.demo ? (
          <Card title={t("Where they lived")} icon={<Map size={16} />} span="s4" note={t("Places")} foot={t("A click opens Map & time")}>
            <MiniMap onClick={() => go("map")} />
          </Card>
        ) : (
          // No coordinates before the place service (E5): the places themselves, most events first
          <Card title={t("Where they lived")} icon={<Map size={16} />} span="s4" note={t("Places")} foot={t("The map follows once places have coordinates (E5).")}>
            <HBars items={tally(ps, (p) => p.places).slice(0, 7).map(([k, n]) => ({ label: PLACES[k]?.name ?? "?", n, f: ["place", k], tip: PLACES[k]?.full }))} />
          </Card>
        )}
        <Card title={t("Surnames at birth")} span="s3" note={t("Surnames at birth")}>
          <HBars items={tally(ps, (p) => p.sur).slice(0, 9).map(([k, n]) => ({ label: k, n, f: ["surname", k] }))} />
        </Card>
        <Card title={t("Regions")} span="s3" note={t("Regions")}>
          <HBars items={tally(ps, (p) => p.regions).slice(0, 9).map(([k, n]) => ({ label: k, n, f: ["region", k] }))} />
        </Card>
        <Card title={t("Occupations")} span="s3" note={t("Occupations")}>
          <HBars items={tally(ps, (p) => p.occ).slice(0, 9).map(([k, n]) => ({ label: k, n, f: ["occ", k] }))} />
        </Card>
        <Card title={t("Life span per 50 years")} span="s3" note={t("Life span per 50 years")} foot={t("only who reached the age of 5")}>
          <BarChart
            groups={spans.map((x) => ({ label: String(x.b), vals: [x.v], f: ["range", [x.b, x.b + 49]], tip: t("Born {a}–{b}: Ø {v} years ({n} people)", { a: x.b, b: x.b + 49, v: one(x.v), n: x.n }) }))}
            series={[{ color: "var(--sx-accent)" }]}
            h={120}
            labelEvery={2}
            format={(v) => String(Math.round(v))}
          />
        </Card>
        {s.demo ? (
          <Card title={t("Research status")} span="s4" own note={t("Research status")}>
            <HBars items={tally(ps, (p) => p.status).map(([k, n]) => ({ label: t(STATUS[k]), n, f: ["status", k as "open"], color: STATUS_COLOR[k] }))} />
            <div style={{ marginTop: 10 }}>
              <HBars items={tally(ps, (p) => p.tags).map(([k, n]) => ({ label: `# ${k}`, n, f: ["tag", k], color: "var(--kd-own)" }))} />
            </div>
          </Card>
        ) : (
          <Card title={t("Tags")} span="s4" note={t("Tags")} foot={<span data-plan={t("Research status and tags of your own, kept in the project (E3)")}>{t("Tags from the source program. Your own tags and the research status follow.")} <span className="pb">E3</span></span>}>
            {ps.some((p) => p.tags.length) ? <HBars items={tally(ps, (p) => p.tags).slice(0, 9).map(([k, n]) => ({ label: `# ${k}`, n, f: ["tag", k] }))} /> : <div className="unc">{t("The file names no tags.")}</div>}
          </Card>
        )}
        {s.demo && <Card title={t("Last import")} span="s4" foot={<button className="act" data-plan={t("Bring in a new version with a preview of the changes (E3)")}><Plus size={16} />{t("Bring in a new version")}</button>}>
          <div className="kv">
            <span>{t("File")}</span>
            <span className="mono">Familie_Schulte_2026-12-01.ged</span>
            <span>{t("Source")}</span>
            <span>Ancestry · GEDCOM 5.5.1</span>
            <span>{t("Changes")}</span>
            <span>{t("{a} new · {b} changed · {c} missing", { a: 12, b: 47, c: 1 })}</span>
            <span>{t("To review")}</span>
            <span>
              <span className="lnk warn" onClick={() => go("review")}>
                {t("{n} items", { n: reviewItems().length + 4 })}
              </span>
            </span>
          </div>
        </Card>}
        <section className="card add s4" data-plan={t("Add a card: name fashions, seasons, generation gap, own query (E4)")}>
          <span>
            <Plus size={14} /> {t("Add card")} <span className="pb">E4</span>
          </span>
        </section>
      </div>
    </>
  );
}
