// Map & time without tiles (decision of 2026-12-11): places as circles by frequency and moves as arcs,
// drawn from coordinates alone, so nothing leaves the computer. A time window can be played. The real
// map with tiles, density and historic borders is planned for E5 and marked so.

import { useEffect } from "react";
import { Pause, Play } from "lucide-react";
import { demo, type Place } from "../../demo/data";
import { fmtN, openPlace, selected } from "../../demo/select";
import { t } from "../../i18n";
import { get, update, useApp, type MapState } from "../../store";

const W = 1000;
const H = 600;
// Central Europe fills the sheet; America is a box of its own at the left, as an atlas does it
const EU = { x0: 250, x1: 980, y0: 30, y1: 570, lon0: 5.5, lon1: 23, lat0: 49.6, lat1: 56 };
const US = { x0: 20, x1: 215, y0: 380, y1: 560, lon0: -93, lon1: -71, lat0: 37, lat1: 45 };

function xy(p: Place): [number, number] {
  const b = p.region === "USA" ? US : EU;
  return [b.x0 + ((p.lon - b.lon0) / (b.lon1 - b.lon0)) * (b.x1 - b.x0), b.y1 - ((p.lat - b.lat0) / (b.lat1 - b.lat0)) * (b.y1 - b.y0)];
}

const window_ = (m: MapState): [number, number] | null => (m.whole ? null : [m.y, m.y + m.span - 1]);

function data(m: MapState) {
  const { MOVES } = demo();
  const { people, ids } = selected();
  const w = window_(m);
  const kind = m.kind === "all" ? null : m.kind;
  const places: Record<string, number> = {};
  people.forEach((p) =>
    p.ev.forEach((e) => {
      if (!e.pl || e.t === "OCCU") return;
      if (kind && e.t !== kind) return;
      if (w && (e.y == null || e.y < w[0] || e.y > w[1])) return;
      places[e.pl] = (places[e.pl] ?? 0) + 1;
    }),
  );
  const moves: Record<string, number> = {};
  MOVES.forEach((mv) => {
    if (!ids.has(mv.p)) return;
    if (w && (mv.y < w[0] || mv.y > w[1])) return;
    const key = `${mv.from}>${mv.to}`;
    moves[key] = (moves[key] ?? 0) + 1;
  });
  return { places, moves };
}

/** The small map of the overview: where the selection lived. */
export function MiniMap({ onClick }: { onClick: () => void }) {
  const { PLACES } = demo();
  const { places } = data({ ...get().map, whole: true, kind: "all" });
  const max = Math.max(1, ...Object.values(places));
  let usa = 0;
  return (
    <svg className="chart" viewBox={`${EU.x0 - 10} 0 ${EU.x1 - EU.x0 + 30} ${H}`} onClick={onClick} style={{ cursor: "pointer", background: "var(--sx-bg)", borderRadius: "var(--sx-radius-m, 8px)" }}>
      {Object.entries(places).map(([id, n]) => {
        const p = PLACES[id];
        if (p.region === "USA") {
          usa += n;
          return null;
        }
        const [x, y] = xy(p);
        return (
          <circle key={id} cx={x} cy={y} r={7 + Math.sqrt(n / max) * 34} fill="var(--sx-accent)" fillOpacity={0.3} stroke="var(--sx-accent)" strokeWidth={2}>
            <title>{t("{place}: {n} events", { place: p.name, n })}</title>
          </circle>
        );
      })}
      {usa > 0 && (
        <text x={EU.x0 + 6} y={H - 20} style={{ fontSize: 30 }}>
          ← USA: {t("{n} events", { n: fmtN(usa) })}
        </text>
      )}
    </svg>
  );
}

