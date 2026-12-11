//! A quick pass over a whole file: what the project and the media view need before the full import
//! (E2) exists. Counts records, reads the header and people's names, and collects every `FILE` inside
//! an `OBJE`, inline (RootsMagic) or as a record that people point to (Ancestry).

use super::{Encoding, decode, line_endings, parse_line, raw_lines};
use serde::Serialize;
use std::collections::HashMap;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum Dialect {
    Ancestry,
    RootsMagic,
    Standard,
}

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

#[derive(Debug, Clone, Serialize)]
pub struct Problem {
    pub line: usize,
    /// An English key for the interface, e.g. "Line without level skipped".
    pub message: &'static str,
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
    pub problems: Vec<Problem>,
    pub problem_count: usize,
}

/// At most this many problems are kept with their line; the rest are only counted.
const PROBLEMS_KEPT: usize = 200;

/// An `OBJE` block being read: its files, and what applies to all of them.
struct Block {
    level: u8,
    /// The `@O…@` of an OBJE record; its owners come from pointers.
    record: Option<String>,
    owner: Option<String>,
    files: Vec<MediaRef>,
    title: Option<String>,
    primary: bool,
}

pub fn scan(bytes: &[u8]) -> Scan {
    let (text, encoding) = decode(bytes);
    let mut header = Header {
        source: None,
        source_name: None,
        source_version: None,
        gedcom_version: None,
        charset: None,
        encoding,
        line_endings: line_endings(&text),
    };
    let mut s = Scan {
        header: header.clone(),
        dialect: Dialect::Standard,
        lines: 0,
        people: Vec::new(),
        families: 0,
        family_partners: Vec::new(),
        sources: 0,
        notes: 0,
        repositories: 0,
        media_records: 0,
        media: Vec::new(),
        custom_tags: Vec::new(),
        problems: Vec::new(),
        problem_count: 0,
    };
    let mut custom: HashMap<String, usize> = HashMap::new();
    // Path of tags from level 0 down to the current line
    let mut path: Vec<String> = Vec::new();
    let mut record: Option<String> = None;
    let mut record_tag = String::new();
    let mut named = false;
    let mut block: Option<Block> = None;
    // OBJE record → records that point to it
    let mut pointers: HashMap<String, Vec<String>> = HashMap::new();
    let mut from_records: Vec<MediaRef> = Vec::new();
    let mut record_files: HashMap<usize, String> = HashMap::new();

    let problem = |s: &mut Scan, line: usize, message: &'static str| {
        s.problem_count += 1;
        if s.problems.len() < PROBLEMS_KEPT {
            s.problems.push(Problem { line, message });
        }
    };

    for (no, raw) in raw_lines(&text) {
        s.lines = no;
        if raw.trim().is_empty() {
            continue;
        }
        let Some(line) = parse_line(no, raw) else {
            problem(&mut s, no, "Line without level or tag skipped");
            continue;
        };
        let level = line.level as usize;
        if level > path.len() {
            problem(&mut s, no, "Level jumps; line read as one level deeper");
        }
        path.truncate(level.min(path.len()));
        path.push(line.tag.to_owned());
        if line.tag.starts_with('_') {
            *custom.entry(line.tag.to_owned()).or_default() += 1;
        }

        // A finished OBJE block: a line at its level or above
        if block.as_ref().is_some_and(|b| line.level <= b.level) {
            flush(block.take(), &mut s.media, &mut from_records, &mut record_files);
        }

        if line.level == 0 {
            record = line.xref.map(str::to_owned);
            record_tag = line.tag.to_owned();
            named = false;
            match line.tag {
                "INDI" => s.people.push(Person { xref: record.clone().unwrap_or_default(), name: String::new() }),
                "FAM" => {
                    s.families += 1;
                    s.family_partners.push(Family { xref: record.clone().unwrap_or_default(), partners: Vec::new() });
                }
                "SOUR" => s.sources += 1,
                "NOTE" => s.notes += 1,
                "REPO" => s.repositories += 1,
                "OBJE" => {
                    s.media_records += 1;
                    block = Some(Block { level: 0, record: record.clone(), owner: None, files: Vec::new(), title: None, primary: false });
                }
                _ => {}
            }
            continue;
        }

        if record_tag == "HEAD" {
            match path.iter().map(String::as_str).collect::<Vec<_>>().as_slice() {
                ["HEAD", "SOUR"] => header.source = Some(line.value.trim().to_owned()),
                ["HEAD", "SOUR", "NAME"] => header.source_name = Some(line.value.trim().to_owned()),
                ["HEAD", "SOUR", "VERS"] => header.source_version = Some(line.value.trim().to_owned()),
                ["HEAD", "GEDC", "VERS"] => header.gedcom_version = Some(line.value.trim().to_owned()),
                ["HEAD", "CHAR"] => header.charset = Some(line.value.trim().to_owned()),
                _ => {}
            }
            continue;
        }

        if record_tag == "INDI" && line.level == 1 && line.tag == "NAME" && !named {
            named = true;
            if let Some(p) = s.people.last_mut() {
                p.name = clean_name(line.value);
            }
        }

        if record_tag == "FAM"
            && line.level == 1
            && (line.tag == "HUSB" || line.tag == "WIFE")
            && let Some(f) = s.family_partners.last_mut()
        {
            f.partners.push(line.value.trim().to_owned());
        }

        if line.tag == "OBJE" {
            if line.value.starts_with('@') {
                // A pointer to an OBJE record
                if let Some(owner) = &record {
                    pointers.entry(line.value.trim().to_owned()).or_default().push(owner.clone());
                }
            } else {
                block =
                    Some(Block { level: line.level, record: None, owner: record.clone(), files: Vec::new(), title: None, primary: false });
            }
            continue;
        }

        let Some(b) = block.as_mut() else { continue };
        match line.tag {
            "FILE" => b.files.push(MediaRef {
                file: line.value.to_owned(),
                form: None,
                title: None,
                owners: b.owner.iter().cloned().collect(),
                primary: false,
                line: no,
            }),
            "CONC" | "CONT" if path.len() >= 2 && path[path.len() - 2] == "FILE" => {
                if let Some(f) = b.files.last_mut() {
                    if line.tag == "CONT" {
                        f.file.push('\n');
                    }
                    f.file.push_str(line.value);
                }
            }
            "FORM" if line.level as usize == b.level as usize + 2 || line.level as usize == b.level as usize + 1 => {
                if let Some(f) = b.files.last_mut() {
                    f.form.get_or_insert_with(|| line.value.trim().to_lowercase());
                }
            }
            "TITL" => {
                let title = line.value.trim().to_owned();
                match b.files.last_mut() {
                    // 5.5.1: TITL under FILE belongs to that file
                    Some(f) if line.level as usize == b.level as usize + 2 => f.title = Some(title),
                    _ => b.title = Some(title),
                }
            }
            "_PRIM" => b.primary = line.value.trim().eq_ignore_ascii_case("y"),
            _ => {}
        }
    }
    flush(block.take(), &mut s.media, &mut from_records, &mut record_files);

    // Records' media get their owners from the pointers
    for mut m in from_records {
        if let Some(rec) = record_files.remove(&m.line) {
            m.owners = pointers.get(&rec).cloned().unwrap_or_default();
        }
        s.media.push(m);
    }
    s.media.sort_by_key(|m| m.line);

    let source = header.source.as_deref().unwrap_or("").to_lowercase();
    s.dialect = if source.contains("ancestry") {
        Dialect::Ancestry
    } else if source.contains("rootsmagic") {
        Dialect::RootsMagic
    } else {
        Dialect::Standard
    };
    s.header = header;
    let mut custom: Vec<_> = custom.into_iter().collect();
    custom.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(&b.0)));
    s.custom_tags = custom;
    s
}

/// Hands a finished block's files on. Files of an OBJE record wait for the pointers (their owners);
/// `record_files` remembers their record by line number.
fn flush(block: Option<Block>, media: &mut Vec<MediaRef>, from_records: &mut Vec<MediaRef>, record_files: &mut HashMap<usize, String>) {
    let Some(b) = block else { return };
    for mut f in b.files {
        if f.title.is_none() {
            f.title = b.title.clone();
        }
        f.primary = b.primary;
        match &b.record {
            Some(rec) => {
                record_files.insert(f.line, rec.clone());
                from_records.push(f);
            }
            None => media.push(f),
        }
    }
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
    fn broken_lines_are_reported_not_fatal() {
        let s = scan(b"0 HEAD\nkaputt\n0 @I1@ INDI\n1 NAME A /B/\n0 TRLR\n");
        assert_eq!(s.people.len(), 1);
        assert_eq!(s.problem_count, 1);
        assert_eq!(s.problems[0].line, 2);
    }
}
