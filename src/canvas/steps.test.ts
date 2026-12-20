import { expect, test } from "vitest";
import { numSteps, stepOf } from "./steps";

test("fixed steps cover every sensible value, whatever the data hold", () => {
  // The data start at 24: the legend still starts under 18
  const s = numSteps(24, 51, [18, 22, 26, 30, 40]);
  expect(s.map((x) => [x.from, x.to])).toEqual([[17, 17], [18, 21], [22, 25], [26, 29], [30, 39], [40, 51]]);
  expect(stepOf(s, 24)).toBe(2);
  expect(stepOf(s, 12)).toBe(0);
  expect(stepOf(s, 70)).toBe(5);
  // A count starting at one bound: "0", not "under 1"
  expect(numSteps(0, 12, [1, 3, 6, 10])[0].label).toBe("0");
});

test("without fixed steps: round widths from a round start", () => {
  const s = numSteps(1663, 1987);
  expect(s[0].from % 50).toBe(0);
  expect(s.every((x) => (x.to - x.from + 1) % 10 === 0)).toBe(true);
  expect(stepOf(s, 1987)).toBe(s.length - 1);
  // Not fractional values falling between two integer steps
  expect(stepOf(numSteps(0, 2000, [10, 50, 200, 1000]), 9.5)).toBe(0);
});
