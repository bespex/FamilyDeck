//! The shipped gazetteer (docs/orte.md, section 9): the populated places of some countries from
//! GeoNames (CC BY 4.0), with coordinates, the administrative units they lie in and their names,
//! historical and foreign ones included. Built by `tools/geonames.mjs`; read here offline, so no place
//! of a user goes out. It gives a curated place its coordinates and the levels its texts leave out
//! (stage 3).

use super::{Directory, Level, PLACE_WORDS, REGION_WORDS, key};
use flate2::read::GzDecoder;
use std::collections::HashMap;
use std::io::Read;
use std::sync::OnceLock;

pub(super) const SHIPPED: &[u8] = include_bytes!("../../data/geonames.tsv.gz");

/// A populated place of the gazetteer.
#[derive(Debug, Clone)]
pub struct Spot {
    pub id: u32,
    pub lat: f64,
    pub lon: f64,
    /// Its main name.
    pub name: String,
    /// 0 capital, 1 seat of an administration, 2 place, 3 part of a place, 4 gone (abandoned, historical)
    pub rank: u8,
    /// The directory entry of its country.
    pub country: Option<usize>,
    /// The directory entries of the units it lies in (lands, districts), widest first; units the
    /// directory does not know are left out.
    pub units: Vec<usize>,
}

/// A place of the gazetteer a curated place may be.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Candidate {
    pub spot: usize,
    /// How many levels named in the texts the spot's units confirm
    pub confirmed: usize,
    /// A land or district named contradicts the spot's: never sure, the user decides
    pub weak: bool,
}

pub struct Gazetteer {
    pub spots: Vec<Spot>,
    by_name: HashMap<String, Vec<usize>>,
}

fn rank(code: &str) -> u8 {
    match code {
        "PPLC" => 0,
        c if c.starts_with("PPLA") => 1,
        "PPL" | "ADM4" => 2,
        "PPLH" | "PPLQ" | "PPLW" => 4,
        _ => 3,
    }
}

