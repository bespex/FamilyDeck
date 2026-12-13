// The sheet "About this place" (docs/konsolidierung.md, section 4.2): all FamilyDeck knows about one
// place, to read. Where it lies and how sure that is, what it belongs to and when that existed, how
// the file and the directories name it, who was there, and where to read on. The later workbench
// for correcting places is this sheet with handles.
import { useEffect, useState } from "react";
import { ExternalLink, MapPin, Search } from "lucide-react";
import { openPlaceLink, placeInfo, type PlaceInfo, type PlaceLink, type PlaceSource, type PlaceUnit } from "../backend";
import { data } from "../data";
import { fmt, lang, t } from "../i18n";
import { lonLat } from "../map/project";
import { addFilter, filter, mapServiceItems, nm } from "../select";
import { toast, update, useApp } from "../store";
import { Dlg } from "./Overlays";

const LEVELS: Record<string, string> = { region: "District or landscape", land: "Province", state: "State" };
const years = (u: { from: number | null; to: number | null }) => (u.from != null || u.to != null ? `${u.from ?? "?"}–${u.to ?? ""}` : "");

/** A link out: a page that is known to exist, or a search (which says so). Only `out` leaves. */
function Out({ service, out, label, search }: { service: PlaceLink; out: string; label: string; search?: boolean }) {
  return (
    <button className="olink" title={t(search ? "Opens the search of the service for “{x}” in the browser" : "Opens the page in the browser; only “{x}” goes out", { x: out })} onClick={() => void openPlaceLink(service, out, lang).catch((e) => toast(String(e)))}>
      {search ? <Search size={13} /> : <ExternalLink size={13} />}
      {label}
    </button>
  );
}

function Unit({ u }: { u: PlaceUnit }) {
  return (
    <>
      {u.name} {years(u) && <span className="unc">{years(u)}</span>}
    </>
  );
}

function SourceRows({ title, src, link }: { title: string; src: PlaceSource; link: PlaceLink }) {
  return (
    <>
      <span>{title}</span>
      <span>
        {src.names.join(" · ")}
        <span className="unc">
          {" "}
          · {src.kind}
          {src.zip ? ` · ${src.zip}` : ""}
          {src.units.length ? ` · ${src.units.join(", ")}` : ""}
          {src.chosen ? "" : ` · ${t("the entry of this name at the same spot")}`}
        </span>{" "}
        <Out service={link} out={src.id} label={src.id} />
      </span>
    </>
  );
}

