//! The curated places in `project.db` (`geo_*`, docs/orte.md section 10): computed from the place
//! texts of the import, the shipped directory and the user's own decisions (`usr_place.same_as`), and
//! computed again only when one of them changed. The views read places from here.

use super::curate::{Curated, Kind, curate_apart};
use super::gazetteer::{Candidate, Gazetteer, km};
use super::{Directory, Level};
use crate::Result;
use rusqlite::{Connection, params};
use std::collections::{HashMap, HashSet};
use std::hash::{Hash, Hasher};

/// Raised when the curation itself changes, so projects compute their places again.
const RULES: u32 = 12;

/// What the curation is computed from: the rules, the directory, the last import and the user's
/// decisions. The same input gives the same places, so nothing needs computing.
fn input(conn: &Connection) -> Result<String> {
    let mut h = std::collections::hash_map::DefaultHasher::new();
    RULES.hash(&mut h);
    super::SHIPPED.hash(&mut h);
    super::CENTRES.hash(&mut h);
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
    crate::progress::step("Loading the place directories …");
    let gov = super::gov::gazetteer();
    let mut sources = vec![Gazetteer::shipped()];
    sources.extend(gov.as_deref());
    // Letters lost before the file came here, found again in the directories' names: the places are
    // curated from the mended texts, the file's own text stays in imp_place
    let mut mended: HashMap<String, String> = HashMap::new();
    if texts.iter().any(|(_, t)| t.contains('\u{FFFD}')) {
        crate::progress::step("Finding lost letters in place names …");
        let words = super::mend::Words::of(Directory::shipped(), &sources);
        for (e, t) in texts.iter().filter(|(_, t)| t.contains('\u{FFFD}')) {
            let (m, _) = words.mend(t);
            if m != *t {
                mended.insert(e.clone(), m);
            }
        }
    }
    let texts: Vec<(String, String)> = texts
        .into_iter()
        .map(|(e, t)| {
            let t = mended.get(&e).cloned().unwrap_or(t);
            (e, t)
        })
        .collect();
    crate::progress::step("Merging the spellings of places …");
    let apart = scapes_apart(texts.iter().map(|(_, t)| t.as_str()), Directory::shipped(), &sources);
    let mut c = curate_apart(texts.iter().map(|(e, t)| (e.as_str(), t.as_str())), Directory::shipped(), &apart);
    let user_at: HashMap<String, (f64, f64)> = conn
        .prepare("SELECT entity, latitude, longitude FROM usr_place WHERE latitude IS NOT NULL AND longitude IS NOT NULL")?
        .query_map([], |r| Ok((r.get(0)?, (r.get(1)?, r.get(2)?))))?
        .collect::<rusqlite::Result<_>>()?;
    // The word hangs on the text that stood for the place when it was given; whichever text stands for
    // it now, the word holds
    let user_at: HashMap<String, (f64, f64)> =
        c.places.iter().filter_map(|p| p.texts.iter().find_map(|t| user_at.get(t)).map(|at| (p.id.clone(), *at))).collect();
    let written: HashMap<&str, &str> = texts.iter().map(|(e, t)| (e.as_str(), t.as_str())).collect();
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
    // The same for the province, which the map gathers moves by: "Hannover" and "Niedersachsen" are
    // one ground, and a place in Pomerania lies in a voivodeship whatever its text says
    let mut province: HashMap<u32, String> = HashMap::new();
    // And the district, which comes before any the texts name (`own_district`)
    let mut district: HashMap<u32, usize> = HashMap::new();
    for g in &sources {
        for s in g.spots.iter().filter(|s| wanted.contains(&s.id)) {
            if let Some(&e) = s.units.iter().rev().find(|&&e| {
                let e = &Directory::shipped().entries[e];
                e.levels.contains(&Level::Region) && !e.landscape
            }) {
                district.entry(s.id).or_insert(e);
            }
            if let Some(c) = s.country {
                country.entry(s.id).or_insert_with(|| Directory::shipped().entries[c].name.clone());
            }
            if let Some(p) = g.province(Directory::shipped(), s) {
                province.entry(s.id).or_insert_with(|| p.to_string());
            }
        }
    }

    crate::progress::step("Writing the places …");
    let tx = conn.unchecked_transaction()?;
    tx.execute_batch("DELETE FROM geo_text; DELETE FROM geo_doubt; DELETE FROM geo_place;")?;
    let mut place = tx.prepare(
        "INSERT INTO geo_place (id, name, kind, levels, approx, lat, lon, gn, sure, options, near, why)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)",
    )?;
    for (p, at) in c.places.iter().zip(&found) {
        let mut levels: serde_json::Map<String, serde_json::Value> =
            p.levels.iter().map(|(l, n)| (format!("{l:?}").to_lowercase(), n.clone().into())).collect();
        // Else the state the text names, if it still exists: "Vereinigte Staaten" is a country of
        // today, "Oldenburg" is not, and a move there is no move abroad
        let dir = Directory::shipped();
        let named = p.levels.get(&Level::State).filter(|n| {
            dir.lookup(n).iter().any(|&e| {
                let e = &dir.entries[e];
                e.levels.contains(&Level::State) && e.to.is_none() && &e.name == *n
            })
        });
        // A spot of no gazetteer place (the user's own, the middle of a district) lies where the
        // nearest place of the gazetteer does
        let near = at.at.filter(|_| at.gn.is_none()).and_then(|pt| nearest(&sources, pt));
        let near_country = near.and_then(|(g, s)| g.spots[s].country).map(|c| dir.entries[c].name.clone());
        let country = at.gn.and_then(|g| country.get(&g)).or(near_country.as_ref()).or(named).cloned();
        // Else the land the text names, if it is one of today ("Niedersachsen", not "Hannover"), or the
        // one the text is ("Minnesota, USA")
        let land = p.levels.get(&Level::Land).or((p.kind == Kind::Region).then_some(&p.name));
        let named = land.and_then(|n| {
            dir.lookup(n)
                .iter()
                .filter(|&&e| dir.is_province(e))
                .find(|&&e| {
                    country.as_ref().is_none_or(|c| {
                        dir.entries[e].countries.iter().flat_map(|q| dir.lookup_item(q)).any(|&x| dir.entries[x].name == *c)
                    })
                })
                .map(|&e| dir.entries[e].name.clone())
        });
        let province = at
            .gn
            .and_then(|g| province.get(&g).cloned())
            .or_else(|| near.and_then(|(g, s)| g.province(dir, &g.spots[s])).map(str::to_string))
            .or(named);
        if let Some(name) = own_district(p, at, &district, dir) {
            levels.insert("region".into(), name.into());
        }
        if let Some(c) = country {
            levels.insert("country".into(), c.into());
        }
        if let Some(l) = province {
            levels.insert("province".into(), l.into());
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
            at.near,
            at.why
        ])?;
    }
    let mut text = tx.prepare("INSERT INTO geo_text (text, place, via, mended) VALUES (?1, ?2, ?3, ?4)")?;
    for p in &c.places {
        for (i, t) in p.texts.iter().enumerate() {
            let (to, via) = match same_as.get(t).and_then(|o| c.of_text.get(o)) {
                Some(other) => (other, "user"),
                // Alone in its place, nothing was merged: the text as it stands
                None => (&p.id, if i == 0 && p.texts.len() == 1 { "text" } else { "directory" }),
            };
            text.execute(params![t, to, via, mended.get(t)])?;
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
    for row in
        conn.prepare("SELECT family, person FROM imp_member WHERE person IS NOT NULL")?.query_map([], |r| Ok((r.get(0)?, r.get(1)?)))?
    {
        let (family, person): (i64, i64) = row?;
        families.entry(family).or_default().push(person);
    }
    // An event of a family (a marriage) is an event of its partners
    let mut stmt = conn
        .prepare("SELECT e.person, e.family, pl.entity FROM imp_event e JOIN imp_place pl ON pl.id = e.place WHERE e.place IS NOT NULL")?;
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
    /// Why it lies where it lies, where the data leave it open (a finding in "Prüfen"): `beside`
    /// (at the neighbour its text names, itself missing), `district` (the middle or town of its
    /// district), `contradicted` (land or district fit no place of its name), `landscape` (far from
    /// the places naming its landscape), `unknown_district` (a place of unknown district where the
    /// text names one)
    why: Option<&'static str>,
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

/// A place found for sure: its index and where it lies.
type Seen = (usize, (f64, f64));

/// A landscape reaches this far beyond the places found for sure that name it, once at least
/// `SCAPE_MIN` of them do.
const SCAPE_KM: f64 = 40.0;
const SCAPE_MIN: usize = 3;

/// A place lies at most this far from the neighbour its text names: a hamlet beside its village, a
/// village in its municipality.
const ANCHOR_KM: f64 = 20.0;
/// A text that names nothing but the place ("Essex") and fits only places this far from the family
/// keeps no spot: a namesake on another continent ("Essex" in Connecticut for the English county the
/// directories do not know) would move a person across the ocean on a guess.
const FAR_KM: f64 = 2000.0;

/// How far a district may lie from those a file names with a landscape and still be in it: the
/// middles of the districts of a landscape lie within some 50 km of each other (Leer, Aurich and
/// Wittmund in Ostfriesland), a neighbour at its edge a little further.
const SCAPE_APART_KM: f64 = 80.0;

/// Which landscapes and districts lie apart, so that "Village, Landscape" and "Village, District" are
/// two places: the directory knows a landscape's province, not its districts ("Ostfriesland" and
/// "Hildesheim" are both in Niedersachsen). The file tells them: the districts its texts name together
/// with the landscape ("Village, Wittmund, Ostfriesland"). A district far from all of them lies outside.
/// Where no text names a landscape with a district, nothing is known and nothing is apart.
pub(crate) fn scapes_apart<'a>(texts: impl IntoIterator<Item = &'a str>, dir: &Directory, sources: &[&Gazetteer]) -> HashSet<(usize, usize)> {
    let mut with: HashMap<usize, HashSet<usize>> = HashMap::new();
    let mut named: HashSet<usize> = HashSet::new();
    for t in texts {
        let parts = super::split(t, dir);
        let (mut scapes, mut districts) = (Vec::new(), Vec::new());
        for p in parts.iter().skip(1).filter(|p| p.level == Some(Level::Region)) {
            for &e in &p.entries {
                if dir.entries[e].landscape { scapes.push(e) } else { districts.push(e) }
            }
        }
        named.extend(&districts);
        if scapes.is_empty() {
            continue;
        }
        // Beside a landscape the district is often left unread ("Village, Wittmund, Ostfriesland": one
        // level, two names), and the place may be its town: any part the directory knows as a district
        // says the landscape reaches there. More of them only make a landscape wider, never part places
        let near: Vec<usize> = parts
            .iter()
            .filter(|p| matches!(p.level, None | Some(Level::Place) | Some(Level::Region)))
            .flat_map(|p| dir.lookup(&p.text).iter().copied())
            .filter(|&e| dir.entries[e].levels.contains(&Level::Region) && !dir.entries[e].landscape)
            .collect();
        named.extend(&near);
        for &l in &scapes {
            with.entry(l).or_default().extend(districts.iter().chain(&near));
        }
    }
    with.retain(|_, d| !d.is_empty());
    if with.is_empty() {
        return HashSet::new();
    }
    // The middle of each district named, from the places the gazetteers put in it
    let mut sum: HashMap<usize, (f64, f64, f64)> = HashMap::new();
    for g in sources {
        for s in &g.spots {
            for u in s.units.iter().filter(|u| named.contains(u)) {
                let m = sum.entry(*u).or_default();
                m.0 += s.lat;
                m.1 += s.lon;
                m.2 += 1.0;
            }
        }
    }
    let middle = |e: usize| sum.get(&e).map(|&(a, b, n)| (a / n, b / n));
    let mut out = HashSet::new();
    for (&l, home) in &with {
        let homes: Vec<(f64, f64)> = home.iter().filter_map(|&d| middle(d)).collect();
        if homes.is_empty() {
            continue;
        }
        for &d in named.iter().filter(|d| !home.contains(d)) {
            if let Some(at) = middle(d)
                && homes.iter().all(|&h| km(h, at) > SCAPE_APART_KM)
            {
                out.extend([(l, d), (d, l)]);
            }
        }
    }
    out
}

/// The district a place lies in by the gazetteer, where it comes before the one its texts name: they
/// write "Ostfriesland" for a village in the Landkreis Leer, the spot knows which. Only a
/// spot found for sure and the place's own (not the neighbour or district it stands in for). A
/// landscape stays unless the district is known to lie in its province: else the spot is the doubtful
/// one, not the text.
fn own_district<'d>(p: &Curated, at: &Found, district: &HashMap<u32, usize>, dir: &'d Directory) -> Option<&'d str> {
    if !at.sure || at.near.is_some() || at.why.is_some() {
        return None;
    }
    let e = *district.get(&at.gn?)?;
    let named = p.levels.get(&Level::Region).map(|n| dir.lookup(n)).unwrap_or_default();
    let scapes: Vec<usize> = named.iter().copied().filter(|&n| dir.entries[n].landscape).collect();
    if !scapes.is_empty() && scapes.len() == named.len() && !scapes.iter().any(|&n| dir.lands_together(n, e)) {
        return None;
    }
    Some(&dir.entries[e].name)
}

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
    let mut open: Vec<(usize, Wait)> = Vec::new();
    // Per place: the landscapes its texts name, and the places of its name, for the check below
    let mut scapes: Vec<Vec<usize>> = vec![Vec::new(); places.len()];
    let mut alts: Vec<Vec<(&Gazetteer, usize)>> = vec![Vec::new(); places.len()];
    // Per place: its texts name nothing but the place itself
    let mut bare: Vec<bool> = vec![false; places.len()];
    let total = places.len();
    'places: for (i, p) in places.iter_mut().enumerate() {
        // How well it goes, for the window: places found for sure, waiting for a choice, without a spot
        crate::progress::count_with("Locating places", i, total, || {
            let sure = found[..i].iter().filter(|f| f.sure).count();
            vec![("sure", sure), ("open", open.len()), ("none", i - sure - open.len())]
        });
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
                c.iter()
                    .filter(|x| x.confirmed == b.confirmed)
                    .all(|x| km(at(x.spot), at(b.spot)) <= SAME_KM)
                    .then(|| (at(b.spot), g.spots[b.spot].id))
            });
            if let Some((at, gn)) = seat {
                found[i] = Found { at: Some(at), gn: Some(gn), sure: true, options: vec![], near: None, why: None };
            } else if let Some((at, _)) = sources.iter().filter(|_| district).find_map(|g| g.area(dir, &p.name, &levels)) {
                found[i] = Found { at: Some(at), gn: None, sure: true, options: vec![], near: None, why: None };
            }
            continue;
        }
        let texts: Vec<&str> = p.texts.iter().filter_map(|t| written.get(t.as_str()).copied()).collect();
        let levels = levels_of(p, dir, Level::Region, &texts);
        // The places of its name, in the first source that knows it (the shipped gazetteer, then
        // GOV with its hamlets)
        let hit = sources.iter().map(|g| (*g, g.candidates(dir, &p.name, &levels))).find(|(_, c)| !c.is_empty());
        let names_district = levels.iter().any(|(l, n)| *l == Level::Region && !n.is_empty());
        // Nothing the directories know, even where the text has more parts ("Powys, Montgomeryshire,
        // Wales" while the directories know no Welsh county)
        bare[i] = levels.iter().all(|(_, n)| n.is_empty());
        scapes[i] = levels.iter().flat_map(|(_, n)| n.iter().copied()).filter(|&e| dir.entries[e].landscape).collect();
        alts[i] = hit.iter().flat_map(|(g, c)| c.iter().map(move |x| (*g, x.spot))).collect();

        // Rules a to c: a neighbour the text names says where the place lies, more precisely than
        // any district (docs/orte.md, "Regelsatz")
        // The name means one place by itself: its levels confirm one spot and nothing contradicts it
        let one = hit.as_ref().is_some_and(|(g, c)| {
            !c[0].weak
                && c.iter()
                    .filter(|x| x.confirmed == c[0].confirmed && !x.weak)
                    .all(|x| km(spot_at(g, x.spot), spot_at(g, c[0].spot)) <= SAME_KM)
        });
        let named = neighbours(p, &texts, dir, sources);
        let names: Vec<String> = named.iter().map(|(n, _)| n.clone()).collect();
        for (k, (n, hint)) in named.iter().enumerate() {
            let n = n.clone();
            let points = spots_of(dir, sources, &n, &levels, &names[k + 1..]);
            // a. A place of the name beside the neighbour, or in the unit the neighbour names
            // (one that the text's land or district contradicts only where no other is there)
            let mut beside: Vec<(&Gazetteer, usize, bool)> = Vec::new();
            for g in sources {
                for c in g.candidates(dir, &p.name, &levels) {
                    let at = (g.spots[c.spot].lat, g.spots[c.spot].lon);
                    if g.in_unit(dir, &n, c.spot) || points.iter().any(|(pt, _)| km(at, *pt) <= ANCHOR_KM) {
                        beside.push((*g, c.spot, c.weak));
                    }
                }
            }
            if beside.iter().any(|b| !b.2) {
                beside.retain(|b| !b.2);
            }
            let beside: Vec<(&Gazetteer, usize)> = beside.into_iter().map(|(g, s, _)| (g, s)).collect();
            if let Some(&(g, s)) = beside.first() {
                if beside.iter().all(|&(h, t)| km(spot_at(h, t), spot_at(g, s)) <= SAME_KM) {
                    found[i] =
                        Found { at: Some(spot_at(g, s)), gn: Some(g.spots[s].id), sure: true, options: vec![], near: None, why: None };
                    fill(p, dir, g, s);
                } else {
                    open.push((i, Wait::Choose(beside, None)));
                }
                continue 'places;
            }
            // Of a name of two words the word that means one place decides: the first, if it does
            // ("Town Ferryhouse" is at the town); else the second, if it does ("Oldendorf Town",
            // one of many Oldendorfs, is at the town)
            if *hint && (one || points.len() != 1) {
                continue;
            }
            // A neighbour that is a unit and no place ("Hamlet, Example County, State" where the
            // directory does not know the county): the middle of its places
            if points.is_empty() {
                if let Some((g, (at, s))) = sources.iter().find_map(|g| g.area(dir, &n, &levels).map(|a| (*g, a))) {
                    found[i] = Found { at: Some(at), gn: None, sure: true, options: vec![], near: Some(n), why: Some("district") };
                    fill(p, dir, g, s);
                    continue 'places;
                }
                continue;
            }
            // b. No place of the name beside it, but one in the district the text names
            if names_district && let Some((g, s)) = in_district(dir, &p.name, &levels, hit.as_ref()) {
                found[i] = Found { at: Some(spot_at(g, s)), gn: Some(g.spots[s].id), sure: true, options: vec![], near: None, why: None };
                fill(p, dir, g, s);
                continue 'places;
            }
            // c. The place lies at the neighbour: sure where the neighbour is one place (the hamlet is
            // missing from the gazetteer, the village is not); of several places of the
            // neighbour's name the family decides, and the places of the name stay the options
            if let [(at, gn)] = points[..] {
                found[i] = Found { at: Some(at), gn: Some(gn), sure: true, options: vec![], near: Some(n), why: Some("beside") };
                continue 'places;
            }
            let choices: Vec<(&Gazetteer, usize)> = hit.iter().flat_map(|(g, c)| c.iter().map(move |x| (*g, x.spot))).collect();
            open.push((i, Wait::Neighbour(n, points, choices)));
            continue 'places;
        }

        // d. The places its levels confirm most and do not contradict, all at one spot: sure
        if let Some((g, c)) = hit.as_ref()
            && !c[0].weak
        {
            let top: Vec<usize> = c.iter().filter(|x| x.confirmed == c[0].confirmed && !x.weak).map(|x| x.spot).collect();
            // Where the text names a district, a place is sure only where its own district is known
            // (and so agrees): one of unknown district may be a namesake anywhere
            if names_district && !g.knows_district(dir, top[0]) {
                open.push((i, Wait::Choose(c.iter().map(|x| (*g, x.spot)).collect(), Some("unknown_district"))));
            } else if bare[i] && top.iter().all(|&s| g.spots[s].rank >= 3) {
                // A bare name that only a part of a place or a hamlet carries: as likely a region or a
                // town the directories do not know ("Herefordshire", a farm in Utah)
                open.push((i, Wait::Choose(top.into_iter().map(|s| (*g, s)).collect(), Some("bare"))));
            } else if top.iter().all(|&s| km(spot_at(g, s), spot_at(g, top[0])) <= SAME_KM) {
                found[i] = Found {
                    at: Some(spot_at(g, top[0])),
                    gn: Some(g.spots[top[0]].id),
                    sure: true,
                    options: vec![],
                    near: None,
                    why: None,
                };
                fill(p, dir, g, top[0]);
            } else {
                open.push((i, Wait::Choose(top.into_iter().map(|s| (*g, s)).collect(), None)));
            }
            continue;
        }

        // e. No place of the name that fits: the district the text names. A name that is a
        // district itself ("Example County, State") lies in the middle of its places; a district
        // named after it stands for the town it is named after, or the middle of its places.
        if let Some((g, (at, s))) = sources.iter().find_map(|g| g.area(dir, &p.name, &levels).map(|a| (*g, a))) {
            found[i] = Found { at: Some(at), gn: None, sure: true, options: vec![], near: None, why: None };
            fill(p, dir, g, s);
            continue;
        }
        let parts = written.get(p.id.as_str()).map(|t| super::split(t, dir)).unwrap_or_default();
        let districts = parts
            .iter()
            .skip(1)
            .filter(|x| !x.text.is_empty() && x.level == Some(Level::Region) && !x.entries.iter().any(|&e| dir.entries[e].landscape));
        let mut by_district = None;
        'districts: for part in districts {
            for g in sources {
                let c = g.candidates(dir, &part.text, &levels);
                if c.first().is_none_or(|b| b.weak) {
                    if let Some((at, s)) = g.area(dir, &part.text, &levels) {
                        by_district = Some((at, None, *g, s, part.text.clone()));
                        break 'districts;
                    }
                    continue;
                }
                // The town it is named after: a seat or a place no level contradicts, never some
                // hamlet that happens to carry the name
                let top: Vec<usize> =
                    c.iter().filter(|x| !x.weak && x.confirmed == c[0].confirmed && g.spots[x.spot].rank <= 2).map(|x| x.spot).collect();
                if let Some(&s) = top.first()
                    && top.iter().all(|&t| km(spot_at(g, t), spot_at(g, s)) <= SAME_KM)
                {
                    by_district = Some((spot_at(g, s), Some(g.spots[s].id), *g, s, part.text.clone()));
                    break 'districts;
                }
            }
        }
        if let Some((at, gn, g, s, name)) = by_district {
            found[i] = Found { at: Some(at), gn, sure: true, options: vec![], near: Some(name), why: Some("district") };
            fill(p, dir, g, s);
            continue;
        }

        // f. Places of the name that the text's levels contradict: the one nearest the family,
        // not sure
        if let Some((g, c)) = hit {
            let top: Vec<(&Gazetteer, usize)> = c.iter().filter(|x| x.confirmed == c[0].confirmed).map(|x| (g, x.spot)).collect();
            open.push((i, Wait::Choose(top, Some("contradicted"))));
        }
    }
    // A landscape is where the places lie that name it: a place found for sure far from all of
    // them, while a place of its name lies among them, is not sure; the family decides between
    // the places of its name within the landscape ("Village, Landscape" and one spelling naming a
    // district elsewhere)
    let mut by_scape: HashMap<usize, Vec<Seen>> = HashMap::new();
    for (i, f) in found.iter().enumerate() {
        if let (true, Some(at)) = (f.sure, f.at) {
            for &e in &scapes[i] {
                by_scape.entry(e).or_default().push((i, at));
            }
        }
    }
    for i in 0..places.len() {
        let (Some(at), true) = (found[i].at, found[i].sure) else { continue };
        if scapes[i].is_empty() || user.contains_key(&places[i].id) {
            continue;
        }
        let others =
            |e: usize| -> Vec<(f64, f64)> { by_scape.get(&e).into_iter().flatten().filter(|(j, _)| *j != i).map(|(_, a)| *a).collect() };
        let inside = |pt: (f64, f64), e: usize| others(e).iter().any(|o| km(*o, pt) <= SCAPE_KM);
        let known: Vec<usize> = scapes[i].iter().copied().filter(|&e| others(e).len() >= SCAPE_MIN).collect();
        if known.is_empty() || known.iter().any(|&e| inside(at, e)) {
            continue;
        }
        let within: Vec<(&Gazetteer, usize)> =
            alts[i].iter().copied().filter(|&(g, s)| known.iter().all(|&e| inside(spot_at(g, s), e))).collect();
        if !within.is_empty() {
            found[i].sure = false;
            open.push((i, Wait::Choose(within, Some("landscape"))));
        }
    }
    // Where the family lived: the middle of the places found for sure. Of several places of one name,
    // the nearest to it is the likelier one; the user decides
    let mut lats: Vec<f64> = found.iter().filter(|f| f.sure).filter_map(|f| f.at.map(|a| a.0)).collect();
    let mut lons: Vec<f64> = found.iter().filter(|f| f.sure).filter_map(|f| f.at.map(|a| a.1)).collect();
    lats.sort_by(f64::total_cmp);
    lons.sort_by(f64::total_cmp);
    let home = (lats.get(lats.len() / 2).copied().unwrap_or(51.0), lons.get(lons.len() / 2).copied().unwrap_or(10.0));
    // How far a spot lies from the family of a place: the people of this place, their parents,
    // partners and children, where they were for sure. Each as often as it is named, so the place of
    // ten events outweighs the one of a single journey. Without any, the middle of all places.
    let distance = |found: &[Found], i: usize, at: (f64, f64)| {
        let around: Vec<(f64, f64)> =
            company.get(i).into_iter().flatten().filter(|&&j| j != i && found[j].sure).filter_map(|&j| found[j].at).collect();
        if around.is_empty() {
            return km(at, home);
        }
        let mut d: Vec<f64> = around.iter().map(|&o| km(at, o)).collect();
        d.sort_by(f64::total_cmp);
        // The nearer quarter: a family that emigrated has places on two continents, and the
        // place is near one of the two groups, not between them
        d[d.len() / 4]
    };
    for (i, wait) in open {
        let snapshot = &found;
        let family = |at: (f64, f64)| distance(snapshot, i, at);
        found[i] = match wait {
            Wait::Choose(mut choices, why) => {
                choices.sort_by(|&(g, a), &(h, b)| family(spot_at(g, a)).total_cmp(&family(spot_at(h, b))));
                let options = options_of(dir, &choices);
                let (g, s) = choices[0];
                if bare[i] && family(spot_at(g, s)) > FAR_KM {
                    // The places of the name stay the options: the user may still choose one
                    Found { at: None, gn: None, sure: false, options, near: None, why: Some("far") }
                } else {
                    Found { at: Some(spot_at(g, s)), gn: Some(g.spots[s].id), sure: false, options, near: None, why }
                }
            }
            Wait::Neighbour(name, points, mut choices) => {
                let &(at, gn) = points.iter().min_by(|a, b| family(a.0).total_cmp(&family(b.0))).unwrap_or(&points[0]);
                choices.sort_by(|&(g, a), &(h, b)| km(spot_at(g, a), at).total_cmp(&km(spot_at(h, b), at)));
                Found { at: Some(at), gn: Some(gn), sure: false, options: options_of(dir, &choices), near: Some(name), why: Some("beside") }
            }
        };
    }
    // A bare name (nothing in its text the directories know) placed far from the family: a namesake
    // abroad of a place the directories do not know ("Worcester, Cathedral" in Massachusetts). It
    // keeps no spot, the places of its name stay the options. The family is measured by its places
    // whose texts say where they lie, so that namesakes abroad do not vouch for each other; a file
    // without any such place cannot be judged.
    let anchored: Vec<(f64, f64)> = (0..places.len()).filter(|&j| !bare[j] && found[j].sure).filter_map(|j| found[j].at).collect();
    if !anchored.is_empty() {
        let mut lats: Vec<f64> = anchored.iter().map(|a| a.0).collect();
        let mut lons: Vec<f64> = anchored.iter().map(|a| a.1).collect();
        lats.sort_by(f64::total_cmp);
        lons.sort_by(f64::total_cmp);
        let middle = (lats[lats.len() / 2], lons[lons.len() / 2]);
        let far: Vec<usize> = (0..places.len())
            .filter(|&i| bare[i] && !user.contains_key(&places[i].id))
            .filter(|&i| {
                let Some(at) = found[i].at else { return false };
                let around: Vec<(f64, f64)> = company
                    .get(i)
                    .into_iter()
                    .flatten()
                    .filter(|&&j| j != i && !bare[j] && found[j].sure)
                    .filter_map(|&j| found[j].at)
                    .collect();
                // An emigrant's places lie near some of the family's: the nearest counts
                let d = around.iter().map(|&o| km(at, o)).fold(f64::INFINITY, f64::min);
                (if around.is_empty() { km(at, middle) } else { d }) > FAR_KM
            })
            .collect();
        for i in far {
            let options = if found[i].options.is_empty() { options_of(dir, &alts[i]) } else { std::mem::take(&mut found[i].options) };
            found[i] = Found { at: None, gn: None, sure: false, options, near: None, why: Some("far") };
        }
    }
    found
}

