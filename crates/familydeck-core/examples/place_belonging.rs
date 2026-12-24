//! Measures how far the shipped directories (`place-levels.tsv`, `geonames.tsv.gz`, and optional
//! Mini-GOV) carry historical belonging at the time of dated events, per level (state, province/land,
//! district/region). Prints counts and percentages only — never names (T70, docs/konsolidierung.md §7).
//!
//! Usage:
//!   cargo run --release -p familydeck-core --example place_belonging -- <file.ged>

use familydeck_core::{
    db, import,
    places::{Directory, Entry, Level, gov},
    query,
};
use std::collections::{HashMap, HashSet};

/// A unit of the directory a place belongs to: level, from, to, named by the place itself.
type Unit = (Level, Option<i32>, Option<i32>, bool);

#[derive(Default)]
struct LevelStats {
    /** Dated events with a place where a unit at this level has year bounds covering the event year. */
    dated_match: usize,
    /** Dated events where the file's written unit at this level did NOT exist in the event year (e.g. "Niedersachsen" in 1850). */
    anachronism: usize,
    /** Dated events with a unit at this level, but without year bounds (cannot prove historical validity). */
    undated_only: usize,
    /** Dated events with no unit at this level in the directory. */
    missing: usize,
}

impl LevelStats {
    fn total(&self) -> usize {
        self.dated_match + self.anachronism + self.undated_only + self.missing
    }
    fn pct(&self, n: usize) -> f64 {
        let t = self.total();
        if t == 0 { 0.0 } else { (n as f64) * 100.0 / (t as f64) }
    }
}

fn covers(from: Option<i32>, to: Option<i32>, year: i32) -> Option<bool> {
    if from.is_none() && to.is_none() {
        return None;
    }
    let ok = from.is_none_or(|f| year >= f) && to.is_none_or(|t| year <= t);
    Some(ok)
}

/// Collects all directory entries reachable from a place's known level names (and their `within`
/// ancestors), tagged with the effective `(from, to)` bounds.
fn units_for_place(dir: &Directory, levels: &HashMap<String, String>) -> Vec<Unit> {
    let mut seeds: Vec<(usize, Level)> = Vec::new();
    for (k, lv) in [
        ("region", Level::Region),
        ("land", Level::Land),
        ("province", Level::Land),
        ("state", Level::State),
        ("country", Level::State),
    ] {
        if let Some(name) = levels.get(k) {
            for &idx in dir.lookup(name) {
                let e = &dir.entries[idx];
                if e.levels.contains(&lv) && !e.landscape {
                    seeds.push((idx, lv));
                }
            }
        }
    }

    let mut out = Vec::new();
    let mut visited: HashSet<usize> = HashSet::new();
    let mut queue: Vec<(usize, Option<i32>, Option<i32>, bool)> = seeds
        .into_iter()
        .map(|(i, _)| {
            let e = &dir.entries[i];
            (i, e.from, e.to, true)
        })
        .collect();

    while let Some((idx, eff_from, eff_to, direct)) = queue.pop() {
        if !visited.insert(idx) {
            continue;
        }
        let e: &Entry = &dir.entries[idx];
        for &lv in &e.levels {
            if matches!(lv, Level::Region | Level::Land | Level::State) && !e.landscape {
                out.push((lv, eff_from.or(e.from), eff_to.or(e.to), direct));
            }
        }
        for w in &e.within {
            for &pidx in dir.lookup_item(&w.item) {
                let pe = &dir.entries[pidx];
                let f = w.from.or(pe.from);
                let t = w.to.or(pe.to);
                queue.push((pidx, f, t, false));
            }
        }
    }
    out
}

