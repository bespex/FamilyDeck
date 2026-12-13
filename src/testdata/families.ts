// Invented families for the tests, in the shape the core sends (`Dataset`) and read the same way a
// real project is (`fromCore`). `tiny` stays under every minimum the overview asks for before it
// says a sentence; `grown` is large enough for all of them. No real person.

import type { Dataset, DatasetEvent } from "../backend";
import { fromCore, type Data } from "../data";

type RawPerson = Dataset["people"][number];
type RawFamily = Dataset["families"][number];

const ev = (kind: string, year: number | null, place: string | null = null, value: string | null = null): DatasetEvent => ({
  kind, label: null, year, quality: year == null ? "none" : "exact", day: null, text: null, place, value, citations: 0,
});

export class Builder {
  people: RawPerson[] = [];
  families: RawFamily[] = [];
  places: Dataset["places"] = [];

  place(id: string, name: string, region: string) {
    // As the core curates it: the region a district, the land one above
    this.places.push({ id, name: `${name}, ${region}, Musterland`, parts: [name, region, "Musterland"], kind: "place", levels: { region, land: "Musterland" }, texts: [`${name}, ${region}, Musterland`] });
    return id;
  }
  person(sex: "M" | "F" | "U", given: string, surname: string, events: DatasetEvent[]): RawPerson {
    const id = `p${this.people.length + 1}`;
    const p: RawPerson = { id, xref: `@I${this.people.length + 1}@`, sex, given, surname, childOf: [], partnerIn: [], tags: [], events, media: 0, citations: 0 };
    this.people.push(p);
    return p;
  }
  family(h: RawPerson, w: RawPerson, year: number | null, place: string | null): RawFamily {
    const id = `f${this.families.length + 1}`;
    const f: RawFamily = { id, xref: `@F${this.families.length + 1}@`, partners: [[h.id, "husband"], [w.id, "wife"]], children: [], events: year == null ? [] : [ev("marriage", year, place)] };
    h.partnerIn.push(id);
    w.partnerIn.push(id);
    this.families.push(f);
    return f;
  }
  child(f: RawFamily, p: RawPerson) {
    f.children.push(p.id);
    p.childOf.push(f.id);
  }
  data(): Data {
    return fromCore({ people: this.people, families: this.families, places: this.places });
  }
}

/** Three generations, eleven people, one region: too few for any sentence that needs a minimum. */
export function tiny(): Data {
  const b = new Builder();
  const dorf = b.place("pl1", "Kleindorf", "Altland");
  const life = (born: number, died: number | null) => [ev("birth", born, dorf), ...(died == null ? [] : [ev("death", died, dorf)])];
  const g1h = b.person("M", "Anton", "Klein", life(1800, 1860));
  const g1w = b.person("F", "Berta", "Gross", life(1805, 1870));
  const f1 = b.family(g1h, g1w, 1828, dorf);
  const son = b.person("M", "Carl", "Klein", life(1830, 1895));
  const daughter = b.person("F", "Dora", "Klein", life(1833, 1834));
  b.child(f1, son);
  b.child(f1, daughter);
  const wife = b.person("F", "Emma", "Mittel", life(1835, 1900));
  const f2 = b.family(son, wife, 1858, dorf);
  ["Fritz", "Greta", "Hans", "Ida", "Jakob"].forEach((given, i) => b.child(f2, b.person(i % 2 ? "F" : "M", given, "Klein", life(1860 + i * 2, 1930 + i))));
  // One person the file knows nothing about but the name
  b.person("U", "Namenlos", "", []);
  return b.data();
}

/** As one researches from oneself: four generations of ancestors on both sides of Lena (1975), a
 *  brother without children, her husband who married in without ancestors, a son and a granddaughter. */