/// A place still waiting for the family to decide: places of its name to choose from (and why it
/// is open, for "Prüfen"), or a neighbour of several places of one name it lies at.
enum Wait<'a> {
    Choose(Vec<(&'a Gazetteer, usize)>, Option<&'static str>),
    Neighbour(String, Vec<((f64, f64), u32)>, Vec<(&'a Gazetteer, usize)>),
}

/// The place of the gazetteers nearest to a point whose province they know, within a day's walk.
fn nearest<'a>(sources: &[&'a Gazetteer], at: (f64, f64)) -> Option<(&'a Gazetteer, usize)> {
    let mut best: Option<(&Gazetteer, usize, f64)> = None;
    for g in sources {
        for (i, s) in g.spots.iter().enumerate() {
            // A cheap look first: a million places, a few of them near
            if (s.lat - at.0).abs() > 0.3 || (s.lon - at.1).abs() > 0.6 || s.units.is_empty() {
                continue;
            }
            let d = km((s.lat, s.lon), at);
            if d <= 30.0 && best.is_none_or(|b| d < b.2) {
                best = Some((*g, i, d));
            }
        }
    }
    best.map(|(g, i, _)| (g, i))
}

fn spot_at(g: &Gazetteer, s: usize) -> (f64, f64) {
    (g.spots[s].lat, g.spots[s].lon)
}

