// The workshop (T138, docs/ki-werkstatt.md): choose people and say a wish, change the outline, read the
// text, look at what each sentence rests on, have single sections written anew. The logic is in
// src/ai/report.ts; nothing here changes data of the family.

import { useMemo, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, Copy, FileText, Glasses, Plus, Trash2, Undo2 } from "lucide-react";
import { setReports } from "../actions";
import { spoken } from "../ai/claims";
import { aliveIn, begin, doubts, evidence, htmlText, MAX_PEOPLE, newSection, open as openIn, outlined, outlineDraft, peopleFor, plainText, rewritten, sectionDraft, swapped, writeDraft, written, type Doubt, type Report, type Section, type Sentence, type Template } from "../ai/report";
import { factText } from "../ai/tasks/ask";
import { Goes, useAsk, type Asker } from "../ai/useAsk";
import { ReleaseDlg } from "../components/AiRelease";
import { PersonSearch } from "../components/PersonSearch";
import { data, fullData } from "../data";
import { fmt, plural, t } from "../i18n";
import { life as lifeText, nm, openPerson, selected, startPerson } from "../select";
import { livesOf, surelyDead } from "../share/living";
import { get, toast, update, useApp } from "../store";

const lives = () => livesOf(fullData());
const change = (id: string, f: (r: Report) => Report) => void setReports(get().reports.map((r) => (r.id === id ? f(r) : r)));

export function Reports() {
  const { reports, reportId, ai } = useApp();
  const r = reports.find((x) => x.id === reportId);
  if (!ai) return <p className="unc">{t("No AI is set up yet.")}</p>;
  return <div className="rep">{r ? <One key={r.id} r={r} /> : <All />}</div>;
}

// ---- A new one, and those there are ----

const TEMPLATE: Record<Template, [string, string]> = {
  life: ["A life", "one person with parents, partners, children, brothers and sisters"],
  line: ["A line", "from one person up the surname, to the earliest known"],
  filter: ["The filter", "everybody the filter holds now"],
};
const WISH: Record<Template, string> = {
  life: "A portrait of {name} for the grandchildren, warm but matter-of-fact, about one page.",
  line: "The story of the line up to {name}, good to tell, about two pages.",
  filter: "What connects these people, told for relatives, about one page.",
};

