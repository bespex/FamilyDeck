//! Writes the dataset the interface works on (`query::dataset`) for a GEDCOM file as JSON into a
//! file, after an import into a database in memory. For checks of the interface's figures against
//! real files: the output holds names and places, so it goes to a file the caller names (inside
//! `.scratch/`), never to the terminal.
//! `cargo run --example dataset -- <file.ged> <out.json>`; with `FAMILYDECK_GOV=<folder>` the places
//! are located with the Mini-GOV in that folder too, as the app does.

use familydeck_core::{db, import, query};

fn main() {
    let mut args = std::env::args().skip(1);
    let (file, out) =
        (args.next().expect("usage: dataset <file.ged> <out.json>"), args.next().expect("usage: dataset <file.ged> <out.json>"));
    if let Some(gov) = std::env::var_os("FAMILYDECK_GOV") {
        familydeck_core::places::gov::use_dir(gov.into());
    }
    let bytes = std::fs::read(&file).unwrap();
    let mut conn = db::memory().unwrap();
    import::first(&mut conn, &bytes, "file.ged", None).unwrap();
    let data = query::dataset(&conn).unwrap();
    std::fs::write(&out, serde_json::to_string(&data).unwrap()).unwrap();
    println!("people {}, families {}, places {}", data.people.len(), data.families.len(), data.places.len());
}
