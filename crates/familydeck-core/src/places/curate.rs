//! From place texts to places (docs/orte.md section 4): texts that name the same place in other words
//! become one curated place. Every text keeps its own identity; this is a mapping "text → place" that
//! can be computed again at any time, never a merge of identities (D2).
//!
//! Two texts are the same place when their place part is the same name and their levels do not
//! contradict each other: a text may leave levels out, but not name another one. "Another one" is
//! judged by the directory, not by spelling: a province and the land that followed it, a landscape and
//! the district in it, do not contradict (`Entry::agrees`).

use super::{Directory, Level, Part, key, split};
use std::collections::{BTreeMap, HashMap, HashSet};

/// What a curated place is.
#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum Kind {
    /// A town, village, parish: a place of its own.
    Place,
    /// Only a region or a land is named ("Ostfriesland, Deutschland"): an unsharp statement, not a
    /// station of its own (section 5).
    Region,
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct Curated {
    /// The identity of the text it was built from (the fullest one): stable while that text exists.
    pub id: String,
    /// The name of the place, as the fullest text writes it.
    pub name: String,
    pub kind: Kind,
    /// The identities of all texts that mean this place, the fullest first.
    pub texts: Vec<String>,
    /// The names it lies in, by level: the directory's name where the part means one entry at that
    /// level, otherwise as the fullest text naming that level writes it.
    pub levels: BTreeMap<Level, String>,
    /// A part was found by a near name only (a typing error): "Prüfen" shows it.
    pub approx: bool,
}

/// A text that fits more than one place: it stays a place of its own and waits in "Prüfen".
#[derive(Debug, Clone, serde::Serialize)]
pub struct Doubt {
    pub text: String,
    /// The places it could be, by their identity.
    pub candidates: Vec<String>,
}

#[derive(Debug, Clone, Default, serde::Serialize)]
pub struct Curation {
    pub places: Vec<Curated>,
    /// Text identity → identity of its place.
    pub of_text: HashMap<String, String>,
    pub doubts: Vec<Doubt>,
}

/// One text, read: its place name and what it says about each level.
struct Read<'a> {
    id: &'a str,
    text: &'a str,
    parts: Vec<Part>,
    /// The key of the place name; for a text that names only a region, the key of that region.
    name: String,
    kind: Kind,
    /// Per part: whether its level is the one the directory knows it at. A name known higher up and
    /// written one level down ("Ort, Hannover, Preußen": the province where a district belongs) is
    /// shifted: it says nothing sure about that level and contradicts nothing.
    firm: Vec<bool>,
}

impl Read<'_> {
    /// The parts that name a level above the place, with the directory entries they may mean.
    fn levels(&self) -> impl Iterator<Item = &Part> {
        let skip = usize::from(self.kind == Kind::Place);
        self.parts
            .iter()
            .zip(&self.firm)
            .skip(skip)
            .filter(|(p, firm)| **firm && p.level.is_some_and(|l| l >= Level::Region) && !p.entries.is_empty())
            .map(|(p, _)| p)
    }
}

/// A place being built: the texts in it and every level part they name.
struct Cluster {
    texts: Vec<usize>,
    parts: Vec<(Level, Vec<usize>)>,
}

/// Whether a text may join a place: no level it names contradicts one the place already has.
/// `apart`: pairs of a landscape and a district known to lie far from each other (`geo::scapes_apart`).
fn fits(dir: &Directory, read: &Read, c: &Cluster, apart: &HashSet<(usize, usize)>) -> bool {
    read.levels().all(|p| {
        let level = p.level.unwrap();
        c.parts.iter().filter(|(l, _)| *l == level).all(|(_, theirs)| {
            p.entries.iter().any(|&a| {
                theirs.iter().any(|&b| dir.entries[a].agrees(&dir.entries[b], level) && !dir.lands_apart(a, b) && !apart.contains(&(a, b)))
            })
        })
    })
}

