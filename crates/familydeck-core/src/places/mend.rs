//! Characters lost before the file came here: a program wrote U+FFFD ("�") for every letter it could
//! not convert, so "München" stands as "M�nchen". The bytes cannot bring them back, but the place
//! directories know the names: where exactly one word of theirs fits, with a letter beyond ASCII at
//! each lost one, the word is found again. The file stays as it is (D2); the places use the mended text.

use super::Directory;
use super::gazetteer::Gazetteer;
use std::collections::HashMap;

const LOST: char = '\u{FFFD}';

/// Words shorter than this are left alone: too many names fit them.
const MIN_LEN: usize = 4;

/// Of several words that fit, the most frequent is taken where it is this many times as frequent as
/// the next: "Tübingen" stands thousands of times in the directories, "Täbingen" twice.
const LEAD: u32 = 5;

/// The words of a name that carry a letter beyond ASCII, counted, for the vocabulary.
pub fn words_of(name: &str, into: &mut HashMap<String, u32>) {
    for w in name.split(|c: char| !c.is_alphanumeric()) {
        if !w.is_ascii() && w.chars().count() >= MIN_LEN {
            *into.entry(w.to_owned()).or_default() += 1;
        }
    }
}

/// Words of German place texts with umlauts that no place carries as its name: titles and offices
/// written beside a place, and the first parts of names ("Süd" in "Südmähren").
const COMMON: &[&str] = &[
    "Süd",
    "Groß",
    "Größ",
    "Schloß",
    "Gräfin",
    "König",
    "Königin",
    "Königreich",
    "Kämmerer",
    "für",
    "Äbtissin",
    "Ältere",
    "Jüngere",
    "Brücke",
    "Ehrenbürger",
    "zunächst",
    "Fürst",
    "Fürstin",
    "Fürstentum",
    "Herzogtum",
    "Kloster",
    "Mühle",
    "Höhe",
    "Straße",
    "Gemeinde",
    "Kirchspiel",
    "Bürgermeister",
    "gefallen",
    "bei",
    "über",
    "Länder",
    "Österreich",
];

/// A word with every letter beyond ASCII (and every lost one) as U+FFFD, the rest in lower case:
/// a damaged word and the words it may have been look the same.
fn shape(word: &str) -> String {
    word.chars().map(|c| if c.is_ascii() { c.to_ascii_lowercase() } else { LOST }).collect()
}

/// The words of the place directories, by their shape.
pub struct Words {
    /// Shape → the words of that shape and how often the directories write them
    by_shape: HashMap<String, Vec<(String, u32)>>,
}

impl Words {
    pub fn new<'a>(lists: impl IntoIterator<Item = &'a [(String, u32)]>) -> Words {
        let mut by_shape: HashMap<String, Vec<(String, u32)>> = HashMap::new();
        for (w, n) in lists.into_iter().flatten() {
            let list = by_shape.entry(shape(w)).or_default();
            match list.iter_mut().find(|x| x.0.to_lowercase() == w.to_lowercase()) {
                Some(x) => x.1 += n,
                None => list.push((w.clone(), *n)),
            }
        }
        Words { by_shape }
    }

    /// From the shipped directory, the gazetteers in use and the common words.
    pub fn of(dir: &Directory, sources: &[&Gazetteer]) -> Words {
        let common: Vec<(String, u32)> = COMMON.iter().map(|w| (w.to_string(), 100)).collect();
        Words::new(
            std::iter::once(dir.marked.as_slice())
                .chain(sources.iter().map(|g| g.marked.as_slice()))
                .chain(std::iter::once(common.as_slice())),
        )
    }

    /// A word joined of two ("Südmähren", "Nordmähren"): a first part as written or found again,
    /// and a second part found again as a word of its own.
    fn joined(&self, damaged: &str) -> Option<String> {
        let chars: Vec<char> = damaged.chars().collect();
        (3..chars.len().saturating_sub(MIN_LEN - 1)).find_map(|k| {
            let head: String = chars[..k].iter().collect();
            let tail: String = chars[k..].iter().collect();
            let head = if head.contains(LOST) { self.word(&head)? } else { head };
            // The second part stands capitalised as a word of its own
            let mut cap = tail.chars();
            let first = cap.next()?;
            let own: String = first.to_uppercase().chain(cap).collect();
            if !own.contains(LOST) {
                return None;
            }
            let found = self.word(&own)?;
            let mut f = found.chars();
            let lead = f.next()?;
            // The second part's first letter as the joined word writes it: small
            let lead: String = if first == LOST { lead.to_lowercase().collect() } else { first.to_string() };
            Some(format!("{head}{lead}{}", f.as_str()))
        })
    }

    /// The word a damaged word was: letters it kept stay, each lost one becomes the letter of the
    /// only fitting word, or of the one far more frequent than the others. None where no word fits
    /// or several about as often.
    fn word(&self, damaged: &str) -> Option<String> {
        let fits = |cand: &&(String, u32)| {
            damaged.chars().zip(cand.0.chars()).all(|(d, c)| d == LOST || d.is_ascii() || d.to_lowercase().eq(c.to_lowercase()))
        };
        let mut found: Vec<&(String, u32)> = self.by_shape.get(&shape(damaged))?.iter().filter(fits).collect();
        found.sort_by_key(|a| std::cmp::Reverse(a.1));
        let best = found.first()?;
        if found.get(1).is_some_and(|next| best.1 < LEAD * next.1) {
            return None;
        }
        Some(damaged.chars().zip(best.0.chars()).map(|(d, c)| if d == LOST { c } else { d }).collect())
    }

    /// A text with the words found again that can be; and how many lost characters stay lost.
    pub fn mend(&self, text: &str) -> (String, usize) {
        if !text.contains(LOST) {
            return (text.to_owned(), 0);
        }
        let mut out = String::with_capacity(text.len());
        let mut word = String::new();
        let mut left = 0;
        let mut flush = |word: &mut String, out: &mut String| {
            if word.contains(LOST) {
                match (word.chars().count() >= MIN_LEN).then(|| self.word(word).or_else(|| self.joined(word))).flatten() {
                    Some(w) => out.push_str(&w),
                    None => {
                        left += word.chars().filter(|&c| c == LOST).count();
                        out.push_str(word);
                    }
                }
            } else {
                out.push_str(word);
            }
            word.clear();
        };
        for c in text.chars() {
            if c.is_alphanumeric() || c == LOST {
                word.push(c);
            } else {
                flush(&mut word, &mut out);
                out.push(c);
            }
        }
        flush(&mut word, &mut out);
        (out, left)
    }
}

