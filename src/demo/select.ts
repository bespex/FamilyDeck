// The shared selection over the demo people (P2 in docs/konzept.md): what matches, how a condition
// reads, the figures of a group, and the gestures every number offers (P3): click narrows, Shift+click
// also shows the people, the right button opens a menu.

import type { MouseEvent } from "react";
import { fmt, LOCALE, t, tError } from "../i18n";
import { get, toast, update, type CtxItem, type NoteDraft, type Sel, type View } from "../store";
import * as be from "../backend";
import { data, dataRev, THIS_YEAR, type Ev, type Family, type Person, type Quality } from "../data";

// ---- Matching ----

let descendants: Record<string, Set<string>> = {};
let descendantsOf = -1;
function desc(id: string): Set<string> {
  // Worked out per project: another project has other people behind the same ids
  if (descendantsOf !== dataRev()) [descendants, descendantsOf] = [{}, dataRev()];
  if (descendants[id]) return descendants[id];
  const { PI, FI } = data();
  const s = new Set<string>();
  const go = (pid: string) =>
    PI[pid]?.fams.forEach((fid) =>
      FI[fid]?.ch.forEach((c) => {
        if (!s.has(c)) {
          s.add(c);
          go(c);
        }
      }),
    );
  go(id);
  return (descendants[id] = s);
}

/** The years a person lived, as far as the file lets one tell; `null` if nothing in it has a year. */
export function years(p: Person): [number, number] | null {
  // Without a birth: sixty years before the death, or a generation before the first dated event
  const first = p.ev.find((e) => e.y != null)?.y;
  const from = p.by ?? (p.dy != null ? p.dy - 60 : first != null ? first - 25 : null);
  if (from == null) return null;
  // Without a date of death a life is taken as 60 years: enough to place it in time
  return [from, p.dy ?? (p.living ? THIS_YEAR : from + 60)];
}

const has = (ids: Set<string>, id: string | null) => id != null && ids.has(id);

export function match(p: Person, sel: Sel): boolean {
  if (sel.range) {
    const [a, b] = sel.range;
    const lived = years(p);
    if (!lived || lived[0] > b || lived[1] < a) return false;
  }
  if (sel.surname && p.sur !== sel.surname) return false;
  if (sel.region && !p.regions.has(sel.region)) return false;
  if (sel.place && !p.places.has(sel.place)) return false;
  if (sel.sex && p.sex !== sel.sex) return false;
  if (sel.tag && !p.tags.includes(sel.tag)) return false;
  if (sel.status && p.status !== sel.status) return false;
  if (sel.branch && !desc(sel.branch).has(p.id)) return false;
  if (sel.occ && p.occ !== sel.occ) return false;
  if (sel.quality === "nobirth" && p.bq !== "none") return false;
  if (sel.quality === "noplace" && p.bp) return false;
  return true;
}

export interface Selected {
  people: Person[];
  ids: Set<string>;
  families: Family[];
}

let last: { sel: Sel; rev: number; data: number; out: Selected } | null = null;

/** The people of a selection; the current one is kept, as every view asks for it. */
export function selected(sel: Sel = get().sel): Selected {
  // `rev` counts changes to own data (a research status): they can change who matches
  if (last?.sel === sel && last.rev === get().rev && last.data === dataRev()) return last.out;
  const { P, F } = data();
  const people = P.filter((p) => match(p, sel));
  const ids = new Set(people.map((p) => p.id));
  const out = { people, ids, families: F.filter((f) => has(ids, f.h) || has(ids, f.w)) };
  if (sel === get().sel) last = { sel, rev: get().rev, data: dataRev(), out };
  return out;
}

export const count = (sel: Sel) => data().P.filter((p) => match(p, sel)).length;

// ---- Words ----

