//! The curated places in `project.db` (`geo_*`, docs/orte.md section 10): computed from the place
//! texts of the import, the shipped directory and the user's own decisions (`usr_place.same_as`), and
//! computed again only when one of them changed. The views read places from here.

use super::Directory;
use super::curate::{Kind, curate};
use crate::Result;
use rusqlite::{Connection, params};
use std::collections::HashMap;
use std::hash::{Hash, Hasher};

/// Raised when the curation itself changes, so projects compute their places again.
const RULES: u32 = 1;

/// What the curation is computed from: the rules, the directory, the last import and the user's
/// decisions. The same input gives the same places, so nothing needs computing.
fn input(conn: &Connection) -> Result<String> {
    let mut h = std::collections::hash_map::DefaultHasher::new();
    RULES.hash(&mut h);
    super::SHIPPED.hash(&mut h);
    let run: Option<i64> = conn.query_row("SELECT max(id) FROM import_run", [], |r| r.get(0))?;
    run.hash(&mut h);
    let mut stmt = conn.prepare("SELECT entity, same_as FROM usr_place WHERE same_as IS NOT NULL ORDER BY entity")?;
    for row in stmt.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))? {
        row?.hash(&mut h);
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
    let c = curate(texts.iter().map(|(e, t)| (e.as_str(), t.as_str())), Directory::shipped());

    // The user's word goes first: a text the user called another spelling of a place joins that
    // place, whatever the directory says
    let same_as: HashMap<String, String> = conn
        .prepare("SELECT entity, same_as FROM usr_place WHERE same_as IS NOT NULL")?
        .query_map([], |r| Ok((r.get(0)?, r.get(1)?)))?
        .collect::<rusqlite::Result<_>>()?;

    let tx = conn.unchecked_transaction()?;
    tx.execute_batch("DELETE FROM geo_text; DELETE FROM geo_doubt; DELETE FROM geo_place;")?;
    let mut place = tx.prepare("INSERT INTO geo_place (id, name, kind, levels, approx) VALUES (?1, ?2, ?3, ?4, ?5)")?;
    for p in &c.places {
        let levels: serde_json::Map<String, serde_json::Value> =
            p.levels.iter().map(|(l, n)| (format!("{l:?}").to_lowercase(), n.clone().into())).collect();
        let kind = if p.kind == Kind::Region { "region" } else { "place" };
        place.execute(params![p.id, p.name, kind, serde_json::Value::Object(levels).to_string(), p.approx])?;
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
    tx.execute("INSERT OR REPLACE INTO geo_state (key, value) VALUES ('input', ?1), ('stage', '2')", params![now])?;
    drop((place, text, doubt));
    tx.commit()?;
    Ok(true)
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
}