/// The words a mended text found again, damaged → found, from a text and its mended form (they
/// have the same characters but the lost ones).
pub fn learn(text: &str, mended: &str, into: &mut HashMap<String, String>) {
    let split = |t: &str| t.split(|c: char| !(c.is_alphanumeric() || c == LOST)).map(str::to_owned).collect::<Vec<_>>();
    for (d, m) in split(text).into_iter().zip(split(mended)) {
        if d != m && d.contains(LOST) {
            into.insert(d, m);
        }
    }
}

/// What the place texts of a project found again, as `learn` gives it, and how many texts it is.
/// Stored by the curation in `geo_text.mended`; the views and the export put it in.
pub fn learnt(conn: &rusqlite::Connection) -> crate::Result<(HashMap<String, String>, usize)> {
    let mut learnt = HashMap::new();
    let mut texts = 0;
    let mut stmt = conn.prepare("SELECT i.text, t.mended FROM geo_text t JOIN imp_place i ON i.entity = t.text WHERE t.mended IS NOT NULL")?;
    for row in stmt.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))? {
        let (text, mended) = row?;
        learn(&text, &mended, &mut learnt);
        texts += 1;
    }
    Ok((learnt, texts))
}

/// A text with the words learnt put in (the parts of a text, its name in a view).
pub fn apply(text: &str, learnt: &HashMap<String, String>) -> String {
    if !text.contains(LOST) || learnt.is_empty() {
        return text.to_owned();
    }
    let mut out = String::with_capacity(text.len());
    let mut word = String::new();
    for c in text.chars().chain(std::iter::once('\0')) {
        if c.is_alphanumeric() || c == LOST {
            word.push(c);
            continue;
        }
        out.push_str(learnt.get(&word).map_or(word.as_str(), String::as_str));
        word.clear();
        if c != '\0' {
            out.push(c);
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn words(list: &[&str]) -> Words {
        let mut set = HashMap::new();
        for w in list {
            words_of(w, &mut set);
        }
        let v: Vec<(String, u32)> = set.into_iter().collect();
        Words::new([v.as_slice()])
    }

    #[test]
    fn a_lost_letter_is_found_where_one_word_fits() {
        let w = words(&["München", "Österreich", "Großbritannien", "Niederösterreich", "Bayern"]);
        assert_eq!(w.mend("M\u{FFFD}nchen, Stadt M\u{FFFD}nchen, Bayern"), ("München, Stadt München, Bayern".into(), 0));
        assert_eq!(w.mend("\u{FFFD}sterreich"), ("Österreich".into(), 0));
        assert_eq!(w.mend("Gro\u{FFFD}britannien"), ("Großbritannien".into(), 0));
        assert_eq!(w.mend("Nieder\u{FFFD}sterreich"), ("Niederösterreich".into(), 0));
    }

    #[test]
    fn where_several_words_or_none_fit_the_text_stays() {
        let w = words(&["Mühle", "Möhle"]);
        assert_eq!(w.mend("M\u{FFFD}hle"), ("M\u{FFFD}hle".into(), 1));
        // One far more frequent than the other wins
        let w = words(&["Tübingen", "Tübingen", "Tübingen", "Tübingen", "Tübingen", "Täbingen"]);
        assert_eq!(w.mend("T\u{FFFD}bingen").0, "Tübingen");
        // Joined words: both parts found again
        let w = Words::new([[("Mähren".to_string(), 1), ("Süd".to_string(), 1)].as_slice()]);
        assert_eq!(w.mend("S\u{FFFD}dm\u{FFFD}hren").0, "Südmähren");
        assert_eq!(w.mend("Nordm\u{FFFD}hren").0, "Nordmähren");
        assert_eq!(w.mend("Unbekannt\u{FFFD}dorf"), ("Unbekannt\u{FFFD}dorf".into(), 1));
        // An ASCII letter never stands for a lost one, and a kept letter must agree
        let w = words(&["Mönchen"]);
        assert_eq!(w.mend("M\u{FFFD}nchen").1, 0);
        assert_eq!(w.mend("Mo\u{FFFD}chen").1, 1);
    }

    #[test]
    fn what_a_text_found_again_is_put_into_its_parts() {
        let mut learnt = HashMap::new();
        learn("M\u{FFFD}nchen, Bayern", "München, Bayern", &mut learnt);
        assert_eq!(apply("Stadt M\u{FFFD}nchen", &learnt), "Stadt München");
    }
}
