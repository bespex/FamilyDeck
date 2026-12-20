//! Places as places, not as their text (docs/orte.md). This part splits a place text and gives each
//! part the level it stands for, by its name and not by its position: files mix levels, so the second
//! part from the right is a land in one text and a landscape in the next, and reading it by position
//! turns one family into migrants between "Niedersachsen" and "Ostfriesland".
//!
//! The names come from a directory shipped with FamilyDeck (`data/place-levels.tsv`, made from Wikidata by
//! `tools/place-levels.mjs`): countries, lands and provinces of today and of history, districts and
//! landscapes. Places themselves are not in it; the first part of a text is the place.

pub mod curate;
pub mod gazetteer;
pub mod geo;
pub mod gov;
pub mod info;
pub mod mend;
pub mod rooms;

use std::collections::HashMap;
use std::sync::{Mutex, OnceLock};
use unicode_normalization::UnicodeNormalization;

/// The level a part of a place text stands for, from the widest down (docs/orte.md section 3).
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, serde::Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum Level {
    /// Ortsteil: a part of a place, a farm, a street.
    Part,
    /// Ort: town, village, parish.
    Place,
    /// Gegend: district, county, landscape.
    Region,
    /// Land: state of a federation, province, a historical state inside a country.
    Land,
    /// Staat: a country of today or of history.
    State,
}

/// An entry of the directory: one Wikidata item.
#[derive(Debug, Clone)]
pub struct Entry {
    /// The Wikidata item, e.g. "Q183".
    pub item: String,
    /// The levels it can stand for; a historical state is a state alone and a land beside a country.
    pub levels: Vec<Level>,
    /// Its first name, for showing.
    pub name: String,
    /// The countries it lies in (Wikidata items).
    pub countries: Vec<String>,
    /// What it lay in, with the years where they are known.
    pub within: Vec<Within>,
    /// A landscape (Ostfriesland), not a district: the two are separate orders and never contradict.
    pub landscape: bool,
    /// The years it existed, where known.
    pub from: Option<i32>,
    pub to: Option<i32>,
}