/** A person's name; a file may leave either part out, or both. */
export const nm = (p: Person) => `${p.given} ${p.sur}`.trim() || t("(no name)");
export const STATUS: Record<string, string> = { documented: "documented", open: "open", unclear: "unclear" };
export const EVENT: Record<string, string> = { BIRT: "Birth", MARR: "Marriage", RESI: "Residence", DEAT: "Death", OCCU: "Occupation" };
export const EVENT_COLOR: Record<string, string> = { BIRT: "var(--birth)", MARR: "var(--marr)", RESI: "var(--resi)", DEAT: "var(--death)", OCCU: "var(--sx-ink-3)" };
/** The kinds of the core beyond those five (`model::EventKind`). */
const KIND: Record<string, string> = {
  baptism: "Baptism", confirmation: "Confirmation", "cause-of-death": "Cause of death", funeral: "Funeral", burial: "Burial", cremation: "Cremation",
  adoption: "Adoption", engagement: "Engagement", divorce: "Divorce", education: "Education", graduation: "Graduation", military: "Military service",
  emigration: "Emigration", immigration: "Immigration", arrival: "Arrival", departure: "Departure", naturalization: "Naturalization", census: "Census",
  probate: "Probate", will: "Will", retirement: "Retirement", religion: "Religion", nationality: "Nationality", title: "Title", ordinance: "Ordinance",
};
/** What an event is called; one KinDeck has no kind for keeps the name the file gives it. */
export function evName(e: { t: string; label?: string }): string {
  const known = EVENT[e.t] ?? KIND[e.t];
  return known ? t(known) : (e.label ?? t("Event"));
}
export const evColor = (kind: string) => EVENT_COLOR[kind] ?? (kind === "burial" || kind === "funeral" || kind === "cremation" || kind === "cause-of-death" ? "var(--death)" : kind === "baptism" ? "var(--birth)" : "var(--sx-ink-3)");

/** A year as the file knows it: exact with day and month, "c. 1850", "before 1850", or "?". */
export function dateLabel(y: number | null, q?: Quality, d?: [number, number]): string {
  if (q === "none" || y == null) return "?";
  if (q === "abt") return t("c. {y}", { y });
  if (q === "bef") return t("before {y}", { y });
  if (q === "aft") return t("after {y}", { y });
  if (!d) return String(y);
  const [dd, mm] = d.map((n) => String(n).padStart(2, "0"));
  return LOCALE.startsWith("de") ? `${dd}.${mm}.${y}` : `${dd}/${mm}/${y}`;
}
/** The date of an event; a span or a phrase reads as the file wrote it. */
export const evDate = (e: Ev) => e.text ?? dateLabel(e.y, e.q, e.d);

export function life(p: Person): string {
  const born = dateLabel(p.by, p.bq);
  const died = p.living ? "" : dateLabel(p.dy ?? null, p.dq);
  return `${born} – ${died}`;
}

/** A condition as a chip reads it: a bold word and its value. */
export function chip<K extends keyof Sel>(k: K, v: NonNullable<Sel[K]>): [string, string] {
  const { PLACES, PI } = data();
  switch (k) {
    case "range":
      return [t("lived"), `${(v as [number, number])[0]}–${(v as [number, number])[1]}`];
    case "place":
      return [t("Place"), PLACES[v as string]?.name ?? "?"];
    case "sex":
      return [v === "M" ? t("Men") : v === "F" ? t("Women") : t("Sex not given"), ""];
    case "branch":
      // A saved selection may name someone a later import no longer has
      return [t("Descendants of"), PI[v as string] ? nm(PI[v as string]) : "?"];
    case "quality":
      return [v === "nobirth" ? t("without date of birth") : t("without place of birth"), ""];
    case "status":
      return [t("Status"), t(STATUS[v as string])];
    case "surname":
      return [t("Name"), v as string];
    case "region":
      return [t("Region"), v as string];
    case "tag":
      return [t("Tag"), v as string];
    default:
      return [t("Occupation"), v as string];
  }
}

export const chips = (sel: Sel) => (Object.entries(sel) as [keyof Sel, never][]).map(([k, v]) => ({ k, parts: chip(k, v) }));
export const selText = (sel: Sel) => chips(sel).map((c) => c.parts.filter(Boolean).join(" ")).join(" · ") || t("All people");

// ---- Changing the selection ----

export function setSel(next: Sel, view?: View) {
  update((s) => ({ hist: [...s.hist, s.sel], sel: next, ...(view ? { view, viewer: null } : {}) }));
}
export function addFilter<K extends keyof Sel>(k: K, v: Sel[K], view?: View) {
  setSel({ ...get().sel, [k]: v }, view);
}
export function removeFilter(k: keyof Sel) {
  const next = { ...get().sel };
  delete next[k];
  setSel(next);
}
export function undo() {
  const { hist } = get();
  if (!hist.length) return toast(t("Nothing to take back"));
  update({ sel: hist[hist.length - 1], hist: hist.slice(0, -1) });
}
export const sameSel = (a: Sel, b: Sel) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());

