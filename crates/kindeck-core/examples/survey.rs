//! Prints only counts for a GEDCOM file and its media (no names, no paths), so real files can be
//! checked without their content leaving the terminal: `cargo run --example survey -- <file.ged>`.

use kindeck_core::{gedcom, media};
use std::collections::BTreeMap;
use std::path::Path;

fn main() {
    let file = std::env::args().nth(1).expect("usage: survey <file.ged>");
    let file = Path::new(&file);
    let dir = file.parent().unwrap();
    let scan = gedcom::scan(&std::fs::read(file).unwrap());
    let r = media::Resolver::new(dir, dir, BTreeMap::new());
    let (items, sum) = media::collect(&scan, &r);
    let mut found: BTreeMap<String, usize> = BTreeMap::new();
    let mut kinds: BTreeMap<String, usize> = BTreeMap::new();
    for i in &items {
        *found.entry(format!("{:?}", i.found)).or_default() += 1;
        *kinds.entry(format!("{:?}/{:?}", i.ref_kind, i.kind)).or_default() += 1;
    }
    println!(
        "dialect {:?}, encoding {:?}, line ends {}, lines {}",
        scan.dialect, scan.header.encoding, scan.header.line_endings, scan.lines
    );
    println!("people {}, families {}, sources {}, media records {}", scan.people.len(), scan.families, scan.sources, scan.media_records);
    println!("problems {}", scan.problem_count);
    println!("media {sum:?}");
    println!("found {found:?}");
    println!("kinds {kinds:?}");
    println!("with owners {}", items.iter().filter(|i| !i.owners.is_empty()).count());
}