impl Entry {
    /// Whether two entries named at the same level can both be right about one place: the same entry, one
    /// lying in the other, a landscape beside a district, or two that never existed at the same time
    /// (a province and the land that followed it).
    pub fn agrees(&self, other: &Entry, level: Level) -> bool {
        if self.item == other.item || self.landscape != other.landscape {
            return true;
        }
        if self.within.iter().any(|w| w.item == other.item) || other.within.iter().any(|w| w.item == self.item) {
            return true;
        }
        // Two states name the same ground only within one succession: Prussia and Germany, Prussia and
        // Poland (the eastern provinces), never Prussia and Austria. A state counts with the states it
        // lay in (a grand duchy in the German Confederation). Years do not matter here: borders moved.
        if level == Level::State {
            let ground = |e: &'_ Entry| -> Vec<String> {
                std::iter::once(e.item.clone()).chain(e.countries.iter().cloned()).chain(e.within.iter().map(|w| w.item.clone())).collect()
            };
            let (a, b) = (ground(self), ground(other));
            return SUCCESSIONS.iter().any(|g| a.iter().any(|i| g.contains(&i.as_str())) && b.iter().any(|i| g.contains(&i.as_str())));
        }
        // Two districts that never existed at once are a district and its successor only where they
        // lay in the same land, or in lands that followed each other (a Prussian district and the
        // Polish one after it): a district of the 19th century far away is no predecessor
        let one_after = |w: &Within, v: &Within| {
            w.item == v.item || w.to.zip(v.from).is_some_and(|(t, f)| t <= f) || v.to.zip(w.from).is_some_and(|(t, f)| t <= f)
        };
        // (where the directory knows the land of both; without it nothing can be told)
        let known = !self.within.is_empty() && !other.within.is_empty();
        if level == Level::Region && known && !self.within.iter().any(|w| other.within.iter().any(|v| one_after(w, v))) {
            return false;
        }
        let (a0, a1) = (self.from.unwrap_or(i32::MIN), self.to.unwrap_or(i32::MAX));
        let (b0, b1) = (other.from.unwrap_or(i32::MIN), other.to.unwrap_or(i32::MAX));
        a1 <= b0 || b1 <= a0
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Within {
    pub item: String,
    pub from: Option<i32>,
    pub to: Option<i32>,
}

pub struct Directory {
    pub entries: Vec<Entry>,
    by_name: HashMap<String, Vec<usize>>,
    /// Abbreviations ("USA", "DDR", "IA"): only the right end of a text is read as one, elsewhere two
    /// capitals are as likely a district's or a parish's mark.
    by_abbr: HashMap<String, Vec<usize>>,
    /// Names of states and lands, for the near matches of section 3 (typing errors, additions), as
    /// letters: compared with every unknown part of every text, they are split into letters once.
    wide: Vec<(Vec<char>, usize)>,
    /// The near matches found so far, by key: the same unknown village name stands in many texts, and
    /// comparing it with every wide name again cost minutes on a file of 30,000 place texts (T103).
    near: Mutex<HashMap<String, Option<Vec<usize>>>>,
    by_item: HashMap<String, Vec<usize>>,
    /// The words of its names with a letter beyond ASCII, as written (`mend`)
    pub marked: Vec<(String, u32)>,
}

/// What a part of a text was found as in the directory.
struct Found {
    entries: Vec<usize>,
    /// Not the name as written but a near one: a typing error, or the first word of a longer part.
    approx: bool,
}

fn is_abbr(name: &str) -> bool {
    let letters = name.chars().filter(|c| *c != '.').count();
    (1..=5).contains(&letters) && name.chars().all(|c| c.is_uppercase() || c == '.')
}

/// The edit distance of two short strings, two swapped letters counting as one error ("Germnay");
/// `None` once it exceeds `max`.
#[cfg(test)]
fn distance(a: &str, b: &str, max: usize) -> Option<usize> {
    let (a, b): (Vec<char>, Vec<char>) = (a.chars().collect(), b.chars().collect());
    distance_chars(&a, &b, max)
}

fn distance_chars(a: &[char], b: &[char], max: usize) -> Option<usize> {
    if a.len().abs_diff(b.len()) > max {
        return None;
    }
    let mut older: Vec<usize> = vec![0; b.len() + 1];
    let mut prev: Vec<usize> = (0..=b.len()).collect();
    for i in 1..=a.len() {
        let mut row = vec![i; b.len() + 1];
        for j in 1..=b.len() {
            let cost = usize::from(a[i - 1] != b[j - 1]);
            row[j] = (prev[j] + 1).min(row[j - 1] + 1).min(prev[j - 1] + cost);
            if i > 1 && j > 1 && a[i - 1] == b[j - 2] && a[i - 2] == b[j - 1] {
                row[j] = row[j].min(older[j - 2] + 1);
            }
        }
        if row.iter().min().copied().unwrap_or(0) > max {
            return None;
        }
        older = std::mem::replace(&mut prev, row);
    }
    Some(prev[b.len()]).filter(|d| *d <= max)
}

const SHIPPED: &str = include_str!("../../data/place-levels.tsv");
/// The middle of countries and provinces of today (tools/centres.mjs): where one is marked when no
/// place of the family in it has coordinates.
const CENTRES: &str = include_str!("../../data/centres.tsv");

fn centres() -> &'static HashMap<&'static str, (f64, f64)> {
    static AT: OnceLock<HashMap<&'static str, (f64, f64)>> = OnceLock::new();
    AT.get_or_init(|| {
        CENTRES
            .lines()
            .filter(|l| !l.starts_with('#'))
            .filter_map(|l| {
                let mut c = l.split('\t');
                Some((c.next()?, (c.next()?.parse().ok()?, c.next()?.parse().ok()?)))
            })
            .collect()
    })
}

impl Directory {
    /// The directory FamilyDeck ships, read once.
    pub fn shipped() -> &'static Directory {
        static DIR: OnceLock<Directory> = OnceLock::new();
        DIR.get_or_init(|| Directory::parse(SHIPPED))
    }

