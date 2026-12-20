#!/usr/bin/env node
// Builds the directory of place levels FamilyDeck ships (docs/orte.md, sections 3 and 9): countries, states
// and provinces of today and of history, districts and landscapes, each with the levels it can stand
// for, its names and what it lay in. Source: Wikidata, CC0. Run by a developer, not by FamilyDeck: the app
// reads the result offline, so no place of a user ever goes out.
//
//   node tools/place-levels.mjs > /tmp/levels.tsv && mv /tmp/levels.tsv crates/familydeck-core/data/place-levels.tsv
//
// Sends only these fixed queries to query.wikidata.org.

const ENDPOINT = "https://query.wikidata.org/sparql";
const AGENT = "FamilyDeck-tools/0.1 (place directory build)";
const LANGS = ["de", "en", "pl", "cs"];
// Countries also in the languages emigrants and clerks wrote them in ("Allemagne", "Pays-Bas", "Borussia")
const STATE_LANGS = ["fr", "nl", "it", "es", "la", "da", "sv"];

// Countries whose regions and districts FamilyDeck knows: Germany, Poland, Czechia first (docs/orte.md
// section 9), their neighbours that appear in the same records, the US for emigrants
const NEAR = ["Q183", "Q36", "Q213", "Q40", "Q39", "Q55", "Q31", "Q35", "Q142", "Q32", "Q28", "Q214", "Q211", "Q37", "Q159", "Q212", "Q184"];

/** Which classes stand for which level. S state, L land (state of a federation, province), G region. */
const GROUPS = [
  { levels: "S", note: "countries of today", where: "{ ?i wdt:P31 wd:Q6256 } UNION { ?i wdt:P31 wd:Q3624078 }" },
  // A historical state of Europe since 1600 may stand as a state or, beside a country of today, as a land
  // ("Hannover, Deutschland"); which one is decided by its place in the text
  { levels: "SL", note: "historical states of Europe", where: "?i wdt:P31/wdt:P279* wd:Q3024240; wdt:P30 wd:Q46. OPTIONAL { ?i wdt:P576 ?end } FILTER(!BOUND(?end) || YEAR(?end) >= 1600)" },
  // States of the German Confederation and of the Rhine Confederation, and historical states that lay in
  // the Empire or in a country above: many lack the continent ("Grafschaft Oldenburg")
  { levels: "SL", note: "historical German states", where: "{ VALUES ?k { wd:Q113136497 wd:Q26879769 wd:Q26830017 } ?i wdt:P31 ?k } UNION { VALUES ?c { wd:Q12548 wd:Q43287 wd:Q151624 wd:Q41304 } VALUES ?k { wd:Q3024240 wd:Q208500 wd:Q353344 wd:Q154547 wd:Q165116 wd:Q20521456 wd:Q20856058 wd:Q463742 wd:Q196068 wd:Q133442 wd:Q417175 wd:Q1621034 } ?i wdt:P131|wdt:P361|wdt:P463 ?c; wdt:P31 ?k. }" },
  // Constituent states of the Empire and the Weimar Republic ("Freistaat Oldenburg")
  { levels: "L", note: "states of the Empire and of Weimar", where: "?i wdt:P31 wd:Q107390. VALUES ?c { wd:Q43287 wd:Q41304 wd:Q2415901 } { ?i wdt:P17 ?c } UNION { ?i wdt:P131 ?c } UNION { ?i wdt:P361 ?c }" },
  { levels: "L", note: "states and provinces", where: "VALUES ?k { wd:Q1221156 wd:Q574299 wd:Q150093 wd:Q38911 wd:Q681026 wd:Q35657 wd:Q261543 wd:Q23058 wd:Q134390 } ?i wdt:P31 ?k." },
  { levels: "G", note: "districts", where: "{ ?i wdt:P31/wdt:P279* wd:Q106658 } UNION { VALUES ?k { wd:Q22721 wd:Q5283531 wd:Q247073 wd:Q548611 wd:Q95675149 } ?i wdt:P31 ?k. }" },
  // Landscapes: only those known in several languages, so that a mountain path called "Region" stays out
  // R: a landscape, a region of its own kind; it never contradicts a district, they are two orders
  { levels: "R", note: "landscapes and regions", where: `VALUES ?k { wd:Q82794 wd:Q1620908 } VALUES ?c { ${NEAR.map((c) => `wd:${c}`).join(" ")} } ?i wdt:P31 ?k; wdt:P17 ?c; wikibase:sitelinks ?sl. FILTER(?sl >= 4)` },
  // Landscapes records name that Wikidata files under another class (Jeverland is a "Gegend"): one by
  // one, as the class itself holds quarters and valleys too
  { levels: "R", note: "landscapes by hand", where: "VALUES ?i { wd:Q474770 }" },
];

