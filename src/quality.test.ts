import { expect, test } from "vitest";
import type { ProjectInfo } from "./backend";
import type { Place } from "./data";
import { assess } from "./quality";

// An invented file's report: only what the assessment reads
const info = (over: Partial<ProjectInfo> = {}): ProjectInfo =>
  ({
    lines: 10000,
    problemCount: 0,
    undecodable: 0,
    lost: 0,
    meaning: { unknown: 0 },
    dates: { total: 100, standard: 90, tolerant: 9, textWithYear: 1, text: 0 },
    media: { files: 0, noFile: 0, online: 0, inside: 0, outside: 0, missing: 0, ambiguous: 0 },
    import: { counts: { dangling: 0 } },
    ...over,
  }) as unknown as ProjectInfo;

const place = (id: string, lat: number | null, unsure = false, why?: string): Place => ({ id, name: id, region: "", lat, lon: lat, unsure, why }) as unknown as Place;
const places = (sure: number, open: number, none: number, far = 0): Place[] => [
  ...Array.from({ length: sure }, (_, i) => place(`s${i}`, 50)),
  ...Array.from({ length: open }, (_, i) => place(`o${i}`, 50, true)),
  ...Array.from({ length: none }, (_, i) => place(`n${i}`, null)),
  ...Array.from({ length: far }, (_, i) => place(`f${i}`, null, false, "far")),
];

test("a clean file with places found is good throughout", () => {
  const a = assess(info(), { places: places(80, 10, 10) });
  expect(a.grade).toBe("good");
  expect(a.aspects.map((x) => [x.key, x.grade])).toEqual([["characters", "good"], ["structure", "good"], ["dates", "good"], ["places", "good"]]);
});

test("letters lost in the file are poor where place names still lack them, fair where all were mended", () => {
  const texts = [{ text: "M�nchen" }, { text: "Wien" }];
  const poor = assess(info({ lost: 900 }), { places: places(80, 10, 10), placeTexts: texts, placeMended: 3 }).aspects[0];
  expect([poor.grade, poor.vars.n, poor.more.map((m) => m.vars.n)]).toEqual(["poor", 900, [3, 1]]);
  const fair = assess(info({ lost: 900 }), { places: places(80, 10, 10), placeTexts: [{ text: "München" }], placeMended: 4 }).aspects[0];
  expect(fair.grade).toBe("fair");
});

test("places far from the family count as without location and are named", () => {
  const a = assess(info(), { places: places(30, 10, 40, 20) }).aspects.find((x) => x.key === "places")!;
  expect([a.grade, a.vars.share, a.more.map((m) => m.vars.n)]).toEqual(["poor", 30, [10, 60, 20]]);
});

test("media count only where the file names files, and one poor part pulls the whole down", () => {
  const media = { files: 100, noFile: 0, online: 0, inside: 40, outside: 0, missing: 60, ambiguous: 0 } as ProjectInfo["media"];
  const a = assess(info({ media, lost: 500 }), { places: places(50, 10, 40), placeTexts: [{ text: "M�nchen" }] });
  expect(a.aspects.map((x) => x.key)).toContain("media");
  expect(a.grade).toBe("fair");
});
