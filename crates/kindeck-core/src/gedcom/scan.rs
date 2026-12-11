//! What the project and the media view need from a file before the full import (E2) exists: header,
//! counts, people's names and every `FILE` inside an `OBJE`, inline (RootsMagic) or as a record that
//! people point to (Ancestry). Read from the record tree, so it shares the reader's tolerance.

use super::Encoding;
use super::date::{self, Reading};
use super::dialect::Id as Dialect;
use super::records::{Document, Node, Problem, read};
use serde::Serialize;
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Header {
    /// `HEAD.SOUR`, the program's id, and its `NAME` if given.
    pub source: Option<String>,
    pub source_name: Option<String>,
    pub source_version: Option<String>,
    /// `HEAD.GEDC.VERS`
    pub gedcom_version: Option<String>,
    /// `HEAD.CHAR` as written in the file
    pub charset: Option<String>,
    /// How KinDeck actually decoded the bytes
    pub encoding: Encoding,
    pub line_endings: &'static str,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Person {
    pub xref: String,
    /// The first `NAME`, slashes around the surname removed.
    pub name: String,
}

/// A family's partners (`HUSB`, `WIFE`), so media of a family can name it.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Family {
    pub xref: String,
    pub partners: Vec<String>,
}

/// One `FILE` line inside an `OBJE`.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MediaRef {
    /// The text exactly as in the file (after CONC/CONT); the key for redirections in media.json.
    pub file: String,
    pub form: Option<String>,
    pub title: Option<String>,
    /// Records (people, families, sources) the medium belongs to.
    pub owners: Vec<String>,
    /// `_PRIM Y`: the main picture of its owner (Ancestry, RootsMagic).
    pub primary: bool,
    pub line: usize,
}

/// How the dates of a file were read (docs/gedcom.md, section 3).
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Dates {
    pub total: usize,
    /// In the form of the standard.
    pub standard: usize,
    /// Written another way (German months, numbers, "um"), understood all the same.
    pub tolerant: usize,
    /// Kept as text; one year could be read out of it.
    pub text_with_year: usize,
    /// Kept as text; the event counts as undated.
    pub text: usize,
    /// The first lines whose date stayed text.
    pub text_lines: Vec<usize>,
    /// The earliest and the latest year an event of a person or family names.
    pub years: Option<(i32, i32)>,
}

/// What the meaning layer made of the file (docs/gedcom.md, section 2), in numbers.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Meaning {
    /// Events and facts of people and families.
    pub events: usize,
    /// Of these, how many say that someone moved.
    pub moves: usize,
    /// Pieces of evidence at people, names, events and families.
    pub citations: usize,
    /// Tags from the source program.
    pub tags: usize,
    /// Lines with a tag that is known and only kept.
    pub kept: usize,
    /// Lines with a tag nobody knows.
    pub unknown: usize,
    /// Unknown tags and how often, most frequent first; wherever in a record they stand.
    pub unknown_tags: Vec<(String, usize)>,
    pub unknown_lines: Vec<usize>,
}

fn meaning(doc: &Document) -> Meaning {
    let t = super::meaning::interpret(doc);
    let events = || t.people.iter().flat_map(|p| &p.events).chain(t.families.iter().flat_map(|f| &f.events));
    let citations = t.people.iter().map(|p| p.citations.len() + p.names.iter().map(|n| n.citations.len()).sum::<usize>()).sum::<usize>()
        + t.families.iter().map(|f| f.citations.len()).sum::<usize>()
        + events().map(|e| e.citations.len()).sum::<usize>();
    let mut by_tag: HashMap<&str, usize> = HashMap::new();
    for (path, n) in &t.reading.unknown {
        *by_tag.entry(path.rsplit('.').next().unwrap_or(path)).or_default() += n;
    }
    let mut unknown_tags: Vec<_> = by_tag.into_iter().map(|(k, n)| (k.to_owned(), n)).collect();
    unknown_tags.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(&b.0)));
    Meaning {
        events: events().count(),
        moves: events().filter(|e| e.kind.is_move()).count(),
        citations,
        tags: t.tags.len(),
        kept: t.reading.kept.values().sum(),
        unknown: t.reading.unknown.values().sum(),
        unknown_tags,
        unknown_lines: t.reading.unknown_lines.clone(),
    }
}

