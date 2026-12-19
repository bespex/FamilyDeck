//! The invented problem files in `testdata/problemdateien/`: every one is read to its end, and the
//! report says what was wrong with it (D6).

use familydeck_core::gedcom::{self, Encoding};
use std::path::Path;

fn scan(name: &str) -> gedcom::Scan {
    let path = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../testdata/problemdateien").join(name);
    gedcom::scan(&std::fs::read(path).unwrap())
}

fn names(s: &gedcom::Scan) -> Vec<&str> {
    s.people.iter().map(|p| p.name.as_str()).collect()
}

#[test]
fn every_character_set_gives_the_same_people() {
    for (file, encoding, ends) in [
        ("ansel.ged", Encoding::Ansel, "lf"),
        ("ansel-behauptet.ged", Encoding::Utf8, "lf"),
        ("utf16-ohne-marke.ged", Encoding::Utf16, "lf"),
        ("utf16-be.ged", Encoding::Utf16, "lf"),
        ("mac.ged", Encoding::Utf8, "cr"),
    ] {
        let s = scan(file);
        assert_eq!((s.header.encoding, s.header.line_endings), (encoding, ends), "{file}");
        assert_eq!(names(&s), ["Jörg Müller", "Zoë Łukasik"], "{file}");
        assert_eq!((s.families, s.problem_count, s.undecodable), (1, 0, 0), "{file}: {:?}", s.problems);
    }
    let s = scan("ansi.ged");
    assert_eq!((s.header.encoding, s.header.line_endings, s.problem_count), (Encoding::Windows1252, "crlf", 0));
    assert_eq!(names(&s), ["Jörg Müller", "Zoë Lukasik"]);
}

#[test]
fn broken_structure_is_read_and_reported() {
    let s = scan("struktur.ged");
    assert_eq!(names(&s), ["Anna Beispiel", "Doppelt Beispiel", "Nach Ende"]);
    assert_eq!(s.header.line_endings, "mixed");
    assert_eq!(s.long_lines, 1);
    assert_eq!(s.custom_tags, [("_EIGEN".to_owned(), 1)]);
    let mut kinds = s.problem_kinds.clone();
    kinds.sort();
    assert_eq!(
        kinds,
        [
            ("Continuation at an unexpected level joined to the line before", 1),
            ("File has no end mark (TRLR); read to its end", 1),
            ("Level jumps; line read as one level deeper", 2),
            ("Line before the first record skipped", 1),
            ("Line without level or tag skipped", 1),
            ("Pointer to a record that is not in the file", 1),
            ("Record id occurs twice", 1),
            ("Records after the end mark (TRLR) read as well", 1),
            ("Tag in lower case read as upper case", 1),
        ]
    );
    // Every problem names its line
    assert!(s.problems.iter().all(|p| p.line >= 1 && p.line <= s.lines));

    // What the forgiving reading made of the lines
    let doc =
        gedcom::read(&std::fs::read(Path::new(env!("CARGO_MANIFEST_DIR")).join("../../testdata/problemdateien/struktur.ged")).unwrap());
    let anna = doc.records.iter().find(|r| r.tag == "INDI").unwrap();
    assert_eq!(anna.child("BIRT").unwrap().at(&["PLAC"]), Some("Dorfhausen"));
    assert_eq!(anna.at(&["OCCU"]), Some("Schneiderin"));
    assert_eq!(anna.child("NOTE").unwrap().value, "eingerückt\nzweite Zeile");
}

#[test]
fn missing_frame_broken_bytes_and_no_gedcom() {
    let s = scan("ohne-rahmen.ged");
    assert!(s.is_gedcom);
    assert_eq!((s.people.len(), s.problem_count), (2, 2));

    let s = scan("utf8-kaputt.ged");
    assert_eq!((s.header.encoding, s.undecodable, s.people.len()), (Encoding::Utf8, 1, 2));
    assert_eq!(s.people[0].name, "Jörg Müller");

    for file in ["kein-gedcom.ged", "leer.ged"] {
        let s = scan(file);
        assert!(!s.is_gedcom, "{file}");
        assert!(s.people.is_empty());
    }
}

#[test]
fn words_and_short_forms_of_dates_are_understood() {
    // Words in place of a date, spans written short, two years, eras, codes after the date
    let d = scan("datumsworte.ged").dates;
    assert_eq!((d.total, d.text, d.text_with_year), (11, 0, 0), "{:?}", d.text_lines);
}