pub fn curate<'a>(texts: impl IntoIterator<Item = (&'a str, &'a str)>, dir: &Directory) -> Curation {
    curate_apart(texts, dir, &HashSet::new())
}

/// `curate`, knowing which landscapes and districts lie apart: a landscape and a district of one
/// province agree in the directory, as it does not know which districts a landscape spans.
pub fn curate_apart<'a>(texts: impl IntoIterator<Item = (&'a str, &'a str)>, dir: &Directory, apart: &HashSet<(usize, usize)>) -> Curation {
    let mut reads: Vec<Read> = texts
        .into_iter()
        .map(|(id, text)| {
            let parts = split(text, dir);
            let first = parts.first();
            // Only a region: one part the directory knows above a place, or a first part that may be
            // a region while nothing to its right says it is the place of that name ("Hannover,
            // Hannover" is the town in the province)
            let region = match first {
                Some(f) if parts.len() == 1 => f.level.is_some_and(|l| l >= Level::Region),
                Some(f) => f.could_be.is_some() && !parts[1..].iter().any(|p| key(&p.text) == key(&f.text)),
                None => false,
            };
            let name = first.map(|f| super::bare_key(&f.text)).unwrap_or_default();
            // Shifted: something of that name stands higher and cannot stand at this level (the
            // province Hannover as a district). A margraviate that is a land and a state is not. What
            // stands higher in another country than the text names does not count (a district named
            // like a province abroad): there the district is meant.
            let states: Vec<usize> =
                parts.iter().filter(|p| p.level == Some(Level::State)).flat_map(|p| p.entries.iter().copied()).collect();
            let abroad = |e: &super::Entry| {
                !states.is_empty()
                    && !e.countries.is_empty()
                    && !states.iter().any(|&s| {
                        let s = &dir.entries[s];
                        e.countries
                            .iter()
                            .any(|c| *c == s.item || dir.lookup_item(c).iter().any(|&o| s.agrees(&dir.entries[o], Level::State)))
                    })
            };
            let firm = parts
                .iter()
                .map(|p| {
                    p.level.is_none_or(|l| {
                        !dir.lookup(&p.text)
                            .iter()
                            .map(|&e| &dir.entries[e])
                            .any(|e| e.levels.iter().any(|&k| k > l) && !e.levels.contains(&l) && !abroad(e))
                    })
                })
                .collect();
            Read { id, text, parts, name, kind: if region { Kind::Region } else { Kind::Place }, firm }
        })
        .filter(|r| !r.name.is_empty())
        .collect();
    // The fullest texts first: they found the places, shorter ones join them. Of equally full ones the
    // text decides, not the identity, which is drawn by lot: else the same file gave a place another
    // name and another region with every import
    reads.sort_by(|a, b| {
        b.levels().count().cmp(&a.levels().count()).then(b.parts.len().cmp(&a.parts.len())).then(a.text.cmp(b.text)).then(a.id.cmp(b.id))
    });

    let mut clusters: Vec<Cluster> = Vec::new();
    let mut by_name: HashMap<(String, bool), Vec<usize>> = HashMap::new();
    let mut doubts: Vec<(usize, Vec<usize>)> = Vec::new();
    for (i, r) in reads.iter().enumerate() {
        let slot = by_name.entry((r.name.clone(), r.kind == Kind::Place)).or_default();
        let fitting: Vec<usize> = slot.iter().copied().filter(|&c| fits(dir, r, &clusters[c], apart)).collect();
        let at = if fitting.len() == 1 {
            fitting[0]
        } else {
            // None fits, or several do (the same name in two lands): a place of its own; the doubt
            // is for the user, FamilyDeck does not choose
            if fitting.len() > 1 {
                doubts.push((i, fitting));
            }
            clusters.push(Cluster { texts: vec![], parts: vec![] });
            slot.push(clusters.len() - 1);
            clusters.len() - 1
        };
        let c = &mut clusters[at];
        c.texts.push(i);
        for p in r.levels() {
            c.parts.push((p.level.unwrap(), p.entries.clone()));
        }
    }

    let mut out = Curation::default();
    let ids: Vec<String> = clusters.iter().map(|c| reads[c.texts[0]].id.to_string()).collect();
    for c in &clusters {
        let rep = &reads[c.texts[0]];
        let mut levels = BTreeMap::new();
        // How sharp a text's region is: a district the directory knows, then one it does not, then a
        // landscape. A landscape spans districts; where one text names the district, it says more
        // ("Leer" against "Ostfriesland"), whichever text is fuller
        let mut sharp: Option<u8> = None;
        for &t in &c.texts {
            for p in reads[t].levels() {
                let level = p.level.unwrap();
                // The directory's name where the part means one entry at this level: "Westerwald",
                // "Kreis Westerwald" and "LK Westerwald" are one region, not three
                let at: Vec<usize> = p.entries.iter().copied().filter(|&e| dir.entries[e].levels.contains(&level)).collect();
                // A state's name fits the present one and its forerunners ("Germany": Federal Republic,
                // German Reich): the one that still exists names it, so all spellings of a country
                // are one country and moves abroad can be told
                let now: Vec<usize> = at.iter().copied().filter(|&e| dir.entries[e].to.is_none()).collect();
                let name = if at.len() == 1 {
                    dir.entries[at[0]].name.clone()
                } else if level == Level::State && now.len() == 1 {
                    dir.entries[now[0]].name.clone()
                } else {
                    p.text.clone()
                };
                if level == Level::Region {
                    let rank = if at.is_empty() {
                        1
                    } else if at.iter().all(|&e| dir.entries[e].landscape) {
                        2
                    } else {
                        0
                    };
                    if sharp.is_none_or(|s| rank < s) {
                        sharp = Some(rank);
                        levels.insert(level, name);
                    }
                    continue;
                }
                levels.entry(level).or_insert(name);
            }
        }
        let place = Curated {
            id: rep.id.to_string(),
            name: super::bare_name(&rep.parts[0].text).to_owned(),
            kind: rep.kind,
            texts: c.texts.iter().map(|&t| reads[t].id.to_string()).collect(),
            levels,
            approx: c.texts.iter().any(|&t| reads[t].parts.iter().any(|p| p.approx)),
        };
        for t in &place.texts {
            out.of_text.insert(t.clone(), place.id.clone());
        }
        out.places.push(place);
    }
    out.doubts = doubts
        .into_iter()
        .map(|(i, cs)| Doubt { text: reads[i].id.to_string(), candidates: cs.iter().map(|&c| ids[c].clone()).collect() })
        .collect();
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn run(texts: &[&str]) -> Curation {
        let ids: Vec<String> = (0..texts.len()).map(|i| format!("t{i}")).collect();
        curate(ids.iter().map(String::as_str).zip(texts.iter().copied()), Directory::shipped())
    }
    fn same(c: &Curation, a: usize, b: usize) -> bool {
        c.of_text[&format!("t{a}")] == c.of_text[&format!("t{b}")]
    }

    #[test]
    fn spellings_of_one_place_become_one() {
        let c = run(&[
            "Musterfehn, Ostfriesland, Hannover, Deutschland",
            "Musterfehn, Kreis Leer, Hannover, Preußen",
            "Musterfehn, Niedersachsen, Deutschland",
            "Musterfehn, , , Deutschland",
            "musterfehn",
        ]);
        assert_eq!(c.places.len(), 1, "{:#?}", c.places);
        assert!(c.doubts.is_empty());
        let p = &c.places[0];
        assert_eq!(p.name, "Musterfehn");
        assert_eq!(p.texts.len(), 5);
    }

    #[test]
    fn every_spelling_of_a_country_names_the_present_one() {
        let c = run(&["Musterfehn, Kreis Leer, Germany", "Neudorf, Westfalen, GERMANY", "Altdorf, Bayern, Deutschland"]);
        for p in &c.places {
            assert_eq!(p.levels.get(&Level::State).map(String::as_str), Some("Deutschland"), "{}", p.name);
        }
    }

    #[test]
    fn one_name_in_two_lands_stays_two_and_a_short_text_waits() {
        let c = run(&["Neudorf, Westfalen, Preußen", "Neudorf, Mähren, Österreich", "Neudorf"]);
        assert!(!same(&c, 0, 1));
        assert_eq!(c.places.len(), 3);
        assert_eq!(c.doubts.len(), 1);
        assert_eq!(c.doubts[0].text, "t2");
        assert_eq!(c.doubts[0].candidates.len(), 2);
    }

    #[test]
    fn a_name_written_below_its_level_contradicts_nothing() {
        // The province where the district belongs, and the district of today: one place
        let c = run(&["Musterfehn, Hannover, Preußen, Deutschland", "Musterfehn, Aurich, Niedersachsen, Deutschland"]);
        assert!(same(&c, 0, 1), "{:#?}", c.places);
        // A district that shares its name with a province abroad is that district: two places
        let c = run(&["Musterfehn, Friesland, Niedersachsen, Deutschland", "Musterfehn, Leer, Niedersachsen, Deutschland"]);
        assert!(!same(&c, 0, 1), "{:#?}", c.places);
        // Two districts of today stay two places
        let c = run(&["Musterfehn, Aurich, Niedersachsen", "Musterfehn, Hildesheim, Niedersachsen"]);
        assert!(!same(&c, 0, 1));
    }

    #[test]
    fn a_landscape_and_a_district_of_another_land_are_two_places() {
        // A village near Kassel and one of its name in the Jeverland were one place, as a landscape
        // never contradicted a district
        let c = run(&["Musterfehn, Kassel, Hessen, Deutschland", "Musterfehn, Jeverland, Oldenburg"]);
        assert!(!same(&c, 0, 1), "{:#?}", c.places);
        let c = run(&["Musterfehn, Landkreis Friesland, Niedersachsen", "Musterfehn, Jeverland, Oldenburg"]);
        assert!(same(&c, 0, 1), "{:#?}", c.places);
    }

    #[test]
    fn the_order_and_identity_of_the_texts_do_not_matter() {
        let texts = ["Musterfehn, Ostfriesland, Deutschland", "Musterfehn, Landkreis Leer, Deutschland"];
        let a = curate([("1", texts[0]), ("2", texts[1])], Directory::shipped());
        let b = curate([("2", texts[0]), ("1", texts[1])], Directory::shipped());
        assert_eq!(a.places.len(), 1);
        assert_eq!(a.places[0].levels, b.places[0].levels);
    }

    #[test]
    fn a_named_district_comes_before_a_landscape() {
        // The fuller text names the landscape; the shorter one says more
        let c = run(&["Musterfehn, Ostfriesland, Hannover, Preußen, Deutschland", "Musterfehn, Kreis Leer"]);
        assert_eq!(c.places.len(), 1, "{:#?}", c.places);
        assert_eq!(c.places[0].levels.get(&Level::Region).map(String::as_str), Some("Landkreis Leer"));
    }

    #[test]
    fn a_text_naming_only_a_region_is_no_place() {
        let c = run(&["Ostfriesland, Deutschland", "Musterfehn, Ostfriesland, Deutschland", "Hannover, Hannover, Deutschland"]);
        let kind = |t: &str| c.places.iter().find(|p| p.texts.contains(&t.to_string())).unwrap().kind;
        assert_eq!(kind("t0"), Kind::Region);
        assert_eq!(kind("t1"), Kind::Place);
        assert_eq!(kind("t2"), Kind::Place);
    }
}