impl Gazetteer {
    /// The gazetteer FamilyDeck ships, read once (about a second; only when places are computed).
    pub fn shipped() -> &'static Gazetteer {
        static GAZ: OnceLock<Gazetteer> = OnceLock::new();
        GAZ.get_or_init(|| {
            let mut text = String::new();
            // The file is built and checked by a developer: unreadable means a broken build
            GzDecoder::new(SHIPPED).read_to_string(&mut text).expect("shipped gazetteer");
            Gazetteer::parse(&text, Directory::shipped())
        })
    }

    pub fn parse(text: &str, dir: &Directory) -> Gazetteer {
        let by_item: HashMap<&str, usize> = dir.entries.iter().enumerate().map(|(i, e)| (e.item.as_str(), i)).collect();
        // A unit is a Wikidata item where GeoNames knows it, otherwise a name: read by the directory,
        // within the country, as a land or a district
        let mut units: HashMap<(&str, &str), Vec<usize>> = HashMap::new();
        let mut spots = Vec::new();
        let mut by_name: HashMap<String, Vec<usize>> = HashMap::new();
        for line in text.lines().filter(|l| !l.starts_with('#') && !l.is_empty()) {
            let col: Vec<&str> = line.split('\t').collect();
            if col.len() < 7 {
                continue;
            }
            let country = col[4];
            let mut within = Vec::new();
            for u in col[5].split(',').filter(|u| !u.is_empty()) {
                let found = units.entry((u, country)).or_insert_with(|| {
                    if let Some(&e) = by_item.get(u) {
                        return vec![e];
                    }
                    dir.lookup(u)
                        .iter()
                        .copied()
                        .filter(|&e| {
                            let e = &dir.entries[e];
                            !e.landscape
                                && e.countries.iter().any(|c| c == country)
                                && e.levels.iter().any(|l| matches!(l, Level::Land | Level::Region))
                        })
                        .collect()
                });
                within.extend(found.iter().copied());
            }
            let i = spots.len();
            let names: Vec<&str> = col[6].split('|').collect();
            for n in &names {
                let list = by_name.entry(gkey(n)).or_default();
                if list.last() != Some(&i) {
                    list.push(i);
                }
            }
            spots.push(Spot {
                id: col[0].parse().unwrap_or(0),
                lat: col[1].parse().unwrap_or(0.0),
                lon: col[2].parse().unwrap_or(0.0),
                name: names[0].to_string(),
                rank: rank(col[3]),
                country: by_item.get(country).copied(),
                units: within,
            });
        }
        Gazetteer { spots, by_name }
    }

    /// The places a name may mean, as written or in the forms records add to a name: what stands in
    /// brackets ("Musterfehn (Musterstadt)"), a region after a slash ("Musterfehn/Musterland"), a word
    /// like "Gemeinde" before it.
    pub fn lookup(&self, name: &str) -> &[usize] {
        let plain = name.split('(').next().unwrap_or(name);
        let plain = plain.split('/').next().unwrap_or(plain).trim();
        // "Gemeinde Town", and "Kreis Town" when the town a district is named after is asked for
        let word = |w: &str| PLACE_WORDS.contains(&key(w).as_str()) || REGION_WORDS.contains(&key(w).as_str());
        let bare = plain.split_once(' ').filter(|(w, _)| word(w)).map_or(plain, |(_, rest)| rest);
        // A text without commas ("Village District Land"): its first word, if long enough to be a name
        let first = bare.split_whitespace().next().filter(|w| w.chars().count() >= 4 && *w != bare && !word(w)).unwrap_or(bare);
        // A building or a farm described by where it stands ("Die Kirche St. Beispiel in Town")
        let stands_in = name.rsplit_once(" in ").map_or(bare, |(_, town)| town.trim());
        // A part of a place written with its place ("Hamlet-Village"): the hamlet, where what follows
        // the last hyphen is a place of its own and the first is long enough to be a name, not a
        // word like "Groß"
        let head = bare
            .rsplit_once('-')
            .filter(|(h, t)| h.trim().chars().count() >= 6 && self.by_name.contains_key(&gkey(t.trim())))
            .map_or(bare, |(h, _)| h.trim());
        [name, plain, bare, first, stands_in, head]
            .into_iter()
            .find_map(|n| self.by_name.get(&gkey(n)).filter(|l| !l.is_empty()))
            .map(Vec::as_slice)
            .unwrap_or(&[])
    }

    /// The entries a spot lies in at a level: its units of that level and what they lie in, its
    /// country for the state.
    fn at(&self, dir: &Directory, spot: &Spot, level: Level) -> Vec<usize> {
        if level == Level::State {
            return spot.country.into_iter().collect();
        }
        let mut out: Vec<usize> = spot.units.iter().copied().filter(|&e| dir.entries[e].levels.contains(&level)).collect();
        // A district names its land in the directory where GeoNames gives the district alone
        for &u in &spot.units {
            for w in &dir.entries[u].within {
                for &e in dir.lookup_item(&w.item) {
                    if dir.entries[e].levels.contains(&level) && !out.contains(&e) {
                        out.push(e);
                    }
                }
            }
        }
        out
    }

    /// The places of the gazetteer a curated place can be: its name, and no state it names
    /// contradicting the spot's country. A land or district that contradicts makes it a weak
    /// candidate only: districts were cut anew many times, and the directory knows their years
    /// roughly. Best first: not weak, the most levels confirmed, the bigger place.
    pub fn candidates(&self, dir: &Directory, name: &str, levels: &[(Level, Vec<usize>)]) -> Vec<Candidate> {
        let mut out: Vec<Candidate> = Vec::new();
        'spots: for &s in self.lookup(name) {
            let spot = &self.spots[s];
            // The text names a state, and nothing is known about where the spot lies (a source
            // without its country): a place of the same name anywhere in the world proves nothing
            let state_named = levels.iter().any(|(l, n)| *l == Level::State && !n.is_empty());
            if state_named && spot.country.is_none() && spot.units.is_empty() {
                continue;
            }
            let mut confirmed = 0;
            let mut weak = false;
            for (level, named) in levels.iter().filter(|(_, n)| !n.is_empty()) {
                let theirs = self.at(dir, spot, *level);
                if theirs.is_empty() {
                    continue;
                }
                let same = |a: usize, b: usize| {
                    let (a, b) = (&dir.entries[a], &dir.entries[b]);
                    a.item == b.item || a.within.iter().any(|w| w.item == b.item) || b.within.iter().any(|w| w.item == a.item)
                };
                if named.iter().any(|&a| theirs.iter().any(|&b| same(a, b))) {
                    confirmed += 1;
                } else if !named.iter().any(|&a| theirs.iter().any(|&b| agrees(dir, a, b, *level))) {
                    if *level == Level::State {
                        continue 'spots;
                    }
                    weak = true;
                }
            }
            out.push(Candidate { spot: s, confirmed, weak });
        }
        out.sort_by(|a, b| {
            a.weak.cmp(&b.weak).then(b.confirmed.cmp(&a.confirmed)).then(self.spots[a.spot].rank.cmp(&self.spots[b.spot].rank))
        });
        out
    }
}

