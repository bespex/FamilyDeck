//! Which words keep dates from being read? Prints only words from the list below (never a word of
//! the file that is not on it), the tag path of such dates and how often: for real files.

use familydeck_core::gedcom::{self, Node, date};
use std::collections::BTreeMap;

const CANDIDATES: &[&str] = &[
    "y",
    "yes",
    "n",
    "no",
    "unknown",
    "unbekannt",
    "unbek",
    "private",
    "living",
    "lebend",
    "deceased",
    "dead",
    "verstorben",
    "gestorben",
    "tot",
    "stillborn",
    "infant",
    "child",
    "young",
    "say",
    "wft",
    "or",
    "oder",
    "abt",
    "about",
    "bef",
    "aft",
    "bet",
    "ca",
    "um",
    "vor",
    "nach",
    "ende",
    "anfang",
    "mitte",
    "frühjahr",
    "sommer",
    "herbst",
    "winter",
    "spring",
    "summer",
    "fall",
    "autumn",
    "early",
    "late",
    "mid",
    "ostern",
    "pfingsten",
    "weihnachten",
    "sonntag",
    "montag",
    "dienstag",
    "mittwoch",
    "donnerstag",
    "freitag",
    "samstag",
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
    "am",
    "pm",
    "utc",
    "gmt",
    "q1",
    "q2",
    "q3",
    "q4",
    "getauft",
    "geboren",
    "geb",
    "gest",
    "get",
    "begr",
    "begraben",
    "taufe",
    "heirat",
    "tod",
    "date",
    "datum",
    "jahr",
    "year",
    "jan",
    "feb",
    "märz",
    "bc",
    "ad",
    "n.chr",
    "v.chr",
    "circa",
    "?",
    "-",
    "–",
    "des",
    "im",
    "in",
    "on",
    "the",
    "of",
    "at",
    "und",
    "and",
    "bis",
    "von",
    "seit",
    "ab",
    "to",
    "from",
    "est",
    "cal",
    "int",
    "errechnet",
    "geschätzt",
    "wohl",
    "vermutlich",
    "wahrscheinlich",
    "probably",
    "possibly",
    "maybe",
    "evtl",
    "eventuell",
    "zwischen",
    "between",
    "before",
    "after",
    "alter",
    "age",
    "jahre",
    "years",
    "nicht",
    "not",
];

fn visit<'a>(n: &'a Node, path: &mut Vec<&'a str>, out: &mut BTreeMap<String, usize>) {
    path.push(&n.tag);
    if n.tag == "DATE" && !n.value.trim().is_empty() && date::parse(&n.value).reading == date::Reading::Text {
        let words: Vec<String> = n
            .value
            .to_lowercase()
            .split_whitespace()
            .map(|w| {
                let bare = w.trim_matches(|c: char| ",.;()".contains(c));
                if CANDIDATES.contains(&bare) {
                    bare.to_owned()
                } else {
                    w.chars()
                        .map(|c| {
                            if c.is_ascii_digit() {
                                '9'
                            } else if c.is_alphabetic() {
                                'a'
                            } else {
                                c
                            }
                        })
                        .collect()
                }
            })
            .take(6)
            .collect();
        *out.entry(format!("{:<28} {}", path.join("."), words.join(" "))).or_default() += 1;
    }
    for c in &n.children {
        visit(c, path, out);
    }
    path.pop();
}

fn main() {
    let file = std::env::args().nth(1).expect("usage: datewords <file.ged>");
    let doc = gedcom::read(&std::fs::read(file).unwrap());
    let mut out = BTreeMap::new();
    for r in doc.records.iter().filter(|r| r.tag != "HEAD") {
        visit(r, &mut Vec::new(), &mut out);
    }
    for (k, n) in out {
        println!("{n:>5}  {k}");
    }
}
