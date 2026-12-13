//! The curated places in `project.db` (`geo_*`, docs/orte.md section 10): computed from the place
//! texts of the import, the shipped directory and the user's own decisions (`usr_place.same_as`), and
//! computed again only when one of them changed. The views read places from here.

use super::curate::{Curated, Kind, curate};
use super::gazetteer::{Gazetteer, km};
use super::{Directory, Level};
use crate::Result;
use rusqlite::{Connection, params};
use std::collections::HashMap;
use std::hash::{Hash, Hasher};

/// Raised when the curation itself changes, so projects compute their places again.
const RULES: u32 = 7;

/// What the curation is computed from: the rules, the directory, the last import and the user's
/// decisions. The same input gives the same places, so nothing needs computing.
fn input(conn: &Connection) -> Result<String> {
    let mut h = std::collections::hash_map::DefaultHasher::new();
    RULES.hash(&mut h);
    super::SHIPPED.hash(&mut h);
    super::gazetteer::SHIPPED.hash(&mut h);
    super::gov::stamp().hash(&mut h);
    let run: Option<i64> = conn.query_row("SELECT max(id) FROM import_run", [], |r| r.get(0))?;
    run.hash(&mut h);
    let mut stmt = conn.prepare(
        "SELECT entity, same_as, latitude, longitude FROM usr_place WHERE same_as IS NOT NULL OR latitude IS NOT NULL ORDER BY entity",
    )?;
    for row in stmt.query_map([], |r| {
        Ok((r.get::<_, String>(0)?, r.get::<_, Option<String>>(1)?, r.get::<_, Option<f64>>(2)?, r.get::<_, Option<f64>>(3)?))
    })? {
        let (e, same, lat, lon) = row?;
        (e, same, lat.map(f64::to_bits), lon.map(f64::to_bits)).hash(&mut h);
    }
    Ok(format!("{:016x}", h.finish()))
}

