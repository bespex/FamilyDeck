//! How the media of a GEDCOM file are found: `media <file.ged> [folder the file came from]`. The file
//! is taken as imported alone into an empty project folder, so nothing lies beside it. Prints counts
//! only, never names, so it can be used on real files.

use familydeck_core::gedcom;
use familydeck_core::media::{self, Resolver};
use std::collections::BTreeMap;
use std::path::PathBuf;

fn main() {
    let mut args = std::env::args().skip(1);
    let file = PathBuf::from(args.next().expect("usage: media <file.ged> [folder]"));
    let base = args.next().map(PathBuf::from).unwrap_or_else(|| file.parent().unwrap().to_path_buf());
    let scan = gedcom::scan(&std::fs::read(&file).unwrap());
    let empty = std::env::temp_dir().join(format!("familydeck-media-{}", std::process::id()));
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
    // The tabs of the media view (docs/konzept.md, "Medien gliedern"): how many files each would hold
    let count = |f: &dyn Fn(&media::MediaItem) -> bool| items.iter().filter(|i| f(i)).count();
    println!(
        "tabs: person or family {}, event {}, source {}, no anchor {}",
        count(&|i| i.anchors.iter().any(|a| a.record.is_some() && a.event.is_none() && !a.citation)),
        count(&|i| i.anchors.iter().any(|a| a.event.is_some())),
        count(&|i| i.anchors.iter().any(|a| a.source.is_some())),
        count(&|i| i.anchors.is_empty()),
    );
    let mut events: BTreeMap<&str, usize> = BTreeMap::new();
    for e in items.iter().flat_map(|i| i.anchors.iter().filter_map(|a| a.event.as_deref()).collect::<std::collections::BTreeSet<_>>()) {
        *events.entry(e).or_default() += 1;
    }
    println!("files by event: {events:?}");
    println!(
        "year: own {}, from an event {}, none {}",
        count(&|i| i.own_year),
        count(&|i| !i.own_year && i.year.is_some()),
        count(&|i| i.year.is_none())
    );
}
