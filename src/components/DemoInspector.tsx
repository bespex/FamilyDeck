// Details in the side bar (P5), for the demo project and a real one: a person with life, family and own data, a place,
// and the annotation being written. What comes from the file is marked read-only, own data stand in
// their own coloured block (P7).

import { useEffect, useRef, useState } from "react";
import { BookOpen, ExternalLink, Flag, Map, MapPin, Merge, Network, NotebookPen, Pencil, Plus, Users } from "lucide-react";
import { decidePlace, go } from "../actions";
import { data, THIS_YEAR, type Ev, type Person, type Place, type Status } from "../data";
import { addFilter, annotate, contextMenu, evColor, evDate, evName, filter, later, life, mapServiceItems, nm, openPlace, person, selected, selText, setSel, setStart, showAncestors, STATUS } from "../select";
import { lonLat } from "../map/project";
import { plural, t } from "../i18n";
import { get, toast, update, useApp, type NoteDraft } from "../store";
import { Thumb } from "../views/Media";
import { NOTE_KIND } from "../views/demo/Notes";
import { NoteButton } from "./Charts";

function Name({ id, givenOnly }: { id: string; givenOnly?: boolean }) {
  const p = data().PI[id];
  if (!p) return <span className="unc">?</span>;
  return (
    <span className="lnk" {...person(id)}>
      {givenOnly ? p.given : nm(p)}
    </span>
  );
}