/// Computes the curated places again if their input changed; says whether it did.
pub fn refresh(conn: &Connection) -> Result<bool> {
    let now = input(conn)?;
    let had: Option<String> = conn.query_row("SELECT value FROM geo_state WHERE key = 'input'", [], |r| r.get(0)).ok();
    if had.as_deref() == Some(now.as_str()) {
        return Ok(false);
    }
    let texts: Vec<(String, String)> = conn
        .prepare("SELECT entity, text FROM imp_place ORDER BY id")?
        .query_map([], |r| Ok((r.get(0)?, r.get(1)?)))?
        .collect::<rusqlite::Result<_>>()?;
    let mut c = curate(texts.iter().map(|(e, t)| (e.as_str(), t.as_str())), Directory::shipped());
    let user_at: HashMap<String, (f64, f64)> = conn
        .prepare("SELECT entity, latitude, longitude FROM usr_place WHERE latitude IS NOT NULL AND longitude IS NOT NULL")?
        .query_map([], |r| Ok((r.get(0)?, (r.get(1)?, r.get(2)?))))?
        .collect::<rusqlite::Result<_>>()?;
    let written: HashMap<&str, &str> = texts.iter().map(|(e, t)| (e.as_str(), t.as_str())).collect();
    let gov = super::gov::gazetteer();
    let mut sources = vec![Gazetteer::shipped()];
    sources.extend(gov.as_deref());
    let company = company(conn, &c)?;
    let found = locate(&mut c.places, &written, Directory::shipped(), &sources, &user_at, &company);

    // The user's word goes first: a text the user called another spelling of a place joins that
    // place, whatever the directory says
    let same_as: HashMap<String, String> = conn
        .prepare("SELECT entity, same_as FROM usr_place WHERE same_as IS NOT NULL")?
        .query_map([], |r| Ok((r.get(0)?, r.get(1)?)))?
        .collect::<rusqlite::Result<_>>()?;

    // The present country of every place found in a gazetteer: a text names "Preußen" or "Schlesien,
    // Deutschland", the spot says it lies in Poland today. Moves abroad are told by it (docs/raeume.md)
    let wanted: std::collections::HashSet<u32> = found.iter().filter_map(|f| f.gn).collect();
    let mut country: HashMap<u32, String> = HashMap::new();
    for g in &sources {
        for s in g.spots.iter().filter(|s| wanted.contains(&s.id)) {
            if let Some(c) = s.country {
                country.entry(s.id).or_insert_with(|| Directory::shipped().entries[c].name.clone());
            }
        }
    }

    let tx = conn.unchecked_transaction()?;
    tx.execute_batch("DELETE FROM geo_text; DELETE FROM geo_doubt; DELETE FROM geo_place;")?;
    let mut place = tx.prepare(
        "INSERT INTO geo_place (id, name, kind, levels, approx, lat, lon, gn, sure, options, near)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
    )?;
    for (p, at) in c.places.iter().zip(&found) {
        let mut levels: serde_json::Map<String, serde_json::Value> =
            p.levels.iter().map(|(l, n)| (format!("{l:?}").to_lowercase(), n.clone().into())).collect();
        // Else the state the text names, if it still exists: "Vereinigte Staaten" is a country of
        // today, "Oldenburg" is not, and a move there is no move abroad
        let named = p.levels.get(&Level::State).filter(|n| {
            Directory::shipped().lookup(n).iter().any(|&e| {
                let e = &Directory::shipped().entries[e];
                e.levels.contains(&Level::State) && e.to.is_none() && &e.name == *n
            })
        });
        if let Some(c) = at.gn.and_then(|g| country.get(&g)).or(named) {
            levels.insert("country".into(), c.clone().into());
        }
        let kind = if p.kind == Kind::Region { "region" } else { "place" };
        let options = (!at.options.is_empty()).then(|| serde_json::to_string(&at.options)).transpose()?;
        place.execute(params![
            p.id,
            p.name,
            kind,
            serde_json::Value::Object(levels).to_string(),
            p.approx,
            at.at.map(|a| a.0),
            at.at.map(|a| a.1),
            at.gn,
            at.sure,
            options,
            at.near
        ])?;
    }
    let mut text = tx.prepare("INSERT INTO geo_text (text, place, via) VALUES (?1, ?2, ?3)")?;
    for p in &c.places {
        for (i, t) in p.texts.iter().enumerate() {
            let (to, via) = match same_as.get(t).and_then(|o| c.of_text.get(o)) {
                Some(other) => (other, "user"),
                // Alone in its place, nothing was merged: the text as it stands
                None => (&p.id, if i == 0 && p.texts.len() == 1 { "text" } else { "directory" }),
            };
            text.execute(params![t, to, via])?;
        }
    }
    let mut doubt = tx.prepare("INSERT INTO geo_doubt (text, candidates) VALUES (?1, ?2)")?;
    for d in c.doubts.iter().filter(|d| !same_as.contains_key(&d.text)) {
        doubt.execute(params![d.text, serde_json::to_string(&d.candidates)?])?;
    }
    tx.execute("INSERT OR REPLACE INTO geo_state (key, value) VALUES ('input', ?1), ('stage', '3')", params![now])?;
    drop((place, text, doubt));
    tx.commit()?;
    Ok(true)
}

