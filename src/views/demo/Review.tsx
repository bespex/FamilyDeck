// What needs clarifying after an import: uncertain matches, people missing from the new file,
// implausible dates, gaps, places without coordinates. The findings are computed from the demo data;
// the decisions (same, different, assign) come with the re-import in E3.

import { MapPin, TriangleAlert } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { govInfo, inTauri } from "../../backend";
import { Card, HBars, NoteButton } from "../../components/Charts";
import { data, dataRev, fullData, timeWindow, type PlaceWhy } from "../../data";
import { lonLat } from "../../map/project";
import { REVIEW_HELP, REVIEW_KINDS, reviewItems, reviewOf } from "../../review";
import { life, nm, person } from "../../select";
import { t, yearText } from "../../i18n";
import { update, useApp } from "../../store";
import { decidePlace, locatePlace } from "../../actions";
import { PlaceModeSwitch } from "../../components/Selection";

export function ReviewTools() {
  return (
    <>
      <PlaceModeSwitch />
      <button className="act" data-plan={t("Set the rules of the review (E3)")}>
        {t("Rules")}
      </button>
    </>
  );
}

/** Place texts FamilyDeck did not merge on its own (docs/orte.md section 4): those that fit several
 *  places, with the one the other places of their people point to first, and those found by a near
 *  name. The user's word is kept in `usr_place` and survives every import. */
function PlacesToCheck() {
  const { PLACES, placeDoubts = [], places, P } = data();
  const near = places.filter((p) => p.approx);
  const vague = places.filter((p) => p.vague).length;
  const where = (id: string) => {
    const p = PLACES[id];
    return p ? [p.name, p.levels?.region, p.levels?.land].filter(Boolean).join(", ") : "?";
  };
  const place = (id: string) => ({ className: "lnk", onClick: () => update({ inspect: { type: "place", id }, inspOpen: true }) });
  // The candidate whose district or land the other places of the same people name most often
  const ranked = (d: { place: string; candidates: string[] }) => {
    const levels = P.filter((p) => p.places.has(d.place)).flatMap((p) => [...p.places].filter((x) => x !== d.place).map((x) => PLACES[x]?.levels ?? {}));
    const score = (c: string) => {
      const lv = PLACES[c]?.levels ?? {};
      return levels.filter((o) => (lv.region && o.region === lv.region) || (lv.land && o.land === lv.land)).length;
    };
    return d.candidates.map((c) => ({ c, n: score(c) })).sort((a, b) => b.n - a.n);
  };
  return (
    <Card
      title={t("Places to check")}
      span="s6"
      foot={vague ? t("{n} place texts name only a region; they count for the region, not as a place.", { n: vague }) : undefined}
    >
      {placeDoubts.length + near.length === 0 && <div className="unc">{t("nothing found")}</div>}
      {placeDoubts.slice(0, 40).map((d) => {
        const cs = ranked(d);
        return (
          <div className="rrow" key={d.place}>
            <span className="grow">
              <span {...place(d.place)}>{PLACES[d.place]?.full ?? PLACES[d.place]?.name}</span>
              <br />
              <span className="unc">{t("is the same place as")}</span>
              <span className="line" style={{ flexWrap: "wrap", marginTop: 3 }}>
                {cs.map(({ c, n }, i) => (
                  <button key={c} className={`btn ${i === 0 && n > 0 ? "on" : ""}`} onClick={() => void decidePlace(d.place, c)} title={i === 0 && n > 0 ? t("Proposal: the other places of these people lie there") : undefined}>
                    {where(c)}
                  </button>
                ))}
                <button className="btn" onClick={() => void decidePlace(d.place, d.place)}>
                  {t("a place of its own")}
                </button>
              </span>
            </span>
          </div>
        );
      })}
      {near.slice(0, 20).map((p) => (
        <div className="rrow" key={p.id}>
          <span className="grow">
            <span {...place(p.id)}>{p.full ?? p.name}</span>
            <br />
            <span className="unc">{t("read with a near name: {r}", { r: [p.levels?.region, p.levels?.land].filter(Boolean).join(", ") || "?" })}</span>
          </span>
        </div>
      ))}
    </Card>
  );
}