/// At most this many lines of unread dates are kept.
const DATE_LINES_KEPT: usize = 50;

/// Collects the dates below `n`. Change stamps (`CHAN`) are dates of the program, not of the family;
/// `events` is true while the dates belong to the life of a person or family, not to a source or medium.
fn dates(n: &Node, events: bool, out: &mut Dates) {
    if n.tag == "DATE" && !n.value.trim().is_empty() {
        let d = date::parse(&n.value);
        out.total += 1;
        match (d.reading, d.first) {
            (Reading::Standard, _) => out.standard += 1,
            (Reading::Tolerant, _) => out.tolerant += 1,
            (Reading::Text, Some(_)) => out.text_with_year += 1,
            (Reading::Text, None) => out.text += 1,
        }
        if d.reading == Reading::Text && out.text_lines.len() < DATE_LINES_KEPT {
            out.text_lines.push(n.line);
        }
        if events && d.reading != Reading::Text {
            for y in [d.first, d.second].into_iter().flatten().map(|p| p.year) {
                out.years = Some(out.years.map_or((y, y), |(a, b)| (a.min(y), b.max(y))));
            }
        }
    }
    for c in n.children.iter().filter(|c| c.tag != "CHAN") {
        dates(c, events && !matches!(c.tag.as_str(), "SOUR" | "OBJE" | "NOTE"), out);
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Scan {
    pub header: Header,
    pub dialect: Dialect,
    pub lines: usize,
    pub people: Vec<Person>,
    pub families: usize,
    pub family_partners: Vec<Family>,
    pub sources: usize,
    pub notes: usize,
    pub repositories: usize,
    pub media_records: usize,
    pub media: Vec<MediaRef>,
    /// Tags starting with `_` and how often they occur; the report lists them (D6).
    pub custom_tags: Vec<(String, usize)>,
    pub dates: Dates,
    pub meaning: Meaning,
    pub problems: Vec<Problem>,
    pub problem_count: usize,
    /// Each kind of problem and how often, most frequent first.
    pub problem_kinds: Vec<(&'static str, usize)>,
    /// Lines over 255 characters and bytes without meaning: noticed, not a problem of the structure.
    pub long_lines: usize,
    pub undecodable: usize,
    /// False if the file has neither a header nor a single record with an id.
    pub is_gedcom: bool,
}

pub fn scan(bytes: &[u8]) -> Scan {
    of(&read(bytes))
}

/// The scan of a file that is already read.
pub fn of(doc: &Document) -> Scan {
    let head = doc.head();
    let at = |path: &[&str]| head.and_then(|h| h.at(path)).map(str::to_owned);
    let header = Header {
        source: at(&["SOUR"]),
        source_name: at(&["SOUR", "NAME"]),
        source_version: at(&["SOUR", "VERS"]),
        gedcom_version: at(&["GEDC", "VERS"]),
        charset: at(&["CHAR"]),
        encoding: doc.encoding,
        line_endings: doc.line_endings,
    };
    let dialect = Dialect::of(header.source.as_deref());
    let mut problem_kinds: Vec<_> = doc.report.kinds.iter().map(|(k, n)| (*k, *n)).collect();
    problem_kinds.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(b.0)));
    let mut s = Scan {
        header,
        dialect,
        lines: doc.lines,
        people: Vec::new(),
        families: 0,
        family_partners: Vec::new(),
        sources: 0,
        notes: 0,
        repositories: 0,
        media_records: 0,
        media: Vec::new(),
        custom_tags: Vec::new(),
        dates: Dates::default(),
        meaning: meaning(doc),
        problems: doc.report.problems.clone(),
        problem_count: doc.report.problem_count,
        problem_kinds,
        long_lines: doc.report.long_lines,
        undecodable: doc.report.undecodable,
        is_gedcom: doc.is_gedcom(),
    };
    let mut custom: HashMap<&str, usize> = HashMap::new();
    // OBJE record → records that point to it
    let mut pointers: HashMap<&str, Vec<String>> = HashMap::new();
    // Files of OBJE records wait for the pointers: their owners
    let mut from_records: Vec<(&str, MediaRef)> = Vec::new();

    for record in &doc.records {
        let xref = record.xref.clone().unwrap_or_default();
        match record.tag.as_str() {
            "HEAD" => continue,
            "INDI" => {
                s.people.push(Person { xref: xref.clone(), name: record.child("NAME").map(|n| clean_name(&n.value)).unwrap_or_default() })
            }
            "FAM" => {
                s.families += 1;
                let partners =
                    record.children.iter().filter(|c| c.tag == "HUSB" || c.tag == "WIFE").map(|c| c.value.trim().to_owned()).collect();
                s.family_partners.push(Family { xref: xref.clone(), partners });
            }
            "SOUR" => s.sources += 1,
            "NOTE" => s.notes += 1,
            "REPO" => s.repositories += 1,
            "OBJE" => s.media_records += 1,
            _ => {}
        }
        // Records of a program's own (`_EVDEF` of RootsMagic) use DATE for other things than dates
        if !record.tag.starts_with('_') {
            dates(record, matches!(record.tag.as_str(), "INDI" | "FAM"), &mut s.dates);
        }
        for n in record.walk() {
            if n.tag.starts_with('_') {
                *custom.entry(n.tag.as_str()).or_default() += 1;
            }
            if n.tag != "OBJE" {
                continue;
            }
            if let Some(target) = n.pointer() {
                if n.line != record.line && record.xref.is_some() {
                    pointers.entry(target).or_default().push(xref.clone());
                }
                continue;
            }
            let own = n.line == record.line;
            for file in files(n, if own { None } else { record.xref.as_deref() }) {
                match (own, record.xref.as_deref()) {
                    (true, Some(rec)) => from_records.push((rec, file)),
                    _ => s.media.push(file),
                }
            }
        }
    }
    for (rec, mut m) in from_records {
        m.owners = pointers.get(rec).cloned().unwrap_or_default();
        s.media.push(m);
    }
    s.media.sort_by_key(|m| m.line);

    let mut custom: Vec<_> = custom.into_iter().map(|(k, n)| (k.to_owned(), n)).collect();
    custom.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(&b.0)));
    s.custom_tags = custom;
    s
}

