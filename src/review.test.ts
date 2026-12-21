import { describe, expect, it } from "vitest";
import {
  findingStatusOf,
  fingerprintOf,
  fixOptionsFor,
  paginate,
  REVIEW_AREA_OF,
  REVIEW_KINDS,
  REVIEW_RULE_ID,
  REVIEW_RULE_VERSION,
  reviewOf,
  reviewProgress,
  SOFT_ONLY,
  tierOf,
  type ReviewItem,
} from "./review";
import { fromCore } from "./data";
import { demo } from "./demo/data";
import type { Dataset, Fix, ReviewState } from "./backend";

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

describe("review clearance progress (P4, T115)", () => {
  const mkItem = (over: Partial<ReviewItem> & { p: string; ruleId: string; findingKey: string; area: "places" | "dates" | "family" }): ReviewItem => ({
    kind: "Death before birth",
    key: "Death ({d}) before birth ({b}): digits swapped?",
    values: { d: 1779, b: 1784 },
    sev: "wrong",
    ...over,
  });

  const mkState = (item: ReviewItem, state: string, over: Partial<ReviewState> = {}): ReviewState => ({
    findingKey: item.findingKey,
    ruleId: item.ruleId,
    ruleVersion: REVIEW_RULE_VERSION,
    inputFingerprint: fingerprintOf(item),
    state,
    note: "",
    changed: 1,
    ...over,
  });

  it("maps clearance percentages to documented tiers honestly", () => {
    expect(tierOf(0, 0)).toBe("unrated");
    expect(tierOf(4, 10)).toBe("open");
    expect(tierOf(5, 10)).toBe("working");
    expect(tierOf(7, 10)).toBe("working");
    expect(tierOf(8, 10)).toBe("mostly");
    expect(tierOf(9, 10)).toBe("mostly");
    expect(tierOf(19, 20)).toBe("good");
    expect(tierOf(10, 10)).toBe("good");
  });

  it("excludes soft hints and gaps from the denominator and keeps deferred inside it", () => {
    const hard1 = mkItem({ p: "p1", ruleId: "death-before-birth", findingKey: "death-before-birth:p1", area: "dates", sev: "wrong" });
    const hard2 = mkItem({ p: "p2", ruleId: "death-before-birth", findingKey: "death-before-birth:p2", area: "dates", sev: "wrong" });
    const soft100 = mkItem({ p: "p3", kind: "Older than 100 years", ruleId: "older-than-100", findingKey: "older-than-100:p3", area: "dates", sev: "odd", softOnly: true });
    const softLink = mkItem({ p: "p4", kind: "Link without a source", ruleId: "link-without-source", findingKey: "link-without-source:p4", area: "family", sev: "odd", softOnly: true });

    const prog = reviewProgress({
      items: [hard1, hard2, soft100, softLink],
      placeCounts: { actionable: 2, hard: 1, soft: 5 },
      reviewStates: [mkState(hard1, "cleared"), mkState(hard2, "deferred")],
      fixes: [],
      gapCount: 3,
    });

    // Denominator: 2 dates + 2 places = 4 (soft hints and gaps excluded)
    expect(prog.total).toBe(4);
    expect(prog.cleared).toBe(1);
    expect(prog.deferred).toBe(1);
    expect(prog.open).toBe(2);
    // Deferred hard contradiction still counts as hardOpen, cleared one does not
    expect(prog.hardOpen).toBe(2); // hard2 (dates) + 1 hard place
    expect(prog.soft).toBe(7); // 1 date + 1 family + 5 place soft hints
    expect(prog.pct).toBe(25);
    expect(prog.tier).toBe("open");
    expect(prog.byArea.dates).toMatchObject({ total: 2, cleared: 1, deferred: 1, open: 0, hardOpen: 1, soft: 1, pct: 50, tier: "working" });
    expect(prog.byArea.family).toMatchObject({ total: 0, cleared: 0, soft: 1, pct: null, tier: "unrated" });
    expect(prog.byArea.gaps).toMatchObject({ rated: false, total: 0, soft: 3, tier: "unrated" });
  });

  it("counts resolved usr_fix corrections in corrected reading without double-counting", () => {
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
      reasonText: "",
      status: "active",
      ruleId: "death-before-birth",
      batchId: null,
      created: 1,
      changed: 1,
      evidence: [],
    };
    const placeFix: Fix = {
      ...fix,
      id: "fx2",
      entity: "pl1",
      targetKind: "place",
      targetKey: "",
      field: "same_as",
      ruleId: null,
    };
    const openItem = mkItem({ p: "p2", ruleId: "death-before-birth", findingKey: "death-before-birth:p2", area: "dates" });

    // In corrected reading, p1's finding is gone so fx1 counts as +1 cleared in dates; placeFix counts as +1 cleared in places
    const corr = reviewProgress({
      items: [openItem],
      placeCounts: { actionable: 1, hard: 0, soft: 0 },
      reviewStates: [],
      fixes: [fix, placeFix],
      correctedReading: true,
    });
    expect(corr.byArea.dates).toMatchObject({ total: 2, cleared: 1, open: 1, pct: 50 });
    expect(corr.byArea.places).toMatchObject({ total: 2, cleared: 1, open: 1, pct: 50 });
    expect(corr.total).toBe(4);
    expect(corr.cleared).toBe(2);

    // In curated reading, p1's finding is still in items; fx1 must NOT inflate dates.cleared
    const p1StillOpen = mkItem({ p: "p1", ruleId: "death-before-birth", findingKey: "death-before-birth:p1", area: "dates" });
    const cur = reviewProgress({
      items: [p1StillOpen, openItem],
      reviewStates: [],
      fixes: [fix],
      correctedReading: false,
    });
    expect(cur.byArea.dates).toMatchObject({ total: 2, cleared: 0, open: 2, pct: 0 });
  });

  it("flags resurfaced findings on input/rule changes and surfaces re-import conflicts", () => {
    const a = mkItem({ p: "p1", ruleId: "death-before-birth", findingKey: "death-before-birth:p1", area: "dates" });
    const b = mkItem({ p: "p2", ruleId: "death-before-birth", findingKey: "death-before-birth:p2", area: "dates" });
    const stateInputChanged = mkState(a, "cleared", { inputFingerprint: "old-fingerprint" });
    const stateRuleChanged = mkState(b, "cleared", { ruleVersion: REVIEW_RULE_VERSION - 1 });
    const conflictFix: Fix = {
      id: "fx-c",
      entity: "p3",
      targetKind: "event",
      targetKey: "birth:0",
      field: "date",
      originalValue: "1784",
      newValue: "1774",
      certainty: "proven",
      reasonKind: "typo",
      reasonText: "",
      status: "conflict",
      ruleId: "death-before-birth",
      batchId: null,
      created: 1,
      changed: 1,
      evidence: [],
    };

    expect(findingStatusOf(a, new Map([[a.findingKey, stateInputChanged]]))).toEqual({ status: "open", change: "input_changed" });
    expect(findingStatusOf(b, new Map([[b.findingKey, stateRuleChanged]]))).toEqual({ status: "open", change: "rule_changed" });

    const prog = reviewProgress({
      items: [a, b],
      reviewStates: [stateInputChanged, stateRuleChanged],
      fixes: [conflictFix],
      correctedReading: true,
    });
    expect(prog.cleared).toBe(0);
    expect(prog.open).toBe(3); // a + b + conflictFix
    expect(prog.inputChanged).toBe(1);
    expect(prog.ruleChanged).toBe(1);
    expect(prog.resurfaced).toBe(2);
    expect(prog.conflicts).toBe(1);
    expect(prog.comparable).toBe(false);
  });
});
