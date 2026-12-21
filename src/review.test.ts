import { describe, expect, it } from "vitest";
import { fingerprintOf, fixOptionsFor, paginate, REVIEW_AREA_OF, REVIEW_KINDS, REVIEW_RULE_ID, reviewOf, SOFT_ONLY } from "./review";
import { fromCore } from "./data";
import { demo } from "./demo/data";
import type { Dataset, Fix } from "./backend";

describe("review model (T113, T99)", () => {
  it("assigns every review kind a stable ruleId and real area", () => {
    for (const kind of REVIEW_KINDS) {
      expect(REVIEW_RULE_ID[kind]).toBeTruthy();
      expect(["places", "dates", "family"]).toContain(REVIEW_AREA_OF[kind]);
    }
  });

  it("produces unique deterministic findingKeys on demo data and marks soft hints", () => {
    const a = reviewOf(demo());
    const b = reviewOf(demo());
    expect(a.length).toBeGreaterThan(0);
    expect(a.map((x) => x.findingKey)).toEqual(b.map((x) => x.findingKey));
    const keys = new Set(a.map((x) => x.findingKey));
    expect(keys.size).toBe(a.length);
    for (const item of a) {
      expect(item.softOnly ?? false).toBe(SOFT_ONLY.has(item.kind));
    }
  });

  it("paginates large hit lists cleanly (T99)", () => {
    const items = Array.from({ length: 125 }, (_, i) => i);
    const p0 = paginate(items, 0, 50);
    expect(p0).toEqual({ slice: items.slice(0, 50), page: 0, pages: 3, from: 1, to: 50 });
    const p2 = paginate(items, 2, 50);
    expect(p2).toEqual({ slice: items.slice(100, 125), page: 2, pages: 3, from: 101, to: 125 });
    const clamped = paginate(items, 99, 50);
    expect(clamped.page).toBe(2);
    const empty = paginate([], 0, 50);
    expect(empty).toEqual({ slice: [], page: 0, pages: 1, from: 0, to: 0 });
  });

  it("applies active usr_fix only in the corrected reading and resolves anomalies (T71)", () => {
    const fix: Fix = {
      id: "fx1",
      entity: "p1",
      targetKind: "event",
      targetKey: "birth:0",
      field: "date",
      originalValue: "1784",
      newValue: "1774",
      certainty: "proven",
      reasonKind: "typo",
      reasonText: "Digits swapped",
      status: "active",
      ruleId: "death-before-birth",
      batchId: null,
      created: 1,
      changed: 1,
      evidence: [],
    };
    const raw: Dataset = {
      people: [
        {
          id: "p1",
          xref: "@I1@",
          sex: "M",
          given: "Johann",
          surname: "Beispiel",
          childOf: [],
          partnerIn: [],
          tags: [],
          events: [
            { kind: "birth", label: null, year: 1784, quality: "exact", day: null, text: null, place: null, value: null, citations: 0 },
            { kind: "death", label: null, year: 1779, quality: "exact", day: null, text: null, place: null, value: null, citations: 0 },
          ],
          media: 0,
          citations: 0,
        },
      ],
      families: [],
      places: [],
      fixes: [fix],
    };
    const curated = fromCore(raw, "region", "curated");
    expect(curated.anomalies.length).toBe(1);
    expect(curated.PI.p1.by).toBe(1784);

    const corrected = fromCore(raw, "region", "corrected");
    expect(corrected.anomalies.length).toBe(0);
    expect(corrected.PI.p1.by).toBe(1774);
    expect(corrected.PI.p1.fixed).toContain("BIRT.date");
    expect(corrected.PI.p1.ev[0].fixed).toBe(true);
  });

  it("offers explicit field choice for contradictions and deterministic fingerprints (T114)", () => {
    const d = demo();
    const all = reviewOf(d);
    const dbb = all.find((x) => x.ruleId === "death-before-birth");
    expect(dbb).toBeDefined();
    const opts = fixOptionsFor(dbb!, d);
    expect(opts.map((o) => o.targetKey)).toEqual(["birth:0", "death:0"]);
    expect(fingerprintOf(dbb!)).toBe(fingerprintOf(dbb!));

    const soft = all.find((x) => x.softOnly);
    if (soft) expect(fixOptionsFor(soft, d)).toEqual([]);
  });
});
