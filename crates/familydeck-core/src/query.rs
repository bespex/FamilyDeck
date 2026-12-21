//! What the views work on: the people, families and places of a project, read from its database in
//! one go and kept small. The interface filters and counts on this in memory (D15): a selection
//! answers at once, and every view sees the same people. Ids are FamilyDeck's identities, never GEDCOM
//! numbers, so a saved selection survives a re-import.

use crate::Result;
use crate::gedcom::date::{self, Kind};
use crate::media::{Root, RootKind};
use rusqlite::Connection;
use serde::Serialize;
use std::collections::HashMap;

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Dataset {
    pub people: Vec<Person>,
    pub families: Vec<Family>,
    pub places: Vec<Place>,
    /// Place texts that fit more than one place: each stays a place of its own until the user decides
    pub place_doubts: Vec<PlaceDoubt>,
    /// The place texts as the file writes them, each its own place: the view "Original" (docs/orte.md
    /// section 10)
    pub place_texts: Vec<PlaceText>,
    /// How far the places are curated: 1 by text only, 2 with the shipped directory (section 10)
    pub place_stage: u8,
    /// Place texts whose letters lost before the file came here were found again (`places::mend`)
    pub place_mended: usize,
    /// The middle of the provinces and countries the places lie in, by "level:name" (latitude,
    /// longitude): where the map marks one that none of the family's places puts on the map
    pub centres: HashMap<String, (f64, f64)>,
    /// Whether the rooms are computed and the places changed since (docs/raeume.md)
    pub rooms: crate::places::rooms::State,
    /// Active user corrections (`usr_fix`, T71, D56) applied in the "Berichtigt" reading.
    pub fixes: Vec<crate::fixes::Fix>,
    /// Non-destructive review decisions (`usr_review_state`, T71, D56).
    pub review_states: Vec<crate::fixes::ReviewState>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaceText {
    pub id: String,
    pub text: String,
    /// Smallest part first
    pub parts: Vec<String>,
    /// The curated place it belongs to
    pub place: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaceDoubt {
    /// The place of the text itself
    pub place: String,
    /// The places it could be
    pub candidates: Vec<String>,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Person {
    pub id: String,
    pub xref: String,
    /// `M`, `F`, or `U` when the file does not say
    pub sex: &'static str,
    pub given: String,
    pub surname: String,
    /// Families the person is a child of, and those they are a partner in
    pub child_of: Vec<String>,
    pub partner_in: Vec<String>,
    /// Names of tags from the source program
    pub tags: Vec<String>,
    pub events: Vec<Event>,
    pub media: usize,
    pub citations: usize,
}

/// How a date is to be read: on the day or in the year named, about then, before or after it, or
/// not at all.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Quality {
    Exact,
    Abt,
    Bef,
    Aft,
    None,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Event {
    /// birth, death, marriage … (`model::EventKind`)
    pub kind: String,
    pub label: Option<String>,
    /// The year the date names
    pub year: Option<i32>,
    pub quality: Quality,
    /// Day and month, where the date gives them
    pub day: Option<(u8, u8)>,
    /// The date as written, when it is more than a year can say
    pub text: Option<String>,
    /// A word in place of the date that says something: dead, young (docs/ungewoehnliche-daten.md)
    #[serde(skip_serializing_if = "Option::is_none")]
    pub says: Option<date::Says>,
    pub place: Option<String>,
    /// The place text as the file writes it (its identity)
    pub place_text: Option<String>,
    pub value: Option<String>,
    pub citations: usize,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Family {
    pub id: String,
    pub xref: String,
    /// In the order of the file; a role is `husband` or `wife`
    pub partners: Vec<(String, String)>,
    pub children: Vec<String>,
    pub events: Vec<Event>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Place {
    /// The curated place (docs/orte.md section 4): one for all spellings of it
    pub id: String,
    /// The fullest spelling, as written
    pub name: String,
    /// Of that spelling, smallest part first
    pub parts: Vec<String>,
    /// `place`, or `region` for a text that names only a region
    pub kind: String,
    /// What it lies in, by level (region, land, state)
    pub levels: HashMap<String, String>,
    /// Every spelling that means it, the fullest first
    pub texts: Vec<String>,
    /// A part of it was found by a near name only (a typing error)
    pub approx: bool,
    /// Where it lies, from the gazetteer or the user (stage 3)
    pub lat: Option<f64>,
    pub lon: Option<f64>,
    /// One place of the gazetteer fits, or the user chose; otherwise the nearest of several
    pub sure: bool,
    /// The places of the gazetteer it may be, when not sure: GeoNames id, coordinates, what each lies in
    pub options: Option<serde_json::Value>,
    /// Missing in the gazetteer (a hamlet): it lies at this place its text names next
    pub near: Option<String>,
    /// Why it lies where it lies, where the data leave it open: a finding for "Prüfen"
    /// (`places::geo::Found::why`)
    pub why: Option<String>,
    /// The room it lies in, by size (tight, mid, wide): the id of the room's main place
    pub rooms: HashMap<String, String>,
    /// Existence years `(from, to)` of each written administrative level (`region`, `land`, `state`)
    /// from the shipped directory (`place-levels.tsv`), for standard form & anachronism checks (T73).
    #[serde(skip_serializing_if = "HashMap::is_empty")]
    pub level_years: HashMap<String, (Option<i32>, Option<i32>)>,
}

/// Year, quality, day and month, the words where they say more, and what a word in place of the
/// date says.
type When = (Option<i32>, Quality, Option<(u8, u8)>, Option<String>, Option<date::Says>);

fn dated(text: Option<String>) -> When {
    let Some(text) = text else { return (None, Quality::None, None, None, None) };
    let d = date::parse(&text);
    let Some(first) = d.first else {
        // Not read as a date; a year found in the text still places the event
        return (d.earliest.map(|e| e.year), if d.earliest.is_some() { Quality::Abt } else { Quality::None }, None, Some(text), d.says);
    };
    let quality = match d.kind {
        Kind::Exact => Quality::Exact,
        Kind::Before | Kind::To => Quality::Bef,
        Kind::After | Kind::From => Quality::Aft,
        _ => Quality::Abt,
    };
    let day = if quality == Quality::Exact { first.day.zip(first.month) } else { None };
    // A span, a phrase or another calendar: the words say more than year and quality
    let plain = matches!(d.kind, Kind::Exact | Kind::About | Kind::Before | Kind::After)
        && d.phrase.is_none()
        && d.calendar == date::Calendar::Gregorian;
    (Some(first.year), quality, day, (!plain).then_some(text), None)
}

pub fn dataset(conn: &Connection) -> Result<Dataset> {
    let mut out = Dataset::default();

    // Places are the curated ones: an event names the place its text belongs to, so three spellings
    // of a village are one place in every view
    crate::places::geo::refresh(conn)?;
    crate::progress::step("Reading people and places …");
    // Letters lost before the file came here and found again (places::mend): the views show the
    // mended texts and parts; the file's own text stays in imp_place
    let (learnt, mended) = crate::places::mend::learnt(conn)?;
    out.place_mended = mended;
    let mend = |t: String| crate::places::mend::apply(&t, &learnt);
    let mut place_ids: HashMap<i64, String> = HashMap::new();
    let mut at: HashMap<String, usize> = HashMap::new();
    let mut stmt = conn.prepare(
        "SELECT g.id, g.kind, g.levels, coalesce(t.mended, i.text), i.parts, g.approx, g.lat, g.lon, g.sure, g.options, g.near, g.name, g.why
         FROM geo_place g JOIN imp_place i ON i.entity = g.id LEFT JOIN geo_text t ON t.text = i.entity ORDER BY i.id",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok((
            r.get::<_, String>(0)?,
            r.get::<_, String>(1)?,
            r.get::<_, String>(2)?,
            r.get::<_, String>(3)?,
            r.get::<_, String>(4)?,
            r.get::<_, bool>(5)?,
            (
                r.get::<_, Option<f64>>(6)?,
                r.get::<_, Option<f64>>(7)?,
                r.get::<_, bool>(8)?,
                r.get::<_, Option<String>>(9)?,
                r.get::<_, Option<String>>(10)?,
                r.get::<_, String>(11)?,
                r.get::<_, Option<String>>(12)?,
            ),
        ))
    })?;
    for row in rows {
        let (id, kind, levels, name, parts, approx, (lat, lon, sure, options, near, curated, why)) = row?;
        let options = options.and_then(|o| serde_json::from_str(&o).ok());
        at.insert(id.clone(), out.places.len());
        let mut parts: Vec<String> = serde_json::from_str::<Vec<String>>(&parts).unwrap_or_default().into_iter().map(mend).collect();
        // What stands before the curated name is no place (a congregation, a church): the views
        // name the place by its first part
        let key = crate::places::key(&curated);
        if let Some(k) = parts.iter().position(|x| crate::places::bare_key(x) == key) {
            parts.drain(..k);
            // "Gemeinde Example" is named Example
            parts[0] = curated.clone();
        }
        out.places.push(Place {
            id,
            name,
            parts,
            kind,
            levels: serde_json::from_str(&levels).unwrap_or_default(),
            texts: vec![],
            approx,
            lat,
            lon,
            sure,
            options,
            near,
            why,
            rooms: HashMap::new(),
            level_years: HashMap::new(),
        });
    }
    let dir = crate::places::Directory::shipped();
    for p in &mut out.places {
        for (word, level) in [("province", crate::places::Level::Land), ("country", crate::places::Level::State)] {
            if let Some(n) = p.levels.get(word)
                && let Some(at) = dir.centre(n, level)
            {
                out.centres.insert(format!("{word}:{n}"), at);
            }
        }
        for (key, level) in [("region", crate::places::Level::Region), ("land", crate::places::Level::Land), ("state", crate::places::Level::State)] {
            if let Some(name) = p.levels.get(key)
                && let Some(&idx) = dir.lookup(name).iter().find(|&&e| dir.entries[e].levels.contains(&level) && !dir.entries[e].landscape)
            {
                let e = &dir.entries[idx];
                if e.from.is_some() || e.to.is_some() {
                    p.level_years.insert(key.to_owned(), (e.from, e.to));
                }
            }
        }
    }
    // The rooms as stored; computed here only in a project that has none yet
    for (place, by) in crate::places::rooms::read(conn)? {
        if let Some(&k) = at.get(&place) {
            out.places[k].rooms = by;
        }
    }
    out.rooms = crate::places::rooms::state(conn)?;
    let mut text_ids: HashMap<i64, String> = HashMap::new();
    let mut stmt = conn
        .prepare("SELECT i.id, i.text, t.place, i.entity, i.parts FROM imp_place i JOIN geo_text t ON t.text = i.entity ORDER BY i.id")?;
    let rows = stmt.query_map([], |r| {
        Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?, r.get::<_, String>(2)?, r.get::<_, String>(3)?, r.get::<_, String>(4)?))
    })?;
    for row in rows {
        let (id, text, place, entity, parts) = row?;
        let text = mend(text);
        let parts: Vec<String> = serde_json::from_str::<Vec<String>>(&parts).unwrap_or_default().into_iter().map(mend).collect();
        if let Some(&k) = at.get(&place) {
            out.places[k].texts.push(text.clone());
        }
        out.place_texts.push(PlaceText { id: entity.clone(), text, parts, place: place.clone() });
        place_ids.insert(id, place);
        text_ids.insert(id, entity);
    }
    out.place_stage = conn
        .query_row("SELECT value FROM geo_state WHERE key = 'stage'", [], |r| r.get::<_, String>(0))
        .ok()
        .and_then(|s| s.parse().ok())
        .unwrap_or(1);
    let mut stmt = conn.prepare("SELECT t.place, d.candidates FROM geo_doubt d JOIN geo_text t ON t.text = d.text ORDER BY d.text")?;
    for row in stmt.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))? {
        let (place, candidates) = row?;
        out.place_doubts.push(PlaceDoubt { place, candidates: serde_json::from_str(&candidates).unwrap_or_default() });
    }
    // The fullest spelling first
    for p in &mut out.places {
        if let Some(k) = p.texts.iter().position(|t| *t == p.name) {
            p.texts.swap(0, k);
        }
    }

    // imp row → position in `out`
    let mut person_at: HashMap<i64, usize> = HashMap::new();
    let mut stmt = conn.prepare(
        "SELECT p.id, p.entity, p.xref, p.sex, n.given, n.surname, n.full,
                (SELECT count(*) FROM imp_media_ref r WHERE r.owner_kind = 'person' AND r.owner = p.id),
                (SELECT count(*) FROM imp_citation c WHERE c.owner_kind = 'person' AND c.owner = p.id)
         FROM imp_person p LEFT JOIN imp_name n ON n.person = p.id AND n.seq = 0 ORDER BY p.id",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok((
            r.get::<_, i64>(0)?,
            r.get::<_, String>(1)?,
            r.get::<_, String>(2)?,
            r.get::<_, String>(3)?,
            r.get::<_, Option<String>>(4)?,
            r.get::<_, Option<String>>(5)?,
            r.get::<_, Option<String>>(6)?,
            r.get::<_, i64>(7)?,
            r.get::<_, i64>(8)?,
        ))
    })?;
    for row in rows {
        let (id, entity, xref, sex, given, surname, full, media, citations) = row?;
        let surname = surname.unwrap_or_default();
        // Without name parts the whole name stands for the given name
        let given = given.or(full).unwrap_or_default();
        person_at.insert(id, out.people.len());
        out.people.push(Person {
            id: entity,
            xref,
            sex: match sex.as_str() {
                "male" => "M",
                "female" => "F",
                _ => "U",
            },
            given,
            surname,
            media: media as usize,
            citations: citations as usize,
            ..Person::default()
        });
    }

    let mut family_at: HashMap<i64, usize> = HashMap::new();
    let mut stmt = conn.prepare("SELECT id, entity, xref FROM imp_family ORDER BY id")?;
    for row in stmt.query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?, r.get::<_, String>(2)?)))? {
        let (id, entity, xref) = row?;
        family_at.insert(id, out.families.len());
        out.families.push(Family { id: entity, xref, ..Family::default() });
    }

    // Pointers to people the file does not have are left out here; the import report counts them
    // A child of several families: the one by birth comes first, so that views that show one
    // pair of parents show those (adoptive and step-parents follow in the order of the file)
    let mut by_birth = vec![0usize; out.people.len()];
    let mut stmt = conn.prepare(
        "SELECT family, person, role, to_father, to_mother, pedigree FROM imp_member WHERE person IS NOT NULL ORDER BY family, seq",
    )?;
    // `PEDI birth`, and `_FREL`/`_MREL Natural` as Family Tree Maker writes it
    let plain = |v: &Option<String>| {
        v.as_deref().is_none_or(|t| t.is_empty() || t.eq_ignore_ascii_case("birth") || t.eq_ignore_ascii_case("natural"))
    };
    for row in stmt.query_map([], |r| {
        Ok((
            r.get::<_, i64>(0)?,
            r.get::<_, i64>(1)?,
            r.get::<_, String>(2)?,
            [r.get::<_, Option<String>>(3)?, r.get::<_, Option<String>>(4)?, r.get::<_, Option<String>>(5)?],
        ))
    })? {
        let (family, person, role, how) = row?;
        let (Some(&f), Some(&p)) = (family_at.get(&family), person_at.get(&person)) else { continue };
        let (fid, pid) = (out.families[f].id.clone(), out.people[p].id.clone());
        if role == "child" {
            out.families[f].children.push(pid);
            if how.iter().all(plain) {
                out.people[p].child_of.insert(by_birth[p], fid);
                by_birth[p] += 1;
            } else {
                out.people[p].child_of.push(fid);
            }
        } else {
            out.families[f].partners.push((pid, role));
            out.people[p].partner_in.push(fid);
        }
    }

    let mut stmt = conn.prepare("SELECT g.person, t.name FROM imp_tagging g JOIN imp_tag t ON t.id = g.tag ORDER BY g.person, t.id")?;
    for row in stmt.query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?)))? {
        let (person, name) = row?;
        if let Some(&p) = person_at.get(&person) {
            out.people[p].tags.push(name);
        }
    }

    let mut stmt = conn.prepare(
        "SELECT e.person, e.family, e.kind, e.label, e.date_text, e.place, e.value,
                (SELECT count(*) FROM imp_citation c WHERE c.owner_kind = 'event' AND c.owner = e.id)
         FROM imp_event e ORDER BY e.person, e.family, e.seq",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok((
            r.get::<_, Option<i64>>(0)?,
            r.get::<_, Option<i64>>(1)?,
            r.get::<_, String>(2)?,
            r.get::<_, Option<String>>(3)?,
            r.get::<_, Option<String>>(4)?,
            r.get::<_, Option<i64>>(5)?,
            r.get::<_, Option<String>>(6)?,
            r.get::<_, i64>(7)?,
        ))
    })?;
    for row in rows {
        let (person, family, kind, label, date_text, place, value, citations) = row?;
        let (year, quality, day, text, says) = dated(date_text);
        let event = Event {
            kind,
            label,
            year,
            quality,
            day,
            text,
            says,
            place: place.and_then(|p| place_ids.get(&p).cloned()),
            place_text: place.and_then(|p| text_ids.get(&p).cloned()),
            value,
            citations: citations as usize,
        };
        if let Some(&p) = person.and_then(|p| person_at.get(&p)) {
            out.people[p].events.push(event);
        } else if let Some(&f) = family.and_then(|f| family_at.get(&f)) {
            out.families[f].events.push(event);
        }
    }
    out.fixes = crate::fixes::list_fixes(conn, false)?.into_iter().filter(|f| f.status != "reverted").collect();
    out.review_states = crate::fixes::list_review_states(conn)?;
    Ok(out)
}

