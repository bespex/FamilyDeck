//! Output of the consolidation (docs/konsolidierung.md section 6, way 2): a copy of the project's GEDCOM
//! file beside the original, made from its lines with only the corrected values replaced. Everything
//! FamilyDeck does not touch stays as written, character for character (D6); the project's own file is
//! never changed (D2). The first and so far only correction it carries: letters lost before the file
//! came here, found again in place names (`places::mend`, D41). The plan says exactly what the copy
//! changes, before and after it is written.

use crate::Result;
use crate::gedcom::{self, parse_line};
use rusqlite::Connection;
use serde::Serialize;
use std::collections::BTreeMap;
use std::path::Path;

/// One place text the copy writes otherwise.
#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Change {
    pub from: String,
    pub to: String,
    /// Lines of the file with this text
    pub lines: usize,
}

/// What the copy changes, and what it leaves as it is.
#[derive(Debug, Clone, Default, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Plan {
    /// Place texts with letters found again, most lines first
    pub changes: Vec<Change>,
    /// Lines changed for them
    pub lines: usize,
    /// `HEAD.CHAR` as the file has it, where the copy writes `UTF-8` instead
    pub charset_from: Option<String>,
    /// The copy is written as UTF-8; the file was read as this (`gedcom::Encoding`)
    pub encoding: String,
    /// Lines of places that still lack letters, and other lines with lost letters (names, notes)
    pub places_left: usize,
    pub other_left: usize,
    /// All lines of the file
    pub total_lines: usize,
}

impl Plan {
    /// Whether the copy differs from the original in anything but its encoding.
    pub fn changes_anything(&self) -> bool {
        self.lines > 0 || self.charset_from.is_some()
    }
}

/// The copy as it would be written, and its plan.
fn build(conn: &Connection, bytes: &[u8]) -> Result<(String, Plan)> {
    let decoded = gedcom::decode(bytes);
    let (learnt, _) = crate::places::mend::learnt(conn)?;
    let mut plan = Plan { encoding: format!("{:?}", decoded.encoding), ..Plan::default() };
    let mut changes: BTreeMap<(String, String), usize> = BTreeMap::new();
    let mut out = String::with_capacity(decoded.text.len() + 64);
    let mut in_head = false;
    for (i, raw) in decoded.text.split_inclusive('\n').enumerate() {
        plan.total_lines += 1;
        let body = raw.trim_end_matches(['\r', '\n']);
        let end = &raw[body.len()..];
        let Some(line) = parse_line(i + 1, body) else {
            out.push_str(raw);
            continue;
        };
        if line.level == 0 {
            in_head = line.tag == "HEAD";
        }
        // The value is the end of the line: what stands before it stays as written
        let head = &body[..body.len() - line.value.len()];
        if in_head && line.level == 1 && line.tag == "CHAR" && !line.value.trim().eq_ignore_ascii_case("UTF-8") {
            // The copy is UTF-8 whatever the original was: a header saying otherwise would make other
            // programs misread the letters found again
            plan.charset_from = Some(line.value.trim().to_owned());
            out.push_str(head);
            out.push_str("UTF-8");
            out.push_str(end);
            continue;
        }
        if line.tag == "PLAC" && line.value.contains('\u{FFFD}') {
            let mended = crate::places::mend::apply(line.value, &learnt);
            if mended != line.value {
                plan.lines += 1;
                *changes.entry((line.value.to_owned(), mended.clone())).or_default() += 1;
            }
            if mended.contains('\u{FFFD}') {
                plan.places_left += 1;
            }
            out.push_str(head);
            out.push_str(&mended);
            out.push_str(end);
            continue;
        }
        if line.value.contains('\u{FFFD}') {
            plan.other_left += 1;
        }
        out.push_str(raw);
    }
    let mut list: Vec<Change> = changes.into_iter().map(|((from, to), lines)| Change { from, to, lines }).collect();
    list.sort_by(|a, b| b.lines.cmp(&a.lines).then_with(|| a.from.cmp(&b.from)));
    plan.changes = list;
    Ok((out, plan))
}

/// What a copy of `bytes` (the project's file) would change, without writing anything.
pub fn plan(conn: &Connection, bytes: &[u8]) -> Result<Plan> {
    Ok(build(conn, bytes)?.1)
}

/// Writes the copy to `dest`, a new file: never the project's own (the caller passes a path the user
/// chose; one that is the original is refused).
pub fn write(conn: &Connection, bytes: &[u8], original: &Path, dest: &Path) -> Result<Plan> {
    if let (Ok(a), Ok(b)) = (original.canonicalize(), dest.canonicalize())
        && a == b
    {
        return Err(crate::Error::Original);
    }
    let (text, plan) = build(conn, bytes)?;
    std::fs::write(dest, text)?;
    Ok(plan)
}

#[cfg(test)]
mod tests {
    use super::*;

    // An invented file whose letters were lost before it came here, header claiming ANSI
    const FILE: &str = "0 HEAD\r\n1 CHAR ANSI\r\n0 @I1@ INDI\r\n1 NAME Anna /M\u{FFFD}ller/\r\n1 BIRT\r\n2 PLAC M\u{FFFD}nchen, Bayern\r\n1 DEAT\r\n2 PLAC Unbekannt\u{FFFD}dorf\r\n0 TRLR\r\n";

    fn project() -> Connection {
        let mut conn = crate::db::memory().unwrap();
        crate::import::first(&mut conn, FILE.as_bytes(), "x.ged", None).unwrap();
        // The curation as it would have mended the texts
        conn.execute_batch(
            "INSERT INTO geo_place (id, name, kind, levels, approx) SELECT entity, text, 'place', '{}', 0 FROM imp_place;
             INSERT INTO geo_text (text, place, via, mended) SELECT entity, entity, 'text', CASE WHEN text LIKE 'M%' THEN 'München, Bayern' END FROM imp_place;",
        )
        .unwrap();
        conn
    }

    #[test]
    fn the_copy_changes_only_the_mended_places_and_the_charset() {
        let conn = project();
        let (text, plan) = build(&conn, FILE.as_bytes()).unwrap();
        assert_eq!(
            text,
            "0 HEAD\r\n1 CHAR UTF-8\r\n0 @I1@ INDI\r\n1 NAME Anna /M\u{FFFD}ller/\r\n1 BIRT\r\n2 PLAC München, Bayern\r\n1 DEAT\r\n2 PLAC Unbekannt\u{FFFD}dorf\r\n0 TRLR\r\n"
        );
        assert_eq!(plan.changes, vec![Change { from: "M\u{FFFD}nchen, Bayern".into(), to: "München, Bayern".into(), lines: 1 }]);
        assert_eq!((plan.lines, plan.charset_from.as_deref(), plan.places_left, plan.other_left), (1, Some("ANSI"), 1, 1));
    }

    #[test]
    fn the_original_is_never_overwritten() {
        let conn = project();
        let dir = tempfile::tempdir().unwrap();
        let original = dir.path().join("x.ged");
        std::fs::write(&original, FILE).unwrap();
        assert!(write(&conn, FILE.as_bytes(), &original, &original).is_err());
        let copy = dir.path().join("x (korrigiert).ged");
        let plan = write(&conn, FILE.as_bytes(), &original, &copy).unwrap();
        assert!(plan.changes_anything());
        assert_eq!(std::fs::read_to_string(&original).unwrap(), FILE);
        assert!(std::fs::read_to_string(&copy).unwrap().contains("PLAC München"));
    }
}
