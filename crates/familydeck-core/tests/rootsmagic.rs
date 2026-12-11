//! The invented RootsMagic export in `testdata/dialekte/rootsmagic.ged`, modelled on an export made
//! with every field filled in: what RootsMagic writes of its own ends up in the model.

use familydeck_core::gedcom::{self, Dialect};
use familydeck_core::model::{EventKind, Tree};
use std::path::Path;

fn tree() -> Tree {
    let path = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../testdata/dialekte/rootsmagic.ged");
    let doc = gedcom::read(&std::fs::read(path).unwrap());
    assert_eq!(doc.report.problem_count, 0, "{:?}", doc.report.problems);
    assert_eq!(gedcom::scan::of(&doc).dialect, Dialect::RootsMagic);
    gedcom::interpret(&doc)
}

#[test]
fn keys_names_and_links() {
    let t = tree();
    let clara = &t.people[0];
    let keys: Vec<_> = clara.keys.iter().map(|k| (k.kind, k.value.as_str())).collect();
    // The second one is the number Ancestry's own export uses as record id: it joins the two
    assert_eq!(keys, [("uid", "0A1B2C3D4E5F60718293A4B5C6D7E8F90000"), ("ancestry-person", "382000000001")]);
    let n = &clara.names[0];
    assert_eq!(
        (n.prefix.as_deref(), n.given.as_deref(), n.surname.as_deref(), n.suffix.as_deref(), n.nickname.as_deref()),
        (Some("Dr."), Some("Clara Sophie"), Some("Beispiel"), Some("geb. Muster"), Some("Clärchen"))
    );
    assert_eq!(
        (clara.links[0].title.as_deref(), clara.links[0].url.as_str()),
        (Some("Ortsfamilienbuch Musterdorf"), "https://example.org/ofb/clara")
    );
}

#[test]
fn what_rootsmagic_adds_to_an_event() {
    let t = tree();
    let clara = &t.people[0];
    let birth = &clara.events[0];
    assert_eq!((birth.kind, birth.primary, birth.proof.as_deref()), (EventKind::Birth, true, Some("disputed")));
    // The detail of the place is written as the address of the event
    assert_eq!((birth.place.as_deref(), birth.address.as_deref()), (Some("Musterdorf, Westfalen, Deutschland"), Some("Hof Beispiel")));
    // The sort date stands beside the date and never replaces it
    assert_eq!(birth.date.as_ref().unwrap().date.earliest.map(|d| d.day), Some(1));
    assert_eq!(birth.sort_date.as_ref().unwrap().date.earliest.map(|d| d.day), Some(2));
    let death = &clara.events[1];
    assert_eq!((death.cause.as_deref(), death.sort_date.is_none(), death.primary), (Some("Altersschwäche"), true, false));
    assert_eq!(t.families[0].events[0].proof.as_deref(), Some("proven"));
}

#[test]
fn fact_types_without_a_tag_of_their_own() {
    let t = tree();
    let kinds: Vec<_> = t.people[0].events.iter().map(|e| (e.kind, e.label.as_deref(), e.value.as_deref())).collect();
    assert_eq!(
        kinds[2..],
        [
            (EventKind::Military, Some("Military"), Some("Infanterie-Regiment Nr. 13")),
            // Ancestry's name, brought along by a synchronised tree
            (EventKind::Occupation, Some("employment"), Some("Näherin")),
            (EventKind::Other, Some("Namesake"), None),
            (EventKind::Other, Some("DNA test"), None),
        ]
    );
}

#[test]
fn evidence_and_sources() {
    let t = tree();
    let clara = &t.people[0];
    let c = &clara.citations[0];
    assert_eq!(
        (c.name.as_deref(), c.page.as_deref(), c.notes.len(), c.quotes.len()),
        (Some("Ausgestellt 9. Dezember 1990"), Some("9 December 1990; Clara Beispiel"), 1, 1)
    );
    let c = &clara.events[0].citations[0];
    assert_eq!(c.urls, ["https://example.org/taufbuch/14"]);
    // A medium written in place at the citation
    let m = &t.media[c.media[0].inline.unwrap()];
    assert_eq!(
        (m.files[0].file.as_str(), m.files[0].kind.as_deref(), c.media[0].primary),
        (r"media\Taufbuch 1901.jpg", Some("document"), false)
    );
    let s = &t.sources[0];
    assert_eq!(s.abbreviation.as_deref(), Some("Standesamt Musterdorf — Geburtsregister"));
    assert!(s.title.as_deref().unwrap().ends_with("Clara Beispiel."));
    assert_eq!(s.short_citation.as_deref(), Some("Standesamt Musterdorf, Geburtsregister Nr. 14 (1901)."));
    assert!(s.bibliography.as_deref().unwrap().starts_with("Standesamt Musterdorf. "));
}

#[test]
fn media_at_the_person() {
    let t = tree();
    let link = &t.people[0].media[0];
    let m = &t.media[link.inline.unwrap()];
    assert!(link.primary);
    // The path is kept as written; finding the file is the work of the media layer
    assert_eq!(
        (m.files[0].file.as_str(), m.files[0].form.as_deref(), m.files[0].kind.as_deref()),
        (r"Z:\home\beispiel\Bilder\Clara.jpg", Some("jpg"), Some("photo"))
    );
    assert_eq!(
        (m.title.as_deref(), m.notes.len(), m.date.as_ref().unwrap().date.earliest.map(|d| d.year)),
        (Some("Clara um 1930"), 1, Some(1930))
    );
}

#[test]
fn children_and_what_is_only_kept() {
    let t = tree();
    let child = &t.families[0].children[0];
    assert_eq!((child.to_father.as_deref(), child.to_mother.as_deref()), (Some("adopted"), Some("birth")));
    let kept = &t.reading.kept;
    for path in ["_EVDEF", "_STMPLT", "SOUR._TMPLT", "INDI.SOUR._TMPLT", "INDI.OBJE._SCBK", "INDI.ADDR", "INDI.PHON"] {
        assert!(kept.contains_key(path), "{path} in {kept:?}");
    }
    assert_eq!((kept["_EVDEF"], kept["INDI.ADDR"]), (2, 2));
    assert_eq!(t.reading.unknown.iter().collect::<Vec<_>>(), [(&"INDI._ZUKUNFT".to_owned(), &1)]);
}