fn eval_level(units: &[Unit], level: Level, year: i32, stats: &mut LevelStats) {
    let matching: Vec<_> = units.iter().filter(|(lv, _, _, _)| *lv == level).collect();
    if matching.is_empty() {
        stats.missing += 1;
        return;
    }
    // Check if any unit at this level has year bounds covering `year`
    let has_dated_hit = matching.iter().any(|(_, f, t, _)| covers(*f, *t, year) == Some(true));
    if has_dated_hit {
        stats.dated_match += 1;
        return;
    }
    // Check if any unit has year bounds that explicitly exclude `year` (anachronism)
    let has_anachronism = matching.iter().any(|(_, f, t, _)| covers(*f, *t, year) == Some(false));
    if has_anachronism {
        stats.anachronism += 1;
        return;
    }
    stats.undated_only += 1;
}

fn main() {
    let file = std::env::args().nth(1).expect("usage: place_belonging <file.ged>");
    let gov_dir = std::env::var("FAMILYDECK_GOV")
        .unwrap_or_else(|_| format!("{}/.local/share/familydeck/gov", std::env::var("HOME").unwrap_or_default()));
    let gov_present = std::path::Path::new(&gov_dir).exists();
    if gov_present {
        gov::use_dir(gov_dir.into());
    }

    let bytes = std::fs::read(&file).expect("read gedcom");
    let mut conn = db::memory().expect("memory db");
    import::first(&mut conn, &bytes, "file.ged", None).expect("import");
    let data = query::dataset(&conn).expect("dataset");
    let dir = Directory::shipped();

    // Precompute reachable directory units for each curated place
    let place_units: HashMap<String, Vec<Unit>> = data
        .places
        .iter()
        .map(|p| (p.id.clone(), units_for_place(dir, &p.levels)))
        .collect();

    let mut total_events = 0usize;
    let mut dated_with_place = 0usize;
    let mut state_s = LevelStats::default();
    let mut land_s = LevelStats::default();
    let mut region_s = LevelStats::default();

    let mut visit_event = |year: Option<i32>, place: Option<&str>| {
        total_events += 1;
        let (Some(y), Some(pid)) = (year, place) else {
            return;
        };
        dated_with_place += 1;
        let units = place_units.get(pid).map(Vec::as_slice).unwrap_or(&[]);
        eval_level(units, Level::State, y, &mut state_s);
        eval_level(units, Level::Land, y, &mut land_s);
        eval_level(units, Level::Region, y, &mut region_s);
    };

    for p in &data.people {
        for e in &p.events {
            visit_event(e.year, e.place.as_deref());
        }
    }
    for f in &data.families {
        for e in &f.events {
            visit_event(e.year, e.place.as_deref());
        }
    }

    // Also count directory coverage itself (how many entries in place-levels.tsv carry year bounds)
    let mut dir_counts = [(Level::State, 0usize, 0usize), (Level::Land, 0, 0), (Level::Region, 0, 0)];
    for e in &dir.entries {
        if e.landscape {
            continue;
        }
        let has_years = e.from.is_some() || e.to.is_some();
        for (lv, tot, dated) in &mut dir_counts {
            if e.levels.contains(lv) {
                *tot += 1;
                if has_years {
                    *dated += 1;
                }
            }
        }
    }

    println!("Mini-GOV installed: {gov_present}");
    println!("Events: {total_events} total, {dated_with_place} dated with place");
    for (name, st) in [("State (Staat)", &state_s), ("Province/Land (Land)", &land_s), ("District (Kreis)", &region_s)] {
        println!(
            "  {name:22} dated_match={:4} ({:5.1}%)  anachronism={:4} ({:5.1}%)  undated={:4} ({:5.1}%)  missing={:4} ({:5.1}%)",
            st.dated_match,
            st.pct(st.dated_match),
            st.anachronism,
            st.pct(st.anachronism),
            st.undated_only,
            st.pct(st.undated_only),
            st.missing,
            st.pct(st.missing),
        );
    }
    println!("Shipped directory (place-levels.tsv) entries with year bounds:");
    for (lv, tot, dated) in dir_counts {
        let pct = if tot == 0 { 0.0 } else { (dated as f64) * 100.0 / (tot as f64) };
        println!("  {lv:?}: {dated}/{tot} ({pct:.1}%)");
    }
}
