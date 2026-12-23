// Asking the AI from a view (T138): one request at a time, held back until the release is there and
// until whoever in it may be alive was named; waiting, cancelling and errors look the same everywhere.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Cloud, LoaderCircle, Monitor } from "lucide-react";
import { aiStop, type AiError } from "../backend";
import { ReleaseDlg, RequestNote } from "../components/AiRelease";
import { t } from "../i18n";
import { useApp } from "../store";
import { aiErrorText } from "./access";
import type { Draft, Verdict } from "./release";
import { Held, prepare, send, type Prepared } from "./send";

interface Wish {
  /** Where the state shows: beside what was asked for. */
  at: string;
  says: string;
  make: () => Draft;
  then: (answer: never) => void;
}

export interface Asker {
  busy: boolean;
  /** `make` is asked anew when a release was given in between. */
  ask: <A>(at: string, says: string, make: () => Draft, then: (answer: A) => void) => void;
  /** Waiting, held or failed, for this place. */
  state: (at: string) => ReactNode;
  clear: () => void;
}

export function useAsk(): Asker {
  const { ai } = useApp();
  const [wish, setWish] = useState<Wish | null>(null);
  const [busy, setBusy] = useState(false);
  const [held, setHeld] = useState<{ p: Prepared; verdict: Verdict } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [release, setRelease] = useState(false);
  const turn = useRef(0), running = useRef(false);
  const end = () => {
    turn.current++;
    if (running.current) void aiStop();
    running.current = false;
  };
  useEffect(() => end, []);
  const clear = () => {
    end();
    setBusy(false), setHeld(null), setError(null), setWish(null);
  };
  const go = async (w: Wish, p: Prepared, seen: string[]) => {
    const mine = ++turn.current;
    running.current = true;
    setBusy(true), setHeld(null), setError(null);
    try {
      const answer = await send<never>(p, seen);
      if (mine !== turn.current) return;
      setWish(null);
      w.then(answer);
    } catch (e) {
      if (mine !== turn.current) return;
      if (e instanceof Held) setHeld({ p, verdict: e.verdict });
      else setError(aiErrorText(e && typeof e === "object" && "code" in e ? (e as AiError) : { code: "offline", message: String(e) }));
    }
    running.current = false;
    setBusy(false);
  };
  const start = (w: Wish) => {
    end();
    setBusy(false), setError(null), setWish(w);
    const p = prepare(w.make()), v = p.verdict;
    if (!v.ok || v.living.length) setHeld({ p, verdict: v });
    else void go(w, p, []);
  };
  return {
    busy,
    clear,
    ask: (at, says, make, then) => start({ at, says, make, then: then as Wish["then"] }),
    state: (at) =>
      wish?.at !== at ? null : (
        <div className="aistate">
          {busy && (
            <div className="line" role="status">
              <LoaderCircle size={15} className="spin" /> {wish.says}
              <button className="btn" onClick={clear}>
                {t("Cancel")}
              </button>
            </div>
          )}
          {held && <RequestNote verdict={held.verdict} ai={ai} onSend={(seen) => void go(wish, held.p, seen)} />}
          {held && (
            <div className="line">
              {!held.verdict.ok && held.verdict.why !== "access" && (
                <button className="btn pri" onClick={() => setRelease(true)}>
                  {t("Release …")}
                </button>
              )}
              <button className="btn" onClick={clear}>
                {t("Cancel")}
              </button>
            </div>
          )}
          {error && (
            <div className="err" role="alert">
              {t(error)}
            </div>
          )}
          {release && ai && (
            <ReleaseDlg
              ai={ai}
              onClose={() => {
                setRelease(false);
                start(wish);
              }}
            />
          )}
        </div>
      ),
  };
}

/** Where it goes, and word for word what. */
export function Goes({ make }: { make: () => Draft }) {
  const { ai } = useApp();
  const [open, setOpen] = useState(false);
  if (!ai) return null;
  const x = open ? make() : null;
  return (
    <>
      <div className="aigoes unc">
        {ai.place === "device" ? <Monitor size={15} /> : <Cloud size={15} />}
        <span>
          {ai.place === "device" ? t("What is sent stays on this computer.") : t("What is sent goes to {to}.", { to: ai.to })} <span className="mono">{ai.strong}</span>
        </span>
      </div>
      <details className="aisent" onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary>{t("What exactly is sent")}</summary>
        {x && <pre>{[...x.input.map((p) => p.text), x.instruction].join("\n\n")}</pre>}
      </details>
    </>
  );
}
