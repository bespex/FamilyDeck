//! The same invented family as GEDCOM 5.5.1 and as 7.0 (`testdata/fassungen/`): what the versions write
//! differently must not be told apart above the reader (docs/gedcom.md, section 2).

use familydeck_core::gedcom;
use familydeck_core::model::{Crop, Tree};
use serde_json::Value;
use std::path::Path;

fn read(name: &str) -> gedcom::Document {
    let path = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../testdata/fassungen").join(name);
    let doc = gedcom::read(&std::fs::read(path).unwrap());
    assert_eq!(doc.report.problem_count, 0, "{name}: {:?}", doc.report.problems);
    doc
}

/// The model without what may differ: line numbers, how a date was understood, the counts of kept tags.
fn bare(t: &Tree) -> Value {
    fn strip(v: &mut Value) {
        match v {
            Value::Object(o) => {
                o.remove("line");
                o.remove("reading");
                o.values_mut().for_each(strip);
            }
            Value::Array(a) => a.iter_mut().for_each(strip),
            _ => {}
        }
    }
    let mut v = serde_json::to_value(t).unwrap();
    strip(&mut v);
    // The calendar is written differently; the date text stays as the file has it
    let text = v.to_string().replace("@#DJULIAN@", "JULIAN");
    serde_json::from_str(&text).unwrap()
}

fn inline(text: &str) -> Tree {
    gedcom::interpret(&gedcom::read(text.as_bytes()))
}

#[test]
fn both_versions_give_one_model() {
    let (old, new) = (gedcom::interpret(&read("5.5.1.ged")), gedcom::interpret(&read("7.0.ged")));
    assert_eq!(bare(&old), bare(&new));
    assert!(new.reading.unknown.is_empty(), "{:?}", new.reading.unknown);
    let anna = &new.people[0];
    assert_eq!(anna.notes, ["Schreiben an anna@example.org\n@anna schreibt zurück", "Gemeinsame Notiz\nmit zweiter Zeile"]);
    assert_eq!(new.media[0].files[0].file, "Medien/Taufe Anna.jpg");
    // The media list reads the records itself
    let scan = gedcom::scan::of(&read("7.0.ged"));
    assert_eq!((scan.media[0].file.as_str(), scan.media[0].form.as_deref(), scan.notes), ("Medien/Taufe Anna.jpg", Some("jpg"), 1));
}

#[test]
fn a_doubled_sign_is_text_and_never_a_pointer() {
    let t = inline("0 HEAD\n1 GEDC\n2 VERS 5.5.1\n0 @I1@ INDI\n1 NOTE @@N1@@\n1 NOTE a@@b@@c\n0 @N1@ NOTE Fremd\n0 TRLR\n");
    assert_eq!(t.people[0].notes, ["@@N1@@", "a@b@c"]);
    // 7.0 doubles only the first of a line: elsewhere two signs are two signs
    let t = inline("0 HEAD\n1 GEDC\n2 VERS 7.0\n0 @I1@ INDI\n1 NOTE a@@b\n1 NOTE @@handle\n0 TRLR\n");
    assert_eq!(t.people[0].notes, ["a@@b", "@handle"]);
}

#[test]
fn a_crop_and_a_date_to_sort_by_are_standard_in_7() {
    let t = inline(
        "0 HEAD\n1 GEDC\n2 VERS 7.0\n0 @I1@ INDI\n1 OBJE @O1@\n2 CROP\n3 TOP 5\n3 HEIGHT 40\n3 WIDTH 30\n1 BIRT\n2 SDATE 1850\n\
         0 @O1@ OBJE\n1 FILE https://example.org/a%20b.png\n2 FORM image/png\n0 TRLR\n",
    );
    assert_eq!(t.people[0].media[0].crop, Some(Crop { left: 0, top: 5, width: 30, height: 40 }));
    assert_eq!(t.people[0].events[0].sort_date.as_ref().unwrap().text, "1850");
    // A web address stays as it is
    assert_eq!((t.media[0].files[0].file.as_str(), t.media[0].files[0].form.as_deref()), ("https://example.org/a%20b.png", Some("png")));
}