function All() {
  const { reports, inspect, aiRelease, ai, sel, rev } = useApp();
  const d = data(), life = lives();
  const [template, setTemplate] = useState<Template>("life");
  const [who, setWho] = useState<string | null>(() => (inspect?.type === "person" && d.PI[inspect.id] ? inspect.id : (startPerson()?.id ?? null)));
  const [own, setOwn] = useState<string | null>(null);
  const [release, setRelease] = useState(false);
  const asker = useAsk();
  const living = !!ai && aiRelease?.destination === ai.destination && aiRelease.living;
  const chosen = template === "filter" ? null : who && d.PI[who] ? who : null;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `rev` counts every change of the data
  const picked = useMemo(() => (template === "filter" ? selected().people.map((p) => p.id) : chosen ? peopleFor(template, chosen, d) : []), [template, chosen, d, sel, rev]);
  const wish = own ?? t(WISH[template], { name: chosen ? nm(d.PI[chosen]) : "…" });
  const out = picked.filter((id) => !living && !surelyDead(life, id)), held = !!chosen && out.includes(chosen);
  const many = picked.length > MAX_PEOPLE;
  const ready = picked.length > out.length && !many && !held && !!wish.trim();
  // Asked anew after a release, so it reads the state of that moment
  const fresh = () => {
    const s = get();
    return begin(template, picked, wish, !!s.ai && s.aiRelease?.destination === s.ai.destination && s.aiRelease.living, s.ai!.strong, d, lives());
  };
  const start = () => {
    let r = fresh();
    asker.ask<Parameters<typeof outlined>[1]>("new", t("Planning the outline …"), () => outlineDraft((r = fresh())), (a) => void setReports([outlined(r, a), ...get().reports], { reportId: r.id }));
  };
  return (
    <>
      <section className="repnew">
        <h2>{t("New report")}</h2>
        <p className="unc">{t("The AI writes from the facts of these people, FamilyDeck checks every sentence. Nothing in your data changes.")}</p>
        <span className="seg" role="group">
          {(Object.keys(TEMPLATE) as Template[]).map((x) => (
            <button key={x} className={x === template ? "on" : ""} aria-pressed={x === template} onClick={() => (setTemplate(x), asker.clear())}>
              {t(TEMPLATE[x][0])}
            </button>
          ))}
        </span>
        <p className="unc">{t(TEMPLATE[template][1])}</p>
        {template !== "filter" && (
          <div className="line repwho">
            {chosen && (
              <button className="lnk" onClick={() => openPerson(chosen)}>
                {nm(d.PI[chosen])} <span className="unc">{lifeText(d.PI[chosen])}</span>
              </button>
            )}
            <PersonSearch placeholder={t("Another person …")} onPick={(p) => (setWho(p.id), asker.clear())} />
          </div>
        )}
        <p>
          {plural(picked.length, "person", "people")}
          {out.length > 0 && !held && <span className="unc"> · {t("{n} of them left out, because they may be alive", { n: fmt(out.length) })}</span>}
        </p>
        {many && <div className="warn-t">{t("A report takes at most {n} people. Narrow the filter down.", { n: MAX_PEOPLE })}</div>}
        {held && (
          <div className="ainote">
            <span>{t("{name} may be alive. A report about them needs the release for people who may be alive.", { name: nm(d.PI[chosen!]) })}</span>
            <button className="btn" onClick={() => setRelease(true)}>
              {t("Release …")}
            </button>
          </div>
        )}
        <label className="cap" htmlFor="rep-wish">
          {t("What it should be: for whom, in which tone, how long, what matters")}
        </label>
        <textarea id="rep-wish" maxLength={1000} value={wish} onChange={(e) => setOwn(e.target.value)} />
        {ready && <Goes make={() => outlineDraft(fresh())} />}
        {!asker.busy && (
          <button className="btn pri ai" disabled={!ready} onClick={start}>
            {t("Suggest an outline")}
          </button>
        )}
        {asker.state("new")}
      </section>
      {reports.length > 0 && (
        <section>
          <h2>{t("Reports")}</h2>
          {reports.map((r) => (
            <button key={r.id} className="reprow" onClick={() => update({ reportId: r.id })}>
              <FileText size={16} />
              <span>
                <b>{r.title || t("(no title)")}</b>
                <span className="unc">
                  {t(TEMPLATE[r.template]?.[0] ?? "")} · {new Date(r.at).toLocaleDateString(document.documentElement.lang || undefined)} · {r.sections.some((s) => s.sentences.length) ? plural(r.sections.length, "section") : t("outline only")}
                </span>
              </span>
            </button>
          ))}
        </section>
      )}
      {release && ai && <ReleaseDlg ai={ai} onClose={() => setRelease(false)} />}
    </>
  );
}

// ---- One report ----