/// The levels a curated place names from the given one up, each with the directory entries its
/// texts mean at that level. Every text counts: they were merged because none contradicts another,
/// so "Ort, Landscape" and "Ort, District" together say both.
fn levels_of(p: &Curated, dir: &Directory, from: Level, texts: &[&str]) -> Vec<(Level, Vec<usize>)> {
    let mut out: Vec<(Level, Vec<usize>)> = p
        .levels
        .iter()
        .filter(|(l, _)| **l >= from)
        .map(|(l, n)| (*l, dir.lookup(n).iter().copied().filter(|&e| dir.entries[e].levels.contains(l)).collect()))
        .collect();
    for t in texts {
        for part in super::split(t, dir).iter().skip(1) {
            let Some(level) = part.level.filter(|l| *l >= from) else { continue };
            let Some(slot) = out.iter_mut().find(|(l, _)| *l == level) else { continue };
            for &e in &part.entries {
                if !slot.1.contains(&e) {
                    slot.1.push(e);
                }
            }
        }
    }
    out
}

/// Words that put a neighbour after a place's name ("Hamlet b. Village"), in the languages of the
/// records.
const BY_WORDS: &[&str] = &["b.", "bei", "nahe", "near", "nr.", "bij", "ved", "pres", "près"];
/// First words of a name of two words that belong to the name ("Klein Village", "North Town").
const NAME_PREFIXES: &[&str] = &[
    "gross", "groß", "klein", "ober", "unter", "nieder", "mittel", "hohen", "hoch", "nord", "sued", "süd", "ost", "west", "north", "south",
    "east", "upper", "lower", "little", "great", "mount", "saint", "sankt", "lake", "port", "fort",
];