    pub fn parse(text: &str) -> Directory {
        let mut entries = Vec::new();
        let mut by_name: HashMap<String, Vec<usize>> = HashMap::new();
        let mut by_abbr: HashMap<String, Vec<usize>> = HashMap::new();
        let mut wide = Vec::new();
        let mut by_item: HashMap<String, Vec<usize>> = HashMap::new();
        let mut marked = HashMap::new();
        for line in text.lines().filter(|l| !l.starts_with('#') && !l.trim().is_empty()) {
            let col: Vec<&str> = line.split('\t').collect();
            if col.len() < 5 {
                continue;
            }
            let mut levels: Vec<Level> = col[1]
                .chars()
                .filter_map(|c| match c {
                    'S' => Some(Level::State),
                    'L' => Some(Level::Land),
                    'G' | 'R' => Some(Level::Region),
                    _ => None,
                })
                .collect();
            levels.dedup();
            let landscape = col[1].contains('R') && !col[1].contains('G');
            let (from, to) =
                col.get(5).and_then(|y| y.split_once('-')).map(|(a, b)| (a.parse().ok(), b.parse().ok())).unwrap_or((None, None));
            let within = col[3]
                .split(',')
                .filter(|s| !s.is_empty())
                .map(|s| {
                    let (item, years) = s.split_once(':').unwrap_or((s, ""));
                    let (from, to) = years.split_once('-').unwrap_or(("", ""));
                    Within { item: item.into(), from: from.parse().ok(), to: to.parse().ok() }
                })
                .collect();
            let names: Vec<&str> = col[4].split('|').collect();
            for n in names.iter().filter(|n| !n.is_ascii()) {
                mend::words_of(n, &mut marked);
            }
            let i = entries.len();
            for n in &names {
                let k = key(n);
                let map = if is_abbr(n) { &mut by_abbr } else { &mut by_name };
                let list = map.entry(k.clone()).or_default();
                if !list.contains(&i) {
                    list.push(i);
                }
                if !is_abbr(n) && levels.iter().any(|l| *l >= Level::Land) && k.chars().count() >= 5 {
                    wide.push((k.chars().collect(), i));
                }
            }
            by_item.entry(col[0].to_string()).or_default().push(i);
            entries.push(Entry {
                item: col[0].into(),
                name: names.iter().find(|n| !is_abbr(n)).unwrap_or(&names[0]).to_string(),
                levels,
                landscape,
                from,
                to,
                countries: col[2].split(',').filter(|s| !s.is_empty()).map(String::from).collect(),
                within,
            });
        }
        Directory { entries, by_name, by_abbr, wide, near: Mutex::new(HashMap::new()), by_item, marked: marked.into_iter().collect() }
    }

    /// Whether an entry is a province (state, voivodeship) of today: one the map knows the middle of,
    /// or one without an end that was never a state of its own (the old ones often lack their end).
    pub fn is_province(&self, e: usize) -> bool {
        let x = &self.entries[e];
        x.levels.contains(&Level::Land) && x.to.is_none() && (centres().contains_key(x.item.as_str()) || !x.levels.contains(&Level::State))
    }

    /// The middle of a country or province of today, by its name in the directory.
    pub fn centre(&self, name: &str, level: Level) -> Option<(f64, f64)> {
        self.lookup(name)
            .iter()
            .map(|&e| &self.entries[e])
            .filter(|e| e.levels.contains(&level) && e.name == name)
            .find_map(|e| centres().get(e.item.as_str()).copied())
    }

    /// The provinces of today an entry lies in, as far as the directory knows.
    fn provinces(&self, e: usize) -> Vec<usize> {
        let (mut out, mut seen, mut next) = (Vec::new(), vec![e], vec![e]);
        while let Some(i) = next.pop() {
            for &p in self.entries[i].within.iter().flat_map(|w| self.lookup_item(&w.item)) {
                if seen.contains(&p) {
                    continue;
                }
                seen.push(p);
                if self.is_province(p) { out.push(p) } else { next.push(p) }
            }
        }
        out
    }

    /// Whether a landscape and a district lie in different provinces of today: then no place lies in
    /// both. Told only where the directory knows the provinces of both.
    pub fn lands_apart(&self, a: usize, b: usize) -> bool {
        if self.entries[a].landscape == self.entries[b].landscape {
            return false;
        }
        let (x, y) = (self.provinces(a), self.provinces(b));
        !x.is_empty() && !y.is_empty() && !x.iter().any(|p| y.contains(p))
    }