/// A saved selection (`usr_view`, kind `group`). `sel` is the interface's own JSON.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Group {
    pub id: String,
    pub name: String,
    pub sel: serde_json::Value,
}

fn now() -> i64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs() as i64).unwrap_or(0)
}

pub fn groups(conn: &Connection) -> Result<Vec<Group>> {
    let mut stmt = conn.prepare("SELECT id, name, data FROM usr_view WHERE kind = 'group' ORDER BY created, rowid")?;
    let rows = stmt.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, Option<String>>(1)?, r.get::<_, String>(2)?)))?;
    let mut out = Vec::new();
    for row in rows {
        let (id, name, data) = row?;
        out.push(Group { id, name: name.unwrap_or_default(), sel: serde_json::from_str(&data).unwrap_or(serde_json::Value::Null) });
    }
    Ok(out)
}

pub fn save_group(conn: &Connection, name: &str, sel: &serde_json::Value) -> Result<Group> {
    let id = uuid::Uuid::new_v4().to_string();
    conn.execute(
        "INSERT INTO usr_view (id, kind, name, data, created, changed) VALUES (?1, 'group', ?2, ?3, ?4, ?4)",
        rusqlite::params![id, name, sel.to_string(), now()],
    )?;
    Ok(Group { id, name: name.to_owned(), sel: sel.clone() })
}

