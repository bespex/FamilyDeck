//! What the project and the media view need from a file before the full import (E2) exists: header,
//! counts, people's names and every `FILE` inside an `OBJE`, inline (RootsMagic) or as a record that
//! people point to (Ancestry). Read from the record tree, so it shares the reader's tolerance.

use super::Encoding;
use super::date::{self, Reading};
use super::dialect::Id as Dialect;
use super::read;
use super::records::{Document, Node, Problem};
use crate::model::{Citation, Dated, Event, MediaLink, Tree};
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
    /// How FamilyDeck actually decoded the bytes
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
    /// Where it hangs: one entry per place in the file that names it.
    pub anchors: Vec<Anchor>,
    /// The year of the medium's own date, if it names one.
    pub year: Option<i32>,
}

/// Where a medium hangs in the file (docs/konzept.md, "Medien gliedern"). Only what the file says:
/// what a picture shows is not guessed.
#[derive(Debug, Clone, Default, PartialEq, Eq, Hash, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Anchor {
    /// The person or family it hangs at, directly or below (event, citation, name).
    pub record: Option<String>,
    /// The people it concerns: the person, or the partners of the family.
    pub people: Vec<String>,
    /// The kind of event it hangs at, directly or through a citation (`birth`, `occupation` …).
    pub event: Option<String>,
    /// The source of the citation it hangs at, or the source it is a picture of.
    pub source: Option<String>,
    /// It hangs at a citation, not at the event or record itself.
    pub citation: bool,
    /// The year of the event, if its date names one.
    pub year: Option<i32>,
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

/// The year a date names, and only that: "1871", "ABT 1871", "FROM 1871 TO 1875" name 1871; "BEF 1871"
/// and "BET 1868 AND 1872" name no year of their own, and none is guessed.
pub fn named_year(d: &Dated) -> Option<i32> {
    use date::Kind::*;
    let d = &d.date;
    match d.kind {
        Before | After | To => None,
        Between => d.first.zip(d.second).filter(|(a, b)| a.year == b.year).map(|(a, _)| a.year),
        _ => d.first.map(|p| p.year),
    }
}

/// For every `FILE` line of the tree: the places the medium hangs and the year of its own date. A
/// medium of its own (an `OBJE` record) hangs wherever something points to it; one written in place
/// hangs where it stands.
fn anchors(t: &Tree) -> HashMap<usize, (Vec<Anchor>, Option<i32>)> {
    let by_xref: HashMap<&str, usize> = t.media.iter().enumerate().filter_map(|(i, m)| Some((m.xref.as_deref()?, i))).collect();
    let mut found: Vec<(usize, Anchor)> = Vec::new();
    let mut at = |links: &[MediaLink], a: &Anchor| {
        for l in links {
            let i = l.inline.or_else(|| by_xref.get(l.xref.as_deref()?).copied());
            if let Some(i) = i {
                found.push((i, a.clone()));
            }
        }
    };
    let citations = |list: &[Citation], base: &Anchor, at: &mut dyn FnMut(&[MediaLink], &Anchor)| {
        for c in list {
            at(&c.media, &Anchor { source: c.source.clone(), citation: true, ..base.clone() });
        }
    };
    let events = |list: &[Event], base: &Anchor, at: &mut dyn FnMut(&[MediaLink], &Anchor)| {
        for e in list {
            let kind = serde_json::to_value(e.kind).ok().and_then(|v| v.as_str().map(str::to_owned));
            let a = Anchor { event: kind, year: e.date.as_ref().and_then(named_year), ..base.clone() };
            at(&e.media, &a);
            citations(&e.citations, &a, at);
        }
    };
    for p in &t.people {
        let base = Anchor { record: Some(p.xref.clone()), people: vec![p.xref.clone()], ..Anchor::default() };
        at(&p.media, &base);
        citations(&p.citations, &base, &mut at);
        for n in &p.names {
            at(&n.media, &base);
            citations(&n.citations, &base, &mut at);
        }
        events(&p.events, &base, &mut at);
    }
    for f in &t.families {
        let people = f.partners.iter().map(|p| p.person.clone()).collect();
        let base = Anchor { record: Some(f.xref.clone()), people, ..Anchor::default() };
        at(&f.media, &base);
        citations(&f.citations, &base, &mut at);
        events(&f.events, &base, &mut at);
    }
    for s in &t.sources {
        at(&s.media, &Anchor { source: Some(s.xref.clone()), ..Anchor::default() });
    }
    let mut out: HashMap<usize, (Vec<Anchor>, Option<i32>)> = HashMap::new();
    for m in &t.media {
        for f in &m.files {
            out.entry(f.line).or_default().1 = m.date.as_ref().and_then(named_year);
        }
    }
    for (i, a) in found {
        for f in &t.media[i].files {
            let list = &mut out.entry(f.line).or_default().0;
            if !list.contains(&a) {
                list.push(a.clone());
            }
        }
    }
    out
}