    /// Whether two entries are known to lie in one province of today: a district may stand for a
    /// landscape only then (`geo::own_district`).
    pub fn lands_together(&self, a: usize, b: usize) -> bool {
        let y = self.provinces(b);
        self.provinces(a).iter().any(|p| y.contains(p))
    }

    /// The entry of a Wikidata item.
    pub fn lookup_item(&self, item: &str) -> &[usize] {
        self.by_item.get(item).map(Vec::as_slice).unwrap_or(&[])
    }

    /// The entries a name may mean, as written (abbreviations aside).
    pub fn lookup(&self, name: &str) -> &[usize] {
        self.by_name.get(&key(name)).map(Vec::as_slice).unwrap_or(&[])
    }

    /// Finds a part: as written, without what stands in brackets, as an abbreviation at the right end;
    /// then, for states and lands only, near: the first word of a longer part ("Deutschland BRD",
    /// "Germany or Prussia") or a name with one or two typing errors. A near match is marked.
    fn find(&self, part: &str, rightmost: bool) -> Found {
        let bare: String = {
            let mut depth = 0;
            part.chars()
                .filter(|c| {
                    match c {
                        '(' | '[' => depth += 1,
                        ')' | ']' => {
                            depth -= 1;
                            return false;
                        }
                        _ => {}
                    }
                    depth == 0 && *c != '(' && *c != '['
                })
                .collect()
        };
        let bare = bare.trim();
        for t in [part.trim(), bare] {
            let exact = self.lookup(t);
            if !exact.is_empty() {
                return Found { entries: exact.to_vec(), approx: false };
            }
            if rightmost
                && is_abbr(t)
                && let Some(e) = self.by_abbr.get(&key(t))
            {
                return Found { entries: e.clone(), approx: false };
            }
        }
        let k = key(bare);
        let widest =
            |list: &[usize]| list.iter().copied().filter(|&i| self.entries[i].levels.iter().any(|l| *l >= Level::Land)).collect::<Vec<_>>();
        // The first word only when it is a word of its own, not a mark like "LK"
        if let Some(first) = k.split(' ').next().filter(|w| k.contains(' ') && w.chars().count() >= 4) {
            let e = widest(self.by_name.get(first).map(Vec::as_slice).unwrap_or(&[]));
            if !e.is_empty() {
                return Found { entries: e, approx: true };
            }
        }
        if let Some(e) = self.near_match(&k) {
            return Found { entries: e, approx: true };
        }
        Found { entries: vec![], approx: false }
    }

    /// A wide name (state or land) one or two typing errors away, remembered per key.
    fn near_match(&self, k: &str) -> Option<Vec<usize>> {
        if let Some(had) = self.near.lock().unwrap_or_else(|e| e.into_inner()).get(k) {
            return had.clone();
        }
        let found = self.near_now(k);
        self.near.lock().unwrap_or_else(|e| e.into_inner()).insert(k.to_string(), found.clone());
        found
    }

    fn near_now(&self, k: &str) -> Option<Vec<usize>> {
        let a: Vec<char> = k.chars().collect();
        let n = a.len();
        if n >= 5 {
            let max = if n >= 8 { 2 } else { 1 };
            let mut best: Option<(usize, Vec<usize>)> = None;
            for (name, i) in &self.wide {
                // Lengths further apart than the errors allowed: no need to compare the letters
                if name.len().abs_diff(n) > max {
                    continue;
                }
                if let Some(d) = distance_chars(&a, name, max) {
                    match &mut best {
                        Some((bd, list)) if d == *bd => {
                            if !list.contains(i) {
                                list.push(*i)
                            }
                        }
                        Some((bd, _)) if d > *bd => {}
                        _ => best = Some((d, vec![*i])),
                    }
                }
            }
            if let Some((_, e)) = best {
                return Some(e);
            }
        }
        None
    }

    /// The levels some entries can stand for, widest first.
    fn levels_of(&self, entries: &[usize]) -> Vec<Level> {
        let mut out: Vec<Level> = entries.iter().flat_map(|&i| self.entries[i].levels.iter().copied()).collect();
        out.sort_by(|a, b| b.cmp(a));
        out.dedup();
        out
    }

