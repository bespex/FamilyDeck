//! Prints only counts and level patterns for the place texts of a GEDCOM file (no names), so the level
//! recognition (docs/orte.md section 3) can be checked on real files: `cargo run --example place_levels
//! -- <file.ged>`.

use familydeck_core::gedcom;
use familydeck_core::places::curate::{Kind, curate};
use familydeck_core::places::{Directory, Level, key, split};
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
    // Merging (docs/orte.md section 4): how many places the texts become, how many names stay split
    let ids: Vec<String> = (0..texts.len()).map(|i| i.to_string()).collect();
    let c = curate(ids.iter().map(String::as_str).zip(texts.iter().map(String::as_str)), d);
    let places = c.places.iter().filter(|p| p.kind == Kind::Place).count();
    let mut names: BTreeMap<String, usize> = BTreeMap::new();
    for p in c.places.iter().filter(|p| p.kind == Kind::Place) {
        *names.entry(key(&p.name)).or_default() += 1;
    }
    let split_names = names.values().filter(|n| **n > 1).count();
    println!(
        "curated: {places} places, {} only a region, {} in doubt, {split_names} place names still on more than one place, {} with a near name",
        c.places.len() - places,
        c.doubts.len(),
        c.places.iter().filter(|p| p.approx).count()
    );
    // Why names stay split: the levels in which their places differ, or no level at all (doubt)
    let mut why: BTreeMap<String, usize> = BTreeMap::new();
    for (n, _) in names.iter().filter(|(_, c)| **c > 1) {
        let ps: Vec<_> = c.places.iter().filter(|p| p.kind == Kind::Place && key(&p.name) == *n).collect();
        let mut diff: BTreeSet<String> = BTreeSet::new();
        for a in &ps {
            for b in &ps {
                for (l, v) in &a.levels {
                    if let Some(w) = b.levels.get(l)
                        && key(v) != key(w)
                    {
                        diff.insert(format!("{l:?}"));
                    }
                }
            }
        }
        let k = if diff.is_empty() { "no level differs".to_string() } else { diff.into_iter().collect::<Vec<_>>().join("+") };
        *why.entry(k).or_default() += 1;
    }
    println!("split names by differing level: {why:?}");
    let mut p: Vec<_> = patterns.into_iter().collect();
    p.sort_by_key(|a| std::cmp::Reverse(a.1));
    for (k, n) in p.iter().take(15) {
        println!("{n:6}  {k}");
    }
}
