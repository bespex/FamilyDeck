// Single-case finding detail pane for the Review view (split out of Review.tsx).

import { Columns2, ExternalLink, Glasses, LoaderCircle, MapPin, SlidersHorizontal, Users } from "lucide-react";
import { useState } from "react";
import { decidePlace, locatePlace, markFinding, reopenFinding } from "../../actions";
import { NoteButton } from "../../components/Charts";
import type { Data } from "../../data";
import { fmt, t } from "../../i18n";
import { lonLat } from "../../map/project";
import {
  fixOptionsFor,
  REVIEW_RULE_VERSION,
  SEVERITY_WORD,
  type FindingChange,
  type ReviewItem,
} from "../../review";
import { addFilter, life, mapServiceItems, nm, openPerson, openPlace, person } from "../../select";
import { explains } from "../../ai/finding";
import { explainFinding, update, useApp } from "../../store";
import { type Hit, type RuleGroup } from "./rules";

export function HitDetail({
  hit,
  rule,
  d,
  demo,
  status,
  change,
  onEdit,
  onCompare,
  choice,
  setChoice,
  where,
  govInstalled,
  unplacedCount,
  unplacedAbroad,
}: {
  hit: Hit;
  rule: RuleGroup;
  d: Data;
  demo: boolean;
  status: "open" | "cleared" | "deferred";
  change: FindingChange;
  onEdit: (item: ReviewItem) => void;
  onCompare: (c: { kind: "person" | "place"; leftId: string; rightId: string }) => void;
  choice: string | null;
  setChoice: (v: string | null) => void;
  where: (id: string) => string;
  govInstalled: boolean | null;
  unplacedCount: number;
  unplacedAbroad: number;
}) {
  const sevWord = hit.sev === "place" ? t("Place assignment") : t(SEVERITY_WORD[hit.sev]);
  const canFix = hit.kind === "review" && !hit.item.softOnly && fixOptionsFor(hit.item, d).length > 0;
  const { ai, people } = useApp();
  const [busyAct, setBusyAct] = useState<string | null>(null);
  const runBusy = async (key: string, fn: () => Promise<unknown>) => {
    setBusyAct(key);
    try {
      await fn();
    } finally {
      setBusyAct(null);
    }
  };
  // Second person involved in two-person family findings (parent or spouse), for side-by-side comparison
  const relatedPersonId = (() => {
    if (hit.kind !== "review" || !hit.item.family) return null;
    const f = d.FI[hit.item.family];
    if (!f) return null;
    const r = hit.item.ruleId;
    if (r === "born-before-mother" || r === "mother-age-at-birth") return f.w && f.w !== hit.item.p ? f.w : null;
    if (r === "born-before-father" || r === "father-age-at-birth") return f.h && f.h !== hit.item.p ? f.h : null;
    if (r === "born-after-parent-death") {
      const target = hit.item.key.includes("mother") ? f.w : f.h;
      return target && target !== hit.item.p ? target : null;
    }
    if (r === "sex-does-not-fit-role") {
      const other = f.h === hit.item.p ? f.w : f.h;
      return other && other !== hit.item.p ? other : null;
    }
    return null;
  })();

  return (
    <div className="rev-dinner">
      <div className="rev-kicker">
        <i className={`rev-dot d-${hit.sev}`} />
        <b>{rule.title}</b>
        <span className="mute">· {sevWord}</span>
      </div>
      <h2>{hit.title}</h2>
      <p className="rev-dsub">{hit.sub}</p>

      {/* Plain prose without boxes around it */}
      <p className="rev-lead">{rule.desc}</p>
      {change !== "none" && (
        <p className="sec-note rev-reopen-note">
          {change === "input_changed"
            ? t("Reopened because the underlying data changed since your last decision.")
            : t("Reopened because the review rule was updated; earlier clearance is not directly comparable.")}
        </p>
      )}

      {hit.kind === "review" && (
        <>
          <div className="sec">
            <h4 className="cap">{t("Affected data")}</h4>
            <div className="kv">
              <span>{t("Person")}</span>
              <span>
                <button className="lnk" {...person(hit.item.p)}>
                  {nm(d.PI[hit.item.p])} <span className="unc">({life(d.PI[hit.item.p])})</span>
                </button>
              </span>
              {hit.item.place && d.PLACES[hit.item.place] && (
                <>
                  <span>{t("Place")}</span>
                  <span>
                    <button className="lnk" onClick={() => openPlace(hit.item.place!)}>
                      {d.PLACES[hit.item.place].full ?? d.PLACES[hit.item.place].name}
                    </button>
                  </span>
                </>
              )}
              <span>{t("Finding")}</span>
              <span>{t(hit.item.key, hit.item.values)}</span>
            </div>
          </div>

          <div className="sec">
            <h4 className="cap">{t("What you can do")}</h4>
            {status !== "open" ? (
              <>
                <p className="sec-note">
                  {status === "cleared" ? t("Marked as cleared. The original data in the file remain unchanged.") : t("Deferred for later. Remains visible in the counts.")}
                </p>
                <div className="rev-do">
                  <button className="btn" disabled={busyAct !== null} onClick={() => void runBusy("reopen", () => reopenFinding(hit.item.findingKey))}>
                    {busyAct === "reopen" && <LoaderCircle size={14} className="spin" />}
                    {t("Reopen")}
                  </button>
                  <button className="btn" onClick={() => openPerson(hit.item.p)}>
                    {t("Inspect person")}
                  </button>
                  {relatedPersonId && (
                    <button className="btn" onClick={() => onCompare({ kind: "person", leftId: hit.item.p, rightId: relatedPersonId })}>
                      <Columns2 size={14} />
                      {t("Compare both people")}
                    </button>
                  )}
                </div>
              </>
            ) : (
              <>
                {!canFix && <p className="sec-note">{t("Unusual or missing evidence is not a proven error; no automatic change is suggested.")}</p>}
                <div className="rev-do">
                  {canFix ? (
                    <button className="btn pri" disabled={busyAct !== null} onClick={() => onEdit(hit.item)}>
                      {t("Correct single case …")}
                    </button>
                  ) : (
                    <button className="btn pri" disabled={busyAct !== null} onClick={() => void runBusy("clear", () => markFinding(hit.item, "cleared"))}>
                      {busyAct === "clear" && <LoaderCircle size={14} className="spin" />}
                      {t("Mark as cleared")}
                    </button>
                  )}
                  {canFix && (
                    <button className="btn" disabled={busyAct !== null} onClick={() => void runBusy("clear", () => markFinding(hit.item, "cleared"))}>
                      {busyAct === "clear" && <LoaderCircle size={14} className="spin" />}
                      {t("Mark as cleared")}
                    </button>
                  )}
                  {ai && people && explains(hit.item) && (
                    <button className="btn ai" title={t("The AI names what may be behind it; nothing is sent before you say so")} onClick={() => explainFinding(hit.item.findingKey)}>
                      <Glasses size={14} />
                      {t("Explain …")}
                    </button>
                  )}
                  <button className="btn" disabled={busyAct !== null} onClick={() => void runBusy("defer", () => markFinding(hit.item, "deferred"))}>
                    {busyAct === "defer" && <LoaderCircle size={14} className="spin" />}
                    {t("Later")}
                  </button>
                  <button className="btn" onClick={() => openPerson(hit.item.p)}>
                    {t("Inspect person")}
                  </button>
                  {relatedPersonId && (
                    <button className="btn" onClick={() => onCompare({ kind: "person", leftId: hit.item.p, rightId: relatedPersonId })}>
                      <Columns2 size={14} />
                      {t("Compare both people")}
                    </button>
                  )}
                  {hit.item.place && (
                    <>
                      <button className="btn" onClick={() => update({ dialog: "place", sheetPlace: hit.item.place! })}>
                        <MapPin size={14} />
                        {t("All about this place …")}
                      </button>
                      <button className="btn" onClick={() => update({ view: "consolidate", consolidateTab: "places", consolidatePlace: hit.item.place! })}>
                        {t("Edit in Consolidate")}
                      </button>
                    </>
                  )}
                  {demo && <NoteButton kind="Fact" label={`${nm(d.PI[hit.item.p])}: ${t(hit.item.key, hit.item.values)}`} refId={hit.item.p} />}
                </div>
              </>
            )}
          </div>

          <div className="rev-foot">
            {t("Original data remain unchanged (D2)")} · {hit.item.ruleId} (v{REVIEW_RULE_VERSION})
          </div>
        </>
      )}

      {hit.kind === "doubt" && (
        <>
          <div className="sec">
            <h4 className="cap">{t("Affected data")}</h4>
            <div className="kv">
              <span>{t("Place text")}</span>
              <span>
                <button className="lnk" onClick={() => openPlace(hit.placeId)}>
                  {d.PLACES[hit.placeId]?.full ?? d.PLACES[hit.placeId]?.name ?? hit.placeId}
                </button>
              </span>
              <PlacePeopleRow placeId={hit.placeId} d={d} />
            </div>
          </div>

          <div className="sec">
            <h4 className="cap">{t("Choose assignment")}</h4>
            <p className="sec-note">{t("Your choice is saved in the project (usr_place) and survives every re-import.")}</p>
            <div className="rev-choices">
              {hit.candidates.map(({ id, score }, i) => {
                const cp = d.PLACES[id];
                const label = where(id);
                const full = cp?.full && cp.full !== label ? cp.full : cp?.texts?.find((x) => x !== label);
                const ppl = d.P.filter((p) => p.places.has(id)).length;
                const at = lonLat(d.PLACES, id);
                const coord = at ? `${at[1].toFixed(2)}° N, ${at[0].toFixed(2)}° E` : null;
                return (
                  <label key={id} className={`rev-choice ${choice === id ? "picked" : ""}`}>
                    <input type="radio" name="doubt" checked={choice === id} onChange={() => setChoice(id)} />
                    <span>
                      <b>{label}</b>
                      {(full || ppl > 0 || coord) && (
                        <small>
                          {full}
                          {full && ppl > 0 ? " · " : ""}
                          {ppl > 0 && (
                            <>
                              <strong className="rev-num">{fmt(ppl)}</strong> {t("people")}
                            </>
                          )}
                          {(full || ppl > 0) && coord ? " · " : ""}
                          {coord}
                        </small>
                      )}
                      {i === 0 && score > 0 && <small>{t("Proposal: the other places of these people lie there")}</small>}
                    </span>
                  </label>
                );
              })}
              <label className={`rev-choice ${choice === hit.placeId ? "picked" : ""}`}>
                <input type="radio" name="doubt" checked={choice === hit.placeId} onChange={() => setChoice(hit.placeId)} />
                <span>
                  <b>{t("a place of its own")}</b>
                  <small>{t("Keep separate from the candidates above")}</small>
                </span>
              </label>
            </div>
            <div className="rev-do">
              <button className="btn pri" disabled={!choice || busyAct !== null} onClick={() => choice && void runBusy("doubt", () => decidePlace(hit.placeId, choice))}>
                {busyAct === "doubt" && <LoaderCircle size={14} className="spin" />}
                {t("Save assignment")}
              </button>
              {choice && choice !== hit.placeId && (
                <button className="btn" onClick={() => onCompare({ kind: "place", leftId: hit.placeId, rightId: choice })}>
                  <Columns2 size={14} />
                  {t("Compare with candidate")}
                </button>
              )}
              <button className="btn" onClick={() => update({ dialog: "place", sheetPlace: hit.placeId })}>
                {t("All about this place …")}
              </button>
              <button className="btn" onClick={() => update({ view: "consolidate", consolidateTab: "places", consolidatePlace: hit.placeId })}>
                {t("Edit in Consolidate")}
              </button>
            </div>
          </div>
        </>
      )}

      {hit.kind === "unsure" && (
        <>
          <div className="sec">
            <h4 className="cap">{t("Affected data")}</h4>
            <div className="kv">
              <span>{t("Place")}</span>
              <span>
                <button className="lnk" onClick={() => openPlace(hit.place.id)}>
                  {hit.place.full ?? hit.place.name}
                </button>
              </span>
              <PlacePeopleRow placeId={hit.place.id} d={d} />
            </div>
          </div>

          <div className="sec">
            <h4 className="cap">{t("Choose location")}</h4>
            <p className="sec-note">{t("Sets only the map position (usr_place) and updates the map; the place name stays unchanged.")}</p>
            <div className="rev-choices">
              {(hit.place.options ?? []).map((o, i) => {
                const key = String(o.gn);
                const coord = `${Math.abs(o.lat).toFixed(3)}° ${o.lat >= 0 ? "N" : "S"}, ${Math.abs(o.lon).toFixed(3)}° ${o.lon >= 0 ? "E" : "W"}`;
                const osm = mapServiceItems([o.lon, o.lat])[0];
                const within = o.within.length ? o.within.join(", ") : "";
                return (
                  <label key={key} className={`rev-choice ${choice === key ? "picked" : ""}`}>
                    <input type="radio" name="unsure" checked={choice === key} onChange={() => setChoice(key)} />
                    <span>
                      <b>
                        {hit.place.name}
                        {within ? <span className="unc"> · {t("in {where}", { where: within })}</span> : ""}
                      </b>
                      <small className="rev-opt-meta">
                        <span>{coord}</span>
                        {osm && (
                          <button
                            type="button"
                            className="olink"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              osm.run();
                            }}
                          >
                            <ExternalLink size={12} />
                            {t("View on map")}
                          </button>
                        )}
                      </small>
                      {i === 0 && <small>{t("Taken for now: nearest to the family's other places")}</small>}
                    </span>
                  </label>
                );
              })}
            </div>
            <div className="rev-do">
              <button
                className="btn pri"
                disabled={!choice || busyAct !== null}
                onClick={() => {
                  const opt = hit.place.options?.find((o) => String(o.gn) === choice);
                  if (opt) void runBusy("locate", () => locatePlace(hit.place.id, [opt.lat, opt.lon]));
                }}
              >
                {busyAct === "locate" && <LoaderCircle size={14} className="spin" />}
                {t("Save location")}
              </button>
              <button className="btn" onClick={() => update({ dialog: "place", sheetPlace: hit.place.id })}>
                {t("All about this place …")}
              </button>
              <button className="btn" onClick={() => update({ view: "consolidate", consolidateTab: "places", consolidatePlace: hit.place.id })}>
                {t("Edit in Consolidate")}
              </button>
            </div>
          </div>
        </>
      )}

      {(hit.kind === "why" || hit.kind === "approx") && (
        <>
          <div className="sec">
            <h4 className="cap">{t("Affected data")}</h4>
            <div className="kv">
              <span>{t("Place")}</span>
              <span>
                <button className="lnk" onClick={() => openPlace(hit.place.id)}>
                  {hit.place.full ?? hit.place.name}
                </button>
              </span>
              <PlacePeopleRow placeId={hit.place.id} d={d} />
              {hit.place.near && (
                <>
                  <span>{t("Position")}</span>
                  <span>{t("at {p}", { p: hit.place.near })}</span>
                </>
              )}
            </div>
          </div>

          <div className="sec">
            <h4 className="cap">{t("What you can do")}</h4>
            <div className="rev-do">
              <button className="btn pri" onClick={() => update({ dialog: "place", sheetPlace: hit.place.id })}>
                {t("All about this place …")}
              </button>
              <button className="btn" onClick={() => openPlace(hit.place.id)}>
                {t("Details")}
              </button>
            </div>
          </div>
        </>
      )}

      {hit.kind === "unplaced" && (
        <>
          <div className="sec">
            <h4 className="cap">{t("Affected data")}</h4>
            <div className="kv">
              <span>{t("Place")}</span>
              <span>
                <button className="lnk" onClick={() => openPlace(hit.placeId)}>
                  {hit.name}
                </button>
              </span>
              <span>{t("Events")}</span>
              <span>{fmt(hit.events)}</span>
              <PlacePeopleRow placeId={hit.placeId} d={d} />
            </div>
          </div>

          {govInstalled === false && unplacedCount > 0 && (
            <div className="sec">
              <h4 className="cap">{t("Mini-GOV …")}</h4>
              <p className="sec-note">
                {t("Without the Mini-GOV FamilyDeck knows places in Germany, Poland, Czechia, Austria, the Netherlands and Denmark only; {n} of the missing places may lie elsewhere (the USA, France, Sweden …).", { n: unplacedAbroad })}
              </p>
              <div className="rev-do">
                <button className="btn pri" onClick={() => update({ dialog: "gov" })}>
                  {t("Set up the place directory")}
                </button>
                <button className="btn" onClick={() => update({ dialog: "place", sheetPlace: hit.placeId })}>
                  {t("All about this place …")}
                </button>
              </div>
            </div>
          )}

          {govInstalled !== false && (
            <div className="sec">
              <h4 className="cap">{t("What you can do")}</h4>
              <div className="rev-do">
                <button className="btn pri" onClick={() => update({ dialog: "place", sheetPlace: hit.placeId })}>
                  {t("All about this place …")}
                </button>
                <button className="btn" onClick={() => update({ dialog: "gov" })}>
                  {t("Mini-GOV …")}
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {hit.kind === "anachronism" && (
        <>
          <div className="sec">
            <h4 className="cap">{t("Affected data")}</h4>
            <div className="kv">
              <span>{t("Place")}</span>
              <span>
                <button className="lnk" onClick={() => openPlace(hit.place.id)}>
                  {hit.place.full ?? hit.place.name}
                </button>
              </span>
              <PlacePeopleRow placeId={hit.place.id} d={d} />
              {hit.anachronisms.map((a) => (
                <span key={`${a.level}:${a.unit}`} className="kvp">
                  <span>{a.unit}</span>
                  <span>
                    {a.from ?? "?"}–{a.to ?? ""} · {t("{n} events lie outside this span ({from}–{to})", { n: fmt(a.count), from: a.minEventYear, to: a.maxEventYear })}
                  </span>
                </span>
              ))}
            </div>
          </div>

          <div className="sec">
            <h4 className="cap">{t("What you can do")}</h4>
            <div className="rev-do">
              <button className="btn pri" onClick={() => update({ dialog: "place", sheetPlace: hit.place.id })}>
                {t("All about this place …")}
              </button>
              <button className="btn" onClick={() => update({ view: "consolidate", consolidateTab: "places", consolidatePlace: hit.place.id })}>
                {t("Edit in Consolidate")}
              </button>
            </div>
          </div>
        </>
      )}

      {hit.kind === "before" && (
        <div className="sec">
          <h4 className="cap">{t("Time window")}</h4>
          <p className="sec-note">
            {hit.personName} ({hit.personLife}): {t(hit.item.key, hit.item.values)}
          </p>
          <div className="rev-do">
            <button className="btn pri" onClick={() => update({ dialog: "window" })}>
              <SlidersHorizontal size={14} />
              {t("Change the time window …")}
            </button>
          </div>
        </div>
      )}

      {hit.kind === "gap" && (
        <div className="sec">
          <h4 className="cap">{t("What you can do")}</h4>
          <p className="sec-note">
            {fmt(hit.count)} / {fmt(hit.total)} ({hit.total ? Math.round((hit.count / hit.total) * 100) : 0} %)
          </p>
          <div className="rev-do">
            {hit.filterKey && (
              <button className="btn pri" onClick={() => addFilter("quality", hit.filterKey!, "people")}>
                <Users size={14} />
                {t("Show in People")}
              </button>
            )}
          </div>
        </div>
      )}

      {hit.kind === "reimport" && (
        <div className="sec">
          <h4 className="cap">{t("Re-import (E3)")}</h4>
          <div className="kv">
            <span>{t("so far")}</span>
            <span>
              <button className="lnk" {...person(hit.personId)}>
                {hit.title}
              </button>
            </span>
            {!hit.missing && (
              <>
                <span>{t("new file")}</span>
                <span>
                  {hit.variant} ({hit.score} %)
                </span>
              </>
            )}
          </div>
          <div className="rev-do" style={{ marginTop: 12 }}>
            {hit.missing ? (
              <>
                <button className="btn" data-plan={t("Assign to a person of the new file (E3)")}>
                  {t("assign …")}
                </button>
                <button className="btn" data-plan={t("Keep as “missing” (E3)")}>
                  {t("keep")}
                </button>
              </>
            ) : (
              <>
                <button className="btn" data-plan={t("Confirm as the same person (E3)")}>
                  {t("same")}
                </button>
                <button className="btn" data-plan={t("Keep as two different people (E3)")}>
                  {t("different")}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** Direct clickable list of people associated with a place in Review (opens in #iside or jumps to People). */
function PlacePeopleRow({ placeId, d }: { placeId: string; d: Data }) {
  const list = d.P.filter((p) => p.places.has(placeId));
  if (!list.length) return null;
  const shown = list.slice(0, 6);
  return (
    <>
      <span>
        {t("People")} (<strong className="rev-num">{fmt(list.length)}</strong>)
      </span>
      <span className="rev-ppl">
        {shown.map((p) => (
          <button key={p.id} className="lnk" {...person(p.id)}>
            {nm(p)} <span className="unc">({life(p)})</span>
          </button>
        ))}
        {list.length > shown.length && <span className="unc">+{fmt(list.length - shown.length)}</span>}
        <button className="olink" onClick={() => addFilter("place", placeId, "people")}>
          <Users size={12} />
          {t("Show in People")}
        </button>
      </span>
    </>
  );
}
