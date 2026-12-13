//! All FamilyDeck knows about one curated place, for a sheet to read (docs/konsolidierung.md,
//! section 4.2): how the file writes it, what it lies in and when that existed, and what the
//! directories say about it, each with the id a link to its page needs. Read on request, from the
//! files as they lie on the computer: nothing here is kept in memory for a sheet opened now and then.

use super::gazetteer::{Gazetteer, km};
use super::{Directory, Level, gov};
use crate::Result;
use flate2::read::GzDecoder;
use rusqlite::{Connection, OptionalExtension};
use serde::Serialize;
use std::io::Read;

/// A spot of another directory further away than this is another place of that name.
const SAME_KM: f64 = 5.0;

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Unit {
    /// The Wikidata item, where the directory knows the unit.
    pub item: Option<String>,
    pub name: String,
    pub from: Option<i32>,
    pub to: Option<i32>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LevelInfo {
    /// `region`, `land` or `state`
    pub level: String,
    /// As the fullest text writes it
    pub written: String,
    /// The entry of the directory it was read as; `None` for a name the directory does not know
    pub unit: Option<Unit>,
    /// A landscape, not a district
    pub landscape: bool,
    /// What the unit lay in, with the years where they are known
    pub within: Vec<Unit>,
}

/// What one directory says about the place.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Source {
    /// The id at the source: a GeoNames number, a GOV id
    pub id: String,
    /// What kind of place the source calls it: a GeoNames feature code, a GOV type
    pub kind: String,
    /// The main name first, then the others the source lists
    pub names: Vec<String>,
    pub lat: f64,
    pub lon: f64,
    /// What it lies in, widest first, as the source names it
    pub units: Vec<String>,
    pub zip: Option<String>,
    /// Whether the place has its position from this entry; otherwise it is the entry of that name
    /// lying at the same spot
    pub chosen: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaceInfo {
    pub id: String,
    pub name: String,
    /// Every spelling of the file that means it, with the number of events written so
    pub texts: Vec<(String, i64)>,
    pub levels: Vec<LevelInfo>,
    pub geonames: Option<Source>,
    pub gov: Option<Source>,
}

fn unit(dir: &Directory, e: usize) -> Unit {
    let x = &dir.entries[e];
    Unit { item: Some(x.item.clone()), name: x.name.clone(), from: x.from, to: x.to }
}

/// The line of a gazetteer file that starts with this id.
fn line_of(text: &str, id: u32) -> Option<Vec<String>> {
    let start = format!("{id}\t");
    text.lines().find(|l| l.starts_with(&start)).map(|l| l.split('\t').map(str::to_owned).collect())
}

/// The spot the place has its position from, or the one of its name at the same spot.
fn spot_of(gaz: &Gazetteer, own: Option<u32>, name: &str, at: Option<(f64, f64)>) -> Option<(u32, bool)> {
    if let Some(s) = own.and_then(|id| gaz.spots.iter().find(|s| s.id == id)) {
        return Some((s.id, true));
    }
    let at = at?;
    gaz.lookup(name)
        .iter()
        .map(|&i| &gaz.spots[i])
        .map(|s| (km((s.lat, s.lon), at), s.id))
        .filter(|(d, _)| *d <= SAME_KM)
        .min_by(|a, b| a.0.total_cmp(&b.0))
        .map(|(_, id)| (id, false))
}

fn geonames(dir: &Directory, own: Option<u32>, name: &str, at: Option<(f64, f64)>) -> Option<Source> {
    let (id, chosen) = spot_of(Gazetteer::shipped(), own, name, at)?;
    let mut text = String::new();
    GzDecoder::new(super::gazetteer::SHIPPED).read_to_string(&mut text).ok()?;
    let col = line_of(&text, id)?;
    if col.len() < 7 {
        return None;
    }
    // A unit is a Wikidata item where GeoNames knows it, otherwise a name
    let units = col[5]
        .split(',')
        .filter(|u| !u.is_empty())
        .map(|u| dir.lookup_item(u).first().map(|&e| dir.entries[e].name.clone()).unwrap_or_else(|| u.to_owned()))
        .collect();
    Some(Source {
        id: id.to_string(),
        kind: col[3].clone(),
        names: col[6].split('|').map(str::to_owned).collect(),
        lat: col[1].parse().ok()?,
        lon: col[2].parse().ok()?,
        units,
        zip: None,
        chosen,
    })
}

fn gov(own: Option<u32>, name: &str, at: Option<(f64, f64)>) -> Option<Source> {
    let (id, chosen) = spot_of(&*gov::gazetteer()?, own, name, at)?;
    let row = gov::row(id)?;
    Some(Source { id: row.id, kind: row.kind, names: row.names, lat: row.lat, lon: row.lon, units: row.units, zip: row.zip, chosen })
}

/// `None` for a place the project does not have.
pub fn place_info(conn: &Connection, place: &str) -> Result<Option<PlaceInfo>> {
    let Some((name, levels, lat, lon, gn)) = conn
        .query_row("SELECT name, levels, lat, lon, gn FROM geo_place WHERE id = ?1", [place], |r| {
            Ok((
                r.get::<_, String>(0)?,
                r.get::<_, String>(1)?,
                r.get::<_, Option<f64>>(2)?,
                r.get::<_, Option<f64>>(3)?,
                r.get::<_, Option<u32>>(4)?,
            ))
        })
        .optional()?
    else {
        return Ok(None);
    };
    let texts = conn
        .prepare(
            "SELECT i.text, (SELECT count(*) FROM imp_event e WHERE e.place = i.id) AS n
             FROM geo_text t JOIN imp_place i ON i.entity = t.text WHERE t.place = ?1 ORDER BY n DESC, i.text",
        )?
        .query_map([place], |r| Ok((r.get(0)?, r.get(1)?)))?
        .collect::<rusqlite::Result<Vec<(String, i64)>>>()?;
    let dir = Directory::shipped();
    let written: serde_json::Map<String, serde_json::Value> = serde_json::from_str(&levels).unwrap_or_default();
    let levels = [("region", Level::Region), ("land", Level::Land), ("state", Level::State)]
        .into_iter()
        .filter_map(|(k, level)| {
            let w = written.get(k)?.as_str()?.to_owned();
            // The entry the name was read as: one that can stand at this level
            let e = dir.lookup(&w).iter().copied().find(|&e| dir.entries[e].levels.contains(&level));
            let within = e
                .map(|e| {
                    dir.entries[e]
                        .within
                        .iter()
                        .filter_map(|x| {
                            dir.lookup_item(&x.item).first().map(|&o| Unit {
                                item: Some(x.item.clone()),
                                name: dir.entries[o].name.clone(),
                                from: x.from,
                                to: x.to,
                            })
                        })
                        .collect()
                })
                .unwrap_or_default();
            Some(LevelInfo {
                level: k.to_owned(),
                written: w,
                unit: e.map(|e| unit(dir, e)),
                landscape: e.is_some_and(|e| dir.entries[e].landscape),
                within,
            })
        })
        .collect();
    let at = lat.zip(lon);
    Ok(Some(PlaceInfo {
        id: place.to_owned(),
        geonames: geonames(dir, gn.filter(|&g| g < gov::FIRST_ID), &name, at),
        gov: gov(gn.filter(|&g| g >= gov::FIRST_ID), &name, at),
        name,
        texts,
        levels,
    }))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::places::geo;
    use crate::{db, import};

    #[test]
    fn a_place_tells_its_spellings_its_levels_and_what_the_gazetteer_says() {
        let ged = "0 HEAD\n1 CHAR UTF-8\n0 @I1@ INDI\n1 BIRT\n2 PLAC Liegnitz, Schlesien, Deutschland\n1 DEAT\n2 PLAC Liegnitz, Schlesien, Deutschland\n\
            0 @I2@ INDI\n1 BIRT\n2 PLAC Liegnitz, Deutschland\n0 TRLR\n";
        let mut c = db::memory().unwrap();
        import::first(&mut c, ged.as_bytes(), "x.ged", None).unwrap();
        geo::refresh(&c).unwrap();
        let id: String = c.query_row("SELECT id FROM geo_place WHERE name = 'Liegnitz'", [], |r| r.get(0)).unwrap();
        let info = place_info(&c, &id).unwrap().unwrap();
        // Both spellings, the one written more often first
        assert_eq!(info.texts.iter().map(|t| t.1).collect::<Vec<_>>(), [2, 1]);
        // The state is read as an entry of the directory, with its Wikidata item for a link
        let state = info.levels.iter().find(|l| l.level == "state").unwrap();
        assert_eq!(state.unit.as_ref().and_then(|u| u.item.as_deref()), Some("Q183"));
        // The German name of a Polish city: GeoNames lists both, and has a number to link to
        let gn = info.geonames.unwrap();
        assert!(gn.chosen && gn.id.parse::<u32>().is_ok());
        assert!(gn.names.iter().any(|n| n == "Legnica") && gn.names.iter().any(|n| n == "Liegnitz"), "{:?}", gn.names);
        assert!(place_info(&c, "no such place").unwrap().is_none());
    }
}