    #[cfg(test)]
    fn levels(&self, name: &str) -> Vec<Level> {
        self.levels_of(self.lookup(name))
    }
}

/// How names are compared: case, umlauts written out, accents and spacing do not count, so "Preussen"
/// finds "Preußen" and "Boehmen" finds "Böhmen".
pub fn key(name: &str) -> String {
    let lower = name.trim().to_lowercase();
    let written: String = lower.chars().fold(String::new(), |mut s, c| {
        match c {
            'ä' => s.push_str("ae"),
            'ö' => s.push_str("oe"),
            'ü' => s.push_str("ue"),
            'ß' => s.push_str("ss"),
            _ => s.push(c),
        }
        s
    });
    let plain: String = written.nfd().filter(|c| !unicode_normalization::char::is_combining_mark(*c)).collect();
    // Letters of an abbreviation belong together whether written "U. S. A.", "U.S.A." or "USA"
    let words: Vec<&str> = plain.split(|c: char| c.is_whitespace() || c == '.').filter(|w| !w.is_empty()).collect();
    let mut out = String::new();
    for (i, w) in words.iter().enumerate() {
        let joined = i > 0 && w.chars().count() == 1 && words[i - 1].chars().count() == 1;
        if i > 0 && !joined {
            out.push(' ');
        }
        out.push_str(w);
    }
    out
}

/// One part of a place text with the level found for it.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize)]
pub struct Part {
    pub text: String,
    /// `None`: unknown; it is not guessed (P6).
    pub level: Option<Level>,
    /// Entries of the directory the part means at that level; more than one when a name is ambiguous.
    #[serde(skip)]
    pub entries: Vec<usize>,
    /// The first part is the place; when the directory knows its name as a region or land, the text may
    /// name no place at all ("Ostfriesland, Deutschland"). Which one it is, merging decides (T38).
    pub could_be: Option<Level>,
    /// Found by a near name, not as written: "Prüfen" shows it.
    pub approx: bool,
}

/// Words that make a part a region or a place even when its name is unknown (docs/orte.md section 3).
/// States that followed each other on much of the same ground, by Wikidata item. One state may be in
/// several: the German Reich in the German, Polish, Czech and Russian ones (provinces that changed
/// hands). Pairs of states in no common list never follow each other.
const SUCCESSIONS: &[&[&str]] = &[
    // Germany: Holy Roman Empire, Confederations, Empire, Weimar, Nazi state, occupation, FRG, GDR, Prussia
    &["Q12548", "Q175211", "Q151624", "Q150981", "Q43287", "Q1206012", "Q41304", "Q7318", "Q2415901", "Q183", "Q16957", "Q27306", "Q38872"],
    // Austria: duchy, archduchy, empire, Austria-Hungary, republic
    &["Q12548", "Q151624", "Q3624335", "Q699964", "Q131964", "Q28513", "Q40"],
    // Poland, with the German states that held its west and north
    &["Q36", "Q1649871", "Q207272", "Q211274", "Q27306", "Q38872", "Q43287", "Q1206012", "Q41304", "Q7318", "Q12548", "Q151624"],
    // Czech lands
    &["Q213", "Q33946", "Q28513", "Q131964", "Q699964", "Q12548", "Q1206012", "Q7318"],
    // Russia, with East Prussia
    &["Q159", "Q34266", "Q15180", "Q27306", "Q38872", "Q43287", "Q1206012", "Q7318"],
    &["Q55", "Q170072"],
    &["Q142", "Q71084"],
    &["Q35", "Q756617"],
];

pub(super) const REGION_WORDS: &[&str] =
    &["kreis", "lk", "landkreis", "amt", "bezirk", "regierungsbezirk", "oberamt", "landdrostei", "county", "district", "powiat", "okres"];
pub(super) const PLACE_WORDS: &[&str] = &["kirchspiel", "gemeinde", "parish", "pfarrei", "parafia", "farnost"];
const PART_WORDS: &[&str] = &["ortsteil", "ot", "hof", "gut"];