export function MapView() {
  const s = useApp();
  const m = s.map;
  const { PLACES, regions } = demo();
  const { places, moves } = data(m);
  const w = window_(m);
  const set = (patch: Partial<MapState>) => update((st) => ({ map: { ...st.map, ...patch } }));

  // Playing moves the window in steps of five years, once through the centuries
  useEffect(() => {
    if (!m.playing) return;
    const timer = setInterval(() => {
      const cur = get().map;
      if (cur.y >= 2005) update({ map: { ...cur, playing: false } });
      else update({ map: { ...cur, y: cur.y + 5 } });
    }, 350);
    return () => clearInterval(timer);
  }, [m.playing]);
  // Leaving the view stops the film
  useEffect(() => () => update((st) => ({ map: { ...st.map, playing: false } })), []);

  const maxPlace = Math.max(1, ...Object.values(places));
  const maxMove = Math.max(1, ...Object.values(moves));
  const events = Object.values(places).reduce((a, b) => a + b, 0);
  const moved = Object.values(moves).reduce((a, b) => a + b, 0);
  const kinds: [MapState["kind"], string][] = [["all", t("all")], ["BIRT", t("Birth")], ["RESI", t("Residence")], ["DEAT", t("Death")]];
  // A region's name stands above its places: the only landmarks a map without tiles has
  const labels = regions.map((r) => {
    const ps = Object.values(PLACES).filter((p) => p.region === r);
    const pts = ps.map(xy);
    return { r, x: pts.reduce((a, p) => a + p[0], 0) / pts.length, y: Math.min(...pts.map((p) => p[1])) - 26, single: ps.length === 1 };
  });

  return (
    <>
      <svg id="map" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" style={{ width: "100%", height: "100%", background: "var(--sx-bg)" }}>
        <rect x={US.x0 - 8} y={US.y0 - 30} width={US.x1 - US.x0 + 16} height={US.y1 - US.y0 + 40} rx={10} fill="none" stroke="var(--sx-line)" strokeDasharray="4 4" />
        <text x={US.x0 + 2} y={US.y0 - 12} fill="var(--sx-ink-3)" style={{ fontSize: 13, letterSpacing: ".08em" }}>
          USA
        </text>
        {labels.filter((l) => l.r !== "USA" && !l.single).map((l) => (
          <text key={l.r} x={l.x} y={l.y} textAnchor="middle" fill="var(--sx-ink-3)" style={{ fontSize: 13, letterSpacing: ".08em", textTransform: "uppercase" }}>
            {l.r}
          </text>
        ))}
        {m.moves &&
          Object.entries(moves).map(([key, n]) => {
            const [a, b] = key.split(">").map((id) => xy(PLACES[id]));
            const [mx, my, dx, dy] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, b[0] - a[0], b[1] - a[1]];
            return (
              <path key={key} d={`M${a[0]} ${a[1]} Q${mx + dy * 0.18} ${my - dx * 0.18} ${b[0]} ${b[1]}`} fill="none" stroke="var(--sx-series-2)" strokeOpacity={0.55} strokeWidth={1 + (n / maxMove) * 5} strokeLinecap="round">
                <title>{t("{from} → {to}: {n} moves", { from: PLACES[key.split(">")[0]].name, to: PLACES[key.split(">")[1]].name, n })}</title>
              </path>
            );
          })}
        {m.places &&
          Object.entries(places).map(([id, n]) => {
            const p = PLACES[id];
            const [x, y] = xy(p);
            const r = 4 + Math.sqrt(n / maxPlace) * 26;
            return (
              <g key={id} onClick={() => openPlace(id)} style={{ cursor: "pointer" }}>
                <title>{t("{place}: {n} events", { place: p.name, n })}</title>
                <circle cx={x} cy={y} r={r} fill="var(--sx-accent)" fillOpacity={0.35} stroke="var(--sx-accent)" strokeWidth={1.5} />
                <text x={x} y={y + r + 13} textAnchor="middle" fill="var(--sx-ink)" stroke="var(--sx-bg)" strokeWidth={3} paintOrder="stroke" style={{ fontSize: 11.5 }}>
                  {p.name} {fmtN(n)}
                </text>
              </g>
            );
          })}
      </svg>
      <div className="mapov">
        <div className="cap">{t("Time window of the map")}</div>
        <div className="bigyear">{w ? `${w[0]}–${w[1]}` : t("all years")}</div>
        <div className="unc" style={{ fontSize: 12.5 }}>
          {t("{e} events at {p} places · {m} moves", { e: fmtN(events), p: Object.keys(places).length, m: fmtN(moved) })}
        </div>
        <div className="line">
          <button className="btn" onClick={() => set(m.playing ? { playing: false } : { playing: true, whole: false, y: m.y >= 2000 ? 1640 : m.y })}>
            {m.playing ? <Pause size={14} /> : <Play size={14} />}
            {m.playing ? t("Pause") : t("Play")}
          </button>
          <label>
            <input type="checkbox" checked={m.whole} onChange={(e) => set({ whole: e.target.checked, playing: false })} /> {t("whole time span")}
          </label>
        </div>
        <input type="range" min={1640} max={2010} step={5} value={m.y} disabled={m.whole} onChange={(e) => set({ y: Number(e.target.value) })} />
        <div className="line" style={{ fontSize: 12.5 }}>
          {t("Window")}
          <select className="field" value={m.span} onChange={(e) => set({ span: Number(e.target.value) })}>
            {[10, 25, 50].map((n) => (
              <option key={n} value={n}>
                {t("{n} years", { n })}
              </option>
            ))}
          </select>
        </div>
        <div className="cap" style={{ marginTop: 12 }}>
          {t("Events")}
        </div>
        <div className="line">
          <span className="seg">
            {kinds.map(([k, l]) => (
              <button key={k} className={m.kind === k ? "on" : ""} onClick={() => set({ kind: k })}>
                {l}
              </button>
            ))}
          </span>
        </div>
        <div className="cap" style={{ marginTop: 12 }}>
          {t("Layers")}
        </div>
        <label>
          <input type="checkbox" checked={m.places} onChange={(e) => set({ places: e.target.checked })} /> {t("Places")}
        </label>
        <label>
          <input type="checkbox" checked={m.moves} onChange={(e) => set({ moves: e.target.checked })} /> {t("Moves")}
        </label>
        <label data-plan={t("A real map with tiles, to zoom and pan (E5)")}>
          <input type="checkbox" disabled /> {t("Map with tiles")} <span className="pb">E5</span>
        </label>
        <label data-plan={t("Density instead of circles (E5)")}>
          <input type="checkbox" disabled /> {t("Density map")} <span className="pb">E5</span>
        </label>
        <label data-plan={t("Historic borders of 1815, 1871, 1914, 1937 (later)")}>
          <input type="checkbox" disabled /> {t("Historic borders")} <span className="pb">{t("later")}</span>
        </label>
        <label data-plan={t("Play the paths of single people one after another (E5)")}>
          <input type="checkbox" disabled /> {t("Single life paths")} <span className="pb">E5</span>
        </label>
        <div className="foot">{t("The map shows the selection. This slider only moves its time window.")}</div>
      </div>
      <div className="maplegend">
        <div>
          <svg width="14" height="14">
            <circle cx="7" cy="7" r="5" fill="var(--sx-accent)" fillOpacity=".35" stroke="var(--sx-accent)" />
          </svg>{" "}
          {t("Events at a place")}
        </div>
        <div>
          <svg width="14" height="14">
            <path d="M1 12Q7 0 13 6" stroke="var(--sx-series-2)" strokeWidth="2" fill="none" />
          </svg>{" "}
          {t("Move (stations on record, not the route)")}
        </div>
      </div>
    </>
  );
}
