//! The invented Ancestry export in `testdata/dialekte/ancestry.ged`: every tag of Ancestry's own that
//! docs/gedcom.md lists ends up in the model, and what nobody knows is reported.

use familydeck_core::gedcom::{self, Dialect, date};
use familydeck_core::model::{Crop, EventKind, Sex, Tree};
use std::path::Path;

fn tree() -> Tree {
    let path = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../testdata/dialekte/ancestry.ged");
    let doc = gedcom::read(&std::fs::read(path).unwrap());
    assert_eq!(doc.report.problem_count, 0, "{:?}", doc.report.problems);
    assert_eq!(gedcom::scan::of(&doc).dialect, Dialect::Ancestry);
    gedcom::interpret(&doc)
}

#[test]
fn people_names_and_keys() {
    let t = tree();
    assert_eq!((t.people.len(), t.families.len(), t.sources.len(), t.repositories.len(), t.media.len()), (3, 1, 2, 1, 1));
    let karl = &t.people[0];
    assert_eq!(
        (karl.sex, karl.names[0].full.as_str(), karl.names[0].surname.as_deref()),
        (Sex::Male, "Karl August Beispiel", Some("Beispiel"))
    );
    // The number in the record id is Ancestry's id of the person
    assert_eq!((karl.keys[0].kind, karl.keys[0].value.as_str()), ("ancestry-person", "382000000001"));
    // Without GIVN and SURN the slashes tell
    assert_eq!((t.people[1].names[0].given.as_deref(), t.people[1].names[0].surname.as_deref()), (Some("Anna"), Some("Muster")));
    assert_eq!(karl.partner_in, ["@F1@"]);
    assert_eq!(t.people[2].child_of[0].family, "@F1@");
}

#[test]
fn ancestrys_own_events_and_facts() {
    let t = tree();
    let karl = &t.people[0];
    let of = |kind| karl.events.iter().filter(move |e| e.kind == kind).collect::<Vec<_>>();
    let birth = of(EventKind::Birth)[0];
    assert_eq!(birth.date.as_ref().unwrap().date.reading, date::Reading::Tolerant);
    assert_eq!(birth.date.as_ref().unwrap().date.earliest.map(|d| (d.year, d.month, d.day)), Some((1852, 3, 14)));
    assert_eq!(birth.place.as_deref(), Some("Musterdorf, Kr. Beispiel, Westfalen, Deutschland"));
    // Occupation and cause of death stand in the note; a one-line note is the value and nothing more
    let job = of(EventKind::Occupation)[0];
    assert_eq!((job.tag.as_str(), job.value.as_deref(), job.notes.len()), ("_EMPLOY", Some("Schmied"), 1));
    let cause = of(EventKind::CauseOfDeath)[0];
    assert_eq!((cause.value.as_deref(), cause.notes.len()), (Some("Lungenentzündung"), 0));
    // A remark at the military service stays a remark
    let service = of(EventKind::Military)[0];
    assert_eq!((service.value.as_deref(), service.notes.len(), service.date.as_ref().unwrap().date.kind), (None, 1, date::Kind::Period));
    assert_eq!(of(EventKind::Funeral).len(), 1);
    // Custom events by the names Ancestry gives them: these are the moves
    assert_eq!(of(EventKind::Departure)[0].place.as_deref(), Some("Bremen"));
    assert_eq!(of(EventKind::Arrival)[0].place.as_deref(), Some("New York, USA"));
    assert_eq!(karl.events.iter().filter(|e| e.kind.is_move()).count(), 2);
    let other = of(EventKind::Other)[0];
    assert_eq!((other.tag.as_str(), other.label.as_deref()), ("FACT", Some("Spitzname")));
}