export function saveGroup() {
  const { sel } = get();
  if (!Object.keys(sel).length) return toast(t("Narrow the selection first, then save it"));
  update({
    ask: {
      title: t("Save the selection as a group"),
      text: t("A group is a saved selection: call it up again or compare with it."),
      input: { label: t("Name of the group"), value: selText(sel) },
      options: [
        {
          label: t("Save"),
          primary: true,
          run: (name) => {
            update({ ask: null });
            const add = (id?: string) => {
              update((s) => ({ groups: [...s.groups, { id, name: name.trim(), sel }] }));
              toast(t("Group saved"));
            };
            // A real project keeps its groups (usr_view); the demo project keeps nothing
            if (get().demo) add();
            else be.saveGroup(name.trim(), sel).then((g) => add(g.id), (e) => toast(tError(String(e))));
          },
        },
      ],
    },
  });
}

export function deleteGroup(index: number) {
  const g = get().groups[index];
  if (!g) return;
  const drop = () => update((s) => ({ groups: s.groups.filter((x) => x !== g) }));
  if (g.id) be.deleteGroup(g.id).then(drop, (e) => toast(tError(String(e))));
  else drop();
}

// ---- Details and annotations ----

/** What only the demo project does so far, and when a real project gets it. Annotations and the map
 *  are not offered in a real project until they are kept (E3) or have coordinates (E5). */
export const later = (stage: string) => (get().demo ? undefined : stage);

export const openPerson = (id: string) => update({ inspect: { type: "person", id }, inspOpen: true });
export const openPlace = (id: string) => update({ inspect: { type: "place", id }, inspOpen: true });
export const annotate = (draft: NoteDraft) => update({ inspect: { type: "note", draft }, inspOpen: true });
export function showAncestors(id: string) {
  update({ focus: id, view: "graph", viewer: null, inspect: { type: "person", id }, inspOpen: true });
}

// ---- Gestures (P3) ----

function menu(e: MouseEvent, items: CtxItem[]) {
  e.preventDefault();
  e.stopPropagation();
  update({ ctx: { x: e.clientX, y: e.clientY, items }, menu: null });
}

/** What makes a bar, a row or a figure an entry: put it on the element with `{...filter("region", r)}`. */
export function filter<K extends keyof Sel>(k: K, v: NonNullable<Sel[K]>) {
  const label = chip(k, v).filter(Boolean).join(" ");
  return {
    onClick: (e: MouseEvent) => {
      e.stopPropagation();
      addFilter(k, v, e.shiftKey ? "people" : undefined);
    },
    onContextMenu: (e: MouseEvent) =>
      menu(e, [
        { head: label },
        { label: t("Narrow down"), hint: t("Click"), run: () => addFilter(k, v) },
        { label: t("Narrow down and show the people"), hint: t("Shift+click"), run: () => addFilter(k, v, "people") },
        { label: t("Narrow down and show on the map"), plan: later("E5"), run: () => addFilter(k, v, "map") },
        { label: t("Compare with the selection"), run: () => update({ cmpB: { [k]: v }, view: "compare" }) },
        { label: t("Exclude"), plan: "E4" },
        { hr: true },
        { label: t("Annotate …"), plan: later("E3"), run: () => annotate({ kind: "Figure", label }) },
      ]),
  };
}

/** A person's name anywhere: click shows the details, the right button offers where to go from here. */
export function person(id: string) {
  return {
    onClick: (e: MouseEvent) => {
      e.stopPropagation();
      openPerson(id);
    },
    onContextMenu: (e: MouseEvent) => {
      const p = data().PI[id];
      menu(e, [
        { head: nm(p) },
        { label: t("Details"), run: () => openPerson(id) },
        { label: t("Ancestors as a graph"), run: () => showAncestors(id) },
        { label: t("Descendants as selection"), run: () => addFilter("branch", id) },
        { label: t("Path to …"), plan: "E6" },
        { hr: true },
        { label: t("Annotate …"), plan: later("E3"), run: () => annotate({ kind: "Person", label: nm(p), ref: id }) },
      ]);
    },
  };
}

export { menu as contextMenu };

// ---- Figures ----

export const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
export const pct = (x: number | null) => (x == null ? "–" : `${Math.round(x * 100)} %`);
export const one = (x: number | null) => (x == null ? "–" : x.toLocaleString(LOCALE, { maximumFractionDigits: 1, minimumFractionDigits: 1 }));

