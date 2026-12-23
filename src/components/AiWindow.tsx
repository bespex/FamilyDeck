// The window of the AI (T134, D59, docs/ki.md section 3): one's own words, where they go, what exactly
// goes out, and the answer. The same for every helper (src/ai/tasks/); nothing goes out before a click
// or Enter here, and only through src/ai/send.ts.

import { useEffect, useMemo, useRef, useState } from "react";
import { Cloud, Glasses, LoaderCircle, Monitor } from "lucide-react";
import { aiErrorText } from "../ai/access";
import { Held, prepare, send, type Prepared } from "../ai/send";
import { TASKS, type Task } from "../ai/tasks";
import { aiStop, type AiError } from "../backend";
import { t } from "../i18n";
import { update, useApp } from "../store";
import { ReleaseDlg, RequestNote } from "./AiRelease";
import { Dlg } from "./Dlg";

type Way = { p: Prepared; keep: unknown };

export function AiWindow() {
  const { ai, aiWords, aiRelease, rev } = useApp();
  const task: Task = TASKS.filter;
  const [words, setWords] = useState(aiWords);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [held, setHeld] = useState<Prepared["verdict"] | null>(null);
  const [done, setDone] = useState<{ answer: unknown; keep: unknown; turn: number } | null>(null);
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
  const way = useMemo<Way | null>(() => {
    if (!words.trim()) return null;
    const { draft, keep } = task.prepare(words);
    return { p: prepare(draft), keep };
  }, [words, task, ai, aiRelease, rev]);
  if (!ai) return null;
  const close = () => update({ dialog: null, aiWords: "" });
  const verdict = held ?? way?.p.verdict;
  const asks = !!verdict && (!verdict.ok || verdict.living.length > 0);

  const working = (on: boolean) => {
    busyNow.current = on;
    setBusy(on);
  };
  const type = (w: string) => {
    turn.current++;
    if (busyNow.current) void aiStop();
    working(false);
    setWords(w);
    setDone(null);
    setError(null);
    setHeld(null);
  };
  const go = async (seen: string[] = []) => {
    if (!way || busyNow.current) return;
    const mine = ++turn.current;
    working(true);
    setError(null);
    setHeld(null);
    setDone(null);
    try {
      const answer = await send(way.p, seen);
      if (mine === turn.current) setDone({ answer, keep: way.keep, turn: mine });
    } catch (e) {
      if (mine !== turn.current) return;
      if (e instanceof Held) setHeld(e.verdict);
      else setError(aiErrorText(e && typeof e === "object" && "code" in e ? (e as AiError) : { code: "offline", message: String(e) }));
    }
    if (mine === turn.current) working(false);
  };
  const stop = () => {
    turn.current++;
    working(false);
    void aiStop();
  };

  return (
    <Dlg title={t(task.title)} className="aiwin" onClose={close}>
      <form
        className="aiask"
        onSubmit={(e) => {
          e.preventDefault();
          // With people who may be alive in it, only the button that names them sends
          if (!asks) void go();
        }}
      >
        <Glasses size={17} />
        <input autoFocus className="field" aria-label={t(task.hint)} placeholder={t(task.hint)} maxLength={400} value={words} onChange={(e) => type(e.target.value)} />
        {busy ? (
          <button type="button" className="btn" onClick={stop}>
            {t("Cancel")}
          </button>
        ) : (
          <button className="btn pri" disabled={!way || asks}>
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
          {!verdict.ok && verdict.why !== "access" && (
            <button className="btn" onClick={() => setRelease(true)}>
              {t("Release …")}
            </button>
          )}
        </>
      )}
      {busy && (
        <div className="line" role="status">
          <LoaderCircle size={15} className="spin" /> {t("Asking …")}
        </div>
      )}
      {error && (
        <div className="err" role="alert">
          {t(error)}
        </div>
      )}
      {done && <task.Answer key={done.turn} answer={done.answer} keep={done.keep} close={close} />}
      {release && (
        <ReleaseDlg
          ai={ai}
          onClose={() => {
            setRelease(false);
            setHeld(null);
          }}
        />
      )}
    </Dlg>
  );
}