export function PersonDetails({ id }: { id: string }) {
  const s = useApp();
  const { PI, FI, PLACES } = data();
  const p = PI[id];
  if (!p) return null;
  const age = p.by == null ? null : p.dy != null ? p.dy - p.by : p.living ? THIS_YEAR - p.by : null;
  const other = (fid: string) => (FI[fid]?.h === p.id ? FI[fid].w : (FI[fid]?.h ?? null));
  const planned = later("E3");
  const parents = p.famc ? FI[p.famc] : null;
  const siblings = parents ? parents.ch.filter((c) => c !== p.id) : [];
  const relation = (label: string, q: Person, what: string) => (
    <div className="rel" key={label + q.id}>
      <span className="k">{label}</span>
      <Name id={q.id} />
      <span className="unc">{life(q)}</span>
      <span style={{ marginLeft: "auto" }}>
        <NoteButton kind="Relation" label={`${nm(q)} → ${nm(p)} (${what})`} refId={p.id} />
      </span>
    </div>
  );
  // The demo invents how many media and citations a person has; a real project counts them
  const media = p.media ?? ((p.by ?? 0) % 4) + 1;
  const mine = s.notes.filter((n) => n.ref === p.id);
  return (
    <>
      <div className="ih">
        <div className="kind">
          <b>{t("Person")}</b>
          {p.sex === "M" ? t("Man") : p.sex === "F" ? t("Woman") : t("Sex not given")}
          {age != null && age >= 0 ? ` · ${t("{n} years", { n: age })}${p.living ? ` · ${t("living")}` : ""}` : ""}
        </div>
        <h2>{nm(p)}</h2>
        <div className="life">{life(p)}</div>
      </div>
      <div className="acts">
        <button className="act" onClick={() => showAncestors(p.id)}>
          <Network size={16} />
          {t("Ancestors")}
        </button>
        <button className="act" onClick={() => addFilter("branch", p.id)}>
          <Users size={16} />
          {t("Descendants as selection")}
        </button>
        <button
          className={`act ${s.start === p.id ? "on" : ""}`}
          title={s.start === p.id ? t("The project starts from this person: ancestor fan and graph. Click: no longer") : t("Start the project from this person: ancestor fan and graph")}
          onClick={() => setStart(s.start === p.id ? null : p.id)}
        >
          <Flag size={16} />
          {s.start === p.id ? t("Start") : t("As the start")}
        </button>
        <button
          className="act"
          data-plan={s.demo ? undefined : t("The path of a person's life on the map (E5)")}
          onClick={() => {
            if (!s.demo) return;
            // Until the map draws one person's path: their places as the selection's region
            setSel({ ...get().sel, surname: p.sur }, "map");
            toast(t("In the demo: the surname as an approximation. The app will show the path of exactly this person (E5)."));
          }}
        >
          <Map size={16} />
          {t("Life path")}
        </button>
        <button className="act" data-plan={t("Path of kinship to a second person (E6)")}>
          {t("Path to …")}
        </button>
        <span className="wr">
          <button className="act ico" title={t("Annotate")} aria-label={t("Annotate")} data-plan={planned && t("Annotations, kept in the project (E3)")} onClick={() => !planned && annotate({ kind: "Person", label: nm(p), ref: p.id })}>
            <NotebookPen size={16} />
          </button>
        </span>
      </div>
      <div className="sec">
        <h4 className="cap">
          {t("Life")} <span className="n">{p.ev.length}</span>
        </h4>
        {p.ev.map((e, i) => (
          <div className="ev" key={i}>
            <span className={`y ${e.q && e.q !== "exact" ? "unc" : ""}`} title={evDate(e)}>
              {e.q === "none" || e.y == null ? "?" : (e.q === "abt" ? "~" : e.q === "bef" ? "<" : e.q === "aft" ? ">" : "") + e.y}
            </span>
            <span className="dot" style={{ background: evColor(e.t) }} />
            <span>
              {evName(e)}
              {e.note && <span className="unc"> ({e.note})</span>}
              {e.v ? `: ${e.v}` : ""}
              {e.pl ? (
                <>
                  {" · "}
                  <span className="lnk" onClick={() => openPlace(e.pl!)}>
                    {PLACES[e.pl]?.name ?? "?"}
                  </span>
                </>
              ) : (
                ["BIRT", "MARR", "RESI", "DEAT"].includes(e.t) && <span className="unc"> · {t("place missing")}</span>
              )}
              {e.t === "MARR" && e.f && other(e.f) && (
                <>
                  {" "}
                  <span className="unc">{t("with")}</span> <Name id={other(e.f)!} />
                </>
              )}
            </span>
            <NoteButton kind="Fact" label={`${nm(p)}: ${evName(e)} ${e.y ?? ""}`} refId={p.id} />
          </div>
        ))}
      </div>
      <div className="sec">
        <h4 className="cap">{t("Family")}</h4>
        {parents ? (
          <>
            {parents.h && PI[parents.h] && relation(t("Father"), PI[parents.h], t("Father"))}
            {parents.w && PI[parents.w] && relation(t("Mother"), PI[parents.w], t("Mother"))}
            {siblings.length > 0 && (
              <div className="rel">
                <span className="k">{t("Siblings")}</span>
                <span>
                  {siblings.slice(0, 4).map((c, i) => (
                    <span key={c}>
                      {i > 0 && ", "}
                      <Name id={c} givenOnly />
                    </span>
                  ))}
                  {siblings.length > 4 ? ` +${siblings.length - 4}` : ""}
                </span>
              </div>
            )}
          </>
        ) : (
          <div className="rel unc">{t("no parents in the file")}</div>
        )}
        {p.fams.map((fid) => {
          const f = FI[fid];
          if (!f) return null;
          const partner = other(fid);
          return (
            <div key={fid}>
              {partner && PI[partner] ? relation(t("Partner"), PI[partner], f.y != null ? t("Marriage {y}", { y: f.y }) : t("Partner")) : <div className="rel unc">{t("partner not in the file")}</div>}
              {f.ch.length > 0 && (
                <div className="rel">
                  <span className="k">{t("Children")}</span>
                  <span>
                    {f.ch.map((c, i) => (
                      <span key={c}>
                        {i > 0 && ", "}
                        <Name id={c} givenOnly />
                      </span>
                    ))}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {s.demo ? (
        <div className="sec" data-plan={t("Media of a person from the file's references, with preview (E2)")}>
          <h4 className="cap">
            {t("Media")} <span className="n">{media}</span> <span className="pb">E2</span>
          </h4>
          <div className="thumbs">
            {["JPG", "PDF", "JPG", "PNG"].slice(0, media).map((k, i) => (
              <span className="th" key={i}>
                {k}
              </span>
            ))}
          </div>
        </div>
      ) : (
        <PersonMedia xref={p.xref} />
      )}
      <div className="sec" data-plan={t("Sources and citations from the GEDCOM file, Ancestry references as links (E2)")}>
        <h4 className="cap">
          {t("Evidence")} <span className="pb">E2</span>
        </h4>
        <div className="unc">{p.cites != null ? plural(p.cites, "citation", "citations") : t("{a} citations · {b} media · 1 web link", { a: ((p.by ?? 0) % 5) + 1, b: (p.by ?? 0) % 3 })}</div>
      </div>
      <div className="own">
        <h4 className="cap">{t("Own data")}</h4>
        <p className="sec-note">{t("Kept on re-import.")}</p>
        <div className="line">
          {t("Status")}
          <select
            className="field"
            value={p.status}
            disabled={!s.demo}
            title={s.demo ? undefined : t("Planned: {what}", { what: t("Research status, kept in the project (E3)") })}
            onChange={(e) => {
              // The demo keeps it in memory only; the app writes own data to the project (E3)
              p.status = e.target.value as Status;
              update((st) => ({ rev: st.rev + 1 }));
              toast(t("Status saved (own data)"));
            }}
          >
            {(["open", "documented", "unclear"] as Status[]).map((x) => (
              <option key={x} value={x}>
                {t(STATUS[x])}
              </option>
            ))}
          </select>
        </div>
        <div className="line">
          {p.tags.map((x) => (
            <span key={x} className="chip" style={{ cursor: "pointer", paddingRight: 9 }} {...filter("tag", x)}>
              #{x}
            </span>
          ))}
          <button className="act" data-plan={t("Give tags (E3)")}>
            <Plus size={16} />
            {t("Tag")}
          </button>
        </div>
        {mine.map((n) => (
          <div className="note" key={n.id}>
            <div className="meta">
              <span>{t(NOTE_KIND[n.kind])}</span>
              <span>{n.date}</span>
            </div>
            {n.text}
          </div>
        ))}
      </div>
      <div className="ifoot">
        <div className="src">
          {p.xref} · {t("from GEDCOM · read-only")}
        </div>
      </div>
    </>
  );
}

/** More previews than this are not drawn in the side bar; the media view has them all. */
const MEDIA_SHOWN = 12;

/** The media the file hangs on a person, the one marked as primary first. A click shows it large. */
function PersonMedia({ xref }: { xref: string }) {
  const s = useApp();
  const all = (s.media?.items ?? []).filter((i) => i.owners.includes(xref));
  const mine = [...all.filter((i) => i.primary), ...all.filter((i) => !i.primary)];
  const missing = mine.filter((i) => !i.path).length;
  return (
    <div className="sec">
      <h4 className="cap">
        {t("Media")} <span className="n">{mine.length}</span>
      </h4>
      {mine.length ? (
        <div className="thumbs">
          {mine.filter((i) => i.path).slice(0, MEDIA_SHOWN).map((i) => (
            <button className="th" key={i.id} title={i.title || i.name} onClick={() => update({ viewer: i.id })} onContextMenu={(e) => contextMenu(e, [{ head: i.title || i.name }, { label: t("Show large"), run: () => update({ viewer: i.id }) }, { label: t("Show in the media view"), run: () => update({ view: "media", mediaTab: "all", mediaKind: "all", mediaYears: null, viewer: null, inspect: { type: "media", id: i.id } }) }])}>
              <Thumb item={i} />
            </button>
          ))}
        </div>
      ) : (
        <div className="unc">{t("The file names no media for this person.")}</div>
      )}
      {(mine.length - missing > MEDIA_SHOWN || missing > 0) && (
        <div className="unc" style={{ marginTop: 6 }}>
          {[mine.length - missing > MEDIA_SHOWN ? t("{n} more in the media view", { n: mine.length - missing - MEDIA_SHOWN }) : "", missing ? t("{n} without a file", { n: missing }) : ""].filter(Boolean).join(" · ")}
        </div>
      )}
    </div>
  );
}

/** A text as the file writes it, in the view "Original": the place FamilyDeck put it in, and the way to
 *  take it out again (docs/orte.md section 10). */
function AsWritten({ id }: { id: string }) {
  const { curatedOf = {}, placeTexts = [] } = data();
  const to = curatedOf[id];
  const others = placeTexts.filter((x) => x.place === to && x.id !== id).length;
  if (!to) return null;
  return (
    <div className="src">
      {t("Curated: {place}", { place: placeTexts.find((x) => x.place === to)?.name ?? "?" })}
      {others > 0 && (
        <>
          {" · "}
          {t("with {n} other spellings", { n: others })}{" "}
          <button className="lnk" style={{ border: 0, background: "none", padding: 0, font: "inherit" }} onClick={() => void decidePlace(id, id)}>
            {t("keep apart")}
          </button>
        </>
      )}
    </div>
  );
}

/** Two places made one (docs/orte.md section 4): places of the same name first, then any found by
 *  name; the user's word is kept in `usr_place` and survives every import. */
function MergePlace({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const { places, PLACES } = data();
  const me = PLACES[id];
  if (!open)
    return (
      <button className="act ico" onClick={() => setOpen(true)} aria-label={t("Merge …")} title={`${t("Merge …")} ${t("Another spelling of the same place, which FamilyDeck did not see")}`}>
        <Merge size={16} />
      </button>
    );
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const same = (p: Place) => p.name.toLowerCase() === me?.name.toLowerCase();
  const shown = places
    .filter((p) => p.id !== id && (words.length ? words.every((w) => (p.full ?? p.name).toLowerCase().includes(w)) : same(p)))
    .slice(0, 30);
  return (
    <div className="sec" style={{ width: "100%" }}>
      <h4 className="cap">{t("Same place as …")}</h4>
      <input className="field" autoFocus placeholder={t("Find a place …")} value={q} onChange={(e) => setQ(e.target.value)} style={{ width: "100%" }} />
      {shown.map((p) => (
        <div key={p.id} className="rrow">
          <span className="grow">
            {p.name}
            <br />
            <span className="unc">{[p.levels?.region, p.levels?.land].filter(Boolean).join(", ") || p.full}</span>
          </span>
          <button
            className="btn"
            onClick={() => {
              setOpen(false);
              void decidePlace(id, p.id, true).then(() => update({ inspect: { type: "place", id: p.id } }));
            }}
          >
            {t("merge")}
          </button>
        </div>
      ))}
      {!shown.length && <div className="unc">{words.length ? t("Nothing found.") : t("No other place of this name: search by name.")}</div>}
      <button className="btn" onClick={() => setOpen(false)}>
        {t("Cancel")}
      </button>
    </div>
  );
}

export function PlaceDetails({ id }: { id: string }) {
  const original = !!data().original;
  const { demo } = useApp();
  const { P, PLACES } = data();
  const pl: Place | undefined = PLACES[id];
  if (!pl) return null;
  const at = lonLat(PLACES, id);
  const { ids } = selected();
  const here: { p: Person; e: Ev }[] = [];
  P.forEach((p) => ids.has(p.id) && p.ev.forEach((e) => e.pl === id && here.push({ p, e })));
  const kinds: Record<string, number> = {};
  here.forEach((x) => (kinds[x.e.t] = (kinds[x.e.t] ?? 0) + 1));
  const shown = [...here].sort((a, b) => (a.e.y ?? 9999) - (b.e.y ?? 9999)).slice(0, 40);
  const years = here.map((x) => x.e.y).filter((y): y is number => y != null);
  return (
    <>
      <div className="ih">
        <div className="kind">
          <b>{t("Place")}</b>
          {pl.region}
        </div>
        <h2>{pl.name}</h2>
        <div className="life">{pl.lat == null || pl.lon == null ? t("Not on the map") : `${pl.lat.toFixed(2)}° N, ${Math.abs(pl.lon).toFixed(2)}° ${pl.lon < 0 ? "W" : t("E")}`}</div>
      </div>
      <div className="acts">
        <button className="act" onClick={() => update({ dialog: "place", sheetPlace: id })}>
          <BookOpen size={16} />
          {t("About this place …")}
        </button>
        <button className="act" title={t("The people with an event here, as a list")} onClick={() => setSel({ place: id }, "people")}>
          <Users size={16} />
          {t("People")}
        </button>
        <button className="act" onClick={() => addFilter("place", id)}>
          <MapPin size={16} />
          {t("As selection")}
        </button>
        <button className="act" data-plan={demo ? undefined : t("Places on the map, once they have coordinates (E5)")} onClick={() => demo && go("map")}>
          <Map size={16} />
          {t("On the map")}
        </button>
        {at && (
          <button className="act" title={t("Opens the browser; only the coordinates go out")} onClick={(e) => contextMenu(e, mapServiceItems(at))}>
            <ExternalLink size={16} />
            {t("Map services …")}
          </button>
        )}
        <span className="wr">
          {!demo && !original && <MergePlace id={id} />}
          <button className="act ico" title={t("Correct …")} aria-label={t("Correct …")} data-plan={t("Correct coordinates, historic affiliation from GOV (E5)")}>
            <Pencil size={16} />
          </button>
          <button className="act ico" title={t("Annotate")} aria-label={t("Annotate")} data-plan={demo ? undefined : t("Annotations, kept in the project (E3)")} onClick={() => demo && annotate({ kind: "Place", label: pl.name })}>
            <NotebookPen size={16} />
          </button>
        </span>
      </div>
      <div className="sec">
        <h4 className="cap">{t("In the file")}</h4>
        <div className="kv">
          <span>{t("Written")}</span>
          <span>{pl.full ?? pl.name}</span>
          <span>{t("Position")}</span>
          <span>
            {demo
              ? t("coordinates of the demo")
              : pl.lat == null || pl.lon == null
                ? t("Not in the gazetteer: not on the map")
                : pl.near
                  ? t("at {place}: the gazetteer lacks the place itself", { place: pl.near })
                  : pl.unsure
                    ? t("one of several places of this name: see “Review”")
                    : t("from GeoNames")}
          </span>
        </div>
        {pl.vague && <p className="sec-note sec-after">{t("Names only a region: no place of its own")}</p>}
        {original && <AsWritten id={id} />}
        {pl.texts && (
          <details className="fold">
            <summary>{t("Written {n} ways in the file", { n: pl.texts.length })}</summary>
            {pl.texts.map((x) => (
              <div key={x}>{x}</div>
            ))}
          </details>
        )}
      </div>
      <div className="sec">
        <h4 className="cap">{t("In the selection")}</h4>
        <div className="kv">
          <span>{t("Events")}</span>
          <span>
            {here.length} {years.length ? `(${Math.min(...years)}–${Math.max(...years)})` : ""}
          </span>
          {Object.entries(kinds).map(([k, n]) => (
            <span key={k} className="kvp">
              <span>{evName({ t: k })}</span>
              <span>{n}</span>
            </span>
          ))}
        </div>
      </div>
      <div className="sec">
        <h4 className="cap">
          {t("Who was here")} <span className="n">{here.length}</span>
        </h4>
        {/* Every event at the place with its person: on a map the first question about a circle
            is whose it is. A long list is cut; the selection shows all of them */}
        {shown.length ? (
          shown.map((x, k) => (
            <div className="rel" key={k}>
              <Name id={x.p.id} />
              <span className="unc">
                {evName(x.e)} {x.e.y ?? "?"}
              </span>
            </div>
          ))
        ) : (
          <span className="unc">{t("nobody in the selection")}</span>
        )}
        {here.length > shown.length && (
          <button className="act" onClick={() => addFilter("place", id)}>
            {t("{n} more: take the place as selection", { n: here.length - shown.length })}
          </button>
        )}
      </div>
      <div className="own" data-plan={t("Merge the spellings of a place and correct it (E5)")}>
        <h4 className="cap">
          {t("Own data")} <span className="pb">E5</span>
        </h4>
        {demo && <div className="unc">{t("Spellings in the file: “{a}”, “{a}, {b}” → merged", { a: pl.name, b: pl.region })}</div>}
      </div>
    </>
  );
}

/** Writing an annotation: what it hangs on is saved with it, so it still makes sense later. */
export function NoteEditor({ draft }: { draft: NoteDraft }) {
  const [text, setText] = useState("");
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    setText("");
    area.current?.focus();
  }, [draft]);
  const back = () => update({ inspect: draft.ref ? { type: "person", id: draft.ref } : null });
  const save = () => {
    if (!text.trim()) return toast(t("Write something first"));
    update((s) => ({
      notes: [...s.notes, { ...draft, id: Date.now(), ctx: draft.kind === "Figure" ? selText(s.sel) : "", text: text.trim(), date: new Date().toISOString().slice(0, 10) }],
      inspect: draft.ref ? { type: "person", id: draft.ref } : null,
    }));
    toast(t("Annotation saved"));
  };
  return (
    <>
      <div className="ih">
        <div className="kind">
          <b>{t("Annotation")}</b>
          {t(NOTE_KIND[draft.kind])}
        </div>
        <h2>{draft.label}</h2>
        {draft.value && (
          <div className="life">
            {t("Value now")}: <b>{draft.value}</b>
          </div>
        )}
      </div>
      <div className="sec">
        <h4 className="cap">{t("Context, saved with it")}</h4>
        <div className="note">{draft.kind === "Figure" ? `${t("Selection")}: ${selText(get().sel)}` : draft.label}</div>
      </div>
      <div className="sec">
        <h4 className="cap">{t("Your observation")}</h4>
        <textarea ref={area} value={text} onChange={(e) => setText(e.target.value)} placeholder={t("What stands out? What is to be checked? Which source could help?")} />
        <div className="line" style={{ marginTop: 8 }}>
          <button className="btn pri" onClick={save}>
            {t("Save")}
          </button>
          <button className="btn" onClick={back}>
            {t("Cancel")}
          </button>
        </div>
        <div className="foot">{t("If a re-import changes the value of a figure, FamilyDeck shows the old and the new value (E3).")}</div>
      </div>
    </>
  );
}
