// The interface in English or German, as in CodeDeck and FileDeck (D4). Texts stay in English in the code; the
// English text is also the key into the German dictionary (`i18n.de.ts`), so a text not translated
// yet shows in English. Messages from the core arrive the same way: an English key.
//
//   t("{n} people", { n: 3 })                 a text with values
//   <T text="Open {name}" name={<b>…</b>} />  a sentence with elements in it
//   plural(3, "medium", "media")                      "3 media" / "3 Medien"

import { createElement, Fragment, type ReactNode } from "react";
import { de, nouns } from "./i18n.de";
import { setSetting, settings } from "./backend";

export type Lang = "en" | "de";
/** What the user chose: a language, or whatever the system speaks. */
export type LangChoice = Lang | "system";

const KEY = "familydeck.lang";

const systemLang = (): Lang =>
  typeof navigator !== "undefined" && navigator.language.toLowerCase().startsWith("de") ? "de" : "en";

function initial(): Lang {
  const saved = typeof localStorage === "undefined" ? null : localStorage.getItem(KEY);
  return saved === "en" || saved === "de" ? saved : systemLang();
}

export let lang: Lang = initial();
export let choice: LangChoice = "system";
/** For dates and numbers; a live binding that follows the language. */
export let LOCALE = lang === "de" ? "de-DE" : "en-GB";

const listeners = new Set<() => void>();

function apply(next: Lang) {
  document.documentElement.lang = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // Without storage the next start begins in the system's language: fine
  }
  if (next === lang) return;
  lang = next;
  LOCALE = next === "de" ? "de-DE" : "en-GB";
  listeners.forEach((l) => l());
}

/** Chooses the language for this machine; the interface draws itself again. */
export function setLang(next: LangChoice) {
  choice = next;
  apply(next === "system" ? systemLang() : next);
  void setSetting("language", next === "system" ? null : next);
}

if (typeof window !== "undefined") {
  void settings()
    .then((s) => {
      choice = s.language ?? "system";
      apply(s.language ?? systemLang());
    })
    .catch(() => {});
}

export function onLang(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Texts asked for in German that the dictionary lacks: `window.missingTranslations()` in the preview. */
const missing = new Set<string>();
if (typeof window !== "undefined") Object.assign(window, { missingTranslations: () => [...missing] });

function lookup(text: string): string {
  if (lang === "en") return text;
  const found = de[text];
  if (found === undefined) missing.add(text);
  return found ?? text;
}

/** The text in the current language, with `{name}` filled in from `values`. */
export function t(text: string, values?: Record<string, string | number>): string {
  const s = lookup(text);
  return values ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in values ? String(values[k]) : m)) : s;
}

/** A message from the core: an English key, sometimes with a value after a colon ("…: media/a.jpg"),
 *  which the dictionary holds as "…: {0}". Texts of the system (file errors) stay as they come. */
export function tError(message: string): string {
  const cut = message.indexOf(": ");
  const key = cut < 0 ? "" : `${message.slice(0, cut)}: {0}`;
  return lang !== "en" && key in de ? t(key, { 0: message.slice(cut + 2) }) : t(message);
}

/** A translated sentence with elements in it: every `{name}` is replaced by the prop of that name. */
export function T({ text, ...parts }: { text: string } & Record<string, ReactNode>): ReactNode {
  const pieces = lookup(text).split(/\{(\w+)\}/);
  return createElement(
    Fragment,
    null,
    ...pieces.map((piece, i) => (i % 2 === 1 ? createElement(Fragment, { key: i }, piece in parts ? parts[piece] : `{${piece}}`) : piece)),
  );
}

/** A key as written on the keyboard of the language: "Strg", "Entf" in German . */
export function keyLabel(keys: string): string {
  return lang === "de" ? keys.replace(/\bCtrl\b/g, "Strg").replace(/\bDel\b/g, "Entf") : keys;
}

/** A count with its noun: `plural(1, "file")` is "1 file", in German "1 Datei". */
export function plural(n: number, one: string, many = `${one}s`): string {
  if (lang === "de") {
    const forms = nouns[one];
    if (forms) return `${fmt(n)} ${n === 1 ? forms[0] : forms[1]}`;
    missing.add(`noun: ${one}`);
  }
  return `${fmt(n)} ${n === 1 ? one : many}`;
}

/** A year as the language writes it: years before our era are negative in the data (there is no year
 *  0) and read "44 BC", in German "44 v. Chr.", never "-44" (finding 1). No thousands separator. */
export function yearText(y: number): string {
  return y < 0 ? t("{y} BC", { y: -y }) : String(y);
}

/** A span of years: "1850–1859", or "100 BC–50" across the turn of the era. */
export function yearSpan(a: number, b: number): string {
  return `${yearText(a)}–${yearText(b)}`;
}

/** A decade ("1850s", "1850er") or, with `len` 100, a century by its first year; before our era as
 *  a span ("600 BC–501 BC"), since "-600s" reads as nothing. */
export function decadeText(d: number, len = 10): string {
  return d < 0 ? yearSpan(d, d + len - 1) : t("{d}s", { d });
}

/** A number in the form of the language (1.234 or 1,234). */
export const fmt = (n: number) => n.toLocaleString(LOCALE);
