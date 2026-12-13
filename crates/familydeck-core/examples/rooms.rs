//! Measures the rooms (docs/raeume.md) of a GEDCOM file after an import into a database in memory:
//! time, number and size of rooms per size, share of events without a room. Prints figures only, no
//! names or places, so it may run on real files.
//! `cargo run --release --example rooms -- <file.ged>`

use familydeck_core::places::gazetteer::km;
use familydeck_core::places::rooms::{self, Fine};
use familydeck_core::{db, import, query};
use std::collections::HashMap;

fn main() {
    let file = std::env::args().nth(1).expect("usage: rooms <file.ged>");
    let mut conn = db::memory().unwrap();
    import::first(&mut conn, &std::fs::read(&file).unwrap(), "file.ged", None).unwrap();
    // The curation of the places comes first and once; measured is the grouping alone
    familydeck_core::places::geo::refresh(&conn).unwrap();
    let t0 = std::time::Instant::now();
    rooms::compute(&conn).unwrap();
    let took = t0.elapsed();
    let data = query::dataset(&conn).unwrap();
    // Events per place, and where each place lies
    let mut events: HashMap<&str, usize> = HashMap::new();
    for p in &data.people {
        for e in &p.events {
            if let Some(pl) = &e.place {
                *events.entry(pl.as_str()).or_default() += 1;
            }
        }
    }
    let at: HashMap<&str, (f64, f64)> = data.places.iter().filter_map(|p| Some((p.id.as_str(), (p.lat?, p.lon?)))).collect();
    let all: usize = events.values().sum();
    println!("places {}, with coordinates {}, events with a place {}, computed in {:?}", data.places.len(), at.len(), all, took);
    for fine in Fine::ALL {
        let mut by: HashMap<&str, Vec<&str>> = HashMap::new();
        for p in &data.places {
            if let Some(m) = p.rooms.get(fine.key()) {
                by.entry(m.as_str()).or_default().push(p.id.as_str());
            }
        }
        let inroom: usize =
            data.places.iter().filter(|p| p.rooms.contains_key(fine.key())).map(|p| events.get(p.id.as_str()).copied().unwrap_or(0)).sum();
        let mut sizes: Vec<usize> = by.values().map(|v| v.len()).collect();
        sizes.sort();
        let mut weights: Vec<usize> = by.values().map(|v| v.iter().map(|p| events.get(p).copied().unwrap_or(0)).sum()).collect();
        weights.sort();
        let reach: Vec<f64> =
            by.iter().flat_map(|(m, v)| v.iter().filter_map(|p| Some(km(*at.get(p)?, *at.get(m)?))).collect::<Vec<_>>()).collect();
        let far = reach.iter().cloned().fold(0.0, f64::max);
        let q = |v: &Vec<usize>, f: f64| v.get(((v.len() as f64 - 1.0) * f) as usize).copied().unwrap_or(0);
        let big = weights.iter().rev().take(10).sum::<usize>();
        println!(
            "{:>5}: rooms {:>4} | places per room median {} p90 {} max {} | events per room median {} p90 {} max {} | rooms with >= 20 events {} | top 10 rooms hold {:.0}% | farthest place from main {:.1} km | events in a room {:.0}%",
            fine.key(),
            sizes.len(),
            q(&sizes, 0.5),
            q(&sizes, 0.9),
            sizes.last().unwrap_or(&0),
            q(&weights, 0.5),
            q(&weights, 0.9),
            weights.last().unwrap_or(&0),
            weights.iter().filter(|&&w| w >= 20).count(),
            100.0 * big as f64 / all.max(1) as f64,
            far,
            100.0 * inroom as f64 / all.max(1) as f64
        );
    }
}
