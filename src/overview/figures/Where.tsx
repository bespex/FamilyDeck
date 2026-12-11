// Where: with coordinates, places as circles and moves as arcs, drawn from the coordinates alone
// (D12); without, the places with the most events as bars. Below both, the band of regions one
// after the other.

import { HBars, useSize } from "../../components/Charts";
import { data, type Place } from "../../data";
import { atLevel } from "../../demo/select";
import { t } from "../../i18n";
import { useApp } from "../../store";
import type { WherePic } from "../modules/where";
import { leap } from "../Say";

type Located = Place & { lat: number; lon: number };

/** The frame that holds most places: one far away (an emigrant overseas) lies on its edge instead
 *  of pressing all others into a corner. */
function frame(points: [number, number][]): [number, number] {
  // By events, not by places: where most happened decides what the frame holds
  const v = [...points].sort((a, b) => a[0] - b[0]);
  const total = v.reduce((n, x) => n + x[1], 0);
  const q = (f: number) => {
    let seen = 0;
    for (const [x, n] of v) if ((seen += n) >= f * total) return x;
    return v[v.length - 1][0];
  };
  const spread = Math.max((q(0.95) - q(0.05)) * 0.5, 0.2);
  return [Math.max(v[0][0], q(0.05) - spread), Math.min(v[v.length - 1][0], q(0.95) + spread)];
}

function Chart({ pic, w, h }: { pic: WherePic; w: number; h: number }) {
  const { PLACES } = data();
  const view = "map" as const;
  const at = pic.places.map((p) => ({ ...p, place: PLACES[p.id] })).filter((p): p is { id: string; n: number; place: Located } => p.place?.lat != null && p.place.lon != null);
  if (!at.length) return null;
  const [lon0, lon1] = frame(at.map((p) => [p.place.lon, p.n]));
  const [lat0, lat1] = frame(at.map((p) => [p.place.lat, p.n]));
  const far = (p: Located) => p.lon < lon0 || p.lon > lon1 || p.lat < lat0 || p.lat > lat1;
  // A degree of longitude is shorter than one of latitude, the further north the more
  const squeeze = Math.cos((((lat0 + lat1) / 2) * Math.PI) / 180);
  const pad = 16;
  const scale = Math.min((w - 2 * pad) / Math.max((lon1 - lon0) * squeeze, 0.01), (h - 2 * pad) / Math.max(lat1 - lat0, 0.01));
  const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
  const xy = (p: Located): [number, number] => [
    w / 2 + (clamp(p.lon, lon0, lon1) - (lon0 + lon1) / 2) * squeeze * scale,
    h / 2 - (clamp(p.lat, lat0, lat1) - (lat0 + lat1) / 2) * scale,
  ];
  const max = Math.max(...at.map((p) => p.n));
  const most = Math.max(1, ...pic.arcs.map((a) => a.n));
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      {pic.arcs.map((a) => {
        const [from, to] = [PLACES[a.from], PLACES[a.to]];
        if (from?.lat == null || to?.lat == null) return null;
        const [[x0, y0], [x1, y1]] = [xy(from as Located), xy(to as Located)];
        // Bent to one side, so there and back do not cover each other
        const [mx, my] = [(x0 + x1) / 2 - (y1 - y0) * 0.18, (y0 + y1) / 2 + (x1 - x0) * 0.18];
        const move = from.region && to.region && from.region !== to.region ? leap({ view, sel: { move: [from.region, to.region] } }) : null;
        const { title, ...on } = move ?? {};
        return (
          <path key={`${a.from}>${a.to}`} className={`arc ${move ? "go" : ""}`} d={`M${x0} ${y0} Q${mx} ${my} ${x1} ${y1}`} strokeWidth={1 + (a.n / most) * 3} {...on}>
            <title>{[t("{from} → {to}: {n} people", { from: from.name, to: to.name, n: a.n }), title].filter(Boolean).join(" · ")}</title>
          </path>
        );
      })}
      {at.map((p) => {
        const [x, y] = xy(p.place);
        const { title, ...on } = leap({ view, sel: { place: p.id } });
        return (
          <circle key={p.id} className={`spot ${far(p.place) ? "far" : ""}`} cx={x} cy={y} r={3 + Math.sqrt(p.n / max) * Math.min(16, h / 12)} {...on}>
            <title>{`${t("{place}: {n} events", { place: p.place.name, n: p.n })}${far(p.place) ? ` · ${t("lies outside the frame")}` : ""} · ${title}`}</title>
          </circle>
        );
      })}
    </svg>
  );
}

export function WhereFigure({ pic, large }: { pic: WherePic; large: boolean }) {
  const { PLACES } = data();
  const s = useApp();
  const [ref, { w, h }] = useSize<HTMLDivElement>();
  const view = pic.coords ? "map" : "people";
  const first = pic.epochs[0]?.from ?? 0;
  return (
    <div className={`fig where ${large ? "large" : ""}`}>
      {pic.coords ? (
        <div className="mapbox" ref={ref}>
          {w > 0 && h > 0 && <Chart pic={pic} w={w} h={h} />}
        </div>
      ) : (
        <div className="bars">
          <HBars items={pic.places.slice(0, large ? 8 : 6).map((p) => ({ label: PLACES[p.id]?.name ?? "?", n: p.n, f: ["place", p.id], tip: PLACES[p.id]?.full }))} to="people" />
          {!s.demo && (
            <div className="small" data-plan={t("Places on the map (E5)")}>
              {t("Events per place. The map follows once places have coordinates.")} <span className="pb">E5</span>
            </div>
          )}
        </div>
      )}
      {pic.epochs.length > 0 && (
        <div className="band" title={t("The most frequent region of each generation")}>
          {pic.epochs.map((e, i) => {
            const { title, ...on } = leap({ view, sel: { region: atLevel(e.region), range: [e.from, e.to] } });
            return (
              <span key={e.from} style={{ flexGrow: e.to - e.from + 1, background: `var(--sx-series-${(i % 6) + 1})` }} title={`${e.region} · ${e.from === first ? "" : `${e.from}–`}${e.to} · ${title}`} {...on}>
                {e.region}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