fn meaning(t: &Tree) -> Meaning {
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
    /// Titles of the sources (xref, title), so media of a source can be grouped by it.
    pub source_titles: Vec<(String, String)>,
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
    /// Characters lost before the file came here (U+FFFD in the file itself).
    pub lost: usize,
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
    let tree = super::meaning::interpret(doc);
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
        source_titles: Vec::new(),
        custom_tags: Vec::new(),
        dates: Dates::default(),
        meaning: meaning(&tree),
        problems: doc.report.problems.clone(),
        problem_count: doc.report.problem_count,
        problem_kinds,
        long_lines: doc.report.long_lines,
        undecodable: doc.report.undecodable,
        lost: doc.report.lost,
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
    let mut hung = anchors(&tree);
    for m in &mut s.media {
        if let Some((a, year)) = hung.remove(&m.line) {
            (m.anchors, m.year) = (a, year);
        }
    }
    s.source_titles = tree.sources.iter().filter_map(|x| Some((x.xref.clone(), x.title.clone().or(x.abbreviation.clone())?))).collect();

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
            anchors: Vec::new(),
            year: None,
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

    /// Every way a medium can hang (docs/konzept.md, "Medien gliedern"), with invented people.
    #[test]
    fn anchors_and_years() {
        let text = "0 HEAD\n1 SOUR RootsMagic\n1 GEDC\n2 VERS 5.5.1\n1 CHAR UTF-8\n\
0 @I1@ INDI\n1 NAME Anna /Beispiel/\n1 OBJE\n2 FILE portraet.jpg\n\
1 BAPM\n2 DATE ABT 1871\n2 OBJE\n3 FILE taufe.jpg\n2 SOUR @S1@\n3 OBJE\n4 FILE eintrag.jpg\n\
1 DEAT\n2 DATE BEF 1950\n2 OBJE\n3 FILE tod.jpg\n\
1 OCCU Lehrerin\n2 OBJE @O1@\n\
1 OBJE\n2 FILE eigen.jpg\n2 _DATE 1903\n\
0 @I2@ INDI\n1 NAME Karl /Beispiel/\n1 SOUR @S1@\n2 OBJE @O1@\n\
0 @F1@ FAM\n1 HUSB @I2@\n1 WIFE @I1@\n1 MARR\n2 DATE 12 MAY 1895\n2 OBJE\n3 FILE hochzeit.jpg\n\
0 @S1@ SOUR\n1 TITL Kirchenbuch Beispielstadt\n1 OBJE\n2 FILE titelblatt.jpg\n\
0 @O1@ OBJE\n1 FILE zeugnis.pdf\n0 TRLR\n";
        let s = scan(text.as_bytes());
        let m = |f: &str| s.media.iter().find(|m| m.file == f).unwrap_or_else(|| panic!("{f}"));
        let one = |f: &str| {
            assert_eq!(m(f).anchors.len(), 1, "{f}");
            m(f).anchors[0].clone()
        };
        let anna = Some("@I1@".to_owned());

        let a = one("portraet.jpg");
        assert_eq!((a.record.clone(), a.people.clone(), a.event.clone(), a.citation), (anna.clone(), vec!["@I1@".to_owned()], None, false));
        let a = one("taufe.jpg");
        assert_eq!((a.event.as_deref(), a.year, a.citation), (Some("baptism"), Some(1871), false));
        // Through a citation of the baptism: event and source both
        let a = one("eintrag.jpg");
        assert_eq!((a.event.as_deref(), a.source.as_deref(), a.citation, a.year), (Some("baptism"), Some("@S1@"), true, Some(1871)));
        // "before 1950" names no year of the picture
        assert_eq!(one("tod.jpg").year, None);
        let a = one("hochzeit.jpg");
        assert_eq!((a.record.as_deref(), a.people.len(), a.event.as_deref(), a.year), (Some("@F1@"), 2, Some("marriage"), Some(1895)));
        let a = one("titelblatt.jpg");
        assert_eq!((a.record.clone(), a.source.as_deref(), a.citation), (None, Some("@S1@"), false));
        // A medium of its own hangs wherever something points to it
        let z = m("zeugnis.pdf");
        assert_eq!(z.anchors.len(), 2);
        assert!(z.anchors.iter().any(|a| a.event.as_deref() == Some("occupation") && a.record == anna));
        assert!(z.anchors.iter().any(|a| a.citation && a.record.as_deref() == Some("@I2@") && a.source.as_deref() == Some("@S1@")));
        // Its own date (RootsMagic `_DATE`)
        assert_eq!(m("eigen.jpg").year, Some(1903));
        assert_eq!(s.source_titles, vec![("@S1@".to_owned(), "Kirchenbuch Beispielstadt".to_owned())]);
    }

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
        // "unbekannt" says something: understood, as a word
        assert_eq!((d.total, d.standard, d.tolerant, d.text_with_year, d.text), (7, 4, 2, 1, 0));
        assert_eq!(d.text_lines, [12]);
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