async function sparql(query) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "User-Agent": AGENT, Accept: "application/sparql-results+json", "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ query }),
    });
    if (res.ok) return (await res.json()).results.bindings;
    if (attempt >= 4) throw new Error(`${res.status} ${await res.text()}`);
    await new Promise((r) => setTimeout(r, 5000 * attempt));
  }
}

const id = (v) => v.value.replace("http://www.wikidata.org/entity/", "");
const langs = LANGS.map((l) => `"${l}"`).join(",");

const rows = new Map();
for (const g of GROUPS) {
  const items = (await sparql(`SELECT DISTINCT ?i WHERE { ${g.where} }`)).map((b) => id(b.i));
  console.error(`${g.note}: ${items.length}`);
  for (const q of items) {
    const r = rows.get(q) ?? { levels: new Set(), names: new Set(), country: new Set(), parents: new Set(), from: null, to: null };
    for (const l of g.levels) r.levels.add(l);
    rows.set(q, r);
  }
}

// Names and what an entry lay in, in batches small enough for the service
const all = [...rows.keys()];
for (let i = 0; i < all.length; i += 300) {
  const values = all.slice(i, i + 300).map((q) => `wd:${q}`).join(" ");
  const names = await sparql(`SELECT ?i ?n ?k WHERE { VALUES ?i { ${values} } { ?i rdfs:label ?n BIND("label" AS ?k) } UNION { ?i skos:altLabel ?n BIND("alt" AS ?k) } FILTER(LANG(?n) IN (${langs})) }`);
  for (const b of names) {
    const r = rows.get(id(b.i));
    r.names.add(b.n.value.trim());
    // The label shown for an entry: German, else English (the first name of a row is its display name)
    if (b.k.value === "label") (r.label ??= {})[b.n["xml:lang"]] = b.n.value.trim();
  }
  const states = all.slice(i, i + 300).filter((q) => rows.get(q).levels.has("S")).map((q) => `wd:${q}`).join(" ");
  if (states) {
    const more = await sparql(`SELECT ?i ?n WHERE { VALUES ?i { ${states} } ?i rdfs:label ?n. FILTER(LANG(?n) IN (${STATE_LANGS.map((l) => `"${l}"`).join(",")})) }`);
    for (const b of more) rows.get(id(b.i)).names.add(b.n.value.trim());
  }
  // US states by their postal code (P5086), as emigrants' records end: "…, IA"
  const codes = await sparql(`SELECT ?i ?c WHERE { VALUES ?i { ${values} } ?i wdt:P5086 ?c }`);
  for (const b of codes) rows.get(id(b.i)).abbr = b.c.value.trim();
  // When an entry existed: two lands of the same name level contradict each other only if they
  // existed at the same time ("Provinz Hannover" and "Niedersachsen" follow each other)
  const life = await sparql(`SELECT ?i (MIN(YEAR(?a)) AS ?from) (MAX(YEAR(?b)) AS ?to) WHERE { VALUES ?i { ${values} } OPTIONAL { ?i wdt:P571 ?a } OPTIONAL { ?i wdt:P576 ?b } } GROUP BY ?i`);
  for (const b of life) {
    const r = rows.get(id(b.i));
    r.from = b.from ? Number(b.from.value) : null;
    r.to = b.to ? Number(b.to.value) : null;
  }
  const links = await sparql(`SELECT ?i ?c ?p ?from ?to WHERE { VALUES ?i { ${values} }
    { ?i wdt:P17 ?c } UNION { ?i p:P131 ?st. ?st ps:P131 ?p. OPTIONAL { ?st pq:P580 ?from } OPTIONAL { ?st pq:P582 ?to } } }`);
  for (const b of links) {
    const r = rows.get(id(b.i));
    if (b.c) r.country.add(id(b.c));
    if (b.p) r.parents.add(`${id(b.p)}${b.from || b.to ? `:${b.from ? b.from.value.slice(0, 4) : ""}-${b.to ? b.to.value.slice(0, 4) : ""}` : ""}`);
  }
  console.error(`names and links: ${Math.min(i + 300, all.length)} / ${all.length}`);
}

