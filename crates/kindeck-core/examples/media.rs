//! How the media of a GEDCOM file are found: `media <file.ged> [folder the file came from]`. The file
//! is taken as imported alone into an empty project folder, so nothing lies beside it. Prints counts
//! only, never names, so it can be used on real files.

use kindeck_core::gedcom;
use kindeck_core::media::{self, Resolver};
use std::collections::BTreeMap;
use std::path::PathBuf;

fn main() {
    let mut args = std::env::args().skip(1);
    let file = PathBuf::from(args.next().expect("usage: media <file.ged> [folder]"));
    let base = args.next().map(PathBuf::from).unwrap_or_else(|| file.parent().unwrap().to_path_buf());
    let scan = gedcom::scan(&std::fs::read(&file).unwrap());
    let empty = std::env::temp_dir().join(format!("kindeck-media-{}", std::process::id()));
    std::fs::create_dir_all(&empty).unwrap();
    let started = std::time::Instant::now();
    let (items, sum) = media::collect(&scan, &Resolver::new(&empty, &base, BTreeMap::new()));
    let _ = std::fs::remove_dir(&empty);
    println!("{} references, {} files, {} ms", sum.refs, sum.files, started.elapsed().as_millis());
    println!(
        "outside {}, missing {}, ambiguous {}, no file {}, online {}",
        sum.outside, sum.missing, sum.ambiguous, sum.no_file, sum.online
    );
    println!("found: {:?}", sum.found);
    let mut kinds: BTreeMap<String, usize> = BTreeMap::new();
    for i in items.iter().filter(|i| i.path.is_none()) {
        *kinds.entry(format!("{:?} {:?}", i.status, i.ref_kind)).or_default() += 1;
    }
    println!("not found by form: {kinds:?}");
}
