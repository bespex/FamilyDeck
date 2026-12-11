// How the media view groups and orders its media (docs/konzept.md, "Inhaltsleiste und Sortierung nach
// Datum"). Pure: the same media and choices give the same groups, so the contents bar, the drawn rows and
// the tests agree on every count.

import type { MediaItem, MediaStatus } from "../backend";
import { t } from "../i18n";
import type { MediaKind, MediaTab } from "../store";

export type MediaSort = "date" | "title" | "name" | "born" | "count";

/** The orders each tab offers, the first is its default. */
export const SORTS: Record<MediaTab, MediaSort[]> = {
  all: ["date", "title"],
  people: ["name", "born", "count"],
  events: ["count"],
  sources: ["title", "count"],
  nofile: ["count"],
};

export const SORT_LABEL: Record<MediaSort, string> = { date: "Date", title: "Title", name: "Name", born: "Birth", count: "Count" };

export const STATUS_LABEL: Record<MediaStatus, string> = {
  inside: "in the project",
  outside: "outside the folder",
  ambiguous: "several candidates",
  missing: "not found",
  online: "web link",
  "no-file": "no file named",
};

export interface MGroup {
  key: string;
  label: string;
  /** Where the group comes from, as everywhere in FamilyDeck (P7): "hangs at the baptism". */
  from?: string;
  items: MediaItem[];
  /** Media without a file: a list, not tiles. */
  list?: boolean;
  /** The heading this group stands under in the contents bar ("Schulte", "1800–1899"). */
  sec?: string;
  /** Life dates of a person, beside the name. */
  life?: string;
  /** Year of birth of a person, small in the contents bar. */
  born?: number | null;
  /** The person or family (GEDCOM number) of a group in the tab People. */
  record?: string;
  /** A shorter label for the contents bar: long source titles that begin alike show what tells them
   *  apart ("… 1871–1890"), the full one stays in `label`. */
  short?: string;
  /** The years a decade covers: the year bar shows them while the pointer is on the entry. */
  years?: [number, number];
}

/** What the media view knows about a person, by GEDCOM number. */
export interface Who {
  given: string;
  sur: string;
  by: number | null;
  dy: number | null;
}

export interface GroupInput {
  /** The media of the selection and the chosen years. */
  items: MediaItem[];
  tab: MediaTab;
  kind: MediaKind;
  sort: MediaSort;
  /** Names of people, families and sources by GEDCOM number. */
  names: Record<string, string>;
  who: (xref: string) => Who | undefined;
  /** The name of a kind of event in the language of the interface. */
  eventName: (kind: string) => string;
}

export const hasFile = (i: MediaItem) => i.status === "inside" || i.status === "outside";
const ofKind = (i: MediaItem, k: MediaKind) => k === "all" || (k === "image" ? i.kind === "image" : i.kind !== "image");

// Inside a group: by year, those without one last, then by title; one order for every tab, so a
// person's media read as a life and a source's as its years
const byYear = (a: MediaItem, b: MediaItem) =>
  (a.year ?? Infinity) - (b.year ?? Infinity) || (a.title || a.name).localeCompare(b.title || b.name);

const byLabel = (a: MGroup, b: MGroup) => a.label.localeCompare(b.label);
const bySize = (a: MGroup, b: MGroup) => b.items.length - a.items.length || byLabel(a, b);

/** One entry per group key, a medium at most once in each group. */
function grouped(items: MediaItem[], keys: (i: MediaItem) => string[], make: (key: string) => Omit<MGroup, "items">): MGroup[] {
  const by = new Map<string, MGroup>();
  for (const i of items)
    for (const k of new Set(keys(i))) {
      if (!by.has(k)) by.set(k, { ...make(k), items: [] });
      by.get(k)!.items.push(i);
    }
  return [...by.values()];
}