/// A place's name without a word in front that says what kind of place it is, as written.
pub fn bare_name(name: &str) -> &str {
    match name.trim().split_once(' ') {
        Some((w, rest)) if PLACE_WORDS.contains(&key(w).as_str()) || matches!(key(w).as_str(), "stadt" | "samtgemeinde") => rest.trim(),
        _ => name.trim(),
    }
}

/// The key of a place's name without a word in front that says what kind of place it is
/// ("Gemeinde Example", "Stadt Example", "Kirchspiel Example" are Example): one place on the map.
pub fn bare_key(name: &str) -> String {
    key(bare_name(name))
}
/// Words that name a congregation or a building, not where it stands ("Evangelisch, Village, …"):
/// a part made of them alone is no place. The text itself stays in the import.
const NOT_PLACE_WORDS: &[&str] = &[
    "evangelisch",
    "evangelische",
    "evangelischer",
    "ev",
    "evang",
    "luth",
    "lutherisch",
    "lutherische",
    "katholisch",
    "katholische",
    "kath",
    "roem",
    "rk",
    "reformiert",
    "reformierte",
    "ref",
    "kirche",
    "kirchengemeinde",
    "church",
    "friedhof",
    "cemetery",
    "kapelle",
    "chapel",
    "krankenhaus",
    "hospital",
    "und",
    "st",
    "sankt",
    // The same in the other languages of the records
    "evangelical",
    "lutheran",
    "catholic",
    "reformed",
    "protestant",
    "methodist",
    "baptist",
    "presbyterian",
    "episcopal",
    "kerk",
    "kirke",
    "kyrka",
    "eglise",
    "chiesa",
    "iglesia",
    "kerkhof",
    "begraafplaats",
    "kirkegard",
    "kyrkogard",
    "graveyard",
    "burial",
    "ground",
    "and",
    "of",
    "the",
];

/// Whether a part names only a congregation or a building.
fn not_a_place(part: &str) -> bool {
    let k = key(part);
    let words: Vec<&str> = k.split(|c: char| !c.is_alphanumeric()).filter(|w| !w.is_empty()).collect();
    // A saint's name alone may be a place (Sankt Augustin): a denomination or building word must be there
    !words.is_empty()
        && words.iter().all(|w| NOT_PLACE_WORDS.contains(w))
        && words.iter().any(|w| !matches!(*w, "und" | "st" | "sankt" | "and" | "of" | "the" | "ground"))
}

fn marked(part: &str) -> Option<Level> {
    let k = key(part);
    let words: Vec<&str> = k.split(' ').collect();
    let has = |list: &[&str]| words.iter().any(|w| list.contains(w)) || list.iter().any(|m| k.starts_with(&format!("{m}-")));
    if has(PART_WORDS) && words.len() > 1 {
        Some(Level::Part)
    } else if has(PLACE_WORDS) {
        Some(Level::Place)
    } else if has(REGION_WORDS) {
        Some(Level::Region)
    } else {
        None
    }
}

