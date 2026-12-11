//! The first import: the invented dialect files end up in the database completely, with identities.

use familydeck_core::project::Project;
use familydeck_core::{Error, db, import};
use rusqlite::Connection;
use std::path::Path;

fn testdata(name: &str) -> Vec<u8> {
    std::fs::read(Path::new(env!("CARGO_MANIFEST_DIR")).join("../../testdata").join(name)).unwrap()
}

fn imported(name: &str) -> (Connection, import::Info) {
    let mut c = db::memory().unwrap();
    let info = import::first(&mut c, &testdata(name), name, None).unwrap();
    (c, info)
}

fn count(c: &Connection, sql: &str) -> i64 {
    c.query_row(sql, [], |r| r.get(0)).unwrap()
}

fn text(c: &Connection, sql: &str) -> String {
    c.query_row(sql, [], |r| r.get::<_, Option<String>>(0)).unwrap().unwrap_or_default()
}

#[test]
fn the_ancestry_file_is_in_the_database() {
    let (c, info) = imported("dialekte/ancestry.ged");
    let n = &info.counts;
    assert_eq!((n.people, n.families, n.sources, n.repositories, n.media, n.tags, n.dangling), (3, 1, 2, 1, 1, 2, 0));
    assert_eq!(count(&c, "SELECT count(*) FROM imp_person"), 3);
    assert_eq!(
        text(&c, "SELECT full FROM imp_name n JOIN imp_person p ON p.id = n.person WHERE p.xref = '@I382000000001@' AND n.seq = 0"),
        "Karl August Beispiel"
    );

    // Birth: the day as a number, the place as a row of its own
    let (kind, from, to, place): (String, i64, i64, String) = c
        .query_row(
            "SELECT e.kind, e.date_from, e.date_to, pl.text FROM imp_event e JOIN imp_place pl ON pl.id = e.place WHERE e.tag = 'BIRT'",
            [],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)),
        )
        .unwrap();
    assert_eq!(
        (kind.as_str(), from, to, place.as_str()),
        ("birth", 18520314, 18520314, "Musterdorf, Kr. Beispiel, Westfalen, Deutschland")
    );
    // "um 1920" is a span
    let (from, to): (i64, i64) =
        c.query_row("SELECT date_from, date_to FROM imp_event WHERE tag = 'DEAT'", [], |r| Ok((r.get(0)?, r.get(1)?))).unwrap();
    assert!(from < 19200101 && to > 19201231, "{from} {to}");
    assert_eq!(text(&c, "SELECT value FROM imp_event WHERE kind = 'occupation'"), "Schmied");
    assert_eq!(count(&c, "SELECT count(*) FROM imp_event WHERE kind IN ('arrival', 'departure')"), 2);

    // Evidence with what it points to at Ancestry
    assert_eq!(
        text(
            &c,
            "SELECT x.url FROM imp_external x JOIN imp_citation c ON c.id = x.owner WHERE x.owner_kind = 'citation' AND c.owner_kind = 'event' AND x.kind = 'ancestry-record'"
        ),
        "https://www.ancestry.com/discoveryui-content/view/1234567:61596"
    );
    assert_eq!(count(&c, "SELECT count(*) FROM imp_note WHERE kind = 'quote'"), 1);
    assert_eq!(count(&c, "SELECT count(*) FROM imp_citation WHERE source IS NULL"), 0);

    // Tags, links, the main picture with its crop
    assert_eq!(
        text(
            &c,
            "SELECT group_concat(n, ', ') FROM (SELECT t.name || '/' || t.category AS n FROM imp_tagging g JOIN imp_tag t ON t.id = g.tag ORDER BY t.id)"
        ),
        "DNA Match/DNA, Auswanderer/Custom"
    );
    assert_eq!(text(&c, "SELECT url FROM imp_link WHERE owner_kind = 'person'"), "https://example.org/auswanderer/karl");
    assert_eq!(count(&c, "SELECT crop_width FROM imp_media_ref WHERE owner_kind = 'person' AND is_primary = 1"), 300);
    assert_eq!(text(&c, "SELECT kind || ' ' || form FROM imp_media_file"), "portrait jpeg");

    // The family with how the child relates
    assert_eq!(
        text(&c, "SELECT group_concat(m, ' ') FROM (SELECT role || coalesce(':' || to_father, '') AS m FROM imp_member ORDER BY seq)"),
        "husband wife child:Adopted"
    );
}

#[test]
fn every_record_gets_an_identity_and_keys() {
    let (c, _) = imported("dialekte/ancestry.ged");
    assert_eq!(
        text(&c, "SELECT group_concat(kind || '=' || n, ' ') FROM (SELECT kind, count(*) n FROM entity GROUP BY kind ORDER BY kind)"),
        "family=1 person=3 place=5 source=2"
    );
    assert_eq!(count(&c, "SELECT count(*) FROM entity WHERE state <> 'active'"), 0);
    // Ancestry's id of the person is the sure key, the record id the weak one
    assert_eq!(
        text(
            &c,
            "SELECT group_concat(kv, ' ') FROM (SELECT k.kind || '=' || k.value AS kv FROM entity_key k JOIN imp_person p ON p.entity = k.entity WHERE p.xref = '@I382000000001@' ORDER BY k.kind)"
        ),
        "ancestry-person=382000000001 xref=@I382000000001@"
    );
    // Identities are FamilyDeck's own, not GEDCOM numbers
    let id = text(&c, "SELECT entity FROM imp_person LIMIT 1");
    assert_eq!((id.len(), id.contains('@')), (36, false));
}