/** A title as text: files write markup into titles (Ancestry `<i>…</i>`); FamilyDeck shows no HTML. */
export function plain(s: string): string {
  const ent: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
  return s
    .replace(/<[^>]*>/g, "")
    .replace(/&(#\d+|[a-z]+);/gi, (m, e: string) => (e[0] === "#" ? String.fromCharCode(Number(e.slice(1))) : (ent[e.toLowerCase()] ?? m)))
    .replace(/\s+/g, " ")
    .trim();
}

/** Words two titles begin with alike. */
function sharedWords(a: string, b: string): number {
  const [x, y] = [a.split(" "), b.split(" ")];
  let n = 0;
  while (n < x.length - 1 && n < y.length - 1 && x[n] === y[n]) n++;
  return x.slice(0, n).join(" ").length;
}

/** Labels that begin like their neighbours lose the common beginning in the contents bar. */
function shorten(groups: MGroup[]) {
  groups.forEach((g, i) => {
    const cut = Math.max(i > 0 ? sharedWords(g.label, groups[i - 1].label) : 0, i < groups.length - 1 ? sharedWords(g.label, groups[i + 1].label) : 0);
    // Only worth it when a real stretch repeats, else the reader loses the beginning for nothing
    if (cut >= 12) g.short = `… ${g.label.slice(cut).trim()}`;
  });
}

/** The first letter a title or name is filed under; digits and signs under "#". */
function initial(s: string): string {
  const c = s.trim().charAt(0).toLocaleUpperCase();
  return /\p{L}/u.test(c) ? c : "#";
}

/** The fifty years a person was born in, as a heading. */
const half = (y: number) => {
  const a = Math.floor(y / 50) * 50;
  return `${a}–${a + 49}`;
};

export function groupMedia(o: GroupInput): MGroup[] {
  const files = o.items.filter((i) => hasFile(i) && ofKind(i, o.kind));
  const without = o.items.filter((i) => !hasFile(i));
  const reasons = (sec?: string) =>
    grouped(without, (i) => [i.status], (k) => ({ key: `s:${k}`, label: t(STATUS_LABEL[k as MediaStatus]), list: true, sec })).sort(bySize);
  let groups: MGroup[];
  switch (o.tab) {
    case "people": {
      groups = grouped(
        files,
        (i) => i.anchors.filter((a) => a.record && !a.event && !a.citation).map((a) => a.record!),
        (k) => {
          const w = o.who(k);
          return {
            key: `r:${k}`,
            label: plain(o.names[k] ?? k),
            from: t("hangs at the person or family itself"),
            record: k,
            born: w?.by ?? null,
            life: w ? `${w.by ?? "?"}–${w.dy ?? ""}` : undefined,
            // Families and people without a known surname file at the end, never guessed into one
            sec: w ? (o.sort === "born" ? (w.by != null ? half(w.by) : t("Without a year of birth")) : w.sur ? initial(w.sur) : t("Without a surname")) : t("Families"),
          };
        },
      );
      if (o.sort === "count") groups.forEach((g) => (g.sec = undefined));
      const last = (g: MGroup) => (g.sec === t("Families") || g.sec === t("Without a year of birth") || g.sec === t("Without a surname") ? 1 : 0);
      groups.sort((a, b) => {
        if (o.sort === "count") return bySize(a, b);
        const wa = o.who(a.record!), wb = o.who(b.record!);
        const d = last(a) - last(b);
        if (d) return d;
        if (o.sort === "born") return (a.born ?? Infinity) - (b.born ?? Infinity) || byLabel(a, b);
        return (wa?.sur ?? "").localeCompare(wb?.sur ?? "") || (wa?.given ?? a.label).localeCompare(wb?.given ?? b.label);
      });
      break;
    }
    case "events":
      groups = grouped(
        files,
        (i) => i.anchors.filter((a) => a.event).map((a) => a.event!),
        (k) => ({ key: `e:${k}`, label: o.eventName(k), from: t("hangs at the event or at a citation of it") }),
      ).sort(bySize);
      break;
    case "sources":
      groups = grouped(
        files,
        (i) => i.anchors.filter((a) => a.source).map((a) => a.source!),
        (k) => ({ key: `q:${k}`, label: plain(o.names[k] ?? k), from: t("hangs at a citation of the source or at the source") }),
      );
      if (o.sort === "count") groups.sort(bySize);
      else groups.sort(byLabel).forEach((g) => (g.sec = initial(g.label)));
      shorten(groups);
      break;
    case "nofile":
      return reasons();
    default: {
      if (o.sort === "title") {
        groups = grouped(files, (i) => [initial(i.title || i.name)], (k) => ({ key: `l:${k}`, label: k })).sort(byLabel);
        groups.forEach((g) => g.items.sort((a, b) => (a.title || a.name).localeCompare(b.title || b.name)));
      } else {
        // By date: a group per decade under its century, then those without a year
        groups = grouped(
          files,
          (i) => [i.year == null ? "none" : String(Math.floor(i.year / 10) * 10)],
          (k) => {
            if (k === "none") return { key: "d:none", label: t("Without a year"), sec: t("Without a year"), from: t("neither the medium nor its event names a year") };
            const d = Number(k);
            const c = Math.floor(d / 100) * 100;
            return { key: `d:${d}`, label: t("{d}s", { d }), sec: `${c}–${c + 99}`, years: [d, d + 9] };
          },
        ).sort((a, b) => (a.years?.[0] ?? Infinity) - (b.years?.[0] ?? Infinity));
        groups.forEach((g) => g.items.sort(byYear));
      }
      // Media without a file follow as lists, as before, unless a kind of file is chosen
      return o.kind === "all" ? [...groups, ...reasons(t("Without a file to show"))] : groups;
    }
  }
  groups.forEach((g) => g.items.sort(byYear));
  return groups;
}

/** Media that start a year inside their group: the tile carries the year as a mark. */
export function yearStarts(g: MGroup): Set<number> {
  const out = new Set<number>();
  let last: number | null | undefined;
  for (const i of g.items) {
    if (i.year != null && i.year !== last) out.add(i.id);
    last = i.year;
  }
  return out;
}