function One({ r }: { r: Report }) {
  const asker = useAsk();
  const [pick, setPick] = useState<[string, number] | null>(null);
  const [sure, setSure] = useState(false);
  const [alive, setAlive] = useState<string[] | null>(null);
  const d = fullData();
  const text = r.sections.some((s) => s.sentences.length);
  const left = useMemo(() => openIn(r, d), [r, d]);
  const back = () => update({ reportId: null });
  const latest = () => get().reports.find((x) => x.id === r.id) ?? r;
  const setSection = (id: string, f: (s: Section) => Section) => change(r.id, (x) => ({ ...x, sections: x.sections.map((s) => (s.id === id ? f(s) : s)) }));
  const foot = `${t("Written with an AI ({model}) from the data of this family tree.", { model: r.model })}`;
  const copy = async () => {
    const now = latest(), plain = plainText(now, foot);
    setAlive(null);
    try {
      // A word processor takes the headings along; where the window cannot do that, the bare text
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard.write) await navigator.clipboard.write([new ClipboardItem({ "text/plain": new Blob([plain], { type: "text/plain" }), "text/html": new Blob([htmlText(now, foot)], { type: "text/html" }) })]).catch(() => navigator.clipboard.writeText(plain));
      else await navigator.clipboard.writeText(plain);
      toast(t("Copied to clipboard"));
    } catch {
      toast(t("Could not copy to clipboard"));
    }
  };
  const tryCopy = () => {
    const who = aliveIn(latest(), d, lives());
    if (who.length) setAlive(who);
    else void copy();
  };
  const writeAll = () => asker.ask<Parameters<typeof written>[1]>("all", t("Writing … this takes about half a minute"), () => writeDraft(latest()), (a) => change(r.id, (x) => written(x, a)));
  return (
    <>
      <div className="repbar">
        <button className="act" onClick={back}>
          <ArrowLeft size={15} /> {t("All reports")}
        </button>
        <span className="sp" />
        {text && (
          <button className="act" onClick={tryCopy}>
            <Copy size={15} /> {t("Copy the text")}
          </button>
        )}
        <button className="act" onBlur={() => setSure(false)} onClick={() => (sure ? void setReports(get().reports.filter((x) => x.id !== r.id), { reportId: null }) : setSure(true))}>
          <Trash2 size={15} /> {sure ? t("Really delete?") : t("Delete")}
        </button>
      </div>
      {alive && (
        <div className="ainote" role="alert">
          <span>{t("This text names people who may be alive: {names}. Do they agree to it being passed on?", { names: alive.map((id) => (d.PI[id] ? nm(d.PI[id]) : "?")).join(", ") })}</span>
          <button className="btn" onClick={() => void copy()}>
            {t("Copy anyway")}
          </button>
        </div>
      )}
      <article className="reppage">
        <Line className="reptitle" label={t("Title")} value={r.title} onChange={(title) => change(r.id, (x) => ({ ...x, title }))} />
        {text ? (
          <p className="unc">
            {left ? t("{n} to look at: marked in the text. A click on a sentence shows what it rests on.", { n: plural(left, "sentence") }) : t("Names, dates, places and numbers agree with the facts. Whether the text is right as a whole only you can say.")}
          </p>
        ) : (
          <p className="unc">{t("The outline: change titles and lines, move, add or remove. Then have it written.")}</p>
        )}
        {r.sections.map((s, i) => (
          <SectionView key={s.id} r={r} s={s} at={i} asker={asker} latest={latest} pick={pick?.[0] === s.id ? pick[1] : null} onPick={(n) => setPick(n == null ? null : [s.id, n])} set={(f) => setSection(s.id, f)} drafted={!text} />
        ))}
        {r.sections.length < 10 && (
          <button className="act" onClick={() => change(r.id, (x) => ({ ...x, sections: [...x.sections, newSection()] }))}>
            <Plus size={15} /> {t("Add a section")}
          </button>
        )}
        {text && <p className="unc repfoot">{foot}</p>}
      </article>
      {!text && r.sections.length > 0 && (
        <div className="repgo">
          <Goes make={() => writeDraft(latest())} />
          {!asker.busy && (
            <button className="btn pri ai" disabled={r.sections.some((s) => !s.title.trim())} onClick={writeAll}>
              {t("Write the text")}
            </button>
          )}
          {asker.state("all")}
        </div>
      )}
    </>
  );
}

