// Who is certainly dead (T121): the record, the years, the relatives, and every way to be wrong.
import { expect, test } from "vitest";
import type { DatasetEvent, ReviewState } from "../backend";
import type { Data } from "../data";
import { demo, THIS_YEAR } from "../demo/data";
import { Builder, grown, researched, tiny } from "../testdata/families";
import { deceasedFingerprint, deceasedKey, lives } from "./living";

type Q = DatasetEvent["quality"];
const ev = (kind: string, year: number | null, quality: Q = year == null ? "none" : "exact"): DatasetEvent => ({ kind, label: null, year, quality, day: null, text: null, place: null, value: null, citations: 0 });
const of = (d: Data, given: string) => {
  const p = d.P.find((x) => x.given === given)!;
  const l = lives(d).get(p.id)!;
  return `${l.state}:${l.reason}`;
};
const one = (...events: DatasetEvent[]) => {
  const b = new Builder();
  b.person("M", "Er", "Muster", events);
  return of(b.data(), "Er");
};
const LINE = THIS_YEAR - 110;

test("one's own record", () => {
  expect(one()).toBe("unclear:undated");
  expect(one(ev("death", null))).toBe("dead:death");
  expect(one(ev("burial", 2001))).toBe("dead:death");
  expect(one(ev("birth", LINE))).toBe("dead:age");
  expect(one(ev("birth", LINE + 1))).toBe("living:recent");
  // "About" may be off, "after" leaves it open, "before" is enough
  expect(one(ev("birth", LINE - 2, "abt"))).toBe("unclear:undated");
  expect(one(ev("birth", LINE - 5, "abt"))).toBe("dead:age");
  expect(one(ev("birth", 1850, "aft"))).toBe("unclear:undated");
  expect(one(ev("birth", LINE, "bef"))).toBe("dead:age");
  // Married or named in a list long ago: born before that
  expect(one(ev("residence", 1900))).toBe("dead:age");
  expect(one(ev("residence", 1950))).toBe("unclear:undated");
  // A year to come says nothing
  expect(one(ev("birth", THIS_YEAR + 5))).toBe("unclear:undated");
  // Born long ago, but listed long after any possible life: one of the dates is wrong
  expect(one(ev("birth", 1800), ev("residence", 2010))).toBe("unclear:conflict");
});

/** Father and mother (undated unless given), children, and a grandchild of the first child. */
function house(o: { father?: DatasetEvent[]; mother?: DatasetEvent[]; kids: DatasetEvent[][]; grandkid?: DatasetEvent[] }) {
  const b = new Builder();
  const f = b.family(b.person("M", "Vater", "Muster", o.father ?? []), b.person("F", "Mutter", "Muster", o.mother ?? []), null, null);
  const kids = o.kids.map((e, i) => b.person("M", `Kind${i + 1}`, "Muster", e));
  kids.forEach((k) => b.child(f, k));
  if (o.grandkid) b.child(b.family(kids[0], b.person("F", "Schwieger", "Fremd", []), null, null), b.person("F", "Enkel", "Muster", o.grandkid));
  return b.data();
}

test("relatives narrow it down, upwards, downwards and across", () => {
  // The grandchild of 1935: the undated son was born by 1922 (open), his parents by 1909 (dead)
  const up = house({ kids: [[]], grandkid: [ev("birth", 1935)] });
  expect(of(up, "Kind1")).toBe("unclear:undated");
  expect(of(up, "Vater")).toBe("dead:relatives");
  // A mother born 1850 has no child after 1905; one who died in 1900 none after that year
  expect(of(house({ mother: [ev("birth", 1850)], kids: [[]] }), "Kind1")).toBe("dead:relatives");
  expect(of(house({ mother: [ev("death", 1900)], kids: [[]] }), "Kind1")).toBe("dead:relatives");
  expect(of(house({ father: [ev("death", LINE)], kids: [[]] }), "Kind1")).toBe("unclear:undated");
  // Parents born recently: so was the child
  expect(of(house({ father: [ev("birth", 1950)], kids: [[]] }), "Kind1")).toBe("living:recent");
  // A brother of 1800 makes the mother born by 1787, so nobody of the house was born after 1842
  expect(of(house({ kids: [[ev("birth", 1800)], []] }), "Kind2")).toBe("dead:relatives");
  expect(of(house({ kids: [[ev("birth", 1940)], []] }), "Kind2")).toBe("unclear:undated");
  // A brother of 1960: the mother was born after 1905, so no child of hers before 1918
  expect(of(house({ kids: [[ev("birth", 1960)], []] }), "Kind2")).toBe("living:recent");
});

test("a wrong century kills nobody", () => {
  // The father's 1685 stands for 1985: neither he nor the undated child is taken for dead by it
  const typo = house({ father: [ev("birth", 1685)], kids: [[ev("birth", 2010)], []] });
  expect(of(typo, "Vater")).toBe("unclear:conflict");
  expect(of(typo, "Kind2")).toMatch(/^unclear/);
  expect(of(typo, "Kind1")).toBe("living:recent");
  // An impossible age of long ago changes nothing about both being dead
  const old = house({ father: [ev("birth", 1790)], kids: [[ev("birth", 1796)]] });
  expect(of(old, "Vater")).toBe("dead:age");
  expect(of(old, "Kind1")).toBe("dead:age");
  // Also two generations away, with an undated link between
  const far = house({ father: [ev("birth", 1685)], kids: [[], []], grandkid: [ev("birth", 2010)] });
  for (const who of ["Vater", "Kind1", "Kind2"]) expect(of(far, who)).toMatch(/^unclear/);
});

test("a circle of descent ends and proves nothing", () => {
  const b = new Builder();
  const a = b.person("M", "A", "Kreis", [ev("residence", 2000)]), c = b.person("M", "C", "Kreis", []);
  b.child(b.family(a, b.person("F", "X", "", []), null, null), c);
  b.child(b.family(c, b.person("F", "Y", "", []), null, null), a);
  const child = b.person("M", "Unter", "Kreis", []);
  b.child(b.families[0], child);
  const d = b.data();
  for (const who of ["A", "C", "Unter"]) expect(of(d, who)).toMatch(/^unclear/);
});

test("the user's word counts until the data change", () => {
  const b = new Builder();
  b.person("F", "Sie", "Muster", [ev("residence", 1950)]);
  const d = b.data();
  const p = d.P[0];
  const word = (inputFingerprint: string): ReviewState => ({ findingKey: deceasedKey(p.id), ruleId: "deceased", ruleVersion: 1, inputFingerprint, state: "cleared", note: "", changed: 0 });
  expect(lives({ ...d, reviewStates: [word(deceasedFingerprint(p))] }).get(p.id)).toEqual({ state: "dead", reason: "confirmed" });
  expect(lives({ ...d, reviewStates: [word("something else")] }).get(p.id)!.state).toBe("unclear");
});

test("never laxer than the views: whom they take for living is never dead here", () => {
  for (const d of [tiny(), grown(), researched(), demo()]) {
    const l = lives(d);
    expect(l.size).toBe(d.P.length);
    for (const p of d.P) if (p.living) expect(l.get(p.id)!.state, p.id).not.toBe("dead");
  }
  // Eleven of a family of the 19th century are dead, the one without any date is not known to be
  expect([...lives(tiny()).values()].filter((x) => x.state !== "dead").length).toBe(1);
});