/** Places the gazetteer knows several of (docs/orte.md section 10, stage 3): FamilyDeck took the one
 *  nearest to the family's other places; the user confirms it or picks another. Places it does not
 *  know at all are counted: they stay off the map. */
function WhereItLies() {
  const { places, P } = data();
  const unsure = places.filter((p) => p.unsure && p.options?.length);
  const missing = places.filter((p) => !p.vague && p.lat == null).length;
  const people = (id: string) => P.filter((p) => p.places.has(id)).length;
  const rows = unsure.map((p) => ({ p, n: people(p.id) })).sort((a, b) => b.n - a.n);
  const open = (id: string) => update({ inspect: { type: "place", id }, inspOpen: true });
  return (
    <Card
      title={t("Where does it lie?")}
      span="s6"
      foot={
        missing ? (
          <>
            {t("{n} places are in no place directory and stay off the map.", { n: missing })}{" "}
            <span className="lnk" onClick={() => update({ dialog: "gov" })}>
              {t("Mini-GOV …")}
            </span>
          </>
        ) : undefined
      }
    >
      {rows.length === 0 && <div className="unc">{t("nothing found")}</div>}
      {rows.slice(0, 40).map(({ p, n }) => (
        <div className="rrow" key={p.id}>
          <span className="grow">
            <span className="lnk" onClick={() => open(p.id)}>
              {p.full ?? p.name}
            </span>{" "}
            <span className="unc">{t("{n} people", { n })}</span>
            <br />
            <span className="unc">{t("lies in")}</span>
            <span className="line" style={{ flexWrap: "wrap", marginTop: 3 }}>
              {p.options!.map((o, i) => (
                <button
                  key={o.gn}
                  className={`btn ${i === 0 ? "on" : ""}`}
                  title={i === 0 ? t("Taken for now: nearest to the family's other places") : undefined}
                  onClick={() => void locatePlace(p.id, [o.lat, o.lon])}
                >
                  {o.within.slice(0, 2).join(", ") || `${o.lat.toFixed(2)}, ${o.lon.toFixed(2)}`}
                </button>
              ))}
            </span>
          </span>
        </div>
      ))}
    </Card>
  );
}

/** Every place text beside the place FamilyDeck put it in (docs/orte.md section 10): the merged ones
 *  first, so what was decided can be checked; a click opens the place, where it can be kept apart. */