export function researched(): Data {
  const b = new Builder();
  const dorf = b.place("pl1", "Musterfehn", "Altland");
  const born = (y: number) => [ev("birth", y, dorf)];
  let n = 0;
  // A person with three generations above, all born a generation apart
  const line = (sex: "M" | "F", year: number, depth: number): RawPerson => {
    const p = b.person(sex, `Ahn${++n}`, "Muster", born(year));
    if (depth > 0) b.child(b.family(line("M", year - 30, depth - 1), line("F", year - 28, depth - 1), year - 2, dorf), p);
    return p;
  };
  const home = b.family(line("M", 1945, 3), line("F", 1948, 3), 1972, dorf);
  const lena = b.person("F", "Lena", "Muster", born(1975));
  const brother = b.person("M", "Paul", "Muster", born(1978));
  b.child(home, lena);
  b.child(home, brother);
  const f = b.family(b.person("M", "Max", "Fremd", born(1973)), lena, 1999, dorf);
  const son = b.person("M", "Tom", "Fremd", born(2001));
  b.child(f, son);
  const f2 = b.family(son, b.person("F", "Mia", "Anders", born(2002)), 2022, dorf);
  b.child(f2, b.person("F", "Ella", "Fremd", born(2024)));
  return b.data();
}

/** Six generations from two couples, about 630 people: born in Altland until 1790, then the
 *  families move to Neuland; early generations die younger and lose one child in four. */
export function grown(): Data {
  const b = new Builder();
  const old = [b.place("a1", "Adorf", "Altland"), b.place("a2", "Bedorf", "Altland")];
  const fresh = [b.place("n1", "Neustadt", "Neuland"), b.place("n2", "Neuhafen", "Neuland")];
  const SUR = ["Adler", "Bauer", "Conrad", "Dorn", "Engel", "Faber"];
  const GIVEN_M = ["Johann", "Peter", "Georg", "Franz"];
  const GIVEN_F = ["Anna", "Maria", "Elise", "Clara"];
  let n = 0;
  const make = (sex: "M" | "F", surname: string, gen: number, born: number, infant = false) => {
    n++;
    const early = gen < 3;
    const home = (early ? old : fresh)[n % 2];
    const events = [ev("birth", born, home)];
    if (infant) events.push(ev("death", born + 1, home));
    else {
      if (sex === "M") events.push(ev("occupation", born + 20, home, early ? "Weber" : n % 3 ? "Bergmann" : "Schmied"));
      // The generation whose children are born in Neuland is the one that moved
      if (gen === 2) events.push(ev("residence", born + 28, fresh[n % 2]));
      events.push(ev("death", born + (early ? 55 : 70) + (n % 5), gen === 2 ? fresh[n % 2] : home));
    }
    return b.person(sex, (sex === "M" ? GIVEN_M : GIVEN_F)[n % 4], surname, events);
  };
  let couples = [0, 1].map((i) => {
    const h = make("M", SUR[i], 0, 1700 + i);
    const w = make("F", SUR[i + 2], 0, 1703 + i);
    return { f: b.family(h, w, 1726 + i, old[i]), sur: SUR[i] };
  });
  for (let gen = 1; gen <= 5; gen++) {
    const next: typeof couples = [];
    couples.forEach(({ f, sur }, c) => {
      const base = 1700 + gen * 30 + (c % 4);
      for (let k = 0; k < 4; k++) {
        const sex = k % 2 ? "F" : "M";
        // The fourth child of an early family dies in its second year
        const child = make(sex, sur, gen, base + k * 2, k === 3 && gen < 4);
        b.child(f, child);
        if (k < 2 && gen < 5) {
          const other = SUR[(c + k + gen) % SUR.length];
          const spouse = make(sex === "M" ? "F" : "M", other, gen, base + k * 2 + 2);
          const [h, w] = sex === "M" ? [child, spouse] : [spouse, child];
          next.push({ f: b.family(h, w, base + k * 2 + 26, (gen < 3 ? old : fresh)[c % 2]), sur: sex === "M" ? sur : other });
        }
      }
    });
    couples = next;
  }
  return b.data();
}
