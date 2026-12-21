//! Output of the consolidation (docs/konsolidierung.md section 6, D43, D56, T105): a copy of the
//! project's GEDCOM file beside the original, made from its lines with only the corrected values
//! replaced. Everything FamilyDeck does not touch stays as written, character for character (D6);
//! the project's own file is never changed (D2).
//!
//! Carries both D41 mended place letters and active `usr_fix` corrections (places, event dates,
//! sex), with optional legacy-value `NOTE` lines (D56 default: `note`). Every decision that cannot
//! be represented in GEDCOM lines (e.g. map coordinates, tentative or conflicting fixes) is
//! explicitly listed in `Plan.omitted` with its reason.

use crate::Result;
use crate::fixes;
use crate::gedcom::{self, parse_line};
use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, HashMap, HashSet};
use std::path::Path;

/// How the original handed-down value is preserved when a `usr_fix` replaces a GEDCOM value (D56).
#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum LegacyForm {
    /// D56 default: append a `NOTE` line at the event/record naming the original value.
    #[default]
    Note,
    /// Write only the corrected value without an extra `NOTE`.
    None,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportOptions {
    #[serde(default)]
    pub legacy_form: LegacyForm,
    #[serde(default = "default_true")]
    pub include_fixes: bool,
}

fn default_true() -> bool {
    true
}

impl Default for ExportOptions {
    fn default() -> Self {
        Self { legacy_form: LegacyForm::Note, include_fixes: true }
    }
}

/// One value the copy writes otherwise.
#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Change {
    pub from: String,
    pub to: String,
    /// Lines of the file with this change
    pub lines: usize,
}

/// An active or open user decision that was intentionally NOT written into the GEDCOM copy.
#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Omitted {
    pub id: String,
    pub entity: String,
    pub field: String,
    pub value: String,
    pub reason: String,
}

/// What the copy changes, what it omits, and what it leaves as it is.
#[derive(Debug, Clone, Default, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Plan {
    /// Place texts with letters found again (D41), most lines first
    pub changes: Vec<Change>,
    /// Active `usr_fix` replacements written into the copy (T105)
    pub fix_changes: Vec<Change>,
    /// Decisions omitted from the GEDCOM copy, with explicit reason (T105, D56)
    pub omitted: Vec<Omitted>,
    /// Lines changed for D41 mended place names
    pub lines: usize,
    /// Lines changed for active `usr_fix` corrections
    pub fix_lines: usize,
    /// `NOTE` lines appended to preserve handed-down original values
    pub notes_added: usize,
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
        self.lines > 0 || self.fix_lines > 0 || self.charset_from.is_some()
    }
}

fn event_tag(kind: &str) -> &str {
    match kind {
        "birth" => "BIRT",
        "death" => "DEAT",
        "marriage" => "MARR",
        "baptism" => "BAPM",
        "burial" => "BURI",
        "residence" => "RESI",
        "occupation" => "OCCU",
        other => other,
    }
}