/// The files of one `OBJE` block. Title and format stand under the file (5.5.1) or under the block
/// (5.5, RootsMagic), where they hold for every file that has none of its own.
fn files(obje: &Node, owner: Option<&str>) -> Vec<MediaRef> {
    let block_title =
        obje.walk().skip(1).filter(|n| n.tag == "TITL").find(|t| !obje.all("FILE").any(|f| f.children.iter().any(|c| std::ptr::eq(c, *t))));
    let primary = obje.walk().any(|n| n.tag == "_PRIM" && n.value.trim().eq_ignore_ascii_case("y"));
    obje.all("FILE")
        .map(|f| MediaRef {
            file: f.value.clone(),
            form: f.at(&["FORM"]).or(obje.at(&["FORM"])).map(str::to_lowercase),
            title: f.at(&["TITL"]).or(block_title.map(|t| t.value.trim())).map(str::to_owned),
            owners: owner.iter().map(|o| (*o).to_owned()).collect(),
            primary,
            line: f.line,
        })
        .collect()
}

/// "Anna Maria /Schulte/" → "Anna Maria Schulte"
fn clean_name(raw: &str) -> String {
    raw.replace('/', " ").split_whitespace().collect::<Vec<_>>().join(" ")
}

#[cfg(test)]
mod tests {
    use super::*;

    const INLINE: &str = "0 HEAD\r\n1 SOUR RootsMagic\r\n2 NAME RootsMagic\r\n1 GEDC\r\n2 VERS 5.5.1\r\n1 CHAR UTF-8\r\n\
0 @I1@ INDI\r\n1 NAME Anna /Beispiel/\r\n1 OBJE\r\n2 FILE Medien\\Anna.jpg\r\n2 FORM jpg\r\n2 TITL Porträt\r\n2 _PRIM Y\r\n\
1 BIRT\r\n2 OBJE\r\n3 FILE Medien\\Taufe.pdf\r\n3 FORM pdf\r\n0 @F1@ FAM\r\n1 WIFE @I1@\r\n0 TRLR\r\n";