#[test]
fn rootsmagic_brings_two_keys_and_what_it_adds_to_events() {
    let (c, info) = imported("dialekte/rootsmagic.ged");
    assert_eq!((info.counts.people, info.counts.media, info.counts.dangling), (3, 2, 0));
    assert_eq!(
        text(
            &c,
            "SELECT group_concat(kind, ' ') FROM (SELECT k.kind FROM entity_key k JOIN imp_person p ON p.entity = k.entity WHERE p.xref = '@I1@' ORDER BY k.kind)"
        ),
        "ancestry-person uid xref"
    );
    let (proof, primary, sort, address): (String, bool, i64, String) = c
        .query_row("SELECT proof, is_primary, sort_day, address FROM imp_event WHERE tag = 'BIRT' AND proof IS NOT NULL", [], |r| {
            Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?))
        })
        .unwrap();
    assert_eq!((proof.as_str(), primary, sort, address.as_str()), ("disputed", true, 19011202, "Hof Beispiel"));
    // Media written in place are rows like media records, and the links find them
    assert_eq!(count(&c, "SELECT count(*) FROM imp_media_ref WHERE media IS NULL"), 0);
    assert_eq!(
        text(&c, "SELECT f.file FROM imp_media_ref r JOIN imp_media_file f ON f.media = r.media WHERE r.owner_kind = 'person'"),
        r"Z:\home\beispiel\Bilder\Clara.jpg"
    );
    assert_eq!(text(&c, "SELECT short_citation FROM imp_source"), "Standesamt Musterdorf, Geburtsregister Nr. 14 (1901).");
}

#[test]
fn nothing_of_the_file_is_lost() {
    let bytes = testdata("dialekte/ancestry.ged");
    let (c, info) = imported("dialekte/ancestry.ged");
    // All records as written: put together again they are the file
    let mut stmt = c.prepare("SELECT text FROM imp_raw ORDER BY line").unwrap();
    let raw: Vec<String> = stmt.query_map([], |r| r.get(0)).unwrap().map(Result::unwrap).collect();
    assert_eq!(raw.len(), info.counts.records);
    assert_eq!(raw.join("\n").trim_end(), String::from_utf8(bytes).unwrap().trim_end());
    // The run knows what was only kept and what nobody knew
    let report: serde_json::Value = serde_json::from_str(&text(&c, "SELECT report FROM import_run")).unwrap();
    assert_eq!(report["unknown"]["INDI._ZUKUNFT"], 1);
    assert_eq!(report["kept"]["OBJE._META"], 1);
    assert_eq!(text(&c, "SELECT dialect || ' ' || encoding || ' ' || program FROM import_run"), "ancestry utf8 Ancestry.com Family Trees");
}

#[test]
fn pointers_into_nothing_are_kept_and_counted() {
    let ged = "0 HEAD\n1 SOUR Test\n0 @I1@ INDI\n1 NAME Anna /Beispiel/\n1 BIRT\n2 SOUR @S9@\n1 OBJE @O9@\n0 @F1@ FAM\n1 WIFE @I1@\n1 CHIL @I7@\n0 TRLR\n";
    let mut c = db::memory().unwrap();
    let info = import::first(&mut c, ged.as_bytes(), "x.ged", None).unwrap();
    assert_eq!(info.counts.dangling, 3);
    assert_eq!(text(&c, "SELECT person_xref FROM imp_member WHERE person IS NULL"), "@I7@");
    assert_eq!(text(&c, "SELECT source_xref FROM imp_citation WHERE source IS NULL"), "@S9@");
}

#[test]
fn a_second_first_import_is_refused_and_a_failed_one_leaves_nothing() {
    let (mut c, _) = imported("dialekte/ancestry.ged");
    assert!(matches!(import::first(&mut c, &testdata("dialekte/ancestry.ged"), "x.ged", None), Err(Error::Imported)));
    assert_eq!(count(&c, "SELECT count(*) FROM imp_person"), 3);

    let mut c = db::memory().unwrap();
    assert!(matches!(import::first(&mut c, b"kein GEDCOM", "x.ged", None), Err(Error::NotGedcom)));
    assert_eq!(count(&c, "SELECT count(*) FROM import_run"), 0);
}

#[test]
fn a_project_is_imported_once_and_remembers_it() {
    let d = tempfile::tempdir().unwrap();
    std::fs::write(d.path().join("Beispiel.ged"), testdata("dialekte/ancestry.ged")).unwrap();
    let mut p = Project::init(d.path(), "Beispiel.ged").unwrap();
    let first = import::ensure(&mut p).unwrap();
    assert!(first.fresh && db::path(d.path()).is_file());
    // Opening again reads the run instead of importing anew; identities stay
    let id = text(&db::open(d.path()).unwrap(), "SELECT entity FROM imp_person ORDER BY id LIMIT 1");
    let mut p = Project::open(d.path()).unwrap();
    let again = import::ensure(&mut p).unwrap();
    assert_eq!((again.fresh, again.run, &again.counts), (false, first.run, &first.counts));
    assert_eq!(text(&db::open(d.path()).unwrap(), "SELECT entity FROM imp_person ORDER BY id LIMIT 1"), id);
    // The GEDCOM file is as it was (D2)
    assert_eq!(std::fs::read(d.path().join("Beispiel.ged")).unwrap(), testdata("dialekte/ancestry.ged"));
}
