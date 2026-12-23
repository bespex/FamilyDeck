// The AI's part of the right side bar (T134, T142, docs/ki.md section 3, docs/ki-ansichten.md): one's own
// words, where they go, what exactly goes out, and the answer beside the view it is about. The same
// for every helper (src/ai/tasks/); nothing goes out before a click or Enter here, and only through
// src/ai/send.ts.

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ChevronDown, ChevronUp, Cloud, CornerDownRight, Funnel, Glasses, LoaderCircle, MessageCircleQuestion, Monitor, ShieldAlert, TriangleAlert, X } from "lucide-react";
import { prepare, send, type Prepared } from "../ai/send";
import { TASKS, type Beside, type Task, type TaskId } from "../ai/tasks";
import { useRequest } from "../ai/useRequest";
import { data, fullData } from "../data";
import { plural, t } from "../i18n";
import { narrows, nm, selected } from "../select";
import { livesOf, surelyDead } from "../share/living";
import { update, useApp, type Inspect, type Sel } from "../store";
import { AiFinding } from "./AiFinding";
import { ReleaseDlg, RequestNote } from "./AiRelease";

type Way = { p: Prepared; keep: unknown };
type Done = { answer: unknown; keep: unknown; turn: number };
/** A question of the conversation with its answer (T141). */
type Turn = Done & { task: TaskId; words: string };
type Tab = TaskId | "finding";
const TABS: [Tab, string, typeof Funnel][] = [["filter", "Filter people", Funnel], ["ask", "Ask questions", MessageCircleQuestion]];
/** Beside a third tab the names have to be short. */
const SHORT: Partial<Record<Tab, string>> = { filter: "Filter", ask: "Ask" };
/** Only while a finding of the review is asked about. */
const FINDING: [Tab, string, typeof Funnel] = ["finding", "Finding", TriangleAlert];

/** What stands on the screen that a question may mean: the filtered people, the person of the details. */
function besides(sel: Sel, inspect: Inspect, living: boolean): Beside[] {
  const out: Beside[] = [], who = inspect?.type === "person" ? data().PI[inspect.id] : undefined;
  // Without the release nobody asks about somebody who may be alive
  if (who && (living || surelyDead(livesOf(fullData()), who.id))) out.push({ id: "person", label: nm(who), text: "the person whose details are open", ids: [who.id] });
  if (narrows(sel)) {
    const ids = selected(sel).people.map((p) => p.id);
    out.push({ id: "filter", label: t("Filter: {n}", { n: plural(ids.length, "person", "people") }), text: "the people the filter leaves", ids });
  }
  return out;
}

/** An earlier question; its answer is only drawn once it is opened. */
function Before({ head, children }: { head: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <details onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>{head}</summary>
      {open && children}
    </details>
  );
}

