// The check of every sentence (T137): built-in wrong names, years, places and figures are found, and
// right sentences pass. Invented family.
import { beforeEach, expect, test } from "vitest";
import { data, setData } from "../data";
import { kinOf } from "../criteria/model";
import { nm } from "../select";
import { factsOf } from "../share/facts";
import { livesOf } from "../share/living";
import { flaws, spoken, type Claim } from "./claims";

beforeEach(() => setData(null));
const setup = () => {
  const d = data(), p = d.P.find((x) => nm(x) === "Peter Kretschmer" && x.by === 1926)!, k = kinOf(d);
  const list = factsOf(d, livesOf(d), [p, ...k.parents(p), ...k.families(p).flatMap((f) => [f.h, f.w]).filter((x) => x && x !== p.id).map((x) => d.PI[x!])].map((x) => x.id));
  const id = (who: string, kind: string) => list.facts.find((f) => f.who[0] === who && f.kind === kind)!.id;
  const why = (text: string, facts: string[], kind: Claim["kind"] = "fact") => flaws({ text, kind, facts }, list, d).map((f) => f.why);
  return { list, id, why };
};

test("right sentences pass", () => {
  const { id, why } = setup();
  expect(why("[p1:Peter Kretschmer] wurde am 21. Oktober 1926 in Liegnitz in Schlesien geboren.", [id("p1", "BIRT")])).toEqual([]);
  expect(why("[p1:Peters] [p2:Vater] war [p2:August Kretschmer].", ["p1", "p2"])).toEqual([]);
  expect(why("Dort starb er am 11.9.2025 im Alter von achtundneunzig Jahren.", [id("p1", "DEAT"), id("p1", "ageAtDeath")])).toEqual([]);
  expect(why("Er kam in den 1920er Jahren zur Welt, im 20. Jahrhundert.", [id("p1", "BIRT")])).toEqual([]);
  expect(why("Viele Menschen verloren nach 1945 ihre Heimat.", [], "background")).toEqual([]);
  expect(spoken("[p1:Peters] Vater")).toBe("Peters Vater");
});

test("every built-in error is found", () => {
  const { id, why } = setup(), born = [id("p1", "BIRT")];
  const wrong: [string, string[], string][] = [
    ["[p1:Peter] wurde 1927 geboren.", born, "figure"],
    ["[p1:Peter] wurde am 22. Oktober 1926 geboren.", born, "figure"],
    ["[p1:Peter] wurde am 21. November 1926 geboren.", born, "figure"],
    ["[p1:Peter] wurde siebenundneunzig Jahre alt.", [id("p1", "ageAtDeath")], "figure"],
    ["[p1:Peter] wurde 1926 in Breslau geboren.", born, "place"],
    ["[p1:Paul] wurde 1926 geboren.", born, "name"],
    ["Paul wurde 1926 geboren.", born, "name"],
    ["Kunibert wurde 1926 geboren.", born, "name"],
    ["Sein Vater Kunibert lebte noch.", ["p1", "p2"], "name"],
    ["[p99:Peter] wurde 1926 geboren.", born, "name"],
    ["[p1:Peter] starb 1926.", born, "event"],
    ["[p1:Peter] heiratete in Liegnitz.", born, "event"],
    ["[p1:Peter] lebte gern.", [], "no evidence"],
    ["[p1:Peter] wurde 1926 geboren.", [...born, "e999"], "unknown evidence"],
    ["Auch [p1:Peter] floh in den Westen.", [], "family in the background"],
  ];
  for (const [text, facts, what] of wrong) expect(why(text, facts, what === "family in the background" ? "background" : "fact"), text).toContain(what);
});
