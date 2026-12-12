// A person's name in ever shorter forms for a box of fixed width. The surname is what one looks for
// in a tree, so the given names give way first: cut at the end, a long name loses exactly the surname.

const initial = (name: string) =>
  name
    .split("-")
    .map((part) => (part ? `${[...part][0]}.` : ""))
    .join("-");

/** The full name first, then: second given name as a letter and the further ones left out, all
 *  given names as letters, one letter, the surname alone. Without a surname only the full name. */
export function nameForms(given: string, surname: string): string[] {
  const g = given.split(/\s+/).filter(Boolean), sur = surname.trim();
  const full = [...g, sur].filter(Boolean).join(" ");
  if (!sur || !g.length) return [full];
  const forms = [full, [g[0], ...g.slice(1, 2).map(initial), sur].join(" "), [...g.slice(0, 2).map(initial), sur].join(" "), `${initial(g[0])} ${sur}`, sur];
  return forms.filter((f, i) => forms.indexOf(f) === i);
}