pub fn delete_group(conn: &Connection, id: &str) -> Result<()> {
    conn.execute("DELETE FROM usr_view WHERE kind = 'group' AND id = ?1", [id])?;
    Ok(())
}

/// What the user set for the project as a whole (`usr_view`, the one row of kind `project`): the
/// person it starts from, how the overview is laid out. A JSON object whose keys the interface owns;
/// a person in it is named by identity, so it holds across imports.
pub fn project_values(conn: &Connection) -> Result<serde_json::Map<String, serde_json::Value>> {
    use rusqlite::OptionalExtension;
    let data: Option<String> = conn.query_row("SELECT data FROM usr_view WHERE kind = 'project'", [], |r| r.get(0)).optional()?;
    Ok(data.and_then(|d| serde_json::from_str(&d).ok()).unwrap_or_default())
}

/// Sets one of the project's values; `null` takes it out.
pub fn set_project_value(conn: &Connection, key: &str, value: &serde_json::Value) -> Result<()> {
    let mut values = project_values(conn)?;
    if value.is_null() {
        values.remove(key);
    } else {
        values.insert(key.to_owned(), value.clone());
    }
    conn.execute(
        "INSERT INTO usr_view (id, kind, data, created, changed) VALUES ('project', 'project', ?1, ?2, ?2)
         ON CONFLICT(id) DO UPDATE SET data = excluded.data, changed = excluded.changed",
        rusqlite::params![serde_json::Value::Object(values).to_string(), now()],
    )?;
    Ok(())
}