/// The copy as it would be written, and its plan.
fn build(conn: &Connection, bytes: &[u8], opts: ExportOptions) -> Result<(String, Plan)> {
    let decoded = gedcom::decode(bytes);
    let (learnt, _) = crate::places::mend::learnt(conn)?;
    let mut plan = Plan { encoding: format!("{:?}", decoded.encoding), ..Plan::default() };
    let mut mend_changes: BTreeMap<(String, String), usize> = BTreeMap::new();
    let mut fix_changes: BTreeMap<(String, String), usize> = BTreeMap::new();

    // Map GEDCOM XREFs to stable FamilyDeck entity IDs so `usr_fix` anchors resolve cleanly
    let mut xref_to_entity: HashMap<String, String> = HashMap::new();
    {
        let mut s = conn.prepare("SELECT xref, entity FROM imp_person")?;
        for r in s.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))? {
            let (x, e) = r?;
            xref_to_entity.insert(x, e);
        }
        let mut s = conn.prepare("SELECT xref, entity FROM imp_family")?;
        for r in s.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))? {
            let (x, e) = r?;
            xref_to_entity.insert(x, e);
        }
    }

    // Index active `usr_fix` records by exportable target; non-exportable ones go straight to `omitted`
    let mut place_fixes: HashMap<String, (String, String)> = HashMap::new(); // raw/mended text -> (fix_id, new_value)
    let mut event_date_fixes: HashMap<(String, String, usize), (String, String)> = HashMap::new(); // (entity, TAG, idx) -> (fix_id, new_value)
    let mut sex_fixes: HashMap<String, (String, String)> = HashMap::new(); // entity -> (fix_id, new_value)
    let mut fix_meta: HashMap<String, fixes::Fix> = HashMap::new();
    let mut applied_fix_ids: HashSet<String> = HashSet::new();

    if opts.include_fixes {
        // Map curated place entity -> all raw & mended place texts in the file
        let mut texts_of_place: HashMap<String, Vec<String>> = HashMap::new();
        {
            let mut s = conn.prepare(
                "SELECT t.place, i.text, t.mended FROM geo_text t JOIN imp_place i ON i.entity = t.text",
            )?;
            for r in s.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?, r.get::<_, Option<String>>(2)?)))? {
                let (pl, raw, mended) = r?;
                let list = texts_of_place.entry(pl).or_default();
                list.push(raw);
                if let Some(m) = mended {
                    list.push(m);
                }
            }
        }

        for f in fixes::list_fixes(conn, false)? {
            if f.status == "reverted" || f.status == "resolved" {
                continue;
            }
            if f.status != "active" {
                plan.omitted.push(Omitted {
                    id: f.id,
                    entity: f.entity,
                    field: f.field,
                    value: f.new_value,
                    reason: format!("status is {}", f.status),
                });
                continue;
            }
            fix_meta.insert(f.id.clone(), f.clone());
            match (f.target_kind.as_str(), f.field.as_str()) {
                ("place", "corrected") => {
                    if let Some(texts) = texts_of_place.get(&f.entity) {
                        for t in texts {
                            place_fixes.insert(t.clone(), (f.id.clone(), f.new_value.clone()));
                        }
                    } else if !f.original_value.is_empty() {
                        place_fixes.insert(f.original_value.clone(), (f.id.clone(), f.new_value.clone()));
                    } else {
                        plan.omitted.push(Omitted {
                            id: f.id,
                            entity: f.entity,
                            field: f.field,
                            value: f.new_value,
                            reason: "no matching place text in file".into(),
                        });
                    }
                }
                ("event" | "family_event", "date") => {
                    let mut parts = f.target_key.split(':');
                    let tag = event_tag(parts.next().unwrap_or("")).to_owned();
                    let idx: usize = parts.next().and_then(|s| s.parse().ok()).unwrap_or(0);
                    event_date_fixes.insert((f.entity.clone(), tag, idx), (f.id.clone(), f.new_value.clone()));
                }
                ("person_field", "sex") => {
                    sex_fixes.insert(f.entity.clone(), (f.id.clone(), f.new_value.clone()));
                }
                _ => {
                    plan.omitted.push(Omitted {
                        id: f.id,
                        entity: f.entity,
                        field: f.field,
                        value: f.new_value,
                        reason: "not representable as a single GEDCOM field (e.g. map coordinates or grouping)".into(),
                    });
                }
            }
        }
    }

    let mut out = String::with_capacity(decoded.text.len() + 256);
    let mut in_head = false;
    let mut cur_entity: Option<String> = None;
    let mut cur_event_tag: Option<String> = None;
    let mut cur_event_idx: usize = 0;
    let mut event_seen: HashMap<String, usize> = HashMap::new();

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
            cur_entity = line.xref.and_then(|x| xref_to_entity.get(x).cloned());
            cur_event_tag = None;
            cur_event_idx = 0;
            event_seen.clear();
        } else if line.level == 1 {
            let n = event_seen.entry(line.tag.to_owned()).or_insert(0);
            cur_event_idx = *n;
            *n += 1;
            cur_event_tag = Some(line.tag.to_owned());
        }

        // The value is the end of the line: what stands before it stays as written
        let head = &body[..body.len() - line.value.len()];

        if in_head && line.level == 1 && line.tag == "CHAR" && !line.value.trim().eq_ignore_ascii_case("UTF-8") {
            plan.charset_from = Some(line.value.trim().to_owned());
            out.push_str(head);
            out.push_str("UTF-8");
            out.push_str(end);
            continue;
        }

        // 1. Person sex fix (`1 SEX`)
        if line.level == 1
            && line.tag == "SEX"
            && let Some(ent) = cur_entity.as_deref()
            && let Some((fid, next)) = sex_fixes.get(ent)
            && next != line.value
        {
            applied_fix_ids.insert(fid.clone());
            plan.fix_lines += 1;
            *fix_changes.entry((line.value.to_owned(), next.clone())).or_default() += 1;
            out.push_str(head);
            out.push_str(next);
            out.push_str(end);
            if opts.legacy_form == LegacyForm::Note {
                out.push_str(&format!("1 NOTE Original SEX: {}{end}", line.value));
                plan.notes_added += 1;
            }
            continue;
        }

        // 2. Event date fix (`2 DATE`)
        if line.level == 2
            && line.tag == "DATE"
            && let (Some(ent), Some(ev_tag)) = (cur_entity.as_deref(), cur_event_tag.as_deref())
            && let Some((fid, next)) = event_date_fixes.get(&(ent.to_owned(), ev_tag.to_owned(), cur_event_idx))
            && next != line.value
        {
            applied_fix_ids.insert(fid.clone());
            plan.fix_lines += 1;
            *fix_changes.entry((line.value.to_owned(), next.clone())).or_default() += 1;
            out.push_str(head);
            out.push_str(next);
            out.push_str(end);
            if opts.legacy_form == LegacyForm::Note {
                out.push_str(&format!("{} NOTE Original DATE: {}{end}", line.level, line.value));
                plan.notes_added += 1;
            }
            continue;
        }

        // 3. Place lines: apply D41 mended letters first, then active `usr_fix` place correction
        if line.tag == "PLAC" {
            let mut val = line.value.to_owned();
            if val.contains('\u{FFFD}') {
                let mended = crate::places::mend::apply(&val, &learnt);
                if mended != val {
                    plan.lines += 1;
                    *mend_changes.entry((val.clone(), mended.clone())).or_default() += 1;
                    val = mended;
                }
            }
            if let Some((fid, next)) = place_fixes.get(line.value).or_else(|| place_fixes.get(&val))
                && next != &val
            {
                applied_fix_ids.insert(fid.clone());
                plan.fix_lines += 1;
                *fix_changes.entry((line.value.to_owned(), next.clone())).or_default() += 1;
                out.push_str(head);
                out.push_str(next);
                out.push_str(end);
                if opts.legacy_form == LegacyForm::Note {
                    out.push_str(&format!("{} NOTE Original PLAC: {}{end}", line.level, line.value));
                    plan.notes_added += 1;
                }
                continue;
            }
            if val.contains('\u{FFFD}') {
                plan.places_left += 1;
            }
            out.push_str(head);
            out.push_str(&val);
            out.push_str(end);
            continue;
        }

        if line.value.contains('\u{FFFD}') {
            plan.other_left += 1;
        }
        out.push_str(raw);
    }

    // Any active fix that was indexed as exportable but matched no GEDCOM line is reported as omitted
    let already_omitted: HashSet<String> = plan.omitted.iter().map(|o| o.id.clone()).collect();
    for (fid, f) in fix_meta {
        if !applied_fix_ids.contains(&fid) && !already_omitted.contains(&fid) {
            plan.omitted.push(Omitted {
                id: f.id,
                entity: f.entity,
                field: f.field,
                value: f.new_value,
                reason: "anchor not found in GEDCOM lines".into(),
            });
        }
    }

    let mut list: Vec<Change> = mend_changes.into_iter().map(|((from, to), lines)| Change { from, to, lines }).collect();
    list.sort_by(|a, b| b.lines.cmp(&a.lines).then_with(|| a.from.cmp(&b.from)));
    plan.changes = list;

    let mut flist: Vec<Change> = fix_changes.into_iter().map(|((from, to), lines)| Change { from, to, lines }).collect();
    flist.sort_by(|a, b| b.lines.cmp(&a.lines).then_with(|| a.from.cmp(&b.from)));
    plan.fix_changes = flist;

    Ok((out, plan))
}

