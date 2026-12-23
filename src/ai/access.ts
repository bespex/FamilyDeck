// The access to an AI (T132, D59, docs/ki.md section 4) as the settings show it. The core decides
// (crates/familydeck-ai/src/access.rs); this only says the same early enough for the form. Pure.

import type { AiError, AiProvider } from "../backend";

/** Whether to ask if the model runs on this computer: only a server here can be meant, and Ollama's
 *  models elsewhere say so in their name. */
export function mayRunHere(p: AiProvider): boolean {
  return p.kind === "openai" && isLocal(p.url) && !p.model.endsWith("cloud");
}

const parsed = (url: string) => {
  try {
    return new URL(url.trim());
  } catch {
    return null;
  }
};
export const isLocal = (url: string) => ["localhost", "127.0.0.1", "[::1]"].includes(parsed(url)?.hostname ?? "");
/** Unencrypted to another computer: the user has to allow it. */
export const isOpen = (url: string) => parsed(url)?.protocol === "http:" && !isLocal(url);
export const usable = (url: string) => /^https?:$/.test(parsed(url)?.protocol ?? "") && !!parsed(url)?.hostname;
export const hostOf = (url: string) => parsed(url)?.hostname ?? url;

/** What people type without the scheme: a server of their own has none of its own certificate mostly,
 *  so only this computer is taken as `http`. */
export function tidyUrl(url: string): string {
  const u = url.trim();
  if (!u || /^[a-z]+:\/\//i.test(u)) return u;
  return `${/^(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/.test(u) ? "http" : "https"}://${u}`;
}

/** What went wrong, in the user's words (keys of `t`). */
export function aiErrorText(e: AiError): string {
  if (e.message.startsWith("keyring:")) return "The key could not be read from or stored in the keyring of the system.";
  switch (e.code) {
    case "no_access":
      return "Access denied. Is the key right, or are you signed in there?";
    case "offline":
      return "No answer. Is the address right and the server running?";
    case "refused":
      return "The server refused the request. Is the address right, and does it have this model?";
    case "limit":
      return "The quota is used up, or there were too many requests.";
    case "invalid_answer":
      return "The model answers, but not in the form FamilyDeck needs. Another model may do better.";
    case "too_long":
      return "The text is too long for this model.";
    case "cancelled":
      return "Cancelled.";
    default:
      return e.message === "insecure" ? "This address is not encrypted." : e.message === "model" ? "Choose a model." : "The address does not look right.";
  }
}
