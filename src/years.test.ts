import { expect, test } from "vitest";
import { decadeText, t, yearSpan, yearText } from "./i18n";
import { yearEvery } from "./components/Charts";
import { axisStep } from "./overview/figures/When";

test("years: before our era as the language writes it, never with a minus", () => {
  expect(yearText(1850)).toBe("1850");
  expect(yearText(-44)).toBe(t("{y} BC", { y: 44 }));
  expect(yearSpan(-100, 50)).toBe(`${t("{y} BC", { y: 100 })}–50`);
  expect(decadeText(1850)).toBe(t("{d}s", { d: 1850 }));
  expect(decadeText(-600, 100)).toBe(`${t("{y} BC", { y: 600 })}–${t("{y} BC", { y: 501 })}`);
});

test("years: a long span gets fewer labels, each with room", () => {
  // 350 years in the large picture: every 50 as before; 2550 years (550 BC to today): every 500
  expect(axisStep(350, true, false)).toBe(50);
  expect(axisStep(2550, true, true)).toBe(500);
  expect(axisStep(2550, false, true)).toBe(1000);
  // Pixels per year: a decade of 30 px gives room every 20 years, of 2 px only every 250
  expect(yearEvery(3, false)).toBe(20);
  expect(yearEvery(0.2, false)).toBe(250);
  expect(yearEvery(0.2, true)).toBe(500);
  expect(yearEvery(3, false, 50)).toBe(50);
});