/** How often each key occurs, most frequent first. A key function may give several keys (regions, tags). */
export function tally<T>(items: T[], key: (x: T) => string | string[] | Iterable<string>): [string, number][] {
  const m: Record<string, number> = {};
  items.forEach((x) => {
    const k = key(x);
    (typeof k === "string" ? [k] : [...k]).forEach((v) => {
      if (v) m[v] = (m[v] ?? 0) + 1;
    });
  });
  return Object.entries(m).sort((a, b) => b[1] - a[1]);
}

export interface Metrics {
  n: number;
  fam: number;
  life: number | null;
  infant: number | null;
  marrM: number | null;
  marrF: number | null;
  kids: number | null;
  moved: number | null;
  emig: number | null;
  names: string;
  occ: string;
}

/** Years between birth and death, where both are known. */
export const age = (p: Person) => (p.by != null && p.dy != null && p.bq !== "none" && p.dq !== "none" ? p.dy - p.by : null);
/** A partner's age at the marriage. */
const marriedAt = (f: Family, id: string | null) => {
  const p = id != null ? data().PI[id] : undefined;
  return p?.by != null && p.bq !== "none" && f.y != null ? f.y - p.by : null;
};
const known = <T,>(x: T | null): x is T => x != null;

export function metrics(ps: Person[]): Metrics {
  const { F } = data();
  const set = new Set(ps.map((p) => p.id));
  const fs = F.filter((f) => has(set, f.h) || has(set, f.w));
  const ages = ps.map(age).filter(known);
  // Whose end is known: died at a known age, or alive
  const fates = ps.filter((p) => p.by != null && p.bq !== "none" && (p.dy != null || p.living));
  return {
    n: ps.length,
    fam: fs.length,
    // Life span only of those who reached five: child mortality is a figure of its own (P6)
    life: avg(ages.filter((a) => a >= 5)),
    infant: fates.length ? fates.filter((p) => p.dy != null && p.dy - p.by! < 5).length / fates.length : null,
    marrM: avg(fs.filter((f) => has(set, f.h)).map((f) => marriedAt(f, f.h)).filter(known)),
    marrF: avg(fs.filter((f) => has(set, f.w)).map((f) => marriedAt(f, f.w)).filter(known)),
    kids: avg(fs.map((f) => f.ch.length)),
    moved: ps.length ? ps.filter((p) => p.places.size > 1).length / ps.length : null,
    emig: ps.length ? ps.filter((p) => p.emig).length / ps.length : null,
    names: tally(ps, (p) => p.given).slice(0, 3).map((x) => x[0]).join(", "),
    occ: tally(ps, (p) => p.occ).slice(0, 3).map((x) => x[0]).join(", "),
  };
}

/** People by year of birth in steps of `step` years; steps with fewer than four people say too little. */
export function byBucket(ps: Person[], step: number, fn: (group: Person[]) => number | null) {
  const m: Record<number, Person[]> = {};
  ps.forEach((p) => {
    if (p.bq === "none" || p.by == null) return;
    const b = Math.floor(p.by / step) * step;
    (m[b] ??= []).push(p);
  });
  return Object.keys(m).map(Number).sort((a, b) => a - b).filter((b) => m[b].length >= 4).map((b) => ({ b, v: fn(m[b]), n: m[b].length }));
}

export const lifeSpan = (group: Person[]) => avg(group.map(age).filter(known).filter((a) => a >= 5));

/** What looks wrong in the data (view Review); the first dozen. */
export function reviewItems(): { p: string; text: string }[] {
  const { P, F, PI, anomalies } = data();
  const out: { p: string; text: string }[] = [];
  anomalies.forEach((a) => out.push({ p: a.p, text: t("Death ({d}) before birth ({b}): digits swapped?", { d: a.died, b: a.born }) }));
  F.forEach((f) => {
    const w = f.w != null ? PI[f.w] : undefined;
    if (!w || w.sex === "M" || w.by == null || w.bq === "none") return;
    f.ch.forEach((c) => {
      const child = PI[c];
      if (child?.by == null || child.bq === "none") return;
      const a = child.by - w.by!;
      if (a < 0) out.push({ p: c, text: t("Born {n} years before the mother", { n: -a }) });
      else if (a > 46 || a < 15) out.push({ p: c, text: t("Mother {a} years old at the birth", { a }) });
    });
  });
  P.forEach((p) => {
    const a = age(p);
    if (a != null && a > 100) out.push({ p: p.id, text: t("Lived to the age of {a}", { a }) });
  });
  return out.slice(0, 12);
}

export const fmtN = fmt;