/// Per curated place, the places it keeps company with: those of the same people and of the people
/// they share a family with (parents, partners, children). Of several places of one name, the one
/// near where the family lived is the likelier one, wherever in the world that was.
fn company(conn: &Connection, c: &super::curate::Curation) -> Result<Vec<Vec<usize>>> {
    let index: HashMap<&str, usize> = c.places.iter().enumerate().map(|(i, p)| (p.id.as_str(), i)).collect();
    let of = |text: &str| c.of_text.get(text).and_then(|id| index.get(id.as_str())).copied();
    let mut of_person: HashMap<i64, Vec<usize>> = HashMap::new();
    let mut families: HashMap<i64, Vec<i64>> = HashMap::new();
    for row in conn.prepare("SELECT family, person FROM imp_member WHERE person IS NOT NULL")?.query_map([], |r| Ok((r.get(0)?, r.get(1)?)))? {
        let (family, person): (i64, i64) = row?;
        families.entry(family).or_default().push(person);
    }
    // An event of a family (a marriage) is an event of its partners
    let mut stmt = conn.prepare(
        "SELECT e.person, e.family, pl.entity FROM imp_event e JOIN imp_place pl ON pl.id = e.place WHERE e.place IS NOT NULL",
    )?;
    for row in stmt.query_map([], |r| Ok((r.get::<_, Option<i64>>(0)?, r.get::<_, Option<i64>>(1)?, r.get::<_, String>(2)?)))? {
        let (person, family, text) = row?;
        let Some(place) = of(&text) else { continue };
        for p in person.into_iter().chain(family.and_then(|f| families.get(&f)).into_iter().flatten().copied()) {
            of_person.entry(p).or_default().push(place);
        }
    }
    let mut out: Vec<Vec<usize>> = vec![Vec::new(); c.places.len()];
    let mut add = |a: &[usize], b: &[usize]| {
        for &x in a {
            out[x].extend(b.iter().copied().filter(|&y| y != x));
        }
    };
    for places in of_person.values() {
        add(places, places);
    }
    for members in families.values() {
        for (i, a) in members.iter().enumerate() {
            for b in &members[i + 1..] {
                if let (Some(pa), Some(pb)) = (of_person.get(a), of_person.get(b)) {
                    add(pa, pb);
                    add(pb, pa);
                }
            }
        }
    }
    Ok(out)
}

/// Where a curated place lies, from the gazetteer or the user (docs/orte.md section 10, stage 3).
#[derive(Debug, Clone, Default)]
struct Found {
    at: Option<(f64, f64)>,
    gn: Option<u32>,
    /// One place fits, or the user chose: otherwise the nearest of several to the family's places,
    /// for the user to settle in "Prüfen"
    sure: bool,
    options: Vec<Option_>,
    /// The gazetteer lacks the place (a hamlet, a farm): it lies at the place its text names next
    /// ("Hamlet, Village, District"), the name of which this holds
    near: Option<String>,
}

/// A place of the gazetteer an unsure place may be, for the user to choose.
#[derive(Debug, Clone, serde::Serialize)]
struct Option_ {
    gn: u32,
    lat: f64,
    lon: f64,
    /// What it lies in, narrowest first, for telling the options apart
    within: Vec<String>,
}

/// Spots closer than this are one place written twice in the gazetteer (a town and its seat).
const SAME_KM: f64 = 10.0;