/// What a text names beside the place, nearest first: "Hamlet b. Village", "Hamlet Village"
/// written as one name that no gazetteer knows, then the parts between the place and the first level
/// the directory knows ("Hamlet, Village, District").
fn neighbours(p: &Curated, texts: &[&str], dir: &Directory, sources: &[&Gazetteer]) -> Vec<(String, bool)> {
    let mut out: Vec<(String, bool)> = Vec::new();
    // `hint`: read from a name of two words, which may as well be one name ("Town Ferryhouse"):
    // good to find the place beside it, never a reason to put the place there
    let mut add = |n: &str, hint: bool| {
        let n = n.trim();
        if n.chars().count() >= 3 && super::key(n) != super::key(&p.name) && !out.iter().any(|(o, _)| super::key(o) == super::key(n)) {
            out.push((n.to_owned(), hint));
        }
    };
    let words: Vec<&str> = p.name.split_whitespace().collect();
    if let Some(b) = words.iter().skip(1).position(|w| BY_WORDS.contains(&w.to_lowercase().as_str())) {
        add(&words[b + 2..].join(" "), false);
    } else if words.len() == 2
        && words[0].chars().count() >= 4
        && !NAME_PREFIXES.contains(&words[0].to_lowercase().as_str())
        // The whole is no place, its first word is one, and its last is no land or region
        // ("Village Oldenburg" names the land of Oldenburg, not the town)
        && !sources.iter().any(|g| g.knows(&p.name))
        && sources.iter().any(|g| g.knows(words[0]))
        && !dir.lookup(words[1]).iter().any(|&e| dir.entries[e].levels.iter().any(|&l| l > Level::Place))
    {
        add(words[1], true);
    }
    for t in texts {
        for part in super::split(t, dir).iter().skip(1) {
            if !part.text.is_empty() && matches!(part.level, None | Some(Level::Part | Level::Place)) {
                add(&part.text, false);
            }
        }
    }
    out
}

