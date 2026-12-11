// Handed down: the pictures and documents of the selection, by where they hang in the file.

import type { MediaItem } from "../../backend";
import type { Build, Sentence } from "../model";

export interface MediaPic {
  files: number;
  people: number;
  events: number;
  sources: number;
  nofile: number;
  /** The media shown as previews: pictures first, a person's main picture before the others. */
  thumbs: number[];
}

const hasFile = (i: MediaItem) => i.status === "inside" || i.status === "outside";

export const media: Build<MediaPic> = (d, s, c) => {
  const all = c.media?.items ?? [];
  // Narrowed: only media that hang at a selected person, as the media view shows them
  const who = s.people.length === d.P.length ? null : new Set(s.people.flatMap((p) => [p.xref, p.id]));
  const items = who ? all.filter((i) => i.anchors.some((a) => a.people.some((p) => who.has(p))) || i.owners.some((o) => who.has(o))) : all;
  const files = items.filter(hasFile);
  const at = (test: (a: MediaItem["anchors"][number]) => boolean) => files.filter((i) => i.anchors.some(test)).length;
  const shown = (i: MediaItem) => i.kind === "image" || i.kind === "pdf";
  const pic: MediaPic = {
    files: files.length,
    people: at((a) => !!a.record && !a.event && !a.citation),
    events: at((a) => !!a.event),
    sources: at((a) => !!a.source),
    nofile: items.length - files.length,
    thumbs: [...files.filter((i) => shown(i) && i.primary), ...files.filter((i) => shown(i) && !i.primary)].slice(0, 24).map((i) => i.id),
  };
  const basis: Sentence[] = [{ key: "Counted once each; a medium can hang at a person, an event and a source at the same time." }];
  if (who) basis.push({ key: "Only media that hang at a selected person." });
  if (!items.length) return { id: "media", head: { key: all.length ? "No media in this selection" : "The file names no media" }, say: [], basis: who ? basis.slice(1) : [], pic };

  const say: Sentence[] = [];
  if (files.length) say.push({ key: "At people: {p}, at events: {e}.", values: { p: { v: pic.people, to: { media: "people" } }, e: { v: pic.events, to: { media: "events" } } } });
  if (pic.nofile) say.push({ key: "Without a file: {x}.", values: { x: { v: pic.nofile, to: { media: "nofile" } } } });
  const n = { v: files.length, to: { media: "all" as const } };
  return { id: "media", head: files.length === 1 ? { key: "One picture or document" } : { key: "{n} pictures and documents", values: { n } }, say, basis, pic };
};
