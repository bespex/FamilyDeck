// What needs clarifying after an import: uncertain matches, people missing from the new file,
// implausible dates, gaps, places without coordinates. The findings are computed from the demo data;
// the decisions (same, different, assign) come with the re-import in E3.

import { MapPin, TriangleAlert } from "lucide-react";
import { Card, HBars, NoteButton } from "../../components/Charts";
import { data } from "../../data";
import { life, nm, person, REVIEW_KINDS, reviewItems } from "../../demo/select";
import { t } from "../../i18n";
import { update, useApp } from "../../store";

export function ReviewTools() {
  return (
    <button className="act" data-plan={t("Set the rules of the review (E3)")}>
      {t("Rules")}
    </button>
  );
}

/** Place texts KinDeck did not merge on its own (docs/orte.md section 4): those that fit several
 *  places, and those found by a near name. Deciding comes with T39; until then the list says what waits. */
function PlacesToCheck() {
  const { PLACES, placeDoubts = [], places } = data();
  const near = places.filter((p) => p.approx);
  const vague = places.filter((p) => p.vague).length;
  const where = (id: string) => {
    const p = PLACES[id];
    return p ? [p.name, p.region].filter(Boolean).join(", ") : "?";
  };
  const place = (id: string) => ({ className: "lnk", onClick: () => update({ inspect: { type: "place", id } }) });
  return (
    <Card
      title={t("Places to check")}
      span="s6"
      foot={vague ? t("{n} place texts name only a region; they count for the region, not as a place.", { n: vague }) : undefined}
    >
      {placeDoubts.length + near.length === 0 && <div className="unc">{t("nothing found")}</div>}
      {placeDoubts.slice(0, 40).map((d) => (
        <div className="rrow" key={d.place}>
          <span className="grow">
            <span {...place(d.place)}>{PLACES[d.place]?.full ?? PLACES[d.place]?.name}</span>
            <br />
            <span className="unc">
              {t("could be")}{" "}
              {d.candidates.map((c, i) => (
                <span key={c}>
                  {i > 0 && " · "}
                  <span {...place(c)}>{where(c)}</span>
                </span>
              ))}
            </span>
          </span>
          <button className="btn" data-plan={t("Choose the place or keep it apart (T39)")}>
            {t("decide …")}
          </button>
        </div>
      ))}
      {near.slice(0, 20).map((p) => (
        <div className="rrow" key={p.id}>
          <span className="grow">
            <span {...place(p.id)}>{p.full ?? p.name}</span>
            <br />
            <span className="unc">{t("read with a near name: {r}", { r: p.region || "?" })}</span>
          </span>
        </div>
      ))}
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
  const noPlace = data().places.length;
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
      <Card title={t("Implausible")} span="s6">
        {all.length > 0 && (
          <div className="line" style={{ marginBottom: 8 }}>
            <button className={`btn ${reviewKind ? "" : "on"}`} onClick={() => update({ reviewKind: null })}>
              {t("All")} {all.length}
            </button>
            {REVIEW_KINDS.map((k) => [k, all.filter((i) => i.kind === k).length] as const).filter(([, n]) => n).map(([k, n]) => (
              <button key={k} className={`btn ${reviewKind === k ? "on" : ""}`} onClick={() => update({ reviewKind: k })}>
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
      <Card title={t("Gaps")} span="s3" foot={t("Click: as selection")}>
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
      <Card title={t("Places without coordinates")} span="s3" own>
        {!demo && <div className="unc" data-plan={t("Coordinates and proposals for places from GOV and Nominatim (E5)")}>{t("{n} places, none with coordinates yet.", { n: noPlace })} <span className="pb">E5</span></div>}
        {(demo ? places : []).map(([name, proposal]) => (
          <div className="rrow" key={name}>
            <span className="grow">
              {name}
              <br />
              <span className="unc">{proposal}</span>
            </span>
            <button className="ib" data-plan={t("Confirm a place or set it on the map (E5)")}>
              <MapPin size={14} />
            </button>
          </div>
        ))}
      </Card>
    </div>
  );
}
