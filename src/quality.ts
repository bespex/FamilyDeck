// How good the data of a file are for FamilyDeck, after an import: the characters, the structure, the
// dates, the places and the media, each with a grade and a sentence, and a grade for the whole. Pure:
// it reads the project's report and the places of the data set; the summary after an import and the
// card "Quality" show it.

import type { ProjectInfo } from "./backend";
import type { Place } from "./data";
import type { View } from "./store";

export type Grade = "good" | "fair" | "poor";

export interface Aspect {
  key: "characters" | "structure" | "dates" | "places" | "media";
  grade: Grade;
  /** The sentence as an English key for `t()` and its values. */
  say: string;
  vars: Record<string, number>;
  /** Further sentences, each only where it applies. */
  more: { say: string; vars: Record<string, number> }[];
  /** Where to look closer. */
  go?: View;
}

export interface Assessment {
  grade: Grade;
  aspects: Aspect[];
}

/** What the assessment reads of the data set. */
export interface PlaceData {
  places: Place[];
  placeTexts?: { text: string }[];
  placeMended?: number;
}

const SCORE: Record<Grade, number> = { good: 2, fair: 1, poor: 0 };
const pct = (n: number, of: number) => (of ? Math.round((100 * n) / of) : 100);
/** A share at or above `good` is good, at or above `fair` fair, else poor. */
const by = (share: number, good: number, fair: number): Grade => (share >= good ? "good" : share >= fair ? "fair" : "poor");

export function assess(p: ProjectInfo, d: PlaceData): Assessment {
  const aspects: Aspect[] = [];

  // Characters: lost before the file came here (written as "�"), or not readable in its encoding.
  // Lost letters in place names that were found again count as mended
  const texts = d.placeTexts ?? [];
  const left = texts.filter((x) => x.text.includes("�")).length;
  const mended = d.placeMended ?? 0;
  const lost = p.lost ?? 0;
  {
    const more: Aspect["more"] = [];
    if (mended) more.push({ say: "{n} place names were mended from the place directories.", vars: { n: mended } });
    if (left) more.push({ say: "{n} place names still lack letters.", vars: { n: left } });
    if (p.undecodable) more.push({ say: "{n} bytes could not be read in the file's character set.", vars: { n: p.undecodable } });
    const grade: Grade = !lost && !p.undecodable ? "good" : lost + p.undecodable < 20 || (left === 0 && !p.undecodable) ? "fair" : "poor";
    aspects.push({
      key: "characters",
      grade,
      say: lost ? "{n} characters were lost in the file before it came here: umlauts and accents stand as �." : p.undecodable ? "A few characters could not be read." : "All characters read.",
      vars: { n: lost },
      more,
      // Where the copy with the letters found again is written
      go: lost ? "consolidate" : undefined,
    });
  }

  // Structure: lines that broke the rules, pointers to records the file lacks, unknown tags
  {
    const problems = p.problemCount;
    const dangling = p.import?.counts.dangling ?? 0;
    const share = pct(p.lines - problems - dangling, p.lines);
    const more: Aspect["more"] = [];
    if (dangling) more.push({ say: "{n} pointers lead to records the file does not contain.", vars: { n: dangling } });
    if (p.meaning.unknown) more.push({ say: "{n} lines with unknown tags are kept as written.", vars: { n: p.meaning.unknown } });
    aspects.push({
      key: "structure",
      grade: problems + dangling === 0 ? "good" : by(share, 99, 95),
      say: problems ? "{n} lines did not follow the rules of GEDCOM; read to the end all the same." : "Built by the rules of GEDCOM.",
      vars: { n: problems },
      more,
    });
  }

  // Dates: understood, whether in the standard's form or another
  {
    const { total, standard, tolerant, text, textWithYear } = p.dates;
    const read = standard + tolerant;
    const more: Aspect["more"] = [];
    if (textWithYear) more.push({ say: "{n} dates only as text, a year read out of it.", vars: { n: textWithYear } });
    if (text) more.push({ say: "{n} dates only as text, undated.", vars: { n: text } });
    aspects.push({
      key: "dates",
      grade: total ? by(pct(read, total), 97, 85) : "fair",
      say: total ? "{share} % of {n} dates understood." : "The file has no dates.",
      vars: { share: pct(read, total), n: total },
      more,
    });
  }

  // Places: found on the map for sure, waiting for a choice, without a location
  {
    const places = d.places.filter((x) => !x.vague);
    const sure = places.filter((x) => x.lat != null && !x.unsure).length;
    const open = places.filter((x) => x.lat != null && x.unsure).length;
    const none = places.length - sure - open;
    const far = places.filter((x) => x.why === "far").length;
    const more: Aspect["more"] = [];
    if (open) more.push({ say: "{n} fit several places: the nearest to the family is taken until you choose.", vars: { n: open } });
    if (none) more.push({ say: "{n} without a location: the place directories do not know them.", vars: { n: none } });
    if (far) more.push({ say: "{n} names fit only places far from the family and keep no location.", vars: { n: far } });
    aspects.push({
      key: "places",
      grade: places.length ? by(pct(sure, places.length), 70, 40) : "fair",
      say: places.length ? "{share} % of {n} places found on the map for sure." : "The file names no places.",
      vars: { share: pct(sure, places.length), n: places.length },
      more,
      go: "review",
    });
  }

  // Media: only where the file names any
  const m = p.media;
  const named = m.files - m.noFile - m.online;
  if (named > 0) {
    const found = m.inside + m.outside;
    aspects.push({
      key: "media",
      grade: by(pct(found, named), 95, 70),
      say: "{found} of {n} media files found.",
      vars: { found, n: named },
      more: m.outside ? [{ say: "{n} lie outside the project folder.", vars: { n: m.outside } }] : [],
      go: "media",
    });
  }

  // The whole: the mean of the grades, rounded down, so that one poor part is not hidden by four good
  const mean = aspects.reduce((s, a) => s + SCORE[a.grade], 0) / aspects.length;
  const grade: Grade = mean >= 1.75 ? "good" : mean >= 1 ? "fair" : "poor";
  return { grade, aspects };
}

/** The verdict for the whole, as an English key for `t()`. */
export const VERDICT: Record<Grade, string> = {
  good: "Well readable: the views can rely on it.",
  fair: "Usable, with gaps worth knowing.",
  poor: "Read with care: much is missing or damaged.",
};

/** Titles of the aspects, as English keys for `t()`. */
export const ASPECT: Record<Aspect["key"], string> = {
  characters: "Characters",
  structure: "Structure",
  dates: "Dates",
  places: "Places",
  media: "Media",
};