/// Splits a place text and finds the level of each part, from the right: every part lies inside the
/// one to its right, so a name the directory knows at several levels takes the widest one below its
/// right neighbour. Empty parts ("Ort, , Land") are left out.
pub fn split(text: &str, dir: &Directory) -> Vec<Part> {
    let mut texts: Vec<&str> = text.split(',').map(str::trim).filter(|s| !s.is_empty()).collect();
    // A congregation or building in front of its place: the place comes first then
    while texts.len() > 1 && not_a_place(texts[0]) {
        texts.remove(0);
    }
    let n = texts.len();
    let mut out: Vec<Part> = Vec::with_capacity(n);
    // The widest level still free for the next part to the left
    let mut ceiling: Option<Level> = None;
    let below = |l: Level, c: Option<Level>| c.is_none_or(|c| l < c);
    // Every reading of the states named so far: a name below them means what lies in one of them
    let mut states: Vec<usize> = Vec::new();
    for (i, t) in texts.iter().enumerate().rev() {
        let mut found = dir.find(t, i == n - 1);
        // A name of several meanings ("Friesland": a Dutch province, a German district, a
        // landscape) means those in the state the text names, where there are any
        if !states.is_empty() {
            let inside: Vec<usize> = found
                .entries
                .iter()
                .copied()
                .filter(|&e| dir.entries[e].levels.contains(&Level::State) || in_states(dir, &dir.entries[e], &states))
                .collect();
            if !inside.is_empty() {
                found.entries = inside;
            }
        }
        // Inside the text an abbreviation counts only when it lies in the part to its right ("NDS, D"):
        // two or three capitals are too often something else ("IA, Deutschland")
        if found.entries.is_empty()
            && is_abbr(t)
            && let Some(right) = out.last().filter(|p| !p.entries.is_empty())
            && let Some(cands) = dir.by_abbr.get(&key(t))
        {
            let items: Vec<&str> = right.entries.iter().map(|&e| dir.entries[e].item.as_str()).collect();
            let inside = |e: &Entry| e.countries.iter().chain(e.within.iter().map(|w| &w.item)).any(|c| items.contains(&c.as_str()));
            found.entries = cands.iter().copied().filter(|&e| inside(&dir.entries[e])).collect();
        }
        let known = dir.levels_of(&found.entries);
        // A landscape beside a district: the two are separate orders ("Ostfriesland, Hannover, …"
        // read with Hannover as a district), so the landscape may stand at the district's level
        let landscape =
            ceiling == Some(Level::Region) && !found.entries.is_empty() && found.entries.iter().all(|&e| dir.entries[e].landscape);
        let fitting = known.iter().copied().find(|&l| below(l, ceiling) || (landscape && l == Level::Region));
        let entries = |l: Level| found.entries.iter().copied().filter(|&e| dir.entries[e].levels.contains(&l)).collect::<Vec<_>>();
        let mut part = Part { text: (*t).into(), level: None, entries: vec![], could_be: None, approx: false };
        if i == 0 && n > 1 {
            // The first part is the place, unless a word says it is a part of one
            part.level = Some(if marked(t) == Some(Level::Part) { Level::Part } else { Level::Place });
            if let Some(l) = fitting {
                part.could_be = Some(l);
                part.entries = entries(l);
            }
        } else if let Some(l) = fitting {
            part.level = Some(l);
            part.entries = entries(l);
            part.approx = found.approx;
        } else if let Some(l) = marked(t).filter(|&l| below(l, ceiling)) {
            part.level = Some(l);
        } else if i == 0 {
            // A single part the directory does not know: a place
            part.level = Some(Level::Place);
        }
        if let Some(l) = part.level {
            ceiling = Some(l);
        }
        if part.level == Some(Level::State) {
            states.extend(part.entries.iter().copied());
        }
        out.push(part);
    }
    out.reverse();
    narrow_states(dir, &mut out);
    // A farm or a street first: the next part is its place, whether the directory knows it or not
    if out.len() > 1 && out[0].level == Some(Level::Part) && out[1].level.is_none() {
        out[1].level = Some(Level::Place);
    }
    out
}

/// Whether an entry lies in one of the states: in its country, or in a state of the same succession
/// (a Prussian province in Germany). An entry without a known country lies anywhere.
fn in_states(dir: &Directory, e: &Entry, states: &[usize]) -> bool {
    e.countries.is_empty()
        || e.countries.iter().chain(e.within.iter().map(|w| &w.item)).any(|c| {
            states.iter().any(|&s| {
                let s = dir.entries[s].item.as_str();
                c == s || SUCCESSIONS.iter().any(|g| g.contains(&c.as_str()) && g.contains(&s))
            })
        })
}

