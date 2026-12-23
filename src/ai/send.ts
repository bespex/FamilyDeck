// The only way to the AI (T133, D59): a helper prepares its request, the window shows what `check`
// says about it, and `send` checks again. Nothing else calls `aiAsk`.

import { aiAsk, type AiError } from "../backend";
import { fullData } from "../data";
import { livesOf } from "../share/living";
import { get } from "../store";
import { check, type Draft, type Verdict } from "./release";

export interface Prepared {
  draft: Draft;
  /** The project it was made from; its facts are not for another. */
  project: string | null;
  verdict: Verdict;
}

const verdictOf = (draft: Draft): Verdict => {
  const s = get(), d = fullData();
  return check(draft, s.ai, s.aiRelease, d, livesOf(d));
};
const here = () => get().project?.dir ?? null;

export function prepare(draft: Draft): Prepared {
  // A copy: what was checked and shown is what goes out
  const own = structuredClone(draft);
  return { draft: own, project: here(), verdict: verdictOf(own) };
}

/** Why a request did not go out. */
export class Held extends Error {
  constructor(readonly verdict: Verdict) {
    super("held");
  }
}

/** Sends it. `seen` are those who may be alive whom the user was shown for this very request before the
 *  click; anybody else in it holds it back. Throws `Held` or what the core says (`AiError`). */
export async function send<T>(p: Prepared, seen: readonly string[] = []): Promise<T> {
  // Between the look and the click a release may be gone, or a person no longer be noted as deceased
  const now = verdictOf(p.draft);
  const known = new Set(seen);
  if (p.project !== here()) throw { code: "bad_request", message: "project" } satisfies AiError;
  if (!now.ok || now.living.some((id) => !known.has(id))) throw new Held(now);
  const { purpose, instruction, input, schema, strong } = p.draft;
  return (await aiAsk(get().ai!.destination, purpose, { instruction, input, schema }, !!strong)) as T;
}
