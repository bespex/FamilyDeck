//! Imports a file into a database in memory, locates its places and prints how well that went, as
//! counts: for real files, nothing is written to disk. With `--names`, a few place names of each kind
//! are printed too (to the terminal only, never into the repository).
//! `cargo run --release -p familydeck-core --example places_quality -- <file.ged> [--names]`
//! The Mini-GOV is used where it is installed (`FAMILYDECK_GOV`, else the usual data folder).

use familydeck_core::{db, export, import, places, query};
use std::collections::BTreeMap;

fn main() {
    let mut args = std::env::args().skip(1);
    let file = args.next().expect("usage: places_quality <file.ged> [--names]");
    let names = args.next().as_deref() == Some("--names");
    let gov = std::env::var("FAMILYDECK_GOV")
        .unwrap_or_else(|_| format!("{}/.local/share/familydeck/gov", std::env::var("HOME").unwrap_or_default()));
    places::gov::use_dir(gov.into());
    let bytes = std::fs::read(&file).unwrap();
    let mut conn = db::memory().unwrap();
    let started = std::time::Instant::now();
    import::first(&mut conn, &bytes, "file.ged", None).unwrap();
    let data = query::dataset(&conn).unwrap();
    println!("{} ms", started.elapsed().as_millis());
    let mut kinds: BTreeMap<String, Vec<&str>> = BTreeMap::new();
    for p in data.places.iter().filter(|p| p.kind == "place") {
        let k = match (p.lat.is_some(), p.sure) {
            (true, true) => "sure".to_owned(),
            (true, false) => format!("open {}", p.why.as_deref().unwrap_or("-")),
            (false, _) => format!("none {}", p.why.as_deref().unwrap_or("-")),
        };
        kinds.entry(k).or_default().push(&p.name);
    }
    if names {
        let west: Vec<String> = data
            .places
            .iter()
            .filter(|p| p.lon.is_some_and(|l| l < -30.0))
            .map(|p| format!("{}{}", p.name, if p.sure { " (sure)" } else { "" }))
            .collect();
        println!("west of the Atlantic {}: {}", west.len(), west.iter().take(40).cloned().collect::<Vec<_>>().join(" | "));
    }
    if names {
        let mut left: BTreeMap<String, usize> = BTreeMap::new();
        for t in data.place_texts.iter().filter(|t| t.text.contains('\u{FFFD}')) {
            for w in t.text.split(|c: char| !(c.is_alphanumeric() || c == '\u{FFFD}')).filter(|w| w.contains('\u{FFFD}')) {
                *left.entry(w.to_owned()).or_default() += 1;
            }
        }
        let mut left: Vec<_> = left.into_iter().collect();
        left.sort_by_key(|a| std::cmp::Reverse(a.1));
        println!("words still lost: {:?}", &left[..left.len().min(40)]);
    }
    let lost = data.place_texts.iter().filter(|t| t.text.contains('\u{FFFD}')).count();
    println!(
        "places {}, regions {}, texts still with lost letters {lost}",
        kinds.values().map(Vec::len).sum::<usize>(),
        data.places.len() - kinds.values().map(Vec::len).sum::<usize>()
    );
    let plan = export::plan(&conn, &bytes).unwrap();
    println!(
        "export: {} lines with mended places ({} texts), charset {:?} -> UTF-8, places still lost {}, other lines with lost letters {}",
        plan.lines,
        plan.changes.len(),
        plan.charset_from,
        plan.places_left,
        plan.other_left
    );
    for (k, v) in &kinds {
        println!("  {k}: {}", v.len());
        if names {
            println!("    {}", v.iter().take(12).copied().collect::<Vec<_>>().join(" | "));
        }
    }
}
