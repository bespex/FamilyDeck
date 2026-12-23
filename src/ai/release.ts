// The releases of a project for an AI, and the one check every request passes (T133, D59,
// docs/ki.md section 5): data go out only to the destination the user released them for, and somebody
// who may be alive only with a release of their own. A helper cannot leave the check out: the way to
// the AI (send.ts) leads through it. Pure.

import type { AiInfo } from "../backend";
import type { Data } from "../data";
import type { FactList } from "../share/facts";
import { grave, leaks } from "../share/leaks";
import type { Life } from "../share/living";

export interface Release {
  /** `AiInfo.destination`: another server, model or place is asked for anew. */
  destination: string;
  /** Where that is, in words. */
  to: string;
  /** Those who are not certainly dead as well. */
  living: boolean;
  /** When it was given (ms since 1970). */
  at: number;
}

/** The release as kept in the project. Anything else than a whole one is none. */
export function parseRelease(v: unknown): Release | null {
  const r = v as Release | null;
  return r && typeof r === "object" && typeof r.destination === "string" && r.destination && typeof r.to === "string" && typeof r.at === "number" ? { destination: r.destination, to: r.to, living: r.living === true, at: r.at } : null;
}

/** A piece of what the AI reads; `foreign` is anything the user did not write. */
export interface Part {
  name: string;
  text: string;
  foreign?: boolean;
}

/** What a helper wants to ask. */
export interface Draft {
  /** What it is for, as "Recently sent" shows it. */
  purpose: string;
  /** 0: the user's question and names of filters. 1: counted values. 2: facts about people. Free text
   *  and pictures (3) get a choice of their own with the helper that needs them (E22). */
  level: 0 | 1 | 2;
  instruction: string;
  input: Part[];
  schema: object;
  /** Written by the model for reports. */
  strong?: boolean;
  /** The facts the request was made from: who is in it, and who was left out. */
  list?: Pick<FactList, "ref" | "living" | "withheld">;
}

export type Verdict =
  /** `living`: real ids of those in it who may be alive, to be named before it goes out. */
  | { ok: true; living: string[] }
  /** `living`: those who stop it, for the reason of the same name. */
  | { ok: false; why: "access" | "release" | "moved" | "living"; living: string[] };

/** Everything that goes out, for the search. Name fields side by side in JSON read as a name too. */
export function wording(x: Pick<Draft, "instruction" | "input" | "schema">): string {
  const all = [x.instruction, ...x.input.flatMap((p) => [p.name, p.text]), JSON.stringify(x.schema)].join("\n");
  return `${all}\n${all.replace(/"\s*,\s*"\w+"\s*:\s*"/g, " ")}`;
}

/** Whether the request may go out. `life` comes from the whole project, not from a time window. */
export function check(x: Draft, ai: AiInfo | null, release: Release | null, d: Pick<Data, "P" | "PI" | "FI">, life: Map<string, Life>): Verdict {
  if (!ai) return { ok: false, why: "access", living: [] };
  const here = release?.destination === ai.destination ? release : null;
  // What a helper says about itself is not enough: facts or text out of the file are data of the project
  const data = x.level > 0 || !!x.list || x.input.some((p) => p.foreign);
  if (data && !here) return { ok: false, why: release ? "moved" : "release", living: [] };
  const dead = (id: string) => life.get(id)?.state === "dead";
  const listed = Object.values(x.list?.ref ?? {});
  const found = grave(leaks(wording(x), d, life, { allowed: listed.filter(dead), near: x.list?.withheld }));
  const living = [...new Set([...listed.filter((id) => !dead(id)), ...(x.list?.living ?? []).filter((id) => !dead(id)), ...found.map((l) => l.person)])];
  return living.length && !here?.living ? { ok: false, why: "living", living } : { ok: true, living };
}