// Records name a province or a historical state mostly without its title ("Westfalen", not "Provinz
// Westfalen"); a district with "Kreis" for "Landkreis". The bare name of a district is left out: it is
// nearly always the name of its town as well
const TITLES = /^(Provinz|Province of|Königreich|Kingdom of|Herzogtum|Duchy of|Großherzogtum|Grand Duchy of|Fürstentum|Principality of|Kurfürstentum|Electorate of|Markgrafschaft|Margraviate of|Landgrafschaft|Landgraviate of|Freistaat|Free State of|Volksstaat|Kronland|Markgrafschaft|Grafschaft|County of|Erzherzogtum|Archduchy of) /;
for (const r of rows.values()) {
  for (const n of [...r.names]) {
    if ((r.levels.has("S") || r.levels.has("L")) && TITLES.test(n)) r.names.add(n.replace(TITLES, "").replace(/^(der|des|the) /, ""));
    if (r.levels.has("G") && /^Landkreis /.test(n)) r.names.add(n.replace(/^Landkreis /, "Kreis "));
    if (r.levels.has("G") && /^Landkreis /.test(n)) r.names.add(n.replace(/^Landkreis /, "LK "));
    // Polish voivodeships go by their adjective alone ("pomorskie"), in German and English by the region
    if (/^(województwo|Woiwodschaft) /i.test(n)) r.names.add(n.replace(/^(województwo|Woiwodschaft) /i, ""));
    if (/ Voivodeship$/.test(n)) r.names.add(n.replace(/ Voivodeship$/, ""));
  }
}

// Abbreviations German records use and Wikidata does not carry
const EXTRA = { Q183: ["D", "BRD", "DE"], Q1197: ["NDS", "Nds."], Q980: ["BY"], Q1198: ["NRW"], Q985: ["BW"], Q1194: ["SH"], Q27306: ["Pr."] };
for (const [q, names] of Object.entries(EXTRA)) for (const n of names) rows.get(q)?.names.add(n);

const clean = (s) => s.replace(/[\t\n|]/g, " ");
// Abbreviations ("NI", "BY") would match parts that mean something else; only countries keep theirs
// ("USA", "DDR"), and FamilyDeck takes those only at the right end of a text
// Names of fewer than three letters are abbreviations or noise (".lk" for Sri Lanka)
const extra = (n, r) => Object.entries(EXTRA).some(([q, ns]) => ns.includes(n) && rows.get(q) === r);
const usable = (n, r) => extra(n, r) || ((n.replace(/[^\p{L}]/gu, "").length >= 3 || n === r.abbr) && (!/^[A-Z.]{1,5}$/.test(n) || r.levels.has("S") || n === r.abbr));
const out = [
  "# Place levels for FamilyDeck, generated by tools/place-levels.mjs from Wikidata (CC0).",
  `# Generated ${new Date().toISOString().slice(0, 10)}. Columns: Wikidata item, levels (S state, L land, G district, R landscape),`,
  "# countries (P17), what it lay in (P131, with years where known), names (de, en, pl, cs; labels and aliases;",
  "# countries also fr, nl, it, es, la, da, sv), years it existed (from-to, either may be empty).",
  "# The first name is the one shown (German label, else English). Names in capitals of up to five letters are abbreviations.",
];
for (const [q, r] of [...rows].sort((a, b) => Number(a[0].slice(1)) - Number(b[0].slice(1)))) {
  if (r.abbr) r.names.add(r.abbr);
  const shown = r.label?.de ?? r.label?.en;
  const names = [...new Set([shown, ...r.names].filter((n) => n && usable(n, r)).map(clean))];
  if (!names.length) continue;
  const levels = ["S", "L", "G", "R"].filter((l) => r.levels.has(l)).join("");
  out.push([q, levels, [...r.country].join(","), [...r.parents].join(","), names.join("|"), `${r.from ?? ""}-${r.to ?? ""}`].join("\t"));
}
console.log(out.join("\n"));
console.error(`entries: ${out.length - 3}`);
