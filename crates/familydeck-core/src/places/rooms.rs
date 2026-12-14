//! Rooms (docs/raeume.md, D39): places that lie close together, named after the place with the most
//! events in them ("Raum um X"). Computed from the coordinates of the curated places and kept in
//! `geo_room`: once, when a project has none, and again only when the user asks, since they hardly
//! change. Whether the places changed since is told by the input of the curation they were computed
//! from (`geo_state`).

use super::gazetteer::km;
use crate::Result;
use rusqlite::{Connection, params};
use serde::Serialize;
use std::collections::HashMap;

/// How large a room may grow: the radius around its main place, in kilometres. A room is never wider
/// than twice that.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Fine {
    Tight,
    Mid,
    Wide,
}
impl Fine {
    pub const ALL: [Fine; 3] = [Fine::Tight, Fine::Mid, Fine::Wide];
    pub fn key(self) -> &'static str {
        match self {
            Fine::Tight => "tight",
            Fine::Mid => "mid",
            Fine::Wide => "wide",
        }
    }
    pub fn radius(self) -> f64 {
        match self {
            Fine::Tight => 6.0,
            Fine::Mid => 10.0,
            Fine::Wide => 18.0,
        }
    }
}

/// A room with fewer events joins the nearest room within reach: the map must not fall apart into
/// single farms.
const FEW: u32 = 3;

/// A place as the grouping sees it: where it lies and how many events name it.
#[derive(Debug, Clone)]
pub struct Spot {
    pub id: String,
    pub at: (f64, f64),
    pub weight: u32,
}

/// Groups places into rooms; gives each place the id of its room's main place. Deterministic: the
/// heaviest place not yet taken founds the next room (ties by id), every place goes to the nearest
/// founder within the radius, and small rooms join a neighbour. So every place lies within the
/// radius of its main place, a place of a small room that joined within twice it.
pub fn group(spots: &[Spot], fine: Fine) -> HashMap<String, String> {
    let r = fine.radius();
    let mut order: Vec<usize> = (0..spots.len()).collect();
    order.sort_by(|&a, &b| spots[b].weight.cmp(&spots[a].weight).then_with(|| spots[a].id.cmp(&spots[b].id)));

    // A grid of cells as wide as the radius: only the cells around a place can hold one in reach
    let cell = |at: (f64, f64)| -> (i64, i64) {
        let lat_km = 111.2;
        let lon_km = 111.2 * at.0.to_radians().cos().max(0.01);
        ((at.0 * lat_km / r).floor() as i64, (at.1 * lon_km / r).floor() as i64)
    };
    let mut grid: HashMap<(i64, i64), Vec<usize>> = HashMap::new();
    for (i, s) in spots.iter().enumerate() {
        grid.entry(cell(s.at)).or_default().push(i);
    }
    let around = |i: usize| {
        let (a, b) = cell(spots[i].at);
        let mut out = vec![];
        for da in -1..=1 {
            for db in -1..=1 {
                if let Some(v) = grid.get(&(a + da, b + db)) {
                    out.extend(v.iter().copied());
                }
            }
        }
        out
    };

    // Founders: heaviest first, each takes what is still free in its reach
    let mut taken = vec![false; spots.len()];
    let mut founders: Vec<usize> = vec![];
    for &i in &order {
        if taken[i] {
            continue;
        }
        founders.push(i);
        for j in around(i) {
            if !taken[j] && km(spots[i].at, spots[j].at) <= r {
                taken[j] = true;
            }
        }
    }
    // Every place to the nearest founder in reach (a place on the edge of two rooms goes to the closer)
    let is_founder: HashMap<usize, ()> = founders.iter().map(|&f| (f, ())).collect();
    let mut room = vec![usize::MAX; spots.len()];
    for i in 0..spots.len() {
        let mut best: Option<(f64, usize)> = None;
        for j in around(i) {
            if !is_founder.contains_key(&j) {
                continue;
            }
            let d = km(spots[i].at, spots[j].at);
            if d <= r && best.is_none_or(|(bd, bj)| d < bd || (d == bd && spots[j].id < spots[bj].id)) {
                best = Some((d, j));
            }
        }
        room[i] = best.map(|b| b.1).unwrap_or(i);
    }
    // Small rooms join the nearest other room, if every place of theirs is within twice the radius
    // of its main place: a joined farm never lies farther off than that
    let mut weight: HashMap<usize, u32> = HashMap::new();
    let mut members: HashMap<usize, Vec<usize>> = HashMap::new();
    for i in 0..spots.len() {
        *weight.entry(room[i]).or_default() += spots[i].weight;
        members.entry(room[i]).or_default().push(i);
    }
    let mut joined: HashMap<usize, usize> = HashMap::new();
    for &f in founders.iter().rev() {
        if weight.get(&f).copied().unwrap_or(0) >= FEW {
            continue;
        }
        let mut best: Option<(f64, usize)> = None;
        for &g in &founders {
            if g == f || weight.get(&g).copied().unwrap_or(0) < FEW {
                continue;
            }
            let d = km(spots[f].at, spots[g].at);
            let fits = members[&f].iter().all(|&m| km(spots[m].at, spots[g].at) <= 2.0 * r);
            if fits && best.is_none_or(|(bd, bg)| d < bd || (d == bd && spots[g].id < spots[bg].id)) {
                best = Some((d, g));
            }
        }
        if let Some((_, g)) = best {
            joined.insert(f, g);
        }
    }
    (0..spots.len())
        .map(|i| {
            let f = room[i];
            let to = joined.get(&f).copied().unwrap_or(f);
            (spots[i].id.clone(), spots[to].id.clone())
        })
        .collect()
}

