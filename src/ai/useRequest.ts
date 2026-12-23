// The course of a request to the AI, the same for the column (rounds, AiColumn.tsx) and the views (one
// at a time, useAsk.tsx): only the latest counts, cancelling and leaving stop it, and what goes wrong
// is either held back (a release is missing, somebody has to be named) or an error to read.

import { useEffect, useRef, useState } from "react";
import { aiStop, type AiError } from "../backend";
import { aiErrorText } from "./access";
import type { Verdict } from "./release";
import { Held } from "./send";

export function useRequest() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [held, setHeld] = useState<Verdict | null>(null);
  // An answer to words that were changed, or for a closed window, is of no use any more
  const turn = useRef(0), running = useRef(false);
  const end = () => {
    turn.current++;
    if (running.current) void aiStop();
    running.current = false;
  };
  useEffect(() => end, []);
  return {
    busy,
    error,
    held,
    hold: setHeld,
    /** Asked by handlers, which may still see the state of an earlier drawing. */
    running: () => running.current,
    /** Stops what runs and forgets how it went. */
    reset: () => {
      end();
      setBusy(false), setHeld(null), setError(null);
    },
    /** `live` says whether the answer is still wanted: ask it after every wait. */
    run: async (work: (live: () => boolean) => Promise<void>) => {
      const mine = ++turn.current, live = () => mine === turn.current;
      running.current = true;
      setBusy(true), setHeld(null), setError(null);
      try {
        await work(live);
      } catch (e) {
        if (!live()) return;
        if (e instanceof Held) setHeld(e.verdict);
        else setError(aiErrorText(e && typeof e === "object" && "code" in e ? (e as AiError) : { code: "offline", message: String(e) }));
      }
      if (!live()) return;
      running.current = false;
      setBusy(false);
    },
  };
}