export function AiColumn() {
  const { ai, aiWords, aiCall, aiFold, aiTask, aiFinding, aiRelease, rev, sel, inspect } = useApp();
  const task: Task = TASKS[aiTask === "finding" ? "ask" : aiTask], tabsNow = aiFinding != null ? [...TABS, FINDING] : TABS;
  const released = !!ai && aiRelease?.destination === ai.destination, living = released && !!aiRelease?.living;
  const [words, setWords] = useState(aiWords);
  /** What the user took off the question. */
  const [off, setOff] = useState<Beside["id"][]>([]);
  const box = useRef<HTMLTextAreaElement>(null);
  const [picks, setPicks] = useState<Record<string, string>>({});
  /** The request a round has come to, after the first. */
  const [on, setOn] = useState<Way | null>(null);
  /** Who may be alive and was named for this question already (D61). */
  const seen = useRef(new Set<string>());
  const { busy, error, held, running, reset, run } = useRequest();
  const [done, setDone] = useState<Done | null>(null);
  const answers = useRef(0);
  /** What was asked and answered before the question that stands in the field. Gone with the column. */
  const [talk, setTalk] = useState<Turn[]>([]);
  const past = useMemo(() => talk.filter((x) => x.task === task.id), [talk, task]);
  const [more, setMore] = useState("");
  const [release, setRelease] = useState(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `rev` counts every change of the data
  const near = useMemo(() => (task.beside ? besides(sel, inspect, living) : []), [task, sel, inspect, living, rev]);
  const beside = useMemo(() => near.filter((b) => !off.includes(b.id)), [near, off]);
  const wayOf = (words: string, picks: Record<string, string>, last: Turn | undefined): Way | null => {
    if (!words.trim()) return null;
    const { draft, keep } = last ? task.follow(words, living, picks, last, beside) : task.prepare(words, living, picks, beside);
    return { p: prepare(draft), keep };
  };
  const first = useMemo<Way | null>(() => {
    return wayOf(words, picks, past.at(-1));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `rev` counts every change of the data
  }, [words, task, picks, past, beside, living, ai, aiRelease, rev]);
  const way = on ?? first;
  // Opened anew from the head or the palette: the words that came with it, and the keyboard
  useEffect(() => {
    if (aiWords && aiWords !== words) anew(aiWords);
    box.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiCall]);
  if (!ai) return null;
  const fold = (aiFold: boolean) => update({ aiFold });
  const all = held ?? way?.p.verdict;
  // Whoever was named for this question is not named again
  const verdict = all?.ok ? { ...all, living: all.living.filter((id) => !seen.current.has(id)) } : all;
  const asks = !!verdict && (!verdict.ok || verdict.living.length > 0);
  // Said before the first word is typed, not only once a question cannot go out
  const locked = aiTask === "ask" && !released;

  const type = (w: string, p: Record<string, string> = {}) => {
    reset();
    seen.current = new Set();
    setOn(null);
    setPicks(p);
    setWords(w);
    setDone(null);
  };
  /** Sends `from` and every round after it, until the answer is there or somebody has to be named. */
  const go = async (named: string[] = [], from = way) => {
    if (!from || running()) return;
    for (const id of named) seen.current.add(id);
    setDone(null);
    await run(async (live) => {
      for (let now: Way = from; ; ) {
        const answer = await send(now.p, [...seen.current]);
        if (!live()) return;
        const next = task.next?.(answer, now.keep);
        if (!next?.draft) return setDone({ answer, keep: next ? next.keep : now.keep, turn: ++answers.current });
        now = { p: prepare(next.draft), keep: next.keep };
        setOn(now);
        // The rest waits for a click where it needs a word first
        const v = now.p.verdict;
        if (!v.ok || v.living.some((id) => !seen.current.has(id))) return;
      }
    });
  };
  /** The question from its beginning. */
  const start = () => {
    seen.current = new Set();
    setOn(null);
    void go([], first);
  };
  /** A question that has nothing to do with those before. */
  const anew = (w = "") => {
    setTalk([]);
    setMore("");
    type(w);
    box.current?.focus();
  };
  /** Goes on from the answer: the question and its answer move up, the new one takes the field. */
  const goOn = () => {
    const w = more.trim();
    if (!w || !done || running()) return;
    const last: Turn = { ...done, task: task.id as TaskId, words };
    const next = wayOf(w, {}, last), v = next?.p.verdict;
    setTalk([...past, last]);
    setMore("");
    type(w);
    // Somebody who may be alive is named first, as for any question
    if (next && v?.ok && !v.living.length) void go([], next);
  };
  const stop = () => {
    reset();
    setOn(null);
  };
  const turnTo = (id: Tab) => {
    if (id === aiTask) return;
    anew(words);
    update({ aiTask: id });
  };
  const arrows = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const other = (tabsNow.findIndex(([id]) => id === aiTask) + (e.key === "ArrowRight" ? 1 : tabsNow.length - 1)) % tabsNow.length;
    turnTo(tabsNow[other][0]);
    (e.currentTarget.children[other] as HTMLElement).focus();
  };
  const tabs = (
    <div className="aitabs" role="tablist" aria-label={t("Ask the AI")} onKeyDown={arrows}>
      {tabsNow.map(([id, name, Icon]) => {
        const open = id !== "filter" && !released;
        return (
          <button key={id} role="tab" className={id === aiTask ? "on" : ""} aria-selected={id === aiTask} tabIndex={id === aiTask ? 0 : -1} title={open ? t("Needs your release") : t(id === "finding" ? "What may be behind this finding" : TASKS[id].title)} onClick={() => turnTo(id)}>
            <Icon size={15} /> {t(aiFinding != null ? (SHORT[id] ?? name) : name)}
            {open && <ShieldAlert size={14} className="need" aria-label={t("Needs your release")} />}
          </button>
        );
      })}
    </div>
  );

  const submit = () => {
    if (locked) return setRelease(true);
    // With people who may be alive in it, only the button that names them sends
    if (way && (!asks || on) && !running()) start();
  };

  return (
    <section
      id="aicol"
      className={`aiwin ai ${aiFold ? "folded" : ""}`}
      aria-label={t("Ask the AI")}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.stopPropagation();
        fold(true);
      }}
    >
      <div className="aitop">
        {/* Folded, the question stands for the answer below it */}
        <button className="aititle" onClick={() => fold(!aiFold)} aria-expanded={!aiFold} title={aiFold ? t("Unfold the answer") : t("Fold the answer")}>
          {busy ? <LoaderCircle size={16} className="spin" /> : <Glasses size={16} />}
          <span>{(aiFold && words.trim()) || t("Ask the AI")}</span>
          {aiFold ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
        </button>
        <button className="ib" onClick={() => update({ aiOpen: false, aiWords: "", aiFinding: null, ...(aiTask === "finding" ? { aiTask: "ask" } : {}) })} title={t("Close")} aria-label={t("Close")}>
          <X size={15} />
        </button>
      </div>
      {/* Folded it stays there unseen: a request goes on, an answer is kept */}
      <div className="aibody" hidden={aiFold}>
      {tabs}
      {aiTask === "finding" && aiFinding != null ? <AiFinding key={aiFinding} id={aiFinding} /> : <>
      {past.length > 0 && (
        <div className="aipast">
          <div className="line">
            <h4 className="cap">{t("So far")}</h4>
            <span className="sp" />
            <button className="lnk" onClick={() => anew()}>
              {t("New question")}
            </button>
          </div>
          {past.map((x) => (
            <Before key={x.turn} head={x.words}>
              <task.Answer answer={x.answer} keep={x.keep} />
            </Before>
          ))}
        </div>
      )}
      <form
        className="aiask"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <textarea
          ref={box}
          className="field"
          rows={Math.min(5, Math.max(2, Math.ceil(words.length / 34)))}
          aria-label={t(task.hint)}
          placeholder={t(task.hint)}
          maxLength={400}
          value={words}
          onChange={(e) => type(e.target.value.replace(/\n/g, " "))}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
            e.preventDefault();
            submit();
          }}
        />
        {near.length > 0 && !done && (
          <div className="aichips">
            {near.map((b) => {
              const out = off.includes(b.id);
              return (
                <button
                  type="button"
                  key={b.id}
                  className={`ainear ${out ? "out" : ""}`}
                  aria-pressed={!out}
                  disabled={busy || !!on}
                  title={out ? t("The question does not know about it. Click to add it.") : t("The question may mean them, as in “they” or “this person”. Click to leave it out.")}
                  onClick={() => setOff(out ? off.filter((x) => x !== b.id) : [...off, b.id])}
                >
                  {b.label}
                </button>
              );
            })}
          </div>
        )}
        {busy ? (
          <div className="aibusy">
            <span role="status">
              <LoaderCircle size={17} className="spin" /> {on ? t("Looking things up …") : t("Asking …")}
            </span>
            <button type="button" className="btn" onClick={stop}>
              {t("Cancel")}
            </button>
          </div>
        ) : locked ? (
          <button className="btn pri">{t("Release …")}</button>
        ) : (
          <button className="btn pri ai" disabled={!way || (asks && !on)}>
            {aiTask === "filter" ? t("Search") : t("Ask")}
          </button>
        )}
      </form>
      {!words.trim() && !past.length && (
        <div className="aiex">
          {task.examples.slice(0, 4).map((x) => (
            <button key={x} className="btn" onClick={() => type(t(x))}>
              {t(x)}
            </button>
          ))}
        </div>
      )}
      {locked ? (
        <div className="aigoes unc">
          <ShieldAlert size={15} className="need" />
          <span>
            <b>{t("Needs your release")}.</b> {aiRelease && <>{t("The release was given for another server or model.")} </>}
            {t("To answer, the AI reads people of this project: names, dates, places and occupations.")} {ai.place === "device" ? t("What is sent stays on this computer.") : t("What is sent goes to {to}.", { to: ai.to })}
          </span>
        </div>
      ) : !done && <div className="aigoes unc">
        {ai.place === "device" ? <Monitor size={15} /> : <Cloud size={15} />}
        <span>
          {ai.place === "device" ? t("What is sent stays on this computer.") : t("What is sent goes to {to}.", { to: ai.to })}
          {way?.p.draft.level === 0 && <> {t("Only your question and the names of the filters, no data of the project.")}</>}
          {way?.p.draft.level === 2 && <> {living ? t("Your question and, step by step, the people it is about, with names, dates, places and occupations.") : t("Your question and, step by step, the dead it is about, with names, dates, places and occupations.")}</>}
          {way?.p.draft.input.some((x) => x.name === "placeholders") && <> {t("Names from your project are replaced by placeholders.")}</>}
        </span>
      </div>}
      {way && !done && (
        <details className="aisent">
          <summary>{t("What exactly is sent")}</summary>
          <pre>{[...way.p.draft.input.map((x) => x.text), way.p.draft.instruction].join("\n\n")}</pre>
        </details>
      )}
      {verdict && asks && !locked && !busy && !done && (
        <>
          <RequestNote verdict={verdict} ai={ai} onSend={(seen) => void go(seen)} />
          {/* Without the release the question starts anew once it is given */}
          {!verdict.ok && verdict.why !== "access" && (
            <button className="btn" onClick={() => setRelease(true)}>
              {t("Release …")}
            </button>
          )}
        </>
      )}
      {on && !done && task.Progress && <task.Progress keep={on.keep} />}
      {error && (
        <div className="err" role="alert">
          {t(error)}
        </div>
      )}
      {done && <task.Answer key={done.turn} answer={done.answer} keep={done.keep} again={(p) => type(words, p)} />}
      {done && (
        <form
          className="aimore"
          onSubmit={(e) => {
            e.preventDefault();
            goOn();
          }}
        >
          <input className="field" value={more} maxLength={400} onChange={(e) => setMore(e.target.value)} aria-label={t("Go on asking")} placeholder={t(aiTask === "filter" ? "Go on: “only the men of them”" : "Go on: “and their children?”")} />
          <button className="btn ai" disabled={!more.trim()} title={t("Go on asking")} aria-label={t("Go on asking")}>
            <CornerDownRight size={16} />
          </button>
        </form>
      )}
      </>}
      </div>
      {release && (
        <ReleaseDlg
          ai={ai}
          onClose={() => {
            setRelease(false);
            type(words, picks);
          }}
        />
      )}
    </section>
  );
}