/// Whether there are rooms and whether the places changed since they were computed.
#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct State {
    pub computed: bool,
    pub stale: bool,
    /// When they were computed, seconds since 1970
    pub at: Option<i64>,
}

pub fn state(conn: &Connection) -> Result<State> {
    let get = |k: &str| conn.query_row("SELECT value FROM geo_state WHERE key = ?1", [k], |r| r.get::<_, String>(0)).ok();
    let (rooms, input) = (get("rooms"), get("input"));
    Ok(State { computed: rooms.is_some(), stale: rooms.is_some() && rooms != input, at: get("rooms_at").and_then(|s| s.parse().ok()) })
}

/// A curated place as read for grouping: id, latitude, longitude, the place it lies at.
type PlaceRow = (String, Option<f64>, Option<f64>, Option<String>);

/// The places to group: curated places with coordinates (their own or those of the place they lie
/// at), weighed by the events that name them.
fn spots(conn: &Connection) -> Result<Vec<Spot>> {
    let mut events: HashMap<String, u32> = HashMap::new();
    let mut stmt = conn.prepare("SELECT t.place, count(*) FROM imp_event e JOIN imp_place i ON i.id = e.place JOIN geo_text t ON t.text = i.entity GROUP BY t.place")?;
    for row in stmt.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, u32>(1)?)))? {
        let (p, n) = row?;
        events.insert(p, n);
    }
    let rows: Vec<PlaceRow> = conn
        .prepare("SELECT id, lat, lon, near FROM geo_place WHERE kind = 'place' ORDER BY id")?
        .query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)))?
        .collect::<rusqlite::Result<_>>()?;
    let own: HashMap<&str, (f64, f64)> =
        rows.iter().filter_map(|(id, la, lo, _)| Some((id.as_str(), (la.as_ref().copied()?, lo.as_ref().copied()?)))).collect();
    Ok(rows
        .iter()
        .filter_map(|(id, _, _, near)| {
            let at = own.get(id.as_str()).or_else(|| near.as_deref().and_then(|n| own.get(n)))?;
            Some(Spot { id: id.clone(), at: *at, weight: events.get(id).copied().unwrap_or(0).max(1) })
        })
        .collect())
}

/// Computes the rooms of all three sizes anew and notes what they were computed from.
pub fn compute(conn: &Connection) -> Result<State> {
    crate::progress::step("Grouping places into areas …");
    super::geo::refresh(conn)?;
    let spots = spots(conn)?;
    let tx = conn.unchecked_transaction()?;
    tx.execute("DELETE FROM geo_room", [])?;
    {
        let mut put = tx.prepare("INSERT INTO geo_room (place, fine, main) VALUES (?1, ?2, ?3)")?;
        for fine in Fine::ALL {
            for (place, main) in group(&spots, fine) {
                put.execute(params![place, fine.key(), main])?;
            }
        }
    }
    let input: Option<String> = tx.query_row("SELECT value FROM geo_state WHERE key = 'input'", [], |r| r.get(0)).ok();
    let now = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs() as i64).unwrap_or(0);
    tx.execute(
        "INSERT OR REPLACE INTO geo_state (key, value) VALUES ('rooms', ?1), ('rooms_at', ?2)",
        params![input.unwrap_or_default(), now.to_string()],
    )?;
    tx.commit()?;
    state(conn)
}

