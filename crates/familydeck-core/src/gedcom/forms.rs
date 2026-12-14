//! One form for what the versions of GEDCOM write differently (docs/gedcom.md, section 2), settled on
//! the record tree before its meaning is read: the doubled `@` of 5.5.1, and the renamed tags, lists
//! of values and added lines of 7.0. Everything above reads a 7.0 file like its 5.5.1 counterpart.
//! The original lines are untouched: `imp_raw` and the corrected copy come from the file's text.

use super::records::{Document, Node};
use crate::media::percent_decode;

/// 7.0: a pointer that says "there is one, but not in this file".
const VOID: &str = "@VOID@";

pub fn settle(doc: &mut Document) {
    let seven = doc.head().and_then(|h| h.at(&["GEDC", "VERS"])).is_some_and(|v| v.starts_with('7'));
    for record in &mut doc.records {
        if seven {
            settle_seven(record, "");
        } else {
            plain_at(record);
        }
    }
}

/// 5.5.1 doubles every `@` of a text (`anna@@example.org`). A value that would turn into a pointer
/// stays as written: it is text, and must not point anywhere.
fn plain_at(n: &mut Node) {
    if n.value.contains("@@") {
        let written = std::mem::take(&mut n.value);
        n.value = written.replace("@@", "@");
        if n.pointer().is_some() {
            n.value = written;
        }
    }
    n.children.iter_mut().for_each(plain_at);
}

/// 7.0 doubles only an `@` at the start of a line; the lines of a `CONT` are joined by now.
fn plain_at_start(value: &str) -> String {
    value.split('\n').map(|l| if l.starts_with("@@") { &l[1..] } else { l }).collect::<Vec<_>>().join("\n")
}

fn settle_seven(n: &mut Node, parent: &str) {
    if n.value.trim() == VOID {
        n.value.clear();
    } else if n.value.contains("@@") {
        let plain = plain_at_start(&n.value);
        let written = std::mem::replace(&mut n.value, plain);
        if n.pointer().is_some() {
            n.value = written;
        }
    }
    if n.tag == "SNOTE" {
        n.tag = "NOTE".to_owned();
    }
    match (parent, n.tag.as_str()) {
        // What 5.5.1 writes as `INT 1852 (laut Taufbuch)`, or as `(Ostern)` without a date
        (_, "DATE" | "SDATE") => {
            if let Some(phrase) = take_phrase(n) {
                let date = n.value.trim();
                let calendar = date.split(' ').next().is_some_and(|w| matches!(w, "GREGORIAN" | "JULIAN" | "HEBREW" | "FRENCH_R"));
                // The calendar has to stand first to be recognised
                n.value = match (date.is_empty(), calendar) {
                    (true, _) => format!("({phrase})"),
                    (_, true) => format!("{date} ({phrase})"),
                    _ => format!("INT {date} ({phrase})"),
                };
            }
        }
        (_, "AGE") if n.value.trim().is_empty() => n.value = take_phrase(n).unwrap_or_default(),
        // Lists of values are upper case in 7.0; what the list lacks stands in the phrase
        ("NAME", "TYPE") | (_, "MEDI" | "PEDI") => {
            let other = if n.value.trim() == "OTHER" { take_phrase(n) } else { None };
            n.value = other.unwrap_or_else(|| n.value.to_lowercase());
        }
        ("FILE", "FORM") => n.value = format_of(&n.value),
        // A local file is written as a web address is, with `%20` for a blank; `file:` is read later
        ("OBJE", "FILE") if !n.value.contains(':') => n.value = percent_decode(&n.value),
        _ => {}
    }
    let tag = n.tag.clone();
    // Nobody to link to. Only a citation says something without its record (page, quotes)
    n.children.retain(|c| {
        c.value.trim() != VOID || !matches!(c.tag.as_str(), "HUSB" | "WIFE" | "CHIL" | "FAMC" | "FAMS" | "OBJE" | "SNOTE" | "REPO")
    });
    n.children.iter_mut().for_each(|c| settle_seven(c, &tag));
}

fn take_phrase(n: &mut Node) -> Option<String> {
    let at = n.children.iter().position(|c| c.tag == "PHRASE")?;
    Some(plain_at_start(n.children.remove(at).value.trim())).filter(|v| !v.is_empty())
}

/// `image/jpeg` → `jpg`, as 5.5.1 names formats.
fn format_of(value: &str) -> String {
    let Some((_, kind)) = value.trim().split_once('/') else { return value.to_owned() };
    let kind = kind.split(';').next().unwrap_or(kind).trim().to_lowercase();
    match kind.as_str() {
        "jpeg" => "jpg",
        "tiff" => "tif",
        "plain" => "txt",
        "mpeg" => "mp3",
        "svg+xml" => "svg",
        "quicktime" => "mov",
        other => other.trim_start_matches("x-"),
    }
    .to_owned()
}