/// Where a neighbour lies: the places of its name that the text's levels confirm most and do not
/// contradict, one per spot; of several, the family decides. A state named excludes, as everywhere.
/// The neighbours named after it narrow it down: each lies beside the next ("Hamlet, Village,
/// Parish"), even where a district the text names would speak against it.
fn spots_of(
    dir: &Directory,
    sources: &[&Gazetteer],
    name: &str,
    levels: &[(Level, Vec<usize>)],
    next: &[String],
) -> Vec<((f64, f64), u32)> {
    let mut out: Vec<((f64, f64), u32)> = Vec::new();
    if let Some((after, rest)) = next.split_first() {
        let there = spots_of(dir, sources, after, levels, rest);
        for g in sources {
            for c in g.candidates(dir, name, levels) {
                let at = spot_at(g, c.spot);
                if (g.in_unit(dir, after, c.spot) || there.iter().any(|(t, _)| km(*t, at) <= ANCHOR_KM))
                    && !out.iter().any(|(o, _)| km(*o, at) <= SAME_KM)
                {
                    out.push((at, g.spots[c.spot].id));
                }
            }
        }
        if !out.is_empty() {
            return out;
        }
    }
    for g in sources {
        let c = g.candidates(dir, name, levels);
        let Some(b) = c.iter().find(|x| !x.weak) else { continue };
        for x in c.iter().filter(|x| !x.weak && x.confirmed == b.confirmed) {
            let at = spot_at(g, x.spot);
            if !out.iter().any(|(o, _)| km(*o, at) <= SAME_KM) {
                out.push((at, g.spots[x.spot].id));
            }
        }
        return out;
    }
    Vec::new()
}

