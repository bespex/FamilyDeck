// Project place rule, standard form preview and temporal belonging checks (T73, D31,
// docs/konsolidierung.md sections 4.3 & 7). Pure so tests can verify formatting and anachronisms.

import type { Place } from "./data";

export type PlaceBelonging = "historical" | "modern" | "both";
export type PlaceLevelKey = "place" | "region" | "land" | "state";
export type PlacePrefixMode = "keep" | "short" | "drop";
export type PlaceLanguage = "de" | "local" | "period";

export interface PlaceRule {
  /** D31 default: historical belonging where known; missing historical years are labelled "today". */
  belonging: PlaceBelonging;
  /** Ordered levels included in the standard form. */
  levels: PlaceLevelKey[];
  /** Keep empty slots as empty commas (e.g. "Ort, , Niedersachsen, Deutschland") or omit them. */
  emptySlots: boolean;
  /** How administrative prefixes like "Landkreis" / "Kreis" are formatted. */
  prefix: PlacePrefixMode;
  /** Preferred name language (effective where directories carry variants). */
  language: PlaceLanguage;
}

export const DEFAULT_PLACE_RULE: PlaceRule = {
  belonging: "historical",
  levels: ["place", "region", "land", "state"],
  emptySlots: false,
  prefix: "keep",
  language: "de",
};

/** Safely parses a stored `usr_setting` JSON object into a valid `PlaceRule`. */
export function parsePlaceRule(raw: unknown): PlaceRule {
  if (!raw || typeof raw !== "object") return DEFAULT_PLACE_RULE;
  const r = raw as Partial<PlaceRule>;
  const belonging: PlaceBelonging = r.belonging === "modern" || r.belonging === "both" ? r.belonging : "historical";
  const validLevels: PlaceLevelKey[] = ["place", "region", "land", "state"];
  const levels = Array.isArray(r.levels)
    ? r.levels.filter((x): x is PlaceLevelKey => validLevels.includes(x as PlaceLevelKey))
    : DEFAULT_PLACE_RULE.levels;
  const prefix: PlacePrefixMode = r.prefix === "short" || r.prefix === "drop" ? r.prefix : "keep";
  const language: PlaceLanguage = r.language === "local" || r.language === "period" ? r.language : "de";
  return {
    belonging,
    levels: levels.length ? levels : DEFAULT_PLACE_RULE.levels,
    emptySlots: Boolean(r.emptySlots),
    prefix,
    language,
  };
}

/** An administrative unit written at a place that did not exist at the time of one or more events. */
export interface PlaceAnachronism {
  level: "region" | "land" | "state";
  unit: string;
  from: number | null;
  to: number | null;
  /** Count of dated events at this place falling outside `[from, to]`. */
  count: number;
  minEventYear: number;
  maxEventYear: number;
}

export interface PlaceFormatResult {
  text: string;
  /** True when the rule asks for historical belonging (`historical`), yet the written units are
   *  modern or lack historical year coverage for the place's events (must be labelled "today"). */
  modernFallback: boolean;
  anachronisms: PlaceAnachronism[];
}

function applyPrefix(value: string, mode: PlacePrefixMode): string {
  if (mode === "keep") return value;
  if (mode === "short") {
    return value
      .replace(/^Landkreis\s+/i, "Lkr. ")
      .replace(/^Kreis\s+/i, "Kr. ")
      .replace(/^Stadtkreis\s+/i, "Stkr. ");
  }
  return value.replace(/^(Landkreis|Kreis|Stadtkreis|Lkr\.|Kr\.)\s+/i, "");
}

/** Checks a place's written units (`place.levelYears`) against dated event years at that place. */
export function placeAnachronisms(place: Place, eventYears: number[]): PlaceAnachronism[] {
  if (!eventYears.length || !place.levelYears) return [];
  const out: PlaceAnachronism[] = [];
  for (const level of ["state", "land", "region"] as const) {
    const unit = place.levels?.[level];
    const span = place.levelYears[level];
    if (!unit || !span) continue;
    const [from, to] = span;
    if (from == null && to == null) continue;
    const bad = eventYears.filter((y) => (from != null && y < from) || (to != null && y > to));
    if (bad.length > 0) {
      out.push({
        level,
        unit,
        from,
        to,
        count: bad.length,
        minEventYear: Math.min(...bad),
        maxEventYear: Math.max(...bad),
      });
    }
  }
  return out;
}

/** Formats a place according to the project's `PlaceRule` and checks historical honesty (T73). */
export function formatPlace(place: Place, rule: PlaceRule, eventYears: number[] = []): PlaceFormatResult {
  const anachronisms = placeAnachronisms(place, eventYears);
  const parts: string[] = [];

  for (const lv of rule.levels) {
    let val = "";
    if (lv === "place") {
      val = place.name;
    } else if (lv === "region") {
      val = place.levels?.region ? applyPrefix(place.levels.region, rule.prefix) : "";
    } else if (lv === "land") {
      const written = place.levels?.land ?? place.levels?.province ?? "";
      const modern = place.levels?.province ?? "";
      if (rule.belonging === "modern") val = modern || written;
      else if (rule.belonging === "both" && written && modern && written !== modern) val = `${written} (${modern})`;
      else val = written;
    } else if (lv === "state") {
      const written = place.levels?.state ?? place.levels?.country ?? "";
      const modern = place.levels?.country ?? "";
      if (rule.belonging === "modern") val = modern || written;
      else if (rule.belonging === "both" && written && modern && written !== modern) val = `${written} (${modern})`;
      else val = written;
    }
    if (val) parts.push(val);
    else if (rule.emptySlots) parts.push("");
  }

  // Honest "today" indicator (T70 / T73): when the rule asks for historical belonging, flag if
  // either an anachronism exists (modern unit on older events) or no unit has year bounds covering
  // the events.
  let modernFallback = false;
  if (rule.belonging === "historical" && eventYears.length > 0) {
    const hasAdmin = Boolean(place.levels?.region || place.levels?.land || place.levels?.state);
    if (anachronisms.length > 0) {
      modernFallback = true;
    } else if (hasAdmin) {
      const anyDated = (["region", "land", "state"] as const).some((k) => {
        const sp = place.levelYears?.[k];
        return sp && (sp[0] != null || sp[1] != null);
      });
      if (!anyDated) modernFallback = true;
    }
  }

  return {
    text: parts.join(", ") || place.name,
    modernFallback,
    anachronisms,
  };
}