    #[test]
    fn inline_media_with_owner_title_and_form() {
        let s = scan(INLINE.as_bytes());
        assert_eq!(s.dialect, Dialect::RootsMagic);
        assert_eq!(s.header.gedcom_version.as_deref(), Some("5.5.1"));
        assert_eq!(s.header.line_endings, "crlf");
        assert_eq!(s.people[0].name, "Anna Beispiel");
        assert_eq!(s.families, 1);
        assert_eq!(s.family_partners[0].partners, ["@I1@"]);
        assert_eq!(s.media.len(), 2);
        let a = &s.media[0];
        assert_eq!(
            (a.file.as_str(), a.form.as_deref(), a.title.as_deref(), a.primary),
            ("Medien\\Anna.jpg", Some("jpg"), Some("Porträt"), true)
        );
        assert_eq!(a.owners, ["@I1@"]);
        assert_eq!(s.media[1].file, "Medien\\Taufe.pdf");
        assert_eq!(s.media[1].owners, ["@I1@"]);
        assert_eq!(s.problem_count, 0);
    }

    #[test]
    fn record_media_get_owners_from_pointers() {
        let text = "0 HEAD\n1 SOUR Ancestry.com Family Trees\n0 @I1@ INDI\n1 NAME Karl /Muster/\n1 OBJE @O1@\n\
0 @I2@ INDI\n1 NAME Eva /Muster/\n1 OBJE @O1@\n0 @O1@ OBJE\n1 FILE 12345_brief.jpg\n2 FORM jpg\n2 TITL Brief\n0 @O2@ OBJE\n1 FILE x.png\n0 TRLR\n";
        let s = scan(text.as_bytes());
        assert_eq!(s.dialect, Dialect::Ancestry);
        assert_eq!(s.media_records, 2);
        assert_eq!(s.media.len(), 2);
        assert_eq!(s.media[0].owners, ["@I1@", "@I2@"]);
        assert_eq!(s.media[0].title.as_deref(), Some("Brief"));
        assert!(s.media[1].owners.is_empty());
    }

    #[test]
    fn dates_are_counted_by_how_they_were_read() {
        let text = "0 HEAD\n1 DATE 1 JAN 2026\n0 @I1@ INDI\n1 BIRT\n2 DATE 14 MAR 1852\n2 SOUR @S1@\n3 DATA\n4 DATE 1700\n1 DEAT\n2 DATE um 1920\n\
1 RESI\n2 DATE Ostern 1890\n1 EVEN\n2 DATE unbekannt\n1 BURI\n2 DATE\n1 CHAN\n2 DATE 2 FEB 2025\n0 @F1@ FAM\n1 MARR\n2 DATE BET 1870 AND 1875\n\
0 @S1@ SOUR\n1 DATA\n2 EVEN BIRT\n3 DATE FROM 1600 TO 1650\n0 @X1@ _EVDEF\n1 DATE Y\n0 TRLR\n";
        let d = scan(text.as_bytes()).dates;
        assert_eq!((d.total, d.standard, d.tolerant, d.text_with_year, d.text), (7, 4, 1, 1, 1));
        assert_eq!(d.text_lines, [12, 14]);
        // Only what people and families lived through; not the dates of sources, changes or the file
        assert_eq!(d.years, Some((1852, 1920)));
    }

    #[test]
    fn broken_lines_are_reported_not_fatal() {
        let s = scan(b"0 HEAD\nkaputt\n0 @I1@ INDI\n1 NAME A /B/\n0 TRLR\n");
        assert_eq!(s.people.len(), 1);
        assert_eq!(s.problem_count, 1);
        assert_eq!(s.problems[0].line, 2);
        assert_eq!(s.problem_kinds, [("Line without level or tag skipped", 1)]);
        assert!(s.is_gedcom);
        assert!(!scan(b"Liebe Tante,\nanbei die Liste.\n").is_gedcom);
    }
}
