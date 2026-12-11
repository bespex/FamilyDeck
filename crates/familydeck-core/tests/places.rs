//! The invented `testdata/orte/orte.ged`: every part of every place text gets the level it stands
//! for by its name, whatever its position (docs/orte.md section 3).

use familydeck_core::gedcom;
use familydeck_core::places::{Directory, Level, split};
use std::path::Path;

fn places() -> Vec<String> {
    let path = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../testdata/orte/orte.ged");
    let tree = gedcom::interpret(&gedcom::read(&std::fs::read(path).unwrap()));
    tree.people.iter().flat_map(|p| p.events.iter().filter_map(|e| e.place.clone())).collect()
}

/// The levels of a text as letters, left to right: T part, O place, G region, L land, S state, ? unknown.
fn levels(text: &str) -> String {
    split(text, Directory::shipped())
        .iter()
        .map(|p| match p.level {
            Some(Level::Part) => 'T',
            Some(Level::Place) => 'O',
            Some(Level::Region) => 'G',
            Some(Level::Land) => 'L',
            Some(Level::State) => 'S',
            None => '?',
        })
        .collect()
}

#[test]
fn every_part_gets_its_level_by_name() {
    let got: Vec<(String, String)> = places().iter().map(|p| (p.clone(), levels(p))).collect();
    let want = [
        // Landscape and land in one text: the landscape is not mistaken for the land
        ("Musterfehn, Ostfriesland, Hannover, Deutschland", "OGLS"),
        // A district by its marker word, a historical state as the widest part
        ("Musterfehn, Kreis Leer, Hannover, Preußen", "OGLS"),
        ("Musterfehn, Niedersachsen, Deutschland", "OLS"),
        // Empty parts do not count
        ("Musterfehn, , , Deutschland", "OS"),
        // Only a landscape: the first part is taken as the place, but may be the landscape
        ("Ostfriesland, Deutschland", "OS"),
        ("Deutschland", "S"),
        // "Westfalen" is a land beside a state, written with "ss" as often
        ("Neudorf, Westfalen, Preussen", "OLS"),
        ("Neudorf, Westfalen, Deutschland", "OLS"),
        ("Neudorf, Mähren, Österreich", "OLS"),
        ("Kirchspiel Beispielholm, Schleswig-Holstein, Deutschland", "OLS"),
        // A farm by its marker word, its place beside it; a part the directory does not know stays
        // unknown, not guessed
        ("Hof Ahlerding, Musterfehn, Unbekanntland, Deutschland", "TO?S"),
    ];
    let want: Vec<(String, String)> = want.iter().map(|(a, b)| (a.to_string(), b.to_string())).collect();
    assert_eq!(got, want);
}

#[test]
fn a_place_that_may_be_a_landscape_says_so() {
    let parts = split("Ostfriesland, Deutschland", Directory::shipped());
    assert_eq!(parts[0].could_be, Some(Level::Region));
    assert_eq!(split("Musterfehn, Deutschland", Directory::shipped())[0].could_be, None);
}

#[test]
fn the_same_land_under_its_names_is_one_entry() {
    let d = Directory::shipped();
    let a = &split("Neudorf, Westfalen, Preussen", d)[1].entries;
    let b = &split("Neudorf, Westfalen, Deutschland", d)[1].entries;
    assert!(!a.is_empty());
    assert_eq!(a, b);
}
