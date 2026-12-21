//! Round trip of the corrected copy through another program (docs/rueckweg.md, section 4): the
//! original and the copy both go through the Gramps command line; the copy must not give more
//! complaints than the original, and the corrections must arrive. Skipped where Gramps is missing.

use familydeck_core::{db, export, fixes, import};
use rusqlite::Connection;
use std::io::Read;
use std::path::Path;
use std::process::Command;

fn testdata(name: &str) -> Vec<u8> {
    std::fs::read(Path::new(env!("CARGO_MANIFEST_DIR")).join("../../testdata").join(name)).unwrap()
}

fn gramps_here() -> bool {
    Command::new("gramps").arg("--version").output().is_ok()
}

/// Complaints of the Gramps import and the tree it wrote, as Gramps XML.
fn through_gramps(file: &Path, home: &Path) -> (usize, String) {
    let out = home.join("out.gramps");
    let run = Command::new("gramps")
        .args(["-y", "-i"])
        .arg(file)
        .arg("-e")
        .arg(&out)
        // A home of its own keeps the user's Gramps untouched; English keeps the report readable
        .env("HOME", home)
        .env("LANG", "C.UTF-8")
        .env("LANGUAGE", "C")
        .output()
        .expect("gramps runs");
    let said = String::from_utf8_lossy(&run.stdout).into_owned() + &String::from_utf8_lossy(&run.stderr);
    let errors = said
        .split("GEDCOM import report: ")
        .nth(1)
        .and_then(|r| r.split_whitespace().next())
        .and_then(|n| n.parse().ok())
        .unwrap_or(0);
    let mut xml = String::new();
    flate2::read::GzDecoder::new(std::fs::File::open(&out).expect("gramps wrote its file"))
        .read_to_string(&mut xml)
        .unwrap();
    (errors, xml)
}

fn fix(conn: &Connection, entity: &str, kind: &str, key: &str, field: &str, from: &str, to: &str) {
    fixes::save_fix(
        conn,
        &fixes::FixInput {
            entity: entity.into(),
            target_kind: kind.into(),
            target_key: key.into(),
            field: field.into(),
            original_value: from.into(),
            new_value: to.into(),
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
}

/// Corrects the first place of `name` (and the first birth date where there is one), writes the
/// copy and sends both files through Gramps.
fn round_trip(name: &str, with_date: bool) {
    if !gramps_here() {
        eprintln!("gramps not installed: round trip of {name} skipped");
        return;
    }
    let bytes = testdata(name);
    let mut conn = db::memory().unwrap();
    import::first(&mut conn, &bytes, name, None).unwrap();
    let (place, text): (String, String) =
        conn.query_row("SELECT entity, text FROM imp_place ORDER BY text LIMIT 1", [], |r| Ok((r.get(0)?, r.get(1)?))).unwrap();
    fix(&conn, &place, "place", "", "corrected", &text, &format!("{text}, Testland"));
    if with_date {
        let person: String = conn.query_row("SELECT entity FROM imp_person ORDER BY xref LIMIT 1", [], |r| r.get(0)).unwrap();
        fix(&conn, &person, "event", "birth:0", "date", "", "ABT 1774");
    }

    let dir = tempfile::tempdir().unwrap();
    let original = dir.path().join("original.ged");
    std::fs::write(&original, &bytes).unwrap();
    let copy = dir.path().join("copy.ged");
    let plan = export::write_with(&conn, &bytes, &original, &copy, export::ExportOptions::default()).unwrap();
    assert!(plan.fix_lines > 0, "{name}: the copy corrects something");

    let home_a = dir.path().join("a");
    let home_b = dir.path().join("b");
    std::fs::create_dir_all(&home_a).unwrap();
    std::fs::create_dir_all(&home_b).unwrap();
    let (before, _) = through_gramps(&original, &home_a);
    let (after, xml) = through_gramps(&copy, &home_b);
    assert!(after <= before, "{name}: the copy gives {after} complaints in Gramps, the original {before}");
    assert!(xml.contains("Testland"), "{name}: the corrected place arrives in Gramps");
    assert!(xml.contains("FamilyDeck: as handed down"), "{name}: the handed-down form arrives as a note");
    if with_date {
        assert!(xml.contains("1774"), "{name}: the corrected date arrives in Gramps");
    }
}

#[test]
fn the_copy_of_a_file_with_coordinates_survives_gramps() {
    round_trip("rueckweg/karte.ged", true);
}

#[test]
fn the_copy_of_the_ancestry_file_survives_gramps() {
    round_trip("dialekte/ancestry.ged", false);
}

#[test]
fn the_copy_of_the_rootsmagic_file_survives_gramps() {
    round_trip("dialekte/rootsmagic.ged", false);
}