/// What a copy of `bytes` (the project's file) would change, without writing anything.
pub fn plan(conn: &Connection, bytes: &[u8]) -> Result<Plan> {
    plan_with(conn, bytes, ExportOptions::default())
}

pub fn plan_with(conn: &Connection, bytes: &[u8], opts: ExportOptions) -> Result<Plan> {
    Ok(build(conn, bytes, opts)?.1)
}

/// Writes the copy to `dest`, a new file: never the project's own (the caller passes a path the user
/// chose; one that is the original is refused).
pub fn write(conn: &Connection, bytes: &[u8], original: &Path, dest: &Path) -> Result<Plan> {
    write_with(conn, bytes, original, dest, ExportOptions::default())
}

pub fn write_with(conn: &Connection, bytes: &[u8], original: &Path, dest: &Path, opts: ExportOptions) -> Result<Plan> {
    if let (Ok(a), Ok(b)) = (original.canonicalize(), dest.canonicalize())
        && a == b
    {
        return Err(crate::Error::Original);
    }
    let (text, plan) = build(conn, bytes, opts)?;
    std::fs::write(dest, text)?;
    Ok(plan)
}

#[cfg(test)]
mod tests {
    use super::*;

    // An invented file whose letters were lost before it came here, header claiming ANSI
    const FILE: &str = "0 HEAD\r\n1 CHAR ANSI\r\n0 @I1@ INDI\r\n1 NAME Anna /M\u{FFFD}ller/\r\n1 SEX M\r\n1 BIRT\r\n2 DATE 1784\r\n2 PLAC M\u{FFFD}nchen, Bayern\r\n1 DEAT\r\n2 PLAC Unbekannt\u{FFFD}dorf\r\n0 TRLR\r\n";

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
        let (text, plan) = build(&conn, FILE.as_bytes(), ExportOptions::default()).unwrap();
        assert_eq!(
            text,
            "0 HEAD\r\n1 CHAR UTF-8\r\n0 @I1@ INDI\r\n1 NAME Anna /M\u{FFFD}ller/\r\n1 SEX M\r\n1 BIRT\r\n2 DATE 1784\r\n2 PLAC München, Bayern\r\n1 DEAT\r\n2 PLAC Unbekannt\u{FFFD}dorf\r\n0 TRLR\r\n"
        );
        assert_eq!(plan.changes, vec![Change { from: "M\u{FFFD}nchen, Bayern".into(), to: "München, Bayern".into(), lines: 1 }]);
        assert_eq!((plan.lines, plan.charset_from.as_deref(), plan.places_left, plan.other_left), (1, Some("ANSI"), 1, 1));
    }

    #[test]
    fn active_fixes_are_written_with_optional_legacy_note_and_unmappable_omitted() {
        let conn = project();
        let person_id: String = conn.query_row("SELECT entity FROM imp_person WHERE xref = '@I1@'", [], |r| r.get(0)).unwrap();
        let place_id: String = conn.query_row("SELECT id FROM geo_place WHERE name LIKE 'M%'", [], |r| r.get(0)).unwrap();
        // Date fix, sex fix, place name fix, plus an unmappable coordinate fix
        fixes::save_fix(
            &conn,
            &fixes::FixInput {
                entity: person_id.clone(),
                target_kind: "event".into(),
                target_key: "birth:0".into(),
                field: "date".into(),
                original_value: "1784".into(),
                new_value: "1774".into(),
                certainty: "proven".into(),
                reason_kind: "typo".into(),
                reason_text: "".into(),
                status: "active".into(),
                rule_id: None,
                batch_id: None,
                evidence: vec![],
            },
        )
        .unwrap();
        fixes::save_fix(
            &conn,
            &fixes::FixInput {
                entity: person_id.clone(),
                target_kind: "person_field".into(),
                target_key: "".into(),
                field: "sex".into(),
                original_value: "M".into(),
                new_value: "F".into(),
                certainty: "proven".into(),
                reason_kind: "swapped_roles".into(),
                reason_text: "".into(),
                status: "active".into(),
                rule_id: None,
                batch_id: None,
                evidence: vec![],
            },
        )
        .unwrap();
        fixes::save_fix(
            &conn,
            &fixes::FixInput {
                entity: place_id.clone(),
                target_kind: "place".into(),
                target_key: "".into(),
                field: "corrected".into(),
                original_value: "München, Bayern".into(),
                new_value: "München, Bayern, Deutschland".into(),
                certainty: "proven".into(),
                reason_kind: "standard_form".into(),
                reason_text: "".into(),
                status: "active".into(),
                rule_id: None,
                batch_id: None,
                evidence: vec![],
            },
        )
        .unwrap();
        fixes::record_place_decision(&conn, &place_id, "location", "48.137,11.576").unwrap();

        let (text, plan) = build(&conn, FILE.as_bytes(), ExportOptions { legacy_form: LegacyForm::Note, include_fixes: true }).unwrap();
        assert!(text.contains("1 SEX F\r\n1 NOTE Original SEX: M\r\n"));
        assert!(text.contains("2 DATE 1774\r\n2 NOTE Original DATE: 1784\r\n"));
        assert!(text.contains("2 PLAC München, Bayern, Deutschland\r\n2 NOTE Original PLAC: M\u{FFFD}nchen, Bayern\r\n"));
        assert_eq!(plan.fix_lines, 3);
        assert_eq!(plan.notes_added, 3);
        assert_eq!(plan.omitted.len(), 1);
        assert_eq!(plan.omitted[0].field, "location");

        let (no_notes, plan_no_notes) = build(&conn, FILE.as_bytes(), ExportOptions { legacy_form: LegacyForm::None, include_fixes: true }).unwrap();
        assert!(!no_notes.contains("NOTE Original"));
        assert_eq!(plan_no_notes.notes_added, 0);
        assert_eq!(plan_no_notes.fix_lines, 3);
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
