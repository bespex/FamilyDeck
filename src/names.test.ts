import { describe, expect, it } from "vitest";
import { isAllCapsName, phoneticKey, surnameGroups, toTitleCaseName } from "./names";
import type { Person } from "./data";

const person = (id: string, sur: string, by: number | null = 1850): Person => ({
  id,
  xref: `@${id}@`,
  sex: "M",
  sur,
  given: "Johann",
  famc: null,
  fams: [],
  tags: [],
  by,
  bp: null,
  bq: by != null ? "exact" : "none",
  occ: "",
  ev: [],
  places: new Set(),
  regions: new Set(),
  emig: false,
  status: "open",
});

describe("surname phonetic grouping & form checks (E10 Names)", () => {
  it("groups German surname spelling variants under one Cologne phonetic key", () => {
    expect(phoneticKey("Meyer")).toBe(phoneticKey("Meier"));
    expect(phoneticKey("Meyer")).toBe(phoneticKey("Maier"));
    expect(phoneticKey("Meyer")).toBe(phoneticKey("Mayer"));
    expect(phoneticKey("Müller")).toBe(phoneticKey("Mueller"));
    expect(phoneticKey("Schmidt")).toBe(phoneticKey("Schmitt"));
    expect(phoneticKey("Meyer")).not.toBe(phoneticKey("Schmidt"));
  });

  it("detects ALL-CAPS names and converts them cleanly", () => {
    expect(isAllCapsName("MEYER")).toBe(true);
    expect(isAllCapsName("VON DER HEIDE")).toBe(true);
    expect(isAllCapsName("Meyer")).toBe(false);
    expect(toTitleCaseName("MEYER-SCHULTE")).toBe("Meyer-Schulte");
  });

  it("builds surname groups with variant counts, year spans and lead forms", () => {
    const ps = [
      person("p1", "Meyer", 1810),
      person("p2", "Meyer", 1840),
      person("p3", "Meier", 1825),
      person("p4", "SCHMIDT", 1880),
    ];
    const groups = surnameGroups(ps, { [phoneticKey("Meyer")]: "Meyer" });
    const meyer = groups.find((g) => g.main === "Meyer")!;
    expect(meyer.hasVariants).toBe(true);
    expect(meyer.totalPeople).toBe(3);
    expect(meyer.minYear).toBe(1810);
    expect(meyer.maxYear).toBe(1840);
    expect(meyer.lead).toBe("Meyer");

    const schmidt = groups.find((g) => g.main === "SCHMIDT")!;
    expect(schmidt.hasFormIssue).toBe(true);
    expect(schmidt.hasVariants).toBe(false);
  });
});