/** A line of text to change in place; kept when left. */
function Line({ value, label, className, placeholder, onChange }: { value: string; label: string; className?: string; placeholder?: string; onChange: (v: string) => void }) {
  const [v, setV] = useState(value);
  const [was, setWas] = useState(value);
  // Written anew from outside
  if (was !== value) setWas(value), setV(value);
  return <input className={`repline ${className ?? ""}`} aria-label={label} title={label} placeholder={placeholder} value={v} onChange={(e) => setV(e.target.value)} onBlur={() => v !== value && onChange(v)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />;
}

interface SectionProps {
  r: Report;
  s: Section;
  at: number;
  asker: Asker;
  latest: () => Report;
  pick: number | null;
  onPick: (n: number | null) => void;
  set: (f: (s: Section) => Section) => void;
  /** Only the outline yet. */
  drafted: boolean;
}

function SectionView({ r, s, at, asker, latest, pick, onPick, set, drafted }: SectionProps) {
  const [words, setWords] = useState<string | null>(null);
  const d = fullData();
  const move = (by: number) =>
    change(r.id, (x) => {
      const all = [...x.sections], [it] = all.splice(at, 1);
      all.splice(at + by, 0, it);
      return { ...x, sections: all };
    });
  const anew = () => {
    const said = words ?? "";
    onPick(null);
    asker.ask<Parameters<typeof rewritten>[2]>(s.id, t("Writing the section …"), () => sectionDraft(latest(), s.id, said), (a) => (change(r.id, (x) => rewritten(x, s.id, a)), setWords(null)));
  };
  const empty = !s.sentences.length;
  return (
    <section className="repsec">
      <div className="rephead">
        <Line className="repsub" label={t("Title of the section")} placeholder={t("Title of the section")} value={s.title} onChange={(title) => set((x) => ({ ...x, title }))} />
        <span className="reptools">
          {!empty && (
            <button className="ib ai" disabled={asker.busy} title={t("Rework this section …")} aria-label={t("Rework this section …")} aria-expanded={words != null} onClick={() => setWords(words == null ? "" : null)}>
              <Glasses size={15} />
            </button>
          )}
          {s.before && (
            <button className="ib" title={t("Back to the version before")} aria-label={t("Back to the version before")} onClick={() => (onPick(null), set(swapped))}>
              <Undo2 size={15} />
            </button>
          )}
          <button className="ib" disabled={!at} title={t("Up")} aria-label={t("Up")} onClick={() => move(-1)}>
            <ArrowUp size={15} />
          </button>
          <button className="ib" disabled={at === r.sections.length - 1} title={t("Down")} aria-label={t("Down")} onClick={() => move(1)}>
            <ArrowDown size={15} />
          </button>
          <button
            className="ib"
            title={t("Remove the section")}
            aria-label={t("Remove the section")}
            onClick={() => {
              const all = latest().sections;
              change(r.id, (x) => ({ ...x, sections: x.sections.filter((y) => y.id !== s.id) }));
              toast(t("Section removed"), () => change(r.id, (x) => ({ ...x, sections: all })));
            }}
          >
            <Trash2 size={15} />
          </button>
        </span>
      </div>
      {empty && <Line className="unc" label={t("What it should tell")} placeholder={t("What it should tell")} value={s.about} onChange={(about) => set((x) => ({ ...x, about }))} />}
      {empty && !drafted && !asker.busy && (
        <button className="btn" disabled={!s.title.trim()} onClick={anew}>
          {t("Write this section")}
        </button>
      )}
      {!empty && (
        <p className="reptext">
          {s.sentences.map((x, i) => {
            const w = doubts(x, r.list, d);
            return (
              <span key={i}>
                <button className={`sen ${x.kind} ${w.length ? "look" : ""} ${pick === i ? "on" : ""}`} aria-expanded={pick === i} title={w.length ? doubtText(w[0]) : t(KIND[x.kind])} onClick={() => onPick(pick === i ? null : i)}>
                  {spoken(x.text)}
                </button>{" "}
              </span>
            );
          })}
        </p>
      )}
      {pick != null && s.sentences[pick] && <SentencePanel key={`${pick}${s.sentences[pick].text}`} x={s.sentences[pick]} r={r} close={() => onPick(null)} set={(x) => (set((y) => ({ ...y, sentences: x ? y.sentences.map((z, i) => (i === pick ? x : z)) : y.sentences.filter((_, i) => i !== pick) })), onPick(null))} />}
      {words != null && (
        <form className="reprework" onSubmit={(e) => (e.preventDefault(), words.trim() && !asker.busy && anew())}>
          <div className="line">
            <input autoFocus className="field" maxLength={400} aria-label={t("What should change?")} placeholder={t("What should change?")} value={words} onChange={(e) => setWords(e.target.value)} />
            <button className="btn pri ai" disabled={!words.trim() || asker.busy}>
              {t("Rework")}
            </button>
          </div>
          <div className="aiex">
            {["Shorter", "More fluent", "Without causes and dates of death", "Simpler, for children"].map((x) => (
              <button type="button" key={x} className="btn" onClick={() => setWords(t(x))}>
                {t(x)}
              </button>
            ))}
          </div>
          <Goes make={() => sectionDraft(latest(), s.id, words)} />
        </form>
      )}
      {asker.state(s.id)}
    </section>
  );
}

const KIND: Record<Sentence["kind"], string> = { fact: "Rests on facts of the project", guess: "A guess of the AI, from facts", background: "General history, from the knowledge of the AI, not checked", own: "Your own words" };
const DOUBT: Record<Doubt["why"], string> = {
  "no evidence": "The AI named no fact for this.",
  "unknown evidence": "A fact it names does not exist.",
  figure: "This number or date is not in the facts named: {what}",
  name: "This name does not fit the facts named: {what}",
  place: "This place is not in the facts named: {what}",
  event: "The facts named tell nothing of this: {what}",
  "family in the background": "General history should name nobody of the family: {what}",
  "nobody named": "It names nobody it could be checked against.",
};
const doubtText = (w: Doubt) => t(DOUBT[w.why], { what: w.what });

function SentencePanel({ x, r, close, set }: { x: Sentence; r: Report; close: () => void; set: (x: Sentence | null) => void }) {
  const d = fullData();
  const [text, setText] = useState(spoken(x.text));
  const w = doubts(x, r.list, d), e = evidence(x, r.list), same = text.trim() === spoken(x.text);
  return (
    <div className="sentence">
      <b>{t(KIND[x.kind])}</b>
      {w.map((f) => (
        <div key={f.why + f.what} className="aidoubt">
          {doubtText(f)}
        </div>
      ))}
      {(e.facts.length > 0 || e.people.length > 0) && (
        <ul>
          {e.facts.map((f) => (
            <li key={f.id}>{factText(f, r.list)}</li>
          ))}
          {e.people.map((id) =>
            d.PI[id] ? (
              <li key={id}>
                <button className="lnk" onClick={() => openPerson(id)}>
                  {nm(d.PI[id])}
                </button>{" "}
                <span className="unc">{lifeText(d.PI[id])}</span>
              </li>
            ) : null,
          )}
        </ul>
      )}
      <textarea aria-label={t("The sentence")} value={text} onChange={(ev) => setText(ev.target.value)} />
      <div className="line">
        <button className="btn pri" disabled={same || !text.trim()} onClick={() => set({ text: text.trim(), kind: "own", facts: [] })}>
          {t("Keep my wording")}
        </button>
        {w.length > 0 && (
          <button className="btn" onClick={() => set({ ...x, ok: true })}>
            {t("It is right as it stands")}
          </button>
        )}
        <button className="btn" onClick={() => set(null)}>
          {t("Remove the sentence")}
        </button>
        <span className="sp" />
        <button className="btn" onClick={close}>
          {t("Close")}
        </button>
      </div>
    </div>
  );
}