#[test]
fn evidence_points_to_ancestry() {
    let t = tree();
    let karl = &t.people[0];
    let c = &karl.events[0].citations[0];
    assert_eq!((c.source.as_deref(), c.page.as_deref()), (Some("@S1@"), Some("Taufbuch 1852, Nr. 14")));
    assert_eq!(
        (c.quotes.as_slice(), c.urls.as_slice()),
        (&["Karl August, Sohn des Schmieds".to_owned()][..], &["https://example.org/taufbuch/14".to_owned()][..])
    );
    assert_eq!(c.date.as_ref().unwrap().date.earliest.map(|d| d.day), Some(20));
    assert_eq!(c.media[0].xref.as_deref(), Some("@O1@"));
    let x = &c.external[0];
    assert_eq!((x.kind, x.collection.as_deref(), x.record.as_deref()), ("ancestry-record", Some("61596"), Some("1234567")));
    assert!(x.url.as_deref().unwrap().ends_with("/1234567:61596"));
    // Evidence at the sex is evidence for the person; here it is a person in another member's tree
    let x = &karl.citations[0].external[0];
    assert_eq!((x.kind, x.collection.as_deref(), x.record.as_deref()), ("ancestry-tree-person", Some("987654321"), Some("382000000099")));
    // The source as a whole: the collection
    assert_eq!(t.sources[0].external[0].record, None);
    assert_eq!((t.sources[0].title.as_deref(), t.sources[0].repository.as_deref()), (Some("Kirchenbuch Musterdorf"), Some("@R1@")));
}

#[test]
fn media_tags_links_and_relations() {
    let t = tree();
    let karl = &t.people[0];
    let link = &karl.media[0];
    assert_eq!(
        (link.xref.as_deref(), link.primary, link.crop),
        (Some("@O1@"), true, Some(Crop { left: 10, top: 20, width: 300, height: 400 }))
    );
    let m = &t.media[0];
    let f = &m.files[0];
    // FILE and FORM are empty in Ancestry exports: format and kind come from its own tags
    assert_eq!(
        (f.file.as_str(), f.form.as_deref(), f.kind.as_deref(), f.title.as_deref()),
        ("", Some("jpeg"), Some("portrait"), Some("Karl um 1900"))
    );
    assert_eq!((f.width, f.height, f.size), (Some(800), Some(1200), Some(123456)));
    assert_eq!(
        (m.description.as_deref(), m.place.as_deref(), m.url.as_deref()),
        (Some("Atelierfoto"), Some("Milwaukee"), Some("https://example.org/foto/1"))
    );
    assert_eq!(m.external[0].kind, "ancestry-media");

    assert_eq!(karl.tags, ["@T1@", "@T2@"]);
    let tags: Vec<_> = t.tags.iter().map(|x| (x.name.as_str(), x.category.as_deref(), x.note.as_deref())).collect();
    assert_eq!(tags, [("DNA Match", Some("DNA"), None), ("Auswanderer", Some("Custom"), Some("selbst vergeben"))]);
    assert_eq!(
        (karl.links[0].title.as_deref(), karl.links[0].url.as_str()),
        (Some("Auswandererliste"), "https://example.org/auswanderer/karl")
    );

    let fam = &t.families[0];
    assert_eq!(fam.relation.as_deref(), Some("Partner"));
    assert_eq!((fam.children[0].to_father.as_deref(), fam.children[0].to_mother.as_deref()), (Some("Adopted"), Some("Natural")));
    assert_eq!(fam.events[0].kind, EventKind::Marriage);
}

#[test]
fn known_tags_are_kept_and_unknown_ones_reported() {
    let t = tree();
    let kept: Vec<_> = t.reading.kept.keys().map(String::as_str).collect();
    assert_eq!(
        kept,
        [
            "FAM.MARR.SOUR._HPID",
            "FAM.MARR.SOUR._WPID",
            "OBJE._ATL",
            "OBJE._CREA",
            "OBJE._META",
            "OBJE._USER",
            "SOUR.PUBL.DATE",
            "SOUR.PUBL.PLAC",
            "SUBM"
        ]
    );
    // Only the tag nobody knows is reported, with its line
    assert_eq!(t.reading.unknown.iter().collect::<Vec<_>>(), [(&"INDI._ZUKUNFT".to_owned(), &1)]);
    assert_eq!(t.reading.unknown_lines.len(), 1);
}

#[test]
fn another_program_reads_the_same_file_without_ancestry() {
    // The same lines read as plain standard: Ancestry's tags are then unknown, nothing else breaks
    let path = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../testdata/dialekte/ancestry.ged");
    let doc = gedcom::read(&std::fs::read(path).unwrap());
    let t = gedcom::meaning::interpret_as(&doc, &gedcom::dialect::Standard);
    assert_eq!(t.people.len(), 3);
    assert!(t.tags.is_empty());
    assert!(t.people[0].keys.is_empty());
    assert!(t.reading.unknown.contains_key("INDI._EMPLOY"));
    // What many programs share is still understood
    assert!(t.people[0].media[0].primary);
    assert_eq!(t.families[0].children[0].to_father.as_deref(), Some("Adopted"));
}
