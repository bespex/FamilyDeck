// The sheet "About this place" (docs/konsolidierung.md, section 4.2): all FamilyDeck knows about one
// place, to read. Where it lies and how sure that is, what it belongs to and when that existed, how
// the file and the directories name it, who was there, and where to read on. The later workbench
// for correcting places is this sheet with handles.
import { useEffect, useState } from "react";
import { ExternalLink, LoaderCircle, MapPin, Search, TriangleAlert, Users } from "lucide-react";
import { decidePlace, locatePlace, saveUserFix } from "../actions";
import { openPlaceLink, placeInfo, type PlaceInfo, type PlaceLink, type PlaceSource, type PlaceUnit } from "../backend";
import { data, type Data } from "../data";
import { fmt, lang, t } from "../i18n";
import { lonLat } from "../map/project";
import { formatPlace } from "../placeRule";
import { reviewItems } from "../review";
import { addFilter, filter, life, mapServiceItems, nm, openPerson } from "../select";
import { toast, update, useApp } from "../store";
import { Dlg } from "./Dlg";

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

/** Compact timeline comparing the place's dated events against the existence spans of its units (T73). */
function BelongingTimeline({
  levels,
  eventYears,
}: {
  levels: { level: string; written: string; unit: PlaceUnit | null; landscape: boolean; within: PlaceUnit[] }[];
  eventYears: number[];
}) {
  const nowYear = new Date().getFullYear();
  const rows: { label: string; from: number | null; to: number | null; mismatch: boolean }[] = [];
  const seen = new Set<string>();
  for (const l of levels) {
    if (l.landscape) continue;
    const u = l.unit;
    if (u && (u.from != null || u.to != null)) {
      const key = `${u.name}:${u.from}:${u.to}`;
      if (!seen.has(key)) {
        seen.add(key);
        const mismatch = eventYears.some((y) => (u.from != null && y < u.from) || (u.to != null && y > u.to));
        rows.push({ label: u.name, from: u.from, to: u.to, mismatch });
      }
    }
    for (const w of l.within) {
      if (w.from == null && w.to == null) continue;
      const key = `${w.name}:${w.from}:${w.to}`;
      if (!seen.has(key)) {
        seen.add(key);
        rows.push({ label: w.name, from: w.from, to: w.to, mismatch: false });
      }
    }
  }
  if (!rows.length || !eventYears.length) return null;

  const allPoints = [...eventYears, ...rows.flatMap((r) => [r.from, r.to]).filter((x): x is number => x != null)];
  const minY = Math.min(...allPoints, 1800);
  const maxY = Math.max(...allPoints, nowYear);
  const span = Math.max(10, maxY - minY);
  const pct = (y: number) => Math.max(0, Math.min(100, ((y - minY) / span) * 100));

  return (
    <div className="ps-tl" aria-label={t("Timeline of belonging")}>
      <div className="ps-tl-row">
        <span className="ps-tl-lbl">{t("Events")}</span>
        <div className="ps-tl-track">
          {eventYears.map((y, i) => (
            <i key={i} className="ps-tl-ev" style={{ left: `${pct(y)}%` }} title={String(y)} />
          ))}
        </div>
      </div>
      {rows.map((r, i) => {
        const left = pct(r.from ?? minY);
        const right = pct(r.to ?? maxY);
        return (
          <div key={i} className="ps-tl-row">
            <span className={`ps-tl-lbl ${r.mismatch ? "warn" : ""}`} title={r.label}>
              {r.label}
            </span>
            <div className="ps-tl-track">
              <span
                className={`ps-tl-bar ${r.mismatch ? "warn" : ""}`}
                style={{ left: `${left}%`, width: `${Math.max(1.5, right - left)}%` }}
                title={`${r.label}: ${r.from ?? "?"}–${r.to ?? ""}`}
              />
            </div>
          </div>
        );
      })}
      <div className="ps-tl-axis">
        <span>{minY}</span>
        <span>{Math.round((minY + maxY) / 2)}</span>
        <span>{maxY}</span>
      </div>
    </div>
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

/** A place can go while its sheet is open: joined with another one, or left out by a new import. */
export function PlaceSheet({ id }: { id: string }) {
  useApp();
  const pl = data().PLACES[id];
  return pl ? <Sheet key={id} id={id} pl={pl} /> : null;
}

function Sheet({ id, pl }: { id: string; pl: Data["PLACES"][string] }) {
  const { demo, placeRule } = useApp();
  const d = data();
  const [info, setInfo] = useState<PlaceInfo | null | "wait">("wait");
  useEffect(() => {
    let gone = false;
    setInfo("wait");
    placeInfo(id).then((x) => gone || setInfo(x), () => gone || setInfo(null));
    return () => void (gone = true);
  }, [id]);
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
  const stdForm = formatPlace(pl, placeRule, ys);
  const close = () => update({ dialog: null });

  // Direct place editing handles (T72, D56): candidate assignment, location choice, manual coordinates,
  // and corrected display name. All saved in `usr_place` / `usr_fix`, never touching the GEDCOM file.
  const doubt = (d.placeDoubts ?? []).find((x) => x.place === id) ?? null;
  const [doubtChoice, setDoubtChoice] = useState<string>(doubt?.candidates[0] ?? id);
  const [optChoice, setOptChoice] = useState<string>(pl.options?.[0] ? String(pl.options[0].gn) : "");
  const [coordInput, setCoordInput] = useState<string>(at ? `${at[1].toFixed(4)}, ${at[0].toFixed(4)}` : "");
  const [nameInput, setNameInput] = useState<string>(pl.name);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDoubtChoice(doubt?.candidates[0] ?? id);
    setOptChoice(pl.options?.[0] ? String(pl.options[0].gn) : "");
    setCoordInput(at ? `${at[1].toFixed(4)}, ${at[0].toFixed(4)}` : "");
    setNameInput(pl.name);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, pl.name]);

  // Open review findings referencing this place (back-references into Review)
  const placeFindings = reviewItems().filter((r) => r.place === id);

  const saveCoords = async () => {
    const m = coordInput.trim().match(/^(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)$/);
    if (!m) {
      toast(t("Enter latitude and longitude as two numbers, e.g. 52.52, 13.40"));
      return;
    }
    const lat = Number(m[1]);
    const lon = Number(m[2]);
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      toast(t("Coordinates out of range"));
      return;
    }
    setBusy(true);
    await locatePlace(id, [lat, lon]);
    setBusy(false);
  };

  const saveName = async () => {
    const next = nameInput.trim();
    if (!next || next === pl.name) return;
    setBusy(true);
    await saveUserFix({
      entity: id,
      targetKind: "place",
      targetKey: "",
      field: "corrected",
      originalValue: pl.full ?? pl.name,
      newValue: next,
      certainty: "proven",
      reasonKind: "manual",
      reasonText: "",
      ruleId: null,
    });
    setBusy(false);
  };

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
          <h4 className="cap">{t("Standard form (place rule)")}</h4>
          <div className="kv">
            <span>{t("Preview")}</span>
            <span>
              <b>{stdForm.text}</b>
              {stdForm.modernFallback && (
                <span className="ps-tag" title={t("No historical unit covering all events is known offline; showing modern unit.")}>
                  {t("today")}
                </span>
              )}
            </span>
          </div>
        </div>
        <div className="sec">
          <h4 className="cap">{t("What it belongs to")}</h4>
          <p className="sec-note">{t("Units named by the file with their years of existence compared to the events at this place.")}</p>
          {levels.length ? (
            <>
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
              <BelongingTimeline levels={levels} eventYears={ys} />
              {stdForm.anachronisms.length > 0 && (
                <div className="ps-anach">
                  {stdForm.anachronisms.map((a) => (
                    <div key={`${a.level}:${a.unit}`} className="ps-anach-row">
                      <TriangleAlert size={13} />
                      <span>
                        <b>{a.unit}</b> ({a.from ?? "?"}–{a.to ?? ""}):{" "}
                        {t("{n} events lie outside this span ({from}–{to})", { n: fmt(a.count), from: a.minEventYear, to: a.maxEventYear })}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <span className="unc">{t("The file names nothing this place lies in.")}</span>
          )}
          {pl?.levels?.room && (
            <div className="kv">
              <span className="kvp">
                <span>{t("Area")}</span>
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
                {fmt(here.length)} {ys.length > 0 && `(${Math.min(...ys)}–${Math.max(...ys)})`} · <strong className="rev-num">{fmt(people.size)}</strong> {t("people")}{" "}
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
              {people.size > 0 && (
                <>
                  <span>{t("People")}</span>
                  <span className="rev-ppl">
                    {[...people].slice(0, 6).map((pid) => {
                      const q = d.PI[pid];
                      if (!q) return null;
                      return (
                        <button key={pid} className="lnk" onClick={() => (openPerson(pid), close())}>
                          {nm(q)} <span className="unc">({life(q)})</span>
                        </button>
                      );
                    })}
                    {people.size > 6 && <span className="unc">+{fmt(people.size - 6)}</span>}
                    <button className="olink" onClick={() => (addFilter("place", id, "people"), close())}>
                      <Users size={12} />
                      {t("Show in People")}
                    </button>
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
        {!demo && (
          <div className="sec">
            <h4 className="cap">{t("Consolidate place")}</h4>
            <p className="sec-note">{t("Decisions are saved in the project (usr_place / usr_fix), appear in the log and leave the GEDCOM file unchanged.")}</p>

            {doubt && (
              <div className="ps-edit">
                <label>{t("Choose assignment")}</label>
                <div className="ps-row">
                  <select className="field" value={doubtChoice} onChange={(e) => setDoubtChoice(e.target.value)}>
                    {[...new Set(doubt.candidates)].map((cid) => {
                      const cp = d.PLACES[cid];
                      const base = cp?.full ?? cp?.name ?? cid;
                      const ppl = d.P.filter((p) => p.places.has(cid)).length;
                      return (
                        <option key={cid} value={cid}>
                          {ppl > 0 ? `${base} (${t("{n} people", { n: fmt(ppl) })})` : base}
                        </option>
                      );
                    })}
                    <option value={id}>{t("a place of its own")}</option>
                  </select>
                  <button
                    className="btn pri"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await decidePlace(id, doubtChoice);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    {busy && <LoaderCircle size={14} className="spin" />}
                    {t("Save assignment")}
                  </button>
                </div>
              </div>
            )}

            {pl.unsure && pl.options && pl.options.length > 0 && (
              <div className="ps-edit">
                <label>{t("Choose location")}</label>
                <div className="ps-row">
                  <select className="field" value={optChoice} onChange={(e) => setOptChoice(e.target.value)}>
                    {pl.options.map((o) => {
                      const coord = `${Math.abs(o.lat).toFixed(3)}° ${o.lat >= 0 ? "N" : "S"}, ${Math.abs(o.lon).toFixed(3)}° ${o.lon >= 0 ? "E" : "W"}`;
                      return (
                        <option key={o.gn} value={String(o.gn)}>
                          {o.within.length ? `${o.within.join(", ")} (${coord})` : coord}
                        </option>
                      );
                    })}
                  </select>
                  <button
                    className="btn pri"
                    disabled={busy || !optChoice}
                    onClick={async () => {
                      const opt = pl.options?.find((o) => String(o.gn) === optChoice);
                      if (!opt) return;
                      setBusy(true);
                      try {
                        await locatePlace(id, [opt.lat, opt.lon]);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    {busy && <LoaderCircle size={14} className="spin" />}
                    {t("Save location")}
                  </button>
                </div>
              </div>
            )}

            <div className="ps-edit">
              <label>{t("Location by hand (latitude, longitude)")}</label>
              <div className="ps-row">
                <input className="field" value={coordInput} onChange={(e) => setCoordInput(e.target.value)} placeholder="52.5200, 13.4050" />
                <button className="btn" disabled={busy || !coordInput.trim()} onClick={() => void saveCoords()}>
                  {busy && <LoaderCircle size={14} className="spin" />}
                  {t("Save location")}
                </button>
              </div>
            </div>

            <div className="ps-edit">
              <label>{t("Name in reading “Corrected”")}</label>
              <div className="ps-row">
                <input className="field" value={nameInput} onChange={(e) => setNameInput(e.target.value)} />
                <button className="btn" disabled={busy || !nameInput.trim() || nameInput.trim() === pl.name} onClick={() => void saveName()}>
                  {busy && <LoaderCircle size={14} className="spin" />}
                  {t("Save decision")}
                </button>
              </div>
            </div>
          </div>
        )}

        {placeFindings.length > 0 && (
          <div className="sec">
            <h4 className="cap">{t("Open review findings")}</h4>
            <div className="ps-findings">
              {placeFindings.slice(0, 8).map((f) => (
                <button
                  key={f.findingKey}
                  className="lnk ps-fitem"
                  onClick={() => {
                    close();
                    update({ view: "review", reviewKind: f.kind });
                  }}
                >
                  <TriangleAlert size={13} />
                  <span>
                    <b>{t(f.kind)}</b> · {d.PI[f.p] ? nm(d.PI[f.p]) : f.p}
                  </span>
                </button>
              ))}
              {placeFindings.length > 8 && <span className="unc">{t("and {n} more", { n: placeFindings.length - 8 })}</span>}
            </div>
          </div>
        )}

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
