//! Prints only counts and level patterns for the place texts of a GEDCOM file (no names), so the level
//! recognition (docs/orte.md section 3) can be checked on real files: `cargo run --example place_levels
//! -- <file.ged>`.

use kindeck_core::gedcom;
use kindeck_core::places::{Directory, Level, split};
use std::collections::{BTreeMap, BTreeSet};

fn main() {
    let file = std::env::args().nth(1).expect("usage: place_levels <file.ged>");
    let tree = gedcom::interpret(&gedcom::read(&std::fs::read(file).unwrap()));
    let texts: BTreeSet<String> = tree
        .people
        .iter()
        .flat_map(|p| p.events.iter())
        .chain(tree.families.iter().flat_map(|f| f.events.iter()))
        .filter_map(|e| e.place.clone())
        .collect();
    let d = Directory::shipped();
    let mut patterns: BTreeMap<String, usize> = BTreeMap::new();
    let (mut parts, mut unknown, mut maybe) = (0, 0, 0);
    for t in &texts {
        let s = split(t, d);
        parts += s.len();
        unknown += s.iter().filter(|p| p.level.is_none()).count();
        maybe += s.iter().filter(|p| p.could_be.is_some()).count();
        let pat: String = s
            .iter()
            .map(|p| match p.level {
                Some(Level::Part) => 'T',
                Some(Level::Place) => 'O',
                Some(Level::Region) => 'G',
                Some(Level::Land) => 'L',
                Some(Level::State) => 'S',
                None => '?',
            })
            .collect();
        *patterns.entry(pat).or_default() += 1;
    }
    println!("place texts: {}, parts: {parts}, unknown parts: {unknown}, first part maybe a region or land: {maybe}", texts.len());
    let mut p: Vec<_> = patterns.into_iter().collect();
    p.sort_by_key(|a| std::cmp::Reverse(a.1));
    for (k, n) in p.iter().take(15) {
        println!("{n:6}  {k}");
    }
}
