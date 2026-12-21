import { describe, expect, it } from "vitest";
import { buildWorklist, protocolToJson, protocolToMarkdown, worklistToCsv, worklistToHtml, worklistToMarkdown } from "./worklist";
import type { Fix } from "./backend";
import type { Data } from "./data";

const sampleFix = (over: Partial<Fix>): Fix => ({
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
  ruleId: null,
  batchId: null,
  created: 1,
  changed: 1,
  evidence: [],
  ...over,
});

const miniData: Pick<Data, "PI" | "FI" | "PLACES"> = {
  PI: {
    p1: { id: "p1", xref: "@I1@", sex: "M", sur: "Beispiel", given: "Johann", famc: null, fams: [], tags: [], by: 1784, bp: null, bq: "exact", occ: "", ev: [], places: new Set(), regions: new Set(), emig: false, status: "open" },
  },
  FI: {},
  PLACES: {
    pl1: { id: "pl1", name: "Musterdorf", region: "Muster", lat: null, lon: null },
  },
};

describe("local worklist export (P6, T105)", () => {
  it("builds grouped worklist rows, skips reverted fixes and tracks adopted status", () => {
    const fixes: Fix[] = [
      sampleFix({ id: "fx1", entity: "p1" }),
      sampleFix({ id: "fx2", entity: "pl1", targetKind: "place", targetKey: "", field: "corrected", originalValue: "Musterdorf", newValue: "Musterdorf, Deutschland" }),
      sampleFix({ id: "fx3", entity: "p1", status: "reverted" }),
    ];
    const rows = buildWorklist(fixes, miniData, new Set(["fx1"]), "place");
    expect(rows.map((r) => [r.id, r.group, r.adopted])).toEqual([
      ["fx2", "place", false],
      ["fx1", "person", true],
    ]);

    const csv = worklistToCsv(rows);
    expect(csv).toContain("Musterdorf");
    expect(csv).toContain('"Musterdorf, Deutschland"');
    expect(csv).toContain("done,person,Johann Beispiel,@I1@");

    const md = worklistToMarkdown(rows, "Test");
    expect(md).toContain("- [ ] **Musterdorf**");
    expect(md).toContain("- [x] **Johann Beispiel**");

    const html = worklistToHtml(rows, "Test");
    expect(html).toContain("Musterdorf, Deutschland");
    expect(html).toContain("☑");

    const protMd = protocolToMarkdown({ projectName: "Test", fixes, states: [], rules: [], d: miniData, includeReverted: true });
    expect(protMd).toContain("Aktive Berichtigungen:** 2");
    expect(protMd).toContain("Zurückgenommene Berichtigungen");

    const protJson = JSON.parse(protocolToJson({ projectName: "Test", fixes, states: [], rules: [], d: miniData }));
    expect(protJson.fixes.length).toBe(2);
  });
});