export function PlaceSheet({ id }: { id: string }) {
  const { demo } = useApp();
  const d = data(), pl = d.PLACES[id];
  const [info, setInfo] = useState<PlaceInfo | null | "wait">("wait");
  useEffect(() => {
    let gone = false;
    setInfo("wait");
    placeInfo(id).then((x) => gone || setInfo(x), () => gone || setInfo(null));
    return () => void (gone = true);
  }, [id]);
  if (!pl) return null;
  const known = info !== "wait" ? info : null;
  const at = lonLat(d.PLACES, id);
  // Who was here, over the whole project: the sheet is about the place, not about a selection
  const here = d.P.flatMap((p) => p.ev.filter((e) => e.pl === id).map((e) => ({ p, e })));
  const ys = here.map((x) => x.e.y).filter((y): y is number => y != null);
  const people = new Set(here.map((x) => x.p.id));
  const surnames = new Map<string, number>();
  for (const pid of people) {
    const s = d.PI[pid]?.sur;
    if (s) surnames.set(s, (surnames.get(s) ?? 0) + 1);
  }
  const top = [...surnames].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const first = here.filter((x) => x.e.y != null).sort((a, b) => a.e.y! - b.e.y!)[0];
  const texts: [string, number | null][] = known?.texts ?? (pl.texts ?? [pl.full ?? pl.name]).map((x) => [x, null]);
  const levels = known?.levels ?? Object.entries(pl.levels ?? (pl.region ? { region: pl.region } : {})).map(([level, written]) => ({ level, written: written as string, unit: null, landscape: false, within: [] }));
  const close = () => update({ dialog: null });
  return (
    <Dlg
      title={t("About {place}", { place: pl.name })}
      wide
      foot={<span className="info">{t("A link with an arrow opens a page that is known to exist. A search opens the service's search for the name; whether it finds the place is open. Only the name or the id goes out, and only when you click.")}</span>}
    >
      <div className="psheet">
        <div className="sec">
          <h4 className="cap">{t("Where it lies")}</h4>
          <div className="kv">
            <span>{t("Position")}</span>
            <span>
              {at ? `${at[1].toFixed(4)}° N, ${at[0].toFixed(4)}° E` : t("unknown: no directory has this place")}
              {at && (
                <span className="unc">
                  {" "}
                  · {pl.unsure ? t("unsure: {n} places of this name fit", { n: pl.options?.length ?? 0 }) : pl.near ? t("as {place}, which its text names next", { place: pl.near }) : t("sure")}
                </span>
              )}
            </span>
            {at && (
              <>
                <span>{t("Map services")}</span>
                <span className="olinks">
                  {mapServiceItems(at).map((x) => (
                    <button key={x.label} className="olink" onClick={x.run}>
                      <ExternalLink size={13} />
                      {x.label}
                    </button>
                  ))}
                </span>
              </>
            )}
          </div>
        </div>
        <div className="sec">
          <h4 className="cap">{t("What it belongs to")}</h4>
          <p className="sec-note">{t("These are the units the file names, with the years they existed. What the place belonged to at the time of an event is planned (consolidation).")}</p>
          {levels.length ? (
            <div className="kv">
              {levels.map((l) => (
                <span key={l.level} className="kvp">
                  <span>{t(l.landscape ? "Landscape" : (LEVELS[l.level] ?? l.level))}</span>
                  <span>
                    {l.unit ? <Unit u={l.unit} /> : l.written}
                    {l.unit && l.unit.name !== l.written && <span className="unc"> · {t("written “{x}”", { x: l.written })}</span>}
                    {l.within.length > 0 && (
                      <span className="unc">
                        {" "}
                        · {t("lay in")}{" "}
                        {l.within.map((w, i) => (
                          <span key={i}>
                            {i > 0 && ", "}
                            <Unit u={w} />
                          </span>
                        ))}
                      </span>
                    )}{" "}
                    {l.unit?.item && <Out service="wikipedia" out={l.unit.item} label="Wikipedia" />}
                  </span>
                </span>
              ))}
            </div>
          ) : (
            <span className="unc">{t("The file names nothing this place lies in.")}</span>
          )}
          {pl?.levels?.room && (
            <div className="kv">
              <span className="kvp">
                <span>{t("Room")}</span>
                <span>
                  <button className="lnk" {...filter("region", ["room", pl.levels.room])}>{pl.levels.room}</button>
                  <span className="unc"> · {t("{n} places", { n: Object.values(d.PLACES).filter((x) => x.room === pl.room).length })} · {t("computed from the coordinates, not named by the file")}</span>
                </span>
              </span>
            </div>
          )}
        </div>
        <div className="sec">
          <h4 className="cap">{t("How it is named")}</h4>
          <div className="kv">
            <span>{t("In the file")}</span>
            <span>
              {texts.map(([x, n], i) => (
                <span key={x} className="ptext">
                  {i > 0 && <br />}
                  {x} {n != null && <span className="unc">× {fmt(n)}</span>}
                </span>
              ))}
            </span>
            {known?.geonames && <SourceRows title="GeoNames" src={known.geonames} link="geonames" />}
            {known?.gov && <SourceRows title="GOV" src={known.gov} link="gov" />}
            {info === "wait" && (
              <>
                <span>{t("Directories")}</span>
                <span className="unc">{t("reading …")}</span>
              </>
            )}
            {info === null && !demo && (
              <>
                <span>{t("Directories")}</span>
                <span className="unc">{t("no entry for this place")}</span>
              </>
            )}
          </div>
        </div>
        <div className="sec">
          <h4 className="cap">{t("In this project")}</h4>
          {here.length ? (
            <div className="kv">
              <span>{t("Events")}</span>
              <span>
                {fmt(here.length)} {ys.length > 0 && `(${Math.min(...ys)}–${Math.max(...ys)})`} · {fmt(people.size)} {t("people")}{" "}
                <button className="olink" onClick={() => (addFilter("place", id), close())}>
                  <MapPin size={13} />
                  {t("As filter")}
                </button>
              </span>
              {first && (
                <>
                  <span>{t("First on record")}</span>
                  <span>
                    {nm(first.p)} <span className="unc">{first.e.y}</span>
                  </span>
                </>
              )}
              {top.length > 0 && (
                <>
                  <span>{t("Surnames")}</span>
                  <span>{top.map(([s, n]) => `${s} (${n})`).join(", ")}</span>
                </>
              )}
            </div>
          ) : (
            <span className="unc">{t("No event names this place.")}</span>
          )}
        </div>
        <div className="sec">
          <h4 className="cap">{t("Read on")}</h4>
          <div className="olinks">
            <Out service="wikipedia-search" out={pl.name} label={t("Search Wikipedia")} search />
            <Out service="genwiki-search" out={pl.name} label={t("Search GenWiki")} search />
            <Out service="meyers-search" out={pl.name} label={t("Search Meyers Gazetteer (German Empire, 1912)")} search />
          </div>
        </div>
      </div>
    </Dlg>
  );
}