/// The place of the name in the district the text names, where that is one spot.
fn in_district<'a>(
    dir: &Directory,
    name: &str,
    levels: &[(Level, Vec<usize>)],
    hit: Option<&(&'a Gazetteer, Vec<Candidate>)>,
) -> Option<(&'a Gazetteer, usize)> {
    let (g, c) = hit?;
    let region: Vec<(Level, Vec<usize>)> = levels.iter().filter(|(l, _)| *l == Level::Region).cloned().collect();
    let fits: Vec<usize> = c.iter().filter(|x| !x.weak).map(|x| x.spot).collect();
    let top: Vec<usize> =
        g.candidates(dir, name, &region).into_iter().filter(|x| x.confirmed == 1 && fits.contains(&x.spot)).map(|x| x.spot).collect();
    let &s = top.first()?;
    top.iter().all(|&t| km(spot_at(g, t), spot_at(g, s)) <= SAME_KM).then_some((*g, s))
}

/// One option per place, nearest first: the gazetteer may hold a place twice (a town and its seat).
fn options_of(dir: &Directory, choices: &[(&Gazetteer, usize)]) -> Vec<Option_> {
    let mut kept: Vec<(&Gazetteer, usize)> = Vec::new();
    for &(g, s) in choices {
        if !kept.iter().any(|&(h, k)| km(spot_at(h, k), spot_at(g, s)) <= SAME_KM) {
            kept.push((g, s));
        }
    }
    kept.iter()
        .take(8)
        .map(|&(g, s)| {
            let spot = &g.spots[s];
            let within = spot.units.iter().rev().chain(spot.country.iter()).map(|&e| dir.entries[e].name.clone()).collect();
            Option_ { gn: spot.id, lat: spot.lat, lon: spot.lon, within }
        })
        .collect()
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
    // An older word may hang on another text of the place, which stood for it then: the new one
    // replaces it
    conn.execute(
        "UPDATE usr_place SET latitude = NULL, longitude = NULL
         WHERE entity IN (SELECT text FROM geo_text WHERE place = ?1 AND via <> 'user')",
        params![place],
    )?;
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
        let (lat, lon, sure): (f64, f64, bool) = c
            .query_row("SELECT lat, lon, sure FROM geo_place WHERE name = 'Neudorf'", [], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))
            .unwrap();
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

    #[test]
    fn a_hamlet_lies_by_its_neighbour_and_a_landscape_is_no_village() {
        // A hamlet of a name the gazetteer knows elsewhere (in a district it cannot place) and not
        // here; a hamlet named with its town without a comma; a landscape beside a district, which
        // also names a village elsewhere
        let ged = "0 HEAD\n1 CHAR UTF-8\n\
            0 @I1@ INDI\n1 BIRT\n2 PLAC Oldendorf, Neuharlingersiel, Wittmund, Niedersachsen, Deutschland\n1 DEAT\n2 PLAC Oldendorf Neuharlingersiel\n\
            0 @I2@ INDI\n1 BIRT\n2 PLAC Ostfriesland, Hannover, Preußen, Deutschland\n0 TRLR\n";
        let mut c = db::memory().unwrap();
        import::first(&mut c, ged.as_bytes(), "x.ged", None).unwrap();
        refresh(&c).unwrap();
        let get = |text: &str| -> (Option<f64>, Option<f64>, String, String) {
            c.query_row(
                "SELECT p.lat, p.lon, p.kind, p.levels FROM imp_place i JOIN geo_text t ON t.text = i.entity JOIN geo_place p ON p.id = t.place WHERE i.text = ?1",
                [text],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)),
            )
            .unwrap()
        };
        let by_coast = |lat: Option<f64>, lon: Option<f64>| (lat.unwrap() - 53.7).abs() < 0.1 && (lon.unwrap() - 7.7).abs() < 0.15;
        let (lat, lon, _, levels) = get("Oldendorf, Neuharlingersiel, Wittmund, Niedersachsen, Deutschland");
        assert!(by_coast(lat, lon) && levels.contains("Wittmund"), "{lat:?} {lon:?} {levels}");
        let (lat, lon, _, _) = get("Oldendorf Neuharlingersiel");
        assert!(by_coast(lat, lon), "{lat:?} {lon:?}");
        // The landscape is no village on the map
        let (lat, _, kind, _) = get("Ostfriesland, Hannover, Preußen, Deutschland");
        assert_eq!((lat, kind.as_str()), (None, "region"));
    }

    /// Jeverland was missing in the directory and so lay in the town of Oldenburg, the next part of
    /// its text: a person born "in the Jeverland" stood at a town 50 km away.
    #[test]
    fn jeverland_is_a_landscape_and_not_in_the_town_of_oldenburg() {
        let ged = "0 HEAD\n1 CHAR UTF-8\n0 @I1@ INDI\n1 BIRT\n2 PLAC Jeverland, Oldenburg, Niedersachsen, Deutschland\n\
            1 DEAT\n2 PLAC Tettens, Jeverland, Oldenburg\n0 TRLR\n";
        let mut c = db::memory().unwrap();
        import::first(&mut c, ged.as_bytes(), "x.ged", None).unwrap();
        refresh(&c).unwrap();
        let get = |text: &str| -> (Option<f64>, Option<f64>, String, String) {
            c.query_row(
                "SELECT p.lat, p.lon, p.kind, p.name FROM imp_place i JOIN geo_text t ON t.text = i.entity JOIN geo_place p ON p.id = t.place WHERE i.text = ?1",
                [text],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)),
            )
            .unwrap()
        };
        let (lat, _, kind, name) = get("Jeverland, Oldenburg, Niedersachsen, Deutschland");
        assert_eq!((lat, kind.as_str(), name.as_str()), (None, "region", "Jeverland"));
        // A village in it still lies where it lies
        let (lat, lon, _, _) = get("Tettens, Jeverland, Oldenburg");
        assert!((lat.unwrap() - 53.64).abs() < 0.1 && (lon.unwrap() - 7.9).abs() < 0.15, "{lat:?} {lon:?}");
        // and in the district it lies in today: a landscape spans districts and says less
        let region: String = c
            .query_row(
                "SELECT json_extract(p.levels, '$.region') FROM imp_place i JOIN geo_text t ON t.text = i.entity JOIN geo_place p ON p.id = t.place WHERE i.text = ?1",
                ["Tettens, Jeverland, Oldenburg"],
                |r| r.get(0),
            )
            .unwrap();
        assert_eq!(region, "Landkreis Friesland");
    }

    /// A landscape and a district of one province agree in the directory; the file says which
    /// districts the landscape spans, and a village of one name in a district far from them is
    /// another village.
    #[test]
    fn a_landscape_reaches_as_far_as_the_districts_named_with_it() {
        let texts = [
            "Musterfehn, Wittmund, Ostfriesland, Niedersachsen",
            "Neudorf, Aurich, Ostfriesland",
            "Erfundendorf, Hildesheim, Niedersachsen, Deutschland",
            "Erfundendorf, Ostfriesland, Niedersachsen, Deutschland",
            "Erfundenhof, Leer, Niedersachsen, Deutschland",
            "Erfundenhof, Ostfriesland, Niedersachsen",
        ];
        let dir = Directory::shipped();
        let apart = scapes_apart(texts, dir, &[Gazetteer::shipped()]);
        let ids: Vec<String> = (0..texts.len()).map(|i| format!("t{i}")).collect();
        let c = curate_apart(ids.iter().map(String::as_str).zip(texts), dir, &apart);
        let same = |a: usize, b: usize| c.of_text[&ids[a]] == c.of_text[&ids[b]];
        assert!(!same(2, 3), "Hildesheim lies far from Wittmund and Aurich");
        assert!(same(4, 5), "Leer lies beside them");
        // Without a text naming the landscape with a district nothing is known, nothing is apart
        assert!(scapes_apart(texts[2..4].iter().copied(), dir, &[Gazetteer::shipped()]).is_empty());
    }

    /// The rule set of docs/orte.md, one case each, with hamlets that exist nowhere ("Erfundenhof")
    /// beside real towns of the shipped gazetteer.
    #[test]
    fn the_rule_set_reads_neighbours_units_and_states_alike() {
        let texts = [
            "Erfundenhof, Rastede, Ammerland, Niedersachsen, Deutschland",
            "Erfundenhof b. Rastede",
            "Erfundenhof, Kirchberg, Niederösterreich, Österreich",
            "Litomyšl, Pardubicky, Tschechische Republik",
            "Lutheran Church, Rastede, Ammerland, Niedersachsen, Deutschland",
            "Gemeinde Rastede, Ammerland, Niedersachsen, Deutschland",
        ];
        let mut ged = String::from("0 HEAD\n1 CHAR UTF-8\n");
        for (k, t) in texts.iter().enumerate() {
            ged += &format!("0 @I{k}@ INDI\n1 BIRT\n2 PLAC {t}\n");
        }
        ged += "0 TRLR\n";
        let mut c = db::memory().unwrap();
        import::first(&mut c, ged.as_bytes(), "x.ged", None).unwrap();
        refresh(&c).unwrap();
        let get = |text: &str| -> (f64, f64, bool, Option<String>, String) {
            c.query_row(
                "SELECT p.lat, p.lon, p.sure, p.near, p.name FROM imp_place i JOIN geo_text t ON t.text = i.entity JOIN geo_place p ON p.id = t.place WHERE i.text = ?1",
                [text],
                |r| Ok((r.get::<_, Option<f64>>(0)?.unwrap_or(0.0), r.get::<_, Option<f64>>(1)?.unwrap_or(0.0), r.get(2)?, r.get(3)?, r.get(4)?)),
            )
            .unwrap()
        };
        let at_rastede = |lat: f64, lon: f64| (lat - 53.25).abs() < 0.1 && (lon - 8.2).abs() < 0.15;
        // c. A hamlet the gazetteer lacks lies at the one village its text names, for sure
        let (lat, lon, sure, near, _) = get(texts[0]);
        assert!(at_rastede(lat, lon) && sure && near.as_deref() == Some("Rastede"), "{lat} {lon} {sure} {near:?}");
        // The same written "b." (bei)
        let (lat, lon, _, near, _) = get(texts[1]);
        assert!(at_rastede(lat, lon) && near.as_deref() == Some("Rastede"), "{lat} {lon} {near:?}");
        // A hamlet of the same name in Austria is another place (Austria contradicts Germany), and a
        // state named excludes for the neighbour too: a Kirchberg in Austria, none in Germany
        let (lat, lon, _, _, _) = get(texts[2]);
        assert!(lat > 46.3 && lat < 49.1 && lon > 9.5 && lon < 17.2, "{lat} {lon}");
        // a. A unit named without its kind word ("Pardubicky" for its region) confirms the town
        let (lat, lon, sure, _, _) = get(texts[3]);
        assert!((lat - 49.87).abs() < 0.1 && (lon - 16.31).abs() < 0.1 && sure, "{lat} {lon} {sure}");
        // The hamlet lies at its neighbour: a finding for "Prüfen"
        let why: Option<String> = c
            .query_row(
                "SELECT p.why FROM imp_place i JOIN geo_text t ON t.text = i.entity JOIN geo_place p ON p.id = t.place WHERE i.text = ?1",
                [texts[0]],
                |r| r.get(0),
            )
            .unwrap();
        assert_eq!(why.as_deref(), Some("beside"));
        // A church in front of its village is no place, in English as in German
        let (lat, lon, _, _, name) = get(texts[4]);
        assert!(at_rastede(lat, lon) && name == "Rastede", "{lat} {lon} {name}");
        // "Gemeinde Rastede" and the Rastede of the church are one place
        let id = |text: &str| -> String {
            c.query_row("SELECT t.place FROM imp_place i JOIN geo_text t ON t.text = i.entity WHERE i.text = ?1", [text], |r| r.get(0))
                .unwrap()
        };
        assert_eq!(id(texts[4]), id(texts[5]));
    }
}
