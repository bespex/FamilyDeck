// The window of the AI (T134, D59, docs/ki.md section 3): one's own words, where they go, what exactly
// goes out, and the answer. The same for every helper (src/ai/tasks/); nothing goes out before a click
// or Enter here, and only through src/ai/send.ts.

import { useEffect, useMemo, useRef, useState } from "react";
import { Cloud, Glasses, LoaderCircle, Monitor } from "lucide-react";
import { aiErrorText } from "../ai/access";
import { Held, prepare, send, type Prepared } from "../ai/send";
import { TASKS, type Task, type TaskId } from "../ai/tasks";
import { aiStop, type AiError } from "../backend";
import { t } from "../i18n";
import { update, useApp } from "../store";
import { ReleaseDlg, RequestNote } from "./AiRelease";
import { Dlg } from "./Dlg";

type Way = { p: Prepared; keep: unknown };
type Done = { answer: unknown; keep: unknown; turn: number };
/** The last answer to a question about the tree, until the app closes or the data change: whoever
 *  looks at a person out of it comes back to it. Nothing of it is written down. */
let last: { of: string; words: string; done: Done } | null = null;
const TABS: [TaskId, string][] = [["filter", "Filter"], ["ask", "Ask"]];

export function AiWindow() {
  const { ai, aiWords, aiTask, aiRelease, rev, project } = useApp();
  const task: Task = TASKS[aiTask];
  const living = !!ai && aiRelease?.destination === ai.destination && aiRelease.living;
  const of = `${project?.dir ?? ""}|${rev}|${living}`;
  const back = aiTask === "ask" && !aiWords && last?.of === of ? last : null;
  const [words, setWords] = useState(back?.words ?? aiWords);
  const [picks, setPicks] = useState<Record<string, string>>({});
  /** The request a round has come to, after the first. */
  const [on, setOn] = useState<Way | null>(null);
  /** Who may be alive and was named for this question already (D61). */
  const seen = useRef(new Set<string>());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [held, setHeld] = useState<Prepared["verdict"] | null>(null);
  const [done, setDone] = useState<Done | null>(back?.done ?? null);
  const [release, setRelease] = useState(false);
  // An answer to words that were changed, or for a closed window, is of no use any more
  const turn = useRef(0);
  const busyNow = useRef(false);
  useEffect(
    () => () => {
      turn.current++;
      if (busyNow.current) void aiStop();
    },
    [],
  );
  const first = useMemo<Way | null>(() => {
    if (!words.trim()) return null;
    const { draft, keep } = task.prepare(words, living, picks);
    return { p: prepare(draft), keep };
  }, [words, task, picks, living, ai, aiRelease, rev]);
  const way = on ?? first;
  if (!ai) return null;
  const close = () => update({ dialog: null, aiWords: "" });
  const all = held ?? way?.p.verdict;
  // Whoever was named for this question is not named again
  const verdict = all?.ok ? { ...all, living: all.living.filter((id) => !seen.current.has(id)) } : all;
  const asks = !!verdict && (!verdict.ok || verdict.living.length > 0);

  const working = (on: boolean) => {
    busyNow.current = on;
    setBusy(on);
  };
  const type = (w: string, p: Record<string, string> = {}) => {
    turn.current++;
    seen.current = new Set();
    setOn(null);
    setPicks(p);
    if (busyNow.current) void aiStop();
    working(false);
    setWords(w);
    setDone(null);
    setError(null);
    setHeld(null);
  };
  /** Sends `from` and every round after it, until the answer is there or somebody has to be named. */
  const go = async (named: string[] = [], from = way) => {
    if (!from || busyNow.current) return;
    const mine = ++turn.current;
    for (const id of named) seen.current.add(id);
    working(true);
    setError(null);
    setHeld(null);
    setDone(null);
    let now: Way = from;
    try {
      for (;;) {
        const answer = await send(now.p, [...seen.current]);
        if (mine !== turn.current) return;
        const next = task.next?.(answer, now.keep);
        if (!next?.draft) {
          const d: Done = { answer, keep: next ? next.keep : now.keep, turn: mine };
          setDone(d);
          if (aiTask === "ask") last = { of, words, done: d };
          break;
        }
        now = { p: prepare(next.draft), keep: next.keep };
        setOn(now);
        // The rest waits for a click where it needs a word first
        const v = now.p.verdict;
        if (!v.ok || v.living.some((id) => !seen.current.has(id))) break;
      }
    } catch (e) {
      if (mine !== turn.current) return;
      if (e instanceof Held) setHeld(e.verdict);
      else setError(aiErrorText(e && typeof e === "object" && "code" in e ? (e as AiError) : { code: "offline", message: String(e) }));
    }
    if (mine === turn.current) working(false);
  };
  /** The question from its beginning. */
  const start = () => {
    seen.current = new Set();
    setOn(null);
    void go([], first);
  };
  const stop = () => {
    turn.current++;
    working(false);
    setOn(null);
    void aiStop();
  };
  const turnTo = (id: TaskId) => {
    if (id === aiTask) return;
    type(words);
    update({ aiTask: id });
  };

  return (
    <Dlg title={t(task.title)} className="aiwin" onClose={close}>
      <span className="seg" role="group">
        {TABS.map(([id, name]) => (
          <button key={id} className={id === aiTask ? "on" : ""} aria-pressed={id === aiTask} onClick={() => turnTo(id)}>
            {t(name)}
          </button>
        ))}
      </span>
      <form
        className="aiask"
        onSubmit={(e) => {
          e.preventDefault();
          // With people who may be alive in it, only the button that names them sends
          if (!asks || on) start();
        }}
      >
        <Glasses size={17} />
        <input autoFocus className="field" aria-label={t(task.hint)} placeholder={t(task.hint)} maxLength={400} value={words} onChange={(e) => type(e.target.value)} />
        {busy ? (
          <button type="button" className="btn" onClick={stop}>
            {t("Cancel")}
          </button>
        ) : (
          <button className="btn pri" disabled={!way || (asks && !on)}>
            {t("Ask")}
          </button>
        )}
      </form>
      {!words.trim() && (
        <div className="aiex">
          {task.examples.slice(0, 4).map((x) => (
            <button key={x} className="btn" onClick={() => type(t(x))}>
              {t(x)}
            </button>
          ))}
        </div>
      )}
      <div className="aigoes unc">
        {ai.place === "device" ? <Monitor size={15} /> : <Cloud size={15} />}
        <span>
          {ai.place === "device" ? t("What is sent stays on this computer.") : t("What is sent goes to {to}.", { to: ai.to })}
          {way?.p.draft.level === 0 && <> {t("Only your question and the names of the filters, no data of the project.")}</>}
          {way?.p.draft.level === 2 && <> {living ? t("Your question and, step by step, the people it is about, with names, dates, places and occupations.") : t("Your question and, step by step, the dead it is about, with names, dates, places and occupations.")}</>}
          {way?.p.draft.input.some((x) => x.name === "placeholders") && <> {t("Names from your project are replaced by placeholders.")}</>}
        </span>
      </div>
      {way && (
        <details className="aisent">
          <summary>{t("What exactly is sent")}</summary>
          <pre>{[...way.p.draft.input.map((x) => x.text), way.p.draft.instruction].join("\n\n")}</pre>
        </details>
      )}
      {verdict && asks && !busy && !done && (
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
      {busy && (
        <div className="line" role="status">
          <LoaderCircle size={15} className="spin" /> {on ? t("Looking things up …") : t("Asking …")}
        </div>
      )}
      {error && (
        <div className="err" role="alert">
          {t(error)}
        </div>
      )}
      {done && <task.Answer key={done.turn} answer={done.answer} keep={done.keep} close={close} again={(p) => type(words, p)} />}
      {release && (
        <ReleaseDlg
          ai={ai}
          onClose={() => {
            setRelease(false);
            type(words, picks);
          }}
        />
      )}
    </Dlg>
  );
}