/// Gives each curated place its coordinates and fills the levels its texts leave out (the district of
/// a place written "Ort, Land, Staat"). Only a sure match fills levels: a guess must not move a
/// person into another region.
fn locate(
    places: &mut [Curated],
    written: &HashMap<&str, &str>,
    dir: &Directory,
    sources: &[&Gazetteer],
    user: &HashMap<String, (f64, f64)>,
    company: &[Vec<usize>],
) -> Vec<Found> {
    let mut found = vec![Found::default(); places.len()];
    let mut open: Vec<(usize, &Gazetteer, Vec<usize>, Option<(f64, f64)>)> = Vec::new();
    for (i, p) in places.iter_mut().enumerate() {
        if let Some(&at) = user.get(&p.id) {
            found[i] = Found { at: Some(at), sure: true, ..Default::default() };
            continue;
        }
        if p.kind != Kind::Place {
            // A text that names a district only ("Town, Land" where the district is named after
            // its town): the town it is named after, a seat no level contradicts; or the middle of
            // the district's places. A landscape or a land has no such spot.
            let levels: Vec<(Level, Vec<usize>)> = p
                .levels
                .iter()
                .filter(|(l, _)| **l > Level::Region)
                .map(|(l, n)| (*l, dir.lookup(n).iter().copied().filter(|&e| dir.entries[e].levels.contains(l)).collect()))
                .collect();
            // Only where the text says what it lies in: a bare name may be a town anywhere
            if levels.iter().all(|(_, n)| n.is_empty()) {
                continue;
            }
            // The middle of its places only for a district: a land has no such spot (a city that
            // is a land has its seat)
            let district = dir.lookup(&p.name).iter().any(|&e| dir.entries[e].levels.contains(&Level::Region) && !dir.entries[e].landscape);
            let seat = sources.iter().find_map(|g| {
                let c: Vec<_> = g.candidates(dir, &p.name, &levels).into_iter().filter(|c| !c.weak && g.spots[c.spot].rank <= 1).collect();
                let b = *c.first()?;
                let at = |s: usize| (g.spots[s].lat, g.spots[s].lon);
                c.iter().filter(|x| x.confirmed == b.confirmed).all(|x| km(at(x.spot), at(b.spot)) <= SAME_KM).then(|| (at(b.spot), g.spots[b.spot].id))
            });
            if let Some((at, gn)) = seat {
                found[i] = Found { at: Some(at), gn: Some(gn), sure: true, options: vec![], near: None };
            } else if let Some((at, _)) = sources.iter().filter(|_| district).find_map(|g| g.area(dir, &p.name, &levels)) {
                found[i] = Found { at: Some(at), gn: None, sure: true, options: vec![], near: None };
            }
            continue;
        }
        let levels: Vec<(Level, Vec<usize>)> = p
            .levels
            .iter()
            .filter(|(l, _)| **l >= Level::Region)
            .map(|(l, n)| (*l, dir.lookup(n).iter().copied().filter(|&e| dir.entries[e].levels.contains(l)).collect()))
            .collect();
        // The place itself in each source first (the shipped gazetteer, then GOV with its hamlets),
        // only then its neighbour
        let mut near = None;
        let mut hit = sources.iter().map(|g| (*g, g.candidates(dir, &p.name, &levels))).find(|(_, c)| !c.is_empty());
        // Only places whose land or district contradicts the text: the neighbour it names may fit better
        if hit.as_ref().is_none_or(|(_, c)| c[0].weak) {
            // The text names a district and no place in it ("Example County, State"): the middle
            // of the district's places
            if let Some((g, (at, s))) = sources.iter().find_map(|g| g.area(dir, &p.name, &levels).map(|a| (*g, a))) {
                found[i] = Found { at: Some(at), gn: None, sure: true, options: vec![], near: None };
                fill(p, dir, g, s);
                continue;
            }
            let mut area = None;
            // A hamlet the gazetteer lacks: the village its text names after it; or the town a
            // district is named after ("Hamlet, Kreis Town"), never a landscape or a land
            let parts = written.get(p.id.as_str()).map(|t| super::split(t, dir)).unwrap_or_default();
            let town = |x: &&super::Part| match x.level {
                None | Some(Level::Part | Level::Place) => true,
                Some(Level::Region) => !x.entries.iter().any(|&e| dir.entries[e].landscape),
                _ => false,
            };
            'parts: for part in parts.iter().skip(1).filter(|x| !x.text.is_empty()).filter(town) {
                // A district stands for the town it is named after only: a place that the text's
                // levels do not contradict, never some hamlet that happens to carry the name
                let district = part.level == Some(Level::Region);
                for g in sources {
                    let c = g.candidates(dir, &part.text, &levels);
                    if c.first().is_some_and(|b| district && (b.weak || g.spots[b.spot].rank > 2)) {
                        continue;
                    }
                    // A place in a district the sources know as a district: better than a place of
                    // the district's name that the text's levels contradict
                    if c.first().is_none_or(|b| b.weak) && let Some(a) = g.area(dir, &part.text, &levels) {
                        area = Some((*g, a, part.text.clone()));
                        break 'parts;
                    }
                    if !c.is_empty() && (hit.is_none() || !c[0].weak) {
                        hit = Some((g, c));
                        near = Some(part.text.clone());
                        break 'parts;
                    }
                }
            }
            if let Some((g, (at, s), name)) = area {
                found[i] = Found { at: Some(at), gn: None, sure: true, options: vec![], near: Some(name) };
                fill(p, dir, g, s);
                continue;
            }
        }
        let Some((gaz, cands)) = hit else { continue };
        let best = cands[0];
        let first = best.spot;
        let top: Vec<usize> = cands.iter().filter(|c| c.confirmed == best.confirmed && c.weak == best.weak).map(|c| c.spot).collect();
        let spot = |s: usize| (gaz.spots[s].lat, gaz.spots[s].lon);
        if !best.weak && top.iter().all(|&s| km(spot(s), spot(first)) <= SAME_KM) {
            let s = &gaz.spots[first];
            found[i] = Found { at: Some((s.lat, s.lon)), gn: Some(s.id), sure: true, options: vec![], near };
            fill(p, dir, gaz, first);
        } else {
            found[i].near = near;
            // What the texts name after the place ("Hamlet, Village, …"), where that is one place
            // for sure: of several hamlets of the name, the one beside that village is meant
            let beside = p.texts.iter().filter_map(|t| written.get(t.as_str())).find_map(|text| {
                super::split(text, dir).iter().skip(1).filter(|x| !x.text.is_empty() && super::key(&x.text) != super::key(&p.name) && matches!(x.level, None | Some(Level::Part | Level::Place))).find_map(|part| {
                    sources.iter().find_map(|g| {
                        let c = g.candidates(dir, &part.text, &levels);
                        let b = *c.first().filter(|b| !b.weak)?;
                        let at = |s: usize| (g.spots[s].lat, g.spots[s].lon);
                        c.iter().filter(|x| !x.weak && x.confirmed == b.confirmed).all(|x| km(at(x.spot), at(b.spot)) <= SAME_KM).then(|| at(b.spot))
                    })
                })
            });
            open.push((i, gaz, top, beside));
        }
    }
    // Where the family lived: the middle of the places found for sure. Of several places of one name,
    // the nearest to it is the likelier one; the user decides
    let mut lats: Vec<f64> = found.iter().filter(|f| f.sure).filter_map(|f| f.at.map(|a| a.0)).collect();
    let mut lons: Vec<f64> = found.iter().filter(|f| f.sure).filter_map(|f| f.at.map(|a| a.1)).collect();
    lats.sort_by(f64::total_cmp);
    lons.sort_by(f64::total_cmp);
    let home = (lats.get(lats.len() / 2).copied().unwrap_or(51.0), lons.get(lons.len() / 2).copied().unwrap_or(10.0));
    for (i, gaz, mut top, beside) in open {
        // The family's own places first: where the people of this place, their parents, partners
        // and children were for sure. Each as often as it is named, so the place of ten events
        // outweighs the one of a single journey. Without any, the middle of all places.
        let around: Vec<(f64, f64)> = company.get(i).into_iter().flatten().filter(|&&j| found[j].sure).filter_map(|&j| found[j].at).collect();
        let far = |s: usize| {
            let at = (gaz.spots[s].lat, gaz.spots[s].lon);
            if let Some(b) = beside {
                return km(at, b);
            }
            if around.is_empty() {
                return km(at, home);
            }
            let mut d: Vec<f64> = around.iter().map(|&o| km(at, o)).collect();
            d.sort_by(f64::total_cmp);
            // The nearer quarter: a family that emigrated has places on two continents, and the
            // place is near one of the two groups, not between them
            d[d.len() / 4]
        };
        top.sort_by(|&a, &b| far(a).total_cmp(&far(b)));
        // One option per place: the gazetteer may hold a place twice (a town and its seat)
        let mut kept: Vec<usize> = Vec::new();
        for s in top {
            if !kept.iter().any(|&k| km((gaz.spots[k].lat, gaz.spots[k].lon), (gaz.spots[s].lat, gaz.spots[s].lon)) <= SAME_KM) {
                kept.push(s);
            }
        }
        let options = kept
            .iter()
            .take(8)
            .map(|&s| {
                let spot = &gaz.spots[s];
                let within = spot.units.iter().rev().chain(spot.country.iter()).map(|&e| dir.entries[e].name.clone()).collect();
                Option_ { gn: spot.id, lat: spot.lat, lon: spot.lon, within }
            })
            .collect();
        let s = &gaz.spots[kept[0]];
        found[i] = Found { at: Some((s.lat, s.lon)), gn: Some(s.id), sure: false, options, near: found[i].near.take() };
    }
    found
}