/// A state's name of several meanings ("Österreich": the republic, the empire, the archduchy) means
/// the state the lands and districts of the text lie in; where they say nothing, the state of that
/// name that exists today. A historical state counts where the text names it so, or where what it
/// names lay in it ("Brünn, Mähren, Österreich").
fn narrow_states(dir: &Directory, parts: &mut [Part]) {
    let below: Vec<usize> =
        parts.iter().filter(|p| matches!(p.level, Some(Level::Land | Level::Region))).flat_map(|p| p.entries.iter().copied()).collect();
    for p in parts.iter_mut().filter(|p| p.level == Some(Level::State) && p.entries.len() > 1) {
        let holds = |s: usize, e: usize| {
            let (s, e) = (&dir.entries[s].item, &dir.entries[e]);
            e.countries.contains(s) || e.within.iter().any(|w| &w.item == s)
        };
        let present = |of: &[usize]| -> Vec<usize> { of.iter().copied().filter(|&s| dir.entries[s].to.is_none()).collect() };
        let fitting: Vec<usize> = p.entries.iter().copied().filter(|&s| below.iter().any(|&e| holds(s, e))).collect();
        // Of the fitting ones, and of all where none fits, the present state goes first
        let pool = if fitting.is_empty() { p.entries.clone() } else { fitting };
        let today = present(&pool);
        p.entries = if today.is_empty() { pool } else { today };
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn a_state_names_its_present_state_and_its_lands_lie_in_it() {
        let dir = Directory::shipped();
        let state = |text: &str| -> Vec<String> {
            let parts = split(text, dir);
            parts
                .iter()
                .find(|p| p.level == Some(Level::State))
                .map(|p| p.entries.iter().map(|&e| dir.entries[e].item.clone()).collect())
                .unwrap_or_default()
        };
        // Today's republic where nothing else is said, so it contradicts Germany
        assert_eq!(state("Erfundenhof, Österreich"), vec!["Q40".to_string()]);
        // A name of several meanings below a state: the one in that state
        let friesland = &split("Erfundenhof, Friesland, Germany", dir)[1];
        assert!(
            friesland.entries.iter().all(|&e| dir.entries[e].countries.iter().any(|c| c == "Q183") || dir.entries[e].countries.is_empty()),
            "{friesland:?}"
        );
    }

    #[test]
    fn a_congregation_in_front_of_its_village_is_no_place() {
        let dir = Directory::shipped();
        let parts = split("Evangelisch, Erfundendorf, Hannover, Preußen", dir);
        assert_eq!(parts[0].text, "Erfundendorf");
        assert_eq!(parts[0].level, Some(Level::Place));
        assert_eq!(split("Ev.-luth. Kirche, Erfundendorf", dir)[0].text, "Erfundendorf");
        // A saint's name is a place; a single part stays what it is
        assert_eq!(split("Sankt Augustin, Deutschland", dir)[0].text, "Sankt Augustin");
        assert_eq!(split("Evangelisch", dir)[0].text, "Evangelisch");
    }

    use super::*;

    #[test]
    fn keys_ignore_case_umlauts_and_accents() {
        assert_eq!(key(" Preußen "), key("PREUSSEN"));
        assert_eq!(key("Böhmen"), key("Boehmen"));
        assert_eq!(key("Kraków"), key("krakow"));
        assert_eq!(key("St.  Johann"), "st johann");
        assert_eq!(key("U. S. A."), key("USA"));
    }

    #[test]
    fn distance_counts_swaps_as_one() {
        assert_eq!(distance("germnay", "germany", 2), Some(1));
        assert_eq!(distance("gemany", "germany", 2), Some(1));
        assert_eq!(distance("abc", "xyz", 2), None);
    }

    #[test]
    fn near_names_of_states_are_found_and_marked() {
        let d = Directory::shipped();
        let germany = d.lookup("Deutschland")[0];
        for typo in ["Deutchland", "Germnay", "Deutschland BRD", "Deutschland (heute)", "Allemagne"] {
            let p = &split(&format!("Musterfehn, {typo}"), d)[1];
            assert_eq!(p.level, Some(Level::State), "{typo}");
            assert!(p.entries.contains(&germany), "{typo}");
        }
        assert!(split("Musterfehn, Deutchland", d)[1].approx);
        assert!(!split("Musterfehn, Deutschland (heute)", d)[1].approx);
        // An abbreviation counts at the right end only
        assert_eq!(split("Musterfehn, IA", d)[1].level, Some(Level::Land));
        assert_eq!(split("Musterfehn, IA, Deutschland", d)[1].level, None);
    }

    #[test]
    fn the_shipped_directory_reads() {
        let d = Directory::shipped();
        assert!(d.entries.len() > 2000, "{}", d.entries.len());
        assert!(d.levels("Deutschland").contains(&Level::State));
        assert!(d.levels("Westfalen").contains(&Level::Land));
        assert!(d.levels("Westfalen").contains(&Level::Region));
    }
}