/// The rooms as stored: place → size → main place. Computes them first in a project that has none.
pub fn read(conn: &Connection) -> Result<HashMap<String, HashMap<String, String>>> {
    if !state(conn)?.computed {
        compute(conn)?;
    }
    let mut out: HashMap<String, HashMap<String, String>> = HashMap::new();
    let mut stmt = conn.prepare("SELECT place, fine, main FROM geo_room")?;
    for row in stmt.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?, r.get::<_, String>(2)?)))? {
        let (p, f, m) = row?;
        out.entry(p).or_default().insert(f, m);
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rooms_are_kept_and_only_said_to_be_old_when_places_change() {
        use crate::{db, import};
        let bytes = std::fs::read(concat!(env!("CARGO_MANIFEST_DIR"), "/../../testdata/orte/orte.ged")).unwrap();
        let mut c = db::memory().unwrap();
        import::first(&mut c, &bytes, "orte.ged", None).unwrap();
        assert!(!state(&c).unwrap().computed);
        // The first read computes them; every place gets a room of each size, or none without coordinates
        let first = read(&c).unwrap();
        let st = state(&c).unwrap();
        assert!(st.computed && !st.stale);
        // A place gets a location of the user's: the rooms stay as they were, but are old now
        let place: String = c.query_row("SELECT id FROM geo_place WHERE kind = 'place' ORDER BY id LIMIT 1", [], |r| r.get(0)).unwrap();
        super::super::geo::set_location(&c, &place, Some((53.2, 7.4))).unwrap();
        super::super::geo::refresh(&c).unwrap();
        assert!(state(&c).unwrap().stale);
        assert_eq!(read(&c).unwrap(), first, "read does not compute them again");
        // Computed anew on the user's word, they are fresh again and the place has its room
        assert!(!compute(&c).unwrap().stale);
        assert_eq!(read(&c).unwrap()[&place].len(), 3);
    }

    fn spot(id: &str, lat: f64, lon: f64, weight: u32) -> Spot {
        Spot { id: id.into(), at: (lat, lon), weight }
    }

    #[test]
    fn near_places_share_a_room_named_after_the_heaviest() {
        // Two villages 3 km apart, a third 40 km off
        let s = [spot("a", 53.0, 7.0, 5), spot("b", 53.027, 7.0, 40), spot("c", 53.36, 7.0, 10)];
        let g = group(&s, Fine::Mid);
        assert_eq!(g["a"], "b");
        assert_eq!(g["b"], "b");
        assert_eq!(g["c"], "c");
    }

    #[test]
    fn no_place_lies_farther_from_its_main_place_than_the_radius() {
        // A chain of villages every 4 km: a room must not grow along it without end
        let s: Vec<Spot> = (0..30).map(|i| spot(&format!("p{i:02}"), 53.0 + i as f64 * 0.036, 7.0, 3 + (i % 4) as u32)).collect();
        for fine in Fine::ALL {
            let g = group(&s, fine);
            let at: HashMap<&str, (f64, f64)> = s.iter().map(|x| (x.id.as_str(), x.at)).collect();
            for x in &s {
                assert!(km(x.at, at[g[&x.id].as_str()]) <= 2.0 * fine.radius() + 0.01, "{:?} {}", fine, x.id);
            }
            let rooms: std::collections::HashSet<_> = g.values().collect();
            assert!(rooms.len() > 1);
        }
    }

    #[test]
    fn the_same_places_give_the_same_rooms_in_any_order() {
        let s: Vec<Spot> = (0..40)
            .map(|i| spot(&format!("p{i:02}"), 53.0 + (i * 7 % 13) as f64 * 0.05, 7.0 + (i * 5 % 11) as f64 * 0.07, 1 + (i % 5) as u32))
            .collect();
        let mut r = s.clone();
        r.reverse();
        assert_eq!(group(&s, Fine::Mid), group(&r, Fine::Mid));
    }

    #[test]
    fn a_lone_farm_joins_the_room_next_to_it() {
        // One event, 14 km from a large village: beyond the radius, within twice it
        let s = [spot("dorf", 53.0, 7.0, 50), spot("hof", 53.126, 7.0, 1)];
        assert_eq!(group(&s, Fine::Mid)["hof"], "dorf");
        // Far away it stays a room of its own
        let s = [spot("dorf", 53.0, 7.0, 50), spot("hof", 54.0, 7.0, 1)];
        assert_eq!(group(&s, Fine::Mid)["hof"], "hof");
    }
}