/// The levels a place's texts leave out, from the units the gazetteer places it in: the narrowest
/// district, the land, the country. Under the directory's names, so they meet the texts that do name them.
fn fill(p: &mut Curated, dir: &Directory, gaz: &Gazetteer, spot: usize) {
    let s = &gaz.spots[spot];
    for level in [Level::Region, Level::Land] {
        if !p.levels.contains_key(&level)
            && let Some(&e) = s.units.iter().rev().find(|&&e| dir.entries[e].levels.contains(&level))
        {
            p.levels.insert(level, dir.entries[e].name.clone());
        }
    }
    if !p.levels.contains_key(&Level::State)
        && let Some(e) = s.country
    {
        p.levels.insert(Level::State, dir.entries[e].name.clone());
    }
}

/// The user's choice of where a place lies (`usr_place`): one of the options in "Prüfen", or `None`
/// to leave it to FamilyDeck again.
pub fn set_location(conn: &Connection, place: &str, at: Option<(f64, f64)>) -> Result<()> {
    conn.execute(
        "INSERT INTO usr_place (entity, latitude, longitude) VALUES (?1, ?2, ?3)
         ON CONFLICT(entity) DO UPDATE SET latitude = excluded.latitude, longitude = excluded.longitude",
        params![place, at.map(|a| a.0), at.map(|a| a.1)],
    )?;
    Ok(())
}