/// Media folders and path replacements of the project (`usr_media_root`).
pub fn media_roots(conn: &Connection) -> Result<Vec<Root>> {
    let mut stmt =
        conn.prepare("SELECT id, kind, from_text, to_path FROM usr_media_root WHERE kind IN ('folder', 'replace') ORDER BY id")?;
    let rows =
        stmt.query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?, r.get::<_, Option<String>>(2)?, r.get::<_, String>(3)?)))?;
    let mut out = Vec::new();
    for row in rows {
        let (id, kind, from, to) = row?;
        let kind = if kind == "replace" { RootKind::Replace } else { RootKind::Folder };
        out.push(Root { id, kind, from, to: to.into() });
    }
    Ok(out)
}

pub fn add_media_root(conn: &Connection, kind: RootKind, from: Option<&str>, to: &std::path::Path) -> Result<()> {
    let kind = if kind == RootKind::Replace { "replace" } else { "folder" };
    let from = from.map(str::trim).filter(|f| !f.is_empty());
    conn.execute(
        "INSERT INTO usr_media_root (kind, from_text, to_path) VALUES (?1, ?2, ?3)",
        rusqlite::params![kind, from, to.to_string_lossy()],
    )?;
    Ok(())
}

pub fn delete_media_root(conn: &Connection, id: i64) -> Result<()> {
    conn.execute("DELETE FROM usr_media_root WHERE id = ?1", [id])?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{db, import};

    fn data(name: &str) -> (Connection, Dataset) {
        let bytes = std::fs::read(std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../testdata/dialekte").join(name)).unwrap();
        let mut c = db::memory().unwrap();
        import::first(&mut c, &bytes, name, None).unwrap();
        let d = dataset(&c).unwrap();
        (c, d)
    }

    #[test]
    fn people_families_and_places_by_identity() {
        let (_, d) = data("ancestry.ged");
        // Five place texts, four places: "Musterdorf" is the Musterdorf in Westfalen
        assert_eq!((d.people.len(), d.families.len(), d.places.len()), (3, 1, 4));
        let karl = &d.people[0];
        assert_eq!(
            (karl.given.as_str(), karl.surname.as_str(), karl.sex, karl.media, karl.citations),
            ("Karl August", "Beispiel", "M", 1, 1)
        );
        assert_eq!(karl.tags, ["DNA Match", "Auswanderer"]);
        // Everything points by identity, not by GEDCOM number
        let fam = &d.families[0];
        assert_eq!((karl.partner_in.as_slice(), fam.partners[0].clone()), (&[fam.id.clone()][..], (karl.id.clone(), "husband".to_owned())));
        assert_eq!((fam.children.as_slice(), d.people[2].child_of.as_slice()), (&[d.people[2].id.clone()][..], &[fam.id.clone()][..]));
        assert!(!karl.id.contains('@') && !fam.id.contains('@'));
        assert_eq!(fam.events[0].kind, "marriage");
    }

    #[test]
    fn dates_as_year_quality_and_day() {
        let (_, d) = data("ancestry.ged");
        let ev = |kind: &str| d.people[0].events.iter().find(|e| e.kind == kind).unwrap();
        // "14 Mär 1852": on the day
        let birth = ev("birth");
        assert_eq!((birth.year, birth.quality, birth.day, birth.text.as_deref()), (Some(1852), Quality::Exact, Some((14, 3)), None));
        assert_eq!(d.places.iter().find(|p| Some(&p.id) == birth.place.as_ref()).unwrap().parts[0], "Musterdorf");
        // "um 1920": the year named, not the middle of the span it may lie in
        assert_eq!((ev("death").year, ev("death").quality), (Some(1920), Quality::Abt));
        // "FROM 1872 TO 1875": the words say more than a year
        assert_eq!((ev("military").year, ev("military").text.as_deref()), (Some(1872), Some("FROM 1872 TO 1875")));
        assert_eq!((ev("cause-of-death").year, ev("cause-of-death").quality), (None, Quality::None));
        assert_eq!(ev("occupation").value.as_deref(), Some("Schmied"));
    }

    #[test]
    fn words_and_short_forms_of_dates() {
        let (_, d) = data("../problemdateien/datumsworte.ged");
        let who = |xref: &str| d.people.iter().find(|p| p.xref == xref).unwrap();
        let ev = |xref: &str, kind: &str| who(xref).events.iter().find(|e| e.kind == kind).unwrap().clone();
        assert_eq!((ev("@I1@", "birth").year, ev("@I1@", "birth").quality), (Some(1800), Quality::Abt));
        // A word in place of the date: no year, but what it says
        assert_eq!((ev("@I1@", "death").year, ev("@I1@", "death").says), (None, Some(date::Says::Dead)));
        assert_eq!(ev("@I2@", "death").says, Some(date::Says::Unknown));
        assert_eq!(ev("@I3@", "death").says, Some(date::Says::Young));
        assert_eq!(ev("@I2@", "birth").year, Some(1771));
        assert_eq!(ev("@I4@", "birth").year, Some(-44));
        assert_eq!(ev("@I4@", "death").year, Some(800));
        // The family by birth comes first, though the file names the other one first
        let f1 = d.families.iter().find(|f| f.xref == "@F1@").unwrap();
        assert_eq!(who("@I3@").child_of[0], f1.id);
    }

    #[test]
    fn media_roots_are_kept() {
        let c = db::memory().unwrap();
        add_media_root(&c, RootKind::Folder, None, std::path::Path::new("/srv/bilder")).unwrap();
        add_media_root(&c, RootKind::Replace, Some(" C:\\Ahnen "), std::path::Path::new("/srv/ahnen")).unwrap();
        let roots = media_roots(&c).unwrap();
        assert_eq!(roots.len(), 2);
        assert_eq!((roots[1].kind, roots[1].from.as_deref()), (RootKind::Replace, Some("C:\\Ahnen")));
        delete_media_root(&c, roots[0].id).unwrap();
        assert_eq!(media_roots(&c).unwrap().len(), 1);
    }

    #[test]
    fn groups_are_saved_listed_and_deleted() {
        let (c, d) = data("ancestry.ged");
        let sel = serde_json::json!({ "branch": d.people[0].id, "sex": "F" });
        let g = save_group(&c, "Töchter", &sel).unwrap();
        save_group(&c, "Alle", &serde_json::json!({})).unwrap();
        let list = groups(&c).unwrap();
        assert_eq!((list.len(), list[0].name.as_str(), &list[0].sel), (2, "Töchter", &sel));
        delete_group(&c, &g.id).unwrap();
        assert_eq!(groups(&c).unwrap().len(), 1);
        // The import never touches them: they are the user's
        assert_eq!(c.query_row("SELECT count(*) FROM usr_view", [], |r| r.get::<_, i64>(0)).unwrap(), 1);
    }

    #[test]
    fn project_values_are_kept_beside_the_groups() {
        let (c, d) = data("ancestry.ged");
        assert!(project_values(&c).unwrap().is_empty());
        save_group(&c, "Alle", &serde_json::json!({})).unwrap();
        set_project_value(&c, "start", &serde_json::json!(d.people[2].id)).unwrap();
        set_project_value(&c, "overviewLayout", &serde_json::json!("profile")).unwrap();
        let v = project_values(&c).unwrap();
        assert_eq!((v["start"].as_str(), v["overviewLayout"].as_str()), (Some(d.people[2].id.as_str()), Some("profile")));
        // One row for all values, and it is not taken for a group
        set_project_value(&c, "start", &serde_json::Value::Null).unwrap();
        assert_eq!(project_values(&c).unwrap().len(), 1);
        assert_eq!(groups(&c).unwrap().len(), 1);
        assert_eq!(c.query_row("SELECT count(*) FROM usr_view", [], |r| r.get::<_, i64>(0)).unwrap(), 2);
    }
}
