import { describe, expect, it } from "vitest";
import { DEFAULT_PLACE_RULE, formatPlace, parsePlaceRule, placeAnachronisms } from "./placeRule";
import type { Place } from "./data";

const samplePlace = (over: Partial<Place> = {}): Place => ({
  id: "pl1",
  name: "Musterdorf",
  region: "Landkreis Muster",
  lat: 52.5,
  lon: 9.5,
  levels: {
    region: "Landkreis Muster",
    land: "Niedersachsen",
    state: "Deutschland",
    province: "Niedersachsen",
    country: "Deutschland",
  },
  levelYears: {
    region: [1885, null],
    land: [1946, null],
    state: [1949, null],
  },
  ...over,
});

describe("place rule & historical belonging (P5b, T73)", () => {
  it("parses stored rules safely and falls back to D31 defaults", () => {
    expect(parsePlaceRule(null)).toEqual(DEFAULT_PLACE_RULE);
    expect(parsePlaceRule({ belonging: "modern", prefix: "short", emptySlots: true })).toEqual({
      belonging: "modern",
      levels: ["place", "region", "land", "state"],
      emptySlots: true,
      prefix: "short",
      language: "de",
    });
  });

  it("formats standard form with prefix and empty slot options", () => {
    const pl = samplePlace();
    expect(formatPlace(pl, { ...DEFAULT_PLACE_RULE, prefix: "keep" }).text).toBe("Musterdorf, Landkreis Muster, Niedersachsen, Deutschland");
    expect(formatPlace(pl, { ...DEFAULT_PLACE_RULE, prefix: "short" }).text).toBe("Musterdorf, Lkr. Muster, Niedersachsen, Deutschland");
    expect(formatPlace(pl, { ...DEFAULT_PLACE_RULE, prefix: "drop" }).text).toBe("Musterdorf, Muster, Niedersachsen, Deutschland");

    const bare = samplePlace({ levels: { state: "Deutschland" } });
    expect(formatPlace(bare, { ...DEFAULT_PLACE_RULE, emptySlots: false }).text).toBe("Musterdorf, Deutschland");
    expect(formatPlace(bare, { ...DEFAULT_PLACE_RULE, emptySlots: true }).text).toBe("Musterdorf, , , Deutschland");
  });

  it("detects anachronisms (e.g. Niedersachsen in 1850) and flags modernFallback honestly", () => {
    const pl = samplePlace();
    const res = formatPlace(pl, DEFAULT_PLACE_RULE, [1850, 1872, 1960]);
    expect(res.modernFallback).toBe(true);
    expect(res.anachronisms.map((a) => [a.level, a.unit, a.count])).toEqual([
      ["state", "Deutschland", 2],
      ["land", "Niedersachsen", 2],
      ["region", "Landkreis Muster", 2],
    ]);

    // Events after 1949 match all three units → no anachronism, no modernFallback
    const recent = formatPlace(pl, DEFAULT_PLACE_RULE, [1960, 1985]);
    expect(recent.anachronisms).toEqual([]);
    expect(recent.modernFallback).toBe(false);
  });

  it("flags modernFallback when historical years are missing in the directory", () => {
    const undated = samplePlace({ levelYears: {} });
    expect(placeAnachronisms(undated, [1850])).toEqual([]);
    const res = formatPlace(undated, DEFAULT_PLACE_RULE, [1850]);
    expect(res.modernFallback).toBe(true);
  });
});
