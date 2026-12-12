//! The invented project in testdata/medien-beispiel: every form of media reference, read from a copy so
//! the test never writes into the repository.

use familydeck_core::media::{self, Found, Status};
use familydeck_core::project::Project;
use std::path::{Path, PathBuf};

fn copy_dir(from: &Path, to: &Path) {
    std::fs::create_dir_all(to).unwrap();
    for e in std::fs::read_dir(from).unwrap().flatten() {
        let target = to.join(e.file_name());
        if e.file_type().unwrap().is_dir() {
            if e.file_name() != ".familydeck" {
                copy_dir(&e.path(), &target);
            }
        } else {
            std::fs::copy(e.path(), target).unwrap();
        }
    }
}

fn testdata() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("../../testdata/medien-beispiel")
}

#[test]
fn every_reference_form() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path().join("medien-beispiel");
    copy_dir(&testdata(), &dir);
    let before = std::fs::read(dir.join("Beispiel.ged")).unwrap();

    let p = Project::init(&dir, "Beispiel.ged").unwrap();
    let scan = p.scan().unwrap();
    assert_eq!(scan.people.len(), 2);
    assert_eq!(scan.family_partners[0].partners, ["@I2@", "@I1@"]);
    let (items, sum) = media::collect(&scan, &p.resolver());
    let by_title = |t: &str| items.iter().find(|i| i.title.as_deref() == Some(t)).unwrap();

    assert_eq!((by_title("Taufe Anna").status, by_title("Taufe Anna").found), (Status::Inside, Some(Found::AsWritten)));
    // Windows does not tell upper from lower case: there the file is found as written
    assert_eq!(by_title("Hochzeit").found, Some(if cfg!(windows) { Found::AsWritten } else { Found::IgnoringCase }));
    assert!(by_title("Hochzeit").primary);
    // A Windows path whose last folder is the one here: found by the end of the path
    assert_eq!(by_title("Urkunde Karl").found, Some(Found::ByPartialPath));
    // Where they hang (the tabs of the media view) and their year: the baptism picture at the birth
    // of 1871, the town chronicle at the family, which names no year
    let taufe = by_title("Taufe Anna");
    assert_eq!((taufe.anchors[0].event.as_deref(), taufe.year, taufe.own_year), (Some("birth"), Some(1871), false));
    let chronik = by_title("Ortschronik");
    assert_eq!((chronik.anchors[0].record.as_deref(), chronik.anchors[0].people.len(), chronik.year), (Some("@F1@"), 2, None));
    assert_eq!(sum.found.get(&Found::ByPartialPath), Some(&1));
    assert_eq!(by_title("Ortschronik").owners, ["@F1@"]);
    assert_eq!(by_title("Foto ohne Datei").status, Status::NoFile);
    assert_eq!(by_title("Weblink").status, Status::Online);
    assert_eq!(by_title("Fehlt").status, Status::Missing);
    assert_eq!((sum.inside, sum.no_file, sum.online, sum.missing), (4, 1, 1, 1));

    assert_eq!(std::fs::read(dir.join("Beispiel.ged")).unwrap(), before, "the GEDCOM file is never changed");
}
