// A person's name in ever shorter forms for a box of fixed width. The surname is what one looks for
// in a tree, so the given names give way first: parenthetical/quoted nicknames are dropped before
// abbreviating, and initials only ever take real letters (never "(" or quotes).

/** Strips parenthetical or quoted nicknames (e.g. `(Anni)`, `"Anni"`, `„Anni“`, `[Anni]`). */
export function stripNicknames(given: string): string {
  return given
    .replace(/\([^)]*\)|\[[^\]]*\]|"[^"]*"|„[^“"]*“|‚[^‘']*‘/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const firstLetter = (part: string) => part.match(/\p{L}/u)?.[0] ?? "";

const initial = (name: string) =>
  name
    .split("-")
    .map((part) => {
      const ch = firstLetter(part);
      return ch ? `${ch}.` : "";
    })
    .filter(Boolean)
    .join("-");

/** The full name first, then without nicknames, then second given name as an initial, all given
 *  names as initials, one initial, and the surname alone. Without a surname only the full name. */
export function nameForms(given: string, surname: string): string[] {
  const raw = given.split(/\s+/).filter(Boolean);
  const sur = surname.trim();
  const full = [...raw, sur].filter(Boolean).join(" ");
  if (!sur || !raw.length) return [full];

  const clean = stripNicknames(given).split(/\s+/).filter((w) => firstLetter(w) !== "");
  const g = clean.length ? clean : raw.filter((w) => firstLetter(w) !== "");
  if (!g.length) return [full, sur];

  const forms = [
    full,
    [...g, sur].join(" "),
    [g[0], ...g.slice(1, 2).map(initial), sur].filter(Boolean).join(" "),
    [...g.slice(0, 2).map(initial), sur].filter(Boolean).join(" "),
    `${initial(g[0])} ${sur}`,
    sur,
  ];
  return forms.filter((f, i) => f && forms.indexOf(f) === i);
}