/// The user's word on a place text (`usr_place.same_as`): another spelling of the place `same_as`,
/// kept apart when that is its own place, or back to what FamilyDeck finds with `None`. The places are
/// computed again on the next read; the word survives every import, as it hangs on identities (D2).
pub fn set_same_as(conn: &Connection, text: &str, same_as: Option<&str>) -> Result<()> {
    conn.execute(
        "INSERT INTO usr_place (entity, same_as) VALUES (?1, ?2) ON CONFLICT(entity) DO UPDATE SET same_as = excluded.same_as",
        params![text, same_as],
    )?;
    Ok(())
}

/// Merges two places: every text of the place `place` becomes another spelling of `into`.
pub fn merge(conn: &Connection, place: &str, into: &str) -> Result<()> {
    refresh(conn)?;
    let texts: Vec<String> =
        conn.prepare("SELECT text FROM geo_text WHERE place = ?1")?.query_map([place], |r| r.get(0))?.collect::<rusqlite::Result<_>>()?;
    for t in texts {
        set_same_as(conn, &t, Some(into))?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{db, import};

    #[test]
    fn spellings_become_one_place_and_are_computed_once() {
        let bytes = std::fs::read(concat!(env!("CARGO_MANIFEST_DIR"), "/../../testdata/orte/orte.ged")).unwrap();
        let mut c = db::memory().unwrap();
        import::first(&mut c, &bytes, "orte.ged", None).unwrap();
        assert!(refresh(&c).unwrap());
        assert!(!refresh(&c).unwrap(), "same input, nothing to compute");
        let texts: i64 = c.query_row("SELECT count(*) FROM imp_place", [], |r| r.get(0)).unwrap();
        let places: i64 = c.query_row("SELECT count(*) FROM geo_place", [], |r| r.get(0)).unwrap();
        let mapped: i64 = c.query_row("SELECT count(*) FROM geo_text", [], |r| r.get(0)).unwrap();
        assert_eq!(mapped, texts, "every text has its place");
        assert!(places < texts, "{places} of {texts}");
        let musterfehn: i64 = c.query_row("SELECT count(*) FROM geo_place WHERE name = 'Musterfehn'", [], |r| r.get(0)).unwrap();
        assert_eq!(musterfehn, 1);
    }

    #[test]
    fn the_gazetteer_places_a_place_and_fills_its_district() {
        let ged = "0 HEAD\n1 CHAR UTF-8\n0 @I1@ INDI\n1 BIRT\n2 PLAC Liegnitz, Schlesien, Deutschland\n1 DEAT\n2 PLAC Erfundenweiler, Heidelberg, Baden-Württemberg, Deutschland\n\
            0 @I2@ INDI\n1 BIRT\n2 PLAC Neudorf, Deutschland\n1 DEAT\n2 PLAC Musterfehn, Deutschland\n0 TRLR\n";
        let mut c = db::memory().unwrap();
        import::first(&mut c, ged.as_bytes(), "x.ged", None).unwrap();
        refresh(&c).unwrap();
        let get = |name: &str| -> (Option<f64>, Option<f64>, bool, Option<String>, Option<String>, String) {
            c.query_row("SELECT lat, lon, sure, options, near, levels FROM geo_place WHERE name = ?1", [name], |r| {
                Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?, r.get(5)?))
            })
            .unwrap()
        };
        // The German name of a Polish city, under the Germany of its time
        let (lat, lon, sure, _, _, _) = get("Liegnitz");
        assert!(sure && (lat.unwrap() - 51.2).abs() < 0.2 && (lon.unwrap() - 16.2).abs() < 0.2, "{lat:?} {lon:?}");
        // A hamlet the gazetteer lacks lies at the town its text names next, with the town's district
        let (lat, _, sure, _, near, levels) = get("Erfundenweiler");
        assert!(sure && (lat.unwrap() - 49.4).abs() < 0.2, "{lat:?} {sure} {near:?} {levels}");
        assert_eq!(near.as_deref(), Some("Heidelberg"));
        assert!(levels.contains("\"region\""), "{levels}");
        // Hundreds of places of one name: the nearest, for the user to settle
        let (lat, _, sure, options, _, _) = get("Neudorf");
        assert!(lat.is_some() && !sure && options.unwrap().matches("\"gn\"").count() > 1);
        // Unknown: nowhere
        assert_eq!(get("Musterfehn").0, None);
        // The user's choice holds
        let id: String = c.query_row("SELECT id FROM geo_place WHERE name = 'Neudorf'", [], |r| r.get(0)).unwrap();
        set_location(&c, &id, Some((50.0, 10.0))).unwrap();
        refresh(&c).unwrap();
        let (lat, _, sure, options, _, _) = get("Neudorf");
        assert_eq!((lat, sure, options), (Some(50.0), true, None));
    }

    #[test]
    fn what_a_text_says_about_where_decides_between_places_of_one_name() {
        // (invented places beside real towns and districts of the shipped gazetteer)
        let ged = "0 HEAD\n1 CHAR UTF-8\n\
            0 @I1@ INDI\n1 BIRT\n2 PLAC Die Kirche St. Beispiel (Example Church) in Heidelberg, Baden-Württemberg, Deutschland\n\
            1 DEAT\n2 PLAC Erfundenhof, Kreis Ammerland, Niedersachsen, Deutschland\n\
            0 @I2@ INDI\n1 BIRT\n2 PLAC Neudorf, Friesland, Niedersachsen, Deutschland\n\
            1 DEAT\n2 PLAC Neudorf, Leer, Niedersachsen, Deutschland\n\
            0 @I3@ INDI\n1 BIRT\n2 PLAC Rastede-Heidelberg, Ammerland, Niedersachsen, Deutschland\n0 TRLR\n";
        let mut c = db::memory().unwrap();
        import::first(&mut c, ged.as_bytes(), "x.ged", None).unwrap();
        refresh(&c).unwrap();
        let at = |text: &str| -> (Option<f64>, Option<f64>) {
            c.query_row(
                "SELECT p.lat, p.lon FROM imp_place i JOIN geo_text t ON t.text = i.entity JOIN geo_place p ON p.id = t.place WHERE i.text LIKE ?1",
                [format!("{text}%")],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .unwrap()
        };
        // A building described by the town it stands in lies in that town
        let (lat, lon) = at("Die Kirche");
        assert!((lat.unwrap() - 49.4).abs() < 0.2 && (lon.unwrap() - 8.7).abs() < 0.2, "{lat:?} {lon:?}");
        // A district is no village: a hamlet the gazetteer lacks does not move to a village that
        // carries the district's name in another land
        let (lat, _) = at("Erfundenhof");
        assert!(lat.is_none_or(|l| l > 52.0), "{lat:?}");
        // A district that shares its name with a province abroad keeps two places of one name apart
        let (a, b) = (at("Neudorf, Friesland"), at("Neudorf, Leer"));
        assert!(a.1.unwrap() > 8.0 && b.1.unwrap() < 8.0, "{a:?} {b:?}");
        // "Hamlet-Village": the hamlet, not nothing
        let (lat, _) = at("Rastede-Heidelberg");
        assert!((lat.unwrap() - 53.25).abs() < 0.2, "{lat:?}");
    }

    #[test]
    fn of_places_of_one_name_the_one_near_the_family_is_taken() {
        // Most of the tree lived in the north; one couple in the south, and their child was born in
        // a "Neudorf" (there are hundreds). It is the one near the parents, not near the many.
        let north = ["Rastede", "Varel", "Jever", "Aurich", "Leer", "Emden", "Norden"];
        let mut ged = String::from("0 HEAD\n1 CHAR UTF-8\n");
        for (i, town) in north.iter().enumerate() {
            ged += &format!("0 @N{i}@ INDI\n1 BIRT\n2 PLAC {town}, Niedersachsen, Deutschland\n");
        }
        ged += "0 @I1@ INDI\n1 BIRT\n2 PLAC Heidelberg, Baden-Württemberg, Deutschland\n1 FAMS @F1@\n\
            0 @I2@ INDI\n1 BIRT\n2 PLAC Mannheim, Baden-Württemberg, Deutschland\n1 FAMS @F1@\n\
            0 @I3@ INDI\n1 BIRT\n2 PLAC Neudorf\n1 FAMC @F1@\n\
            0 @F1@ FAM\n1 HUSB @I1@\n1 WIFE @I2@\n1 CHIL @I3@\n0 TRLR\n";
        let mut c = db::memory().unwrap();
        import::first(&mut c, ged.as_bytes(), "x.ged", None).unwrap();
        refresh(&c).unwrap();
        let (lat, lon, sure): (f64, f64, bool) =
            c.query_row("SELECT lat, lon, sure FROM geo_place WHERE name = 'Neudorf'", [], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?))).unwrap();
        assert!(!sure, "still for the user to settle");
        assert!(km((lat, lon), (49.41, 8.69)) < 100.0, "{lat} {lon}");
    }

    #[test]
    fn the_users_word_settles_a_doubt() {
        let ged = "0 HEAD\n1 CHAR UTF-8\n0 @I1@ INDI\n1 BIRT\n2 PLAC Neudorf, Westfalen, Preußen\n1 DEAT\n2 PLAC Neudorf, Mähren, Österreich\n0 @I2@ INDI\n1 BIRT\n2 PLAC Neudorf\n0 TRLR\n";
        let mut c = db::memory().unwrap();
        import::first(&mut c, ged.as_bytes(), "x.ged", None).unwrap();
        refresh(&c).unwrap();
        let doubts = || c.query_row("SELECT count(*) FROM geo_doubt", [], |r| r.get::<_, i64>(0)).unwrap();
        assert_eq!(doubts(), 1);
        let (short, target): (String, String) =
            c.query_row("SELECT d.text, json_extract(d.candidates, '$[0]') FROM geo_doubt d", [], |r| Ok((r.get(0)?, r.get(1)?))).unwrap();
        set_same_as(&c, &short, Some(&target)).unwrap();
        assert!(refresh(&c).unwrap());
        assert_eq!(doubts(), 0);
        let place: String = c.query_row("SELECT place FROM geo_text WHERE text = ?1", [&short], |r| r.get(0)).unwrap();
        assert_eq!(place, target);
        // Kept apart: its own place, and no longer a doubt
        set_same_as(&c, &short, Some(&short)).unwrap();
        refresh(&c).unwrap();
        let place: String = c.query_row("SELECT place FROM geo_text WHERE text = ?1", [&short], |r| r.get(0)).unwrap();
        assert_eq!((place, doubts()), (short.clone(), 0));
        // Two places made one: every spelling of the first goes to the second
        let places = |c: &Connection| c.query_row("SELECT count(DISTINCT place) FROM geo_text", [], |r| r.get::<_, i64>(0)).unwrap();
        let before = places(&c);
        let (a, b): (String, String) = c.query_row("SELECT min(id), max(id) FROM geo_place", [], |r| Ok((r.get(0)?, r.get(1)?))).unwrap();
        merge(&c, &a, &b).unwrap();
        refresh(&c).unwrap();
        assert_eq!(places(&c), before - 1);
    }
}
