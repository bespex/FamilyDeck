import { expect, test } from "vitest";
import { nameForms } from "./name";

test("given names give way before the surname", () => {
  expect(nameForms("Anna Maria Luise", "Beispiel")).toEqual(["Anna Maria Luise Beispiel", "Anna M. Beispiel", "A. M. Beispiel", "A. Beispiel", "Beispiel"]);
  expect(nameForms("Anna", "Beispiel")).toEqual(["Anna Beispiel", "A. Beispiel", "Beispiel"]);
  expect(nameForms("Hans-Peter Karl", "Muster")[2]).toBe("H.-P. K. Muster");
});

test("a name without surname or without given name stays as it is", () => {
  expect(nameForms("Anna Maria", "")).toEqual(["Anna Maria"]);
  expect(nameForms("", "Beispiel")).toEqual(["Beispiel"]);
  expect(nameForms("", "")).toEqual([""]);
});

test("parenthetical or quoted nicknames are dropped when shortening", () => {
  expect(nameForms("Anna Friederike (Anni)", "Muster")).toEqual([
    "Anna Friederike (Anni) Muster",
    "Anna Friederike Muster",
    "Anna F. Muster",
    "A. F. Muster",
    "A. Muster",
    "Muster",
  ]);
  expect(nameForms('Johann "Hannes" Karl', "Muster")).toContain("Johann K. Muster");
});