function TextsAndPlaces() {
  const { placeTexts = [] } = data();
  const [q, setQ] = useState("");
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const size: Record<string, number> = {};
  placeTexts.forEach((x) => (size[x.place] = (size[x.place] ?? 0) + 1));
  const rows = placeTexts
    .filter((x) => words.every((w) => `${x.text} ${x.name}`.toLowerCase().includes(w)))
    .sort((a, b) => size[b.place] - size[a.place] || a.name.localeCompare(b.name) || a.text.localeCompare(b.text));
  const open = (id: string) => update({ inspect: { type: "place", id }, inspOpen: true });
  return (
    <Card title={t("Place texts and places")} span="s6" foot={t("{n} place texts, {m} places", { n: placeTexts.length, m: Object.keys(size).length })}>
      <input className="field" placeholder={t("Find a place …")} value={q} onChange={(e) => setQ(e.target.value)} style={{ width: "100%", marginBottom: 6 }} />
      <div style={{ maxHeight: 360, overflow: "auto" }}>
        <table className="ptab">
          <tbody>
            {rows.slice(0, 300).map((x, i) => (
              <tr key={x.id} className={i > 0 && rows[i - 1].place === x.place ? "same" : ""}>
                <td>
                  <span className="lnk" onClick={() => open(x.place)}>
                    {i > 0 && rows[i - 1].place === x.place ? "" : x.name}
                  </span>
                </td>
                <td className="unc">{x.text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > 300 && <div className="foot">{t("and {n} more", { n: rows.length - 300 })}</div>}
    </Card>
  );
}

export function Review() {
  const { demo, reviewKind } = useApp();
  const { P, PI, PLACES } = data();
  const all = reviewItems();
  const items = reviewKind ? all.filter((i) => i.kind === reviewKind) : all;
  // A long list says no more than its first part; the count stands in the filter above it
  const SHOWN = 60;
  // The demo shows what a re-import will ask; a real project has had one import only
  const candidates = demo ? [P[120], P[640], P[1210]].filter(Boolean) : [];
  const gone = demo ? P[333] : undefined;
  // Places people lived at that the map cannot show, by how many events name them
  const off = demo ? [] : unplaced();
  // Invented spellings, as place names in real files look
  const places: [string, string][] = [
    ["Kirchspiel Wiewel, Kr. Warendorf", t("Proposal of GOV: {p}", { p: "Kirchspiel Vorhelm (92 %)" })],
    ["Gr. Schwansfeld, Ostpr.", t("Proposal of GOV: {p}", { p: "Groß Schwansfeld, Kr. Bartenstein" })],
    ["Hohenstein Ostpreussen", t("Proposal: {p}", { p: "Olsztynek (PL), früher Hohenstein" })],
    ["Neudorf", t("ambiguous: {n} places", { n: 214 })],
  ];
  return (
    <div className="grid">
      <Card title={t("Match uncertain")} icon={<TriangleAlert size={16} />} span="s8" foot={t("From the last import. Confirmed matches also hold for later imports.")}>
        {!demo && <div className="unc" data-plan={t("Recognising people again at a re-import (E3)")}>{t("Nothing to decide yet: questions arise when a new version of the file is brought in.")} <span className="pb">E3</span></div>}
        {candidates.map((p, i) => (
          <div className="cand" key={p.id}>
            <div>
              <span className="cap">{t("so far")}</span>{" "}
              <span className="lnk" {...person(p.id)}>
                {nm(p)}
              </span>
              <br />
              <span className="unc">
                {life(p)} · {p.bp ? PLACES[p.bp].name : "?"}
              </span>
            </div>
            <div>
              <span className="cap">{t("new file")}</span> {p.given.split(" ")[0]} {p.sur}
              {i === 1 ? "-Hölscher" : ""}
              <br />
              <span className="unc">
                {i === 0 ? t("c. {y}", { y: p.by ?? 0 }) : (p.by ?? 0) + (i === 2 ? 2 : 0)} · {p.bp ? PLACES[p.bp].name : "?"}
              </span>
            </div>
            <div style={{ textAlign: "right" }}>
              <span className="sc">{[78, 64, 71][i]} %</span>
              <div className="line" style={{ justifyContent: "flex-end" }}>
                <button className="btn" data-plan={t("Confirm as the same person (E3)")}>
                  {t("same")}
                </button>
                <button className="btn" data-plan={t("Keep as two different people (E3)")}>
                  {t("different")}
                </button>
              </div>
            </div>
          </div>
        ))}
      </Card>
      {gone && (
        <Card title={t("Missing from the new file")} span="s4" foot={t("Probably merged in Ancestry.")}>
          <div className="rrow">
            <span className="grow">
              <span className="lnk" {...person(gone.id)}>
                {nm(gone)}
              </span>{" "}
              <span className="unc">{life(gone)}</span>
              <br />
              <span className="unc">{t("has 1 annotation and a tag of yours; both are kept")}</span>
            </span>
          </div>
          <div className="line">
            <button className="btn" data-plan={t("Assign to a person of the new file (E3)")}>
              {t("assign …")}
            </button>
            <button className="btn" data-plan={t("Keep as “missing” (E3)")}>
              {t("keep")}
            </button>
            <button className="btn" data-plan={t("Delete together with your own data (E3)")}>
              {t("delete")}
            </button>
          </div>
        </Card>
      )}
      <Card id="review-found" title={t("Implausible")} span="s6">
        {all.length > 0 && (
          <div className="line" style={{ marginBottom: 8 }}>
            <button className={`btn ${reviewKind ? "" : "on"}`} onClick={() => update({ reviewKind: null })}>
              {t("All")} {all.length}
            </button>
            {REVIEW_KINDS.map((k) => [k, all.filter((i) => i.kind === k).length] as const).filter(([, n]) => n).map(([k, n]) => (
              <button key={k} className={`btn ${reviewKind === k ? "on" : ""}`} onClick={() => update({ reviewKind: k })} title={t(REVIEW_HELP[k] ?? "")}>
                {t(k)} {n}
              </button>
            ))}
          </div>
        )}
        {items.length ? (
          items.slice(0, SHOWN).map((i, n) => (
            <div className="rrow" key={n}>
              <span className="grow">
                <span className="lnk" {...person(i.p)}>
                  {nm(PI[i.p])}
                </span>{" "}
                <span className="unc">{life(PI[i.p])}</span>
                <br />
                {t(i.key, i.values)}
              </span>
              <NoteButton kind="Fact" label={`${nm(PI[i.p])}: ${t(i.key, i.values)}`} refId={i.p} />
            </div>
          ))
        ) : (
          <div className="unc">{t("nothing found")}</div>
        )}
        {items.length > SHOWN && <div className="foot">{t("and {n} more", { n: items.length - SHOWN })}</div>}
      </Card>
      <BeforeWindow />
      <Card title={t("Gaps")} span="s3" foot={t("Click: as filter")}>
        <HBars
          max={P.length / 4}
          items={[
            { label: t("without date of birth"), n: P.filter((p) => p.bq === "none").length, f: ["quality", "nobirth"] },
            { label: t("without place of birth"), n: P.filter((p) => !p.bp).length, f: ["quality", "noplace"] },
            { label: t("only an approximate date"), n: P.filter((p) => p.bq === "abt").length },
          ]}
        />
      </Card>
      {!demo && <PlacesToCheck />}
      {!demo && <WhereItLies />}
      {!demo && <PlaceFindings />}
      {!demo && <TextsAndPlaces />}
      <Card title={t("Places without coordinates")} span="s3" own>
        {!demo && <GovHint off={off} />}
        {!demo && (
          <>
            <div className="unc">{off.length ? t("{n} places with {e} events are missing on the map.", { n: off.length, e: off.reduce((a, x) => a + x.n, 0) }) : t("Every place has coordinates.")}</div>
            {off.slice(0, 8).map((x) => (
              <div className="rrow" key={x.id}>
                <span className="grow lnk" onClick={() => update({ inspect: { type: "place", id: x.id }, inspOpen: true })}>
                  {x.name}
                </span>
                <span className="n">{x.n}</span>
              </div>
            ))}
          </>
        )}
        {(demo ? places : []).map(([name, proposal]) => (
          <div className="rrow" key={name}>
            <span className="grow">
              {name}
              <br />
              <span className="unc">{proposal}</span>
            </span>
            <button className="ib" data-plan={t("Confirm a place or set it on the map (E10)")}>
              <MapPin size={14} />
            </button>
          </div>
        ))}
      </Card>
    </div>
  );
}

/** The findings about people the time window hides (T111): "Prüfen" alone sees everyone. They are
 *  not in the views, so their names lead nowhere; the window can be changed from here. */
function BeforeWindow() {
  const w = timeWindow();
  const rev = dataRev();
  const found = useMemo(() => {
    if (!w) return null;
    const all = fullData();
    const shown = data().PI;
    return { items: reviewOf(all).filter((i) => !shown[i.p]), PI: all.PI };
  }, [w?.from, rev]);
  if (!w || !found) return null;
  const SHOWN = 30;
  const kinds = REVIEW_KINDS.map((k) => [k, found.items.filter((i) => i.kind === k).length] as const).filter(([, n]) => n);
  return (
    <Card title={t("Before {year} (hidden)", { year: yearText(w.from) })} span="s6" foot={<button className="lnk" onClick={() => update({ dialog: "window" })}>{t("Change the time window …")}</button>}>
      <div className="unc" style={{ marginBottom: 8 }}>
        {found.items.length ? t("{n} findings about people the time window hides:", { n: found.items.length }) : t("Nothing found about the people the time window hides.")}{" "}
        {kinds.map(([k, n]) => `${t(k)} ${n}`).join(" · ")}
      </div>
      {found.items.slice(0, SHOWN).map((i, n) => (
        <div className="rrow" key={n}>
          <span className="grow">
            {nm(found.PI[i.p])} <span className="unc">{life(found.PI[i.p])}</span>
            <br />
            {t(i.key, i.values)}
          </span>
        </div>
      ))}
      {found.items.length > SHOWN && <div className="foot">{t("and {n} more", { n: found.items.length - SHOWN })}</div>}
    </Card>
  );
}

/** What each finding says, in the order they are shown: where the data contradict themselves first. */
const WHY: [PlaceWhy, string][] = [
  ["contradicted", "The land or district the text names fits no place of this name: the text may name the wrong one."],
  ["landscape", "Far from the other places naming the same landscape: one spelling may name a district elsewhere."],
  ["unknown_district", "Found only a place whose district is unknown, while the text names one."],
  ["far", "The text names nothing the directories know, and the places of its name lie far from the family: no location until you choose one."],
  ["bare", "The text names nothing the directories know, and only a hamlet carries the name: perhaps a region or a town the directories lack."],
  ["beside", "Missing in the place directories: lies at the place its text names next."],
  ["district", "Missing in the place directories: lies in the middle or the town of its district."],
];

/** Places whose position the data leave open, by why (docs/orte.md, "Regelsatz"): good findings,
 *  since most of them say that the texts contradict themselves or name a place no directory knows. */
function PlaceFindings() {
  const { places, P } = data();
  const people = (id: string) => P.filter((p) => p.places.has(id)).length;
  const open = (id: string) => update({ inspect: { type: "place", id }, inspOpen: true });
  const groups = WHY.map(([why, say]) => ({ why, say, rows: places.filter((p) => p.why === why).map((p) => ({ p, n: people(p.id) })).sort((a, b) => b.n - a.n) })).filter((g) => g.rows.length);
  return (
    <Card title={t("Findings on places")} span="s6" foot={t("A finding is no error: it shows where a text and the place directories leave the position open. Each place can be confirmed or moved in its details.")}>
      {!groups.length && <div className="unc">{t("nothing found")}</div>}
      {groups.map((g) => (
        <div key={g.why} className="pfind">
          <div className="unc">
            {t(g.say)} <b>{g.rows.length}</b>
          </div>
          {g.rows.slice(0, 6).map(({ p, n }) => (
            <div className="rrow" key={p.id}>
              <span className="grow lnk" onClick={() => open(p.id)} title={p.full ?? p.name}>
                {p.name}
                {p.near && <span className="unc"> · {t("at {p}", { p: p.near })}</span>}
              </span>
              <span className="n" title={t("{n} people", { n })}>{n}</span>
            </div>
          ))}
          {g.rows.length > 6 && <div className="unc">{t("and {n} more", { n: g.rows.length - 6 })}</div>}
        </div>
      ))}
    </Card>
  );
}

/** The countries of the gazetteer FamilyDeck ships (tools/geonames.mjs), by the directory's name. */
const SHIPPED = ["Deutschland", "Polen", "Tschechien", "Österreich", "Niederlande", "Dänemark"];

/** Without the Mini-GOV, places outside the shipped countries cannot be found: say so where they
 *  are missing, with the way to set it up. */
function GovHint({ off }: { off: { id: string }[] }) {
  const [installed, setInstalled] = useState<boolean | null>(null);
  useEffect(() => {
    if (inTauri) void govInfo().then((g) => setInstalled(!!g));
  }, []);
  if (installed !== false || !off.length) return null;
  const { PLACES } = data();
  const abroad = off.filter((x) => {
    const c = PLACES[x.id]?.levels?.country ?? PLACES[x.id]?.levels?.state;
    return !c || !SHIPPED.includes(c);
  }).length;
  return (
    <div className="govhint">
      {t("Without the Mini-GOV FamilyDeck knows places in Germany, Poland, Czechia, Austria, the Netherlands and Denmark only; {n} of the missing places may lie elsewhere (the USA, France, Sweden …).", { n: abroad })}{" "}
      <button className="btn" onClick={() => update({ dialog: "gov" })}>
        {t("Set up the place directory")}
      </button>
    </div>
  );
}

/** Places named by events that have no coordinates, most events first. */
function unplaced(): { id: string; name: string; n: number }[] {
  const d = data(), n = new Map<string, number>();
  d.P.forEach((p) => p.ev.forEach((e) => e.pl && e.t !== "OCCU" && !lonLat(d.PLACES, e.pl) && n.set(e.pl, (n.get(e.pl) ?? 0) + 1)));
  return [...n].map(([id, k]) => ({ id, name: d.PLACES[id]?.name ?? id, n: k })).sort((a, b) => b.n - a.n);
}