/// Whether a level named in a text can be right about a spot. As in the curation, with one allowance
/// for states: "Deutschland" is often written for the Germany of the time, so it agrees with every
/// country the German states once held ground in (Liegnitz, Schlesien, Deutschland).
fn agrees(dir: &Directory, named: usize, theirs: usize, level: Level) -> bool {
    let (a, b) = (&dir.entries[named], &dir.entries[theirs]);
    if a.agrees(b, level) {
        return true;
    }
    level == Level::State && a.item == "Q183" && dir.lookup_item("Q43287").iter().any(|&reich| dir.entries[reich].agrees(b, level))
}

/// Names compare as in the directory, and a hyphen as a space ("Muster-Neustadt", "Muster Neustadt").
fn gkey(name: &str) -> String {
    // Letters that do not decompose into a base and a mark ("Łódź" written "Lodz")
    let plain: String = name
        .chars()
        .map(|c| match c {
            '-' => ' ',
            'ł' => 'l',
            'Ł' => 'L',
            'ø' => 'o',
            'Ø' => 'O',
            'đ' => 'd',
            _ => c,
        })
        .collect();
    key(&plain)
}

/// Distance in kilometres, on a sphere: enough to say whether two spots are one place.
pub fn km(a: (f64, f64), b: (f64, f64)) -> f64 {
    let (la1, lo1, la2, lo2) = (a.0.to_radians(), a.1.to_radians(), b.0.to_radians(), b.1.to_radians());
    let h = ((la2 - la1) / 2.0).sin().powi(2) + la1.cos() * la2.cos() * ((lo2 - lo1) / 2.0).sin().powi(2);
    2.0 * 6371.0 * h.sqrt().asin()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_spot_of_unknown_country_is_no_candidate_where_the_text_names_a_state() {
        let dir = Directory::shipped();
        // A source that gives a place without its country (as the Mini-GOV does outside Europe)
        let gaz = Gazetteer::parse("1\t-33.8\t150.8\tPPLX\t\t\tErfundenstadt\n", dir);
        let state: Vec<usize> = dir.lookup("Deutschland").iter().copied().filter(|&e| dir.entries[e].levels.contains(&Level::State)).collect();
        assert!(!state.is_empty());
        assert!(gaz.candidates(dir, "Erfundenstadt", &[(Level::State, state)]).is_empty());
        // Without a state in the text, the name is all there is to go by
        assert_eq!(gaz.candidates(dir, "Erfundenstadt", &[]).len(), 1);
    }
}
