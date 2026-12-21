//! The project's database, `.familydeck/project.db` (docs/architektur.md, section 4). Three groups of
//! tables in one file, so that an import happens entirely or not at all:
//!
//! - identity (`entity`, `entity_key`, `import_run`): what stays the same from import to import,
//! - `imp_*`: what the GEDCOM file says; replaced as a whole by every import and never edited (D2),
//! - `usr_*`: what the user adds; the import never writes here, and it hangs on entities, never on
//!   GEDCOM numbers.

use crate::{Error, Result, project};
pub use rusqlite::Connection;
use std::path::{Path, PathBuf};

/// Raised with every change of the schema. `imp_*` can be rebuilt from the file at any time; a change
/// to identity or `usr_*` needs a migration that keeps what is there.
pub const SCHEMA: i32 = 7;

pub fn path(dir: &Path) -> PathBuf {
    dir.join(project::DIR).join("project.db")
}

/// Opens the database of a project folder and creates the tables in a new one.
pub fn open(dir: &Path) -> Result<Connection> {
    std::fs::create_dir_all(dir.join(project::DIR))?;
    prepare(Connection::open(path(dir))?)
}

/// For tests: the same tables, kept in memory.
pub fn memory() -> Result<Connection> {
    prepare(Connection::open_in_memory()?)
}

fn prepare(mut conn: Connection) -> Result<Connection> {
    // The rollback journal, not WAL: the project is a folder people copy and sync, and a database
    // spread over three files does not survive that
    conn.pragma_update(None, "foreign_keys", true)?;
    let version: i32 = conn.pragma_query_value(None, "user_version", |r| r.get(0))?;
    match version {
        0 => {
            let tx = conn.transaction()?;
            tx.execute_batch(TABLES)?;
            tx.execute_batch(GEO)?;
            tx.execute_batch(ROOMS)?;
            tx.execute_batch(FIXES)?;
            tx.pragma_update(None, "user_version", SCHEMA)?;
            tx.commit()?;
        }
        1 | 2 => {
            // 2 adds the curated places, 3 their coordinates; they are computed, so the tables are
            // made anew and filled on the next read
            let tx = conn.transaction()?;
            tx.execute_batch("DROP TABLE IF EXISTS geo_text; DROP TABLE IF EXISTS geo_doubt; DROP TABLE IF EXISTS geo_place; DROP TABLE IF EXISTS geo_state; DROP TABLE IF EXISTS geo_room;")?;
            tx.execute_batch(GEO)?;
            tx.execute_batch(ROOMS)?;
            tx.execute_batch(FIXES)?;
            tx.pragma_update(None, "user_version", SCHEMA)?;
            tx.commit()?;
        }
        3 => {
            // 4 adds the rooms (docs/raeume.md), 5 why a place lies where it lies, 6 mended texts,
            // 7 user corrections and review states (T71, D56)
            let tx = conn.transaction()?;
            tx.execute_batch(ROOMS)?;
            tx.execute_batch("ALTER TABLE geo_place ADD COLUMN why TEXT;")?;
            tx.execute_batch(MENDED)?;
            tx.execute_batch(FIXES)?;
            tx.pragma_update(None, "user_version", SCHEMA)?;
            tx.commit()?;
        }
        4 => {
            let tx = conn.transaction()?;
            tx.execute_batch("ALTER TABLE geo_place ADD COLUMN why TEXT;")?;
            tx.execute_batch(MENDED)?;
            tx.execute_batch(FIXES)?;
            tx.pragma_update(None, "user_version", SCHEMA)?;
            tx.commit()?;
        }
        5 => {
            // 6: mended place texts; 7: user corrections and review states (T71, D56)
            let tx = conn.transaction()?;
            tx.execute_batch(MENDED)?;
            tx.execute_batch(FIXES)?;
            tx.pragma_update(None, "user_version", SCHEMA)?;
            tx.commit()?;
        }
        6 => {
            // 7: user corrections (`usr_fix`, `usr_fix_evidence`, `usr_rule`) and review decisions
            // (`usr_review_state`), kept strictly separate from `imp_*` (D2, D31, D56, T71)
            let tx = conn.transaction()?;
            tx.execute_batch(FIXES)?;
            tx.pragma_update(None, "user_version", SCHEMA)?;
            tx.commit()?;
        }
        SCHEMA => {}
        v if v > SCHEMA => return Err(Error::Newer),
        _ => return Err(Error::Damaged("project.db")),
    }
    Ok(conn)
}

/// Owners of notes, links, citations and media are named by kind and id (`owner_kind`, `owner`):
/// person, name, event, family, source, repo, citation, media. The ids are those of the `imp_*` row.
/// Days are numbers `year * 10000 + month * 100 + day`, so that they sort and compare as they are.
const TABLES: &str = r#"
CREATE TABLE import_run (
  id INTEGER PRIMARY KEY,
  at INTEGER NOT NULL,              -- seconds since 1970
  file TEXT NOT NULL,               -- the GEDCOM file, relative to the project folder
  source_dir TEXT,                  -- the folder it came from, if it was copied in: base for relative media paths
  checksum TEXT NOT NULL,           -- SHA-256 of the file
  program TEXT, program_name TEXT, program_version TEXT,
  gedcom_version TEXT,
  dialect TEXT NOT NULL,
  encoding TEXT NOT NULL,
  lines INTEGER NOT NULL,
  millis INTEGER NOT NULL,
  counts TEXT NOT NULL,             -- JSON: rows written per kind
  report TEXT NOT NULL,             -- JSON: deviations, dates, kept and unknown tags
  changes TEXT                      -- JSON: what a re-import changed; empty for the first import
);

CREATE TABLE entity (
  id TEXT PRIMARY KEY,              -- a UUID of FamilyDeck's own
  kind TEXT NOT NULL,               -- person, family, source, place
  state TEXT NOT NULL DEFAULT 'active',   -- active, missing, merged
  merged_into TEXT REFERENCES entity(id),
  first_run INTEGER NOT NULL REFERENCES import_run(id),
  last_run INTEGER NOT NULL REFERENCES import_run(id)
);
CREATE INDEX entity_kind ON entity(kind, state);

-- What an entity is recognised by in the next import
CREATE TABLE entity_key (
  entity TEXT NOT NULL REFERENCES entity(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,               -- ancestry-person, uid, xref, place, fingerprint, manual
  value TEXT NOT NULL,
  run INTEGER NOT NULL REFERENCES import_run(id),   -- the last import that showed it
  PRIMARY KEY (kind, value, entity)
);
CREATE INDEX entity_key_entity ON entity_key(entity);

CREATE TABLE imp_person (
  id INTEGER PRIMARY KEY,
  entity TEXT NOT NULL UNIQUE REFERENCES entity(id),
  xref TEXT NOT NULL, line INTEGER NOT NULL,
  sex TEXT NOT NULL                 -- male, female, other, unknown
);
CREATE INDEX imp_person_xref ON imp_person(xref);

CREATE TABLE imp_name (
  id INTEGER PRIMARY KEY,
  person INTEGER NOT NULL REFERENCES imp_person(id),
  seq INTEGER NOT NULL,             -- 0 is the name the file puts first
  full TEXT NOT NULL, given TEXT, surname TEXT, prefix TEXT, suffix TEXT, nickname TEXT,
  kind TEXT
);
CREATE INDEX imp_name_person ON imp_name(person, seq);
CREATE INDEX imp_name_surname ON imp_name(surname);

CREATE TABLE imp_family (
  id INTEGER PRIMARY KEY,
  entity TEXT NOT NULL UNIQUE REFERENCES entity(id),
  xref TEXT NOT NULL, line INTEGER NOT NULL,
  relation TEXT                     -- how the partners relate, if the file says more than marriage
);
CREATE INDEX imp_family_xref ON imp_family(xref);

-- Partners and children. `person` is empty when the file points to a record it does not have.
CREATE TABLE imp_member (
  family INTEGER NOT NULL REFERENCES imp_family(id),
  person INTEGER REFERENCES imp_person(id),
  person_xref TEXT NOT NULL,
  role TEXT NOT NULL,               -- husband, wife, child
  seq INTEGER NOT NULL,
  to_father TEXT, to_mother TEXT,   -- children: adopted, step ...; empty means by birth
  pedigree TEXT                     -- children: PEDI as the child's record says it
);
CREATE INDEX imp_member_family ON imp_member(family);
CREATE INDEX imp_member_person ON imp_member(person);

CREATE TABLE imp_place (
  id INTEGER PRIMARY KEY,
  entity TEXT NOT NULL UNIQUE REFERENCES entity(id),
  text TEXT NOT NULL,               -- as written, in the spelling met first
  key TEXT NOT NULL UNIQUE,         -- parts trimmed, lower case
  parts TEXT NOT NULL               -- JSON array, smallest part first
);

CREATE TABLE imp_event (
  id INTEGER PRIMARY KEY,
  person INTEGER REFERENCES imp_person(id),
  family INTEGER REFERENCES imp_family(id),
  seq INTEGER NOT NULL,
  kind TEXT NOT NULL,               -- birth, death, marriage ..., other
  tag TEXT NOT NULL, label TEXT,
  date_text TEXT, date_kind TEXT, date_reading TEXT, calendar TEXT,
  date_from INTEGER, date_to INTEGER,       -- earliest and latest day
  sort_text TEXT, sort_day INTEGER,
  place INTEGER REFERENCES imp_place(id),
  address TEXT, value TEXT, cause TEXT, age TEXT, proof TEXT,
  is_primary INTEGER NOT NULL DEFAULT 0,
  line INTEGER NOT NULL
);
CREATE INDEX imp_event_person ON imp_event(person, seq);
CREATE INDEX imp_event_family ON imp_event(family, seq);
CREATE INDEX imp_event_kind ON imp_event(kind, date_from);
CREATE INDEX imp_event_place ON imp_event(place);

CREATE TABLE imp_repo (
  id INTEGER PRIMARY KEY,
  xref TEXT NOT NULL, line INTEGER NOT NULL,
  name TEXT, address TEXT
);

CREATE TABLE imp_source (
  id INTEGER PRIMARY KEY,
  entity TEXT NOT NULL UNIQUE REFERENCES entity(id),
  xref TEXT NOT NULL, line INTEGER NOT NULL,
  title TEXT, author TEXT, publication TEXT, abbreviation TEXT,
  short_citation TEXT, bibliography TEXT, text TEXT,
  repo INTEGER REFERENCES imp_repo(id), repo_xref TEXT, call_number TEXT
);

CREATE TABLE imp_citation (
  id INTEGER PRIMARY KEY,
  owner_kind TEXT NOT NULL, owner INTEGER NOT NULL, seq INTEGER NOT NULL,
  source INTEGER REFERENCES imp_source(id), source_xref TEXT,
  text TEXT,                        -- the source described in place
  name TEXT, page TEXT, quality TEXT,
  date_text TEXT, date_from INTEGER, date_to INTEGER,
  line INTEGER NOT NULL
);
CREATE INDEX imp_citation_owner ON imp_citation(owner_kind, owner);
CREATE INDEX imp_citation_source ON imp_citation(source);

-- A record at an online service that a citation, source or medium stands for
CREATE TABLE imp_external (
  owner_kind TEXT NOT NULL, owner INTEGER NOT NULL, seq INTEGER NOT NULL,
  kind TEXT NOT NULL, raw TEXT NOT NULL, collection TEXT, record TEXT, url TEXT
);
CREATE INDEX imp_external_owner ON imp_external(owner_kind, owner);

-- kind: note, or quote (what a source says, word for word)
CREATE TABLE imp_note (
  owner_kind TEXT NOT NULL, owner INTEGER NOT NULL, seq INTEGER NOT NULL,
  kind TEXT NOT NULL, text TEXT NOT NULL
);
CREATE INDEX imp_note_owner ON imp_note(owner_kind, owner);

CREATE TABLE imp_link (
  owner_kind TEXT NOT NULL, owner INTEGER NOT NULL, seq INTEGER NOT NULL,
  title TEXT, url TEXT NOT NULL
);
CREATE INDEX imp_link_owner ON imp_link(owner_kind, owner);

-- What the file says about a medium. Whether its file is found is worked out when the project is
-- opened, because that depends on the disk and not on the import.
CREATE TABLE imp_media (
  id INTEGER PRIMARY KEY,
  xref TEXT,                        -- empty for a medium written in place
  line INTEGER NOT NULL,
  title TEXT, kind TEXT, description TEXT,
  date_text TEXT, date_from INTEGER, date_to INTEGER,
  place TEXT, url TEXT
);
CREATE TABLE imp_media_file (
  id INTEGER PRIMARY KEY,
  media INTEGER NOT NULL REFERENCES imp_media(id),
  seq INTEGER NOT NULL,
  file TEXT NOT NULL,               -- FILE exactly as written
  form TEXT, title TEXT, kind TEXT, width INTEGER, height INTEGER, size INTEGER,
  line INTEGER NOT NULL
);
CREATE INDEX imp_media_file_media ON imp_media_file(media);
CREATE TABLE imp_media_ref (
  owner_kind TEXT NOT NULL, owner INTEGER NOT NULL, seq INTEGER NOT NULL,
  media INTEGER REFERENCES imp_media(id), media_xref TEXT,
  is_primary INTEGER NOT NULL DEFAULT 0,
  crop_left INTEGER, crop_top INTEGER, crop_width INTEGER, crop_height INTEGER,
  line INTEGER NOT NULL
);
CREATE INDEX imp_media_ref_owner ON imp_media_ref(owner_kind, owner);
CREATE INDEX imp_media_ref_media ON imp_media_ref(media);

-- Tags from the source program; the user's own are usr_tag
CREATE TABLE imp_tag (
  id INTEGER PRIMARY KEY,
  xref TEXT NOT NULL, name TEXT NOT NULL, category TEXT, note TEXT
);
CREATE TABLE imp_tagging (
  person INTEGER NOT NULL REFERENCES imp_person(id),
  tag INTEGER REFERENCES imp_tag(id), tag_xref TEXT NOT NULL
);
CREATE INDEX imp_tagging_person ON imp_tagging(person);
CREATE INDEX imp_tagging_tag ON imp_tagging(tag);

-- Every record as the file wrote it, so that nothing is lost
CREATE TABLE imp_raw (
  id INTEGER PRIMARY KEY,
  xref TEXT, tag TEXT NOT NULL, line INTEGER NOT NULL,
  text TEXT NOT NULL
);
CREATE INDEX imp_raw_xref ON imp_raw(xref);

-- The user's own data. Nothing writes here yet; columns settle with the features that use them (E3).
CREATE TABLE usr_note (
  id TEXT PRIMARY KEY,
  anchor_kind TEXT NOT NULL,        -- figure, person, fact, relation, place
  entity TEXT REFERENCES entity(id),
  anchor TEXT,                      -- JSON: what exactly within the entity (e.g. kind and year of a fact)
  context TEXT,                     -- JSON: selection and values when it was written
  text TEXT NOT NULL,
  created INTEGER NOT NULL, changed INTEGER NOT NULL
);
CREATE INDEX usr_note_entity ON usr_note(entity);
CREATE TABLE usr_tag (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, created INTEGER NOT NULL);
CREATE TABLE usr_tagging (
  tag TEXT NOT NULL REFERENCES usr_tag(id) ON DELETE CASCADE,
  entity TEXT NOT NULL REFERENCES entity(id),
  PRIMARY KEY (tag, entity)
);
CREATE TABLE usr_research (
  entity TEXT PRIMARY KEY REFERENCES entity(id),
  state TEXT NOT NULL,              -- open, proven, unclear
  question TEXT, changed INTEGER NOT NULL
);
CREATE TABLE usr_place (
  entity TEXT PRIMARY KEY REFERENCES entity(id),
  latitude REAL, longitude REAL,
  corrected TEXT,                   -- the name as the user wants it
  same_as TEXT REFERENCES entity(id)   -- another spelling of that place
);
CREATE TABLE usr_geocode (
  query TEXT NOT NULL, service TEXT NOT NULL,
  result TEXT NOT NULL,             -- JSON
  confirmed INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL,
  PRIMARY KEY (query, service)
);
CREATE TABLE usr_media_root (
  id INTEGER PRIMARY KEY,
  kind TEXT NOT NULL,               -- folder, replace, choice
  from_text TEXT, to_path TEXT NOT NULL
);
CREATE TABLE usr_link (
  id TEXT PRIMARY KEY,
  a TEXT NOT NULL REFERENCES entity(id), b TEXT NOT NULL REFERENCES entity(id),
  kind TEXT NOT NULL,               -- same, godparent, hypothesis ...
  note TEXT, created INTEGER NOT NULL
);
CREATE TABLE usr_view (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,               -- group, project
  name TEXT, data TEXT NOT NULL,    -- JSON
  created INTEGER NOT NULL, changed INTEGER NOT NULL
);
"#;

/// `geo_*`: the curated places (docs/orte.md sections 4 and 10). A layer over the import data,
/// computed again whenever the import, the shipped directory or `usr_place` change; nothing of the
/// user's own lives here (D2).
/// Schema 6 on an older project: computed on the next read, as the input of the places changes.
const MENDED: &str = "ALTER TABLE geo_text ADD COLUMN mended TEXT; DELETE FROM geo_state WHERE key = 'input';";

const GEO: &str = r#"
CREATE TABLE geo_place (
  id TEXT PRIMARY KEY,              -- the identity of its fullest place text
  name TEXT NOT NULL,
  kind TEXT NOT NULL,               -- place, region (a text naming only a region: no station of its own)
  levels TEXT NOT NULL,             -- JSON: level → name, as the fullest text naming it writes it
  approx INTEGER NOT NULL,          -- a part was found by a near name only
  lat REAL, lon REAL,               -- where it lies: gazetteer or the user (usr_place)
  gn INTEGER,                       -- the GeoNames id of the gazetteer place
  sure INTEGER NOT NULL DEFAULT 0,  -- one place fits or the user chose; else the nearest of several
  options TEXT,                     -- JSON: the places it may be, when not sure
  near TEXT,                        -- missing in the gazetteer: lies at this place its text names next
  why TEXT                          -- a finding for "Prüfen": beside, district, contradicted, landscape, unknown_district
);
CREATE TABLE geo_text (
  text TEXT PRIMARY KEY,            -- identity of a place text (imp_place.entity)
  place TEXT NOT NULL REFERENCES geo_place(id) ON DELETE CASCADE,
  via TEXT NOT NULL,                -- text, directory, user: what put it there
  mended TEXT                       -- the text with characters lost before the file came here (U+FFFD) found again
);
CREATE TABLE geo_doubt (
  text TEXT PRIMARY KEY,            -- a text that fits several places: it stays a place of its own
  candidates TEXT NOT NULL          -- JSON array of geo_place ids
);
CREATE TABLE geo_state (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL               -- stage, input: what the curation was computed from
);
"#;

/// `geo_room`: the rooms (docs/raeume.md, D39), places grouped by where they lie. Derived like
/// `geo_*`, but computed only once and when the user asks (`places::rooms`), not with every change of
/// the places; `geo_state` keeps what they were computed from.
const ROOMS: &str = r#"
CREATE TABLE geo_room (
  place TEXT NOT NULL,              -- a curated place (geo_place.id)
  fine TEXT NOT NULL,               -- tight, mid, wide: how large a room may grow
  main TEXT NOT NULL,               -- the place with the most events in the room: its name and key
  PRIMARY KEY (place, fine)
);
"#;

/// `usr_fix`, `usr_fix_evidence`, `usr_review_state`, `usr_rule` (T71, D31, D56): user corrections
/// and review decisions kept beside `imp_*`. The import never writes here; corrections hang on
/// permanent entity UUIDs and deterministic structural keys (`target_kind`, `target_key`, `field`).
const FIXES: &str = r#"
CREATE TABLE usr_fix (
  id TEXT PRIMARY KEY,
  entity TEXT NOT NULL REFERENCES entity(id),
  target_kind TEXT NOT NULL,        -- person_field, name, event, family_event, relation, place, place_text
  target_key TEXT NOT NULL,         -- deterministic key within entity (e.g. "birth:0", "name:0", "")
  field TEXT NOT NULL,              -- given, surname, sex, date, place, value, role, location, same_as, corrected
  original_value TEXT NOT NULL,     -- value in the file when decided (for re-import comparison)
  new_value TEXT NOT NULL,          -- value that holds in reading "Berichtigt"
  certainty TEXT NOT NULL,          -- proven, likely, guess
  reason_kind TEXT NOT NULL,        -- typo, variant, wrong_place, swapped_roles, source_evidence, manual
  reason_text TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',  -- active, tentative, reverted, resolved, conflict
  rule_id TEXT,                     -- optional usr_rule.id or review rule_id
  batch_id TEXT,                    -- shared id for grouped undo
  created INTEGER NOT NULL,
  changed INTEGER NOT NULL
);
CREATE INDEX usr_fix_entity ON usr_fix(entity, status);
CREATE INDEX usr_fix_batch ON usr_fix(batch_id);

CREATE TABLE usr_fix_evidence (
  id TEXT PRIMARY KEY,
  fix TEXT NOT NULL REFERENCES usr_fix(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,               -- source, media, external, note
  ref_id TEXT,                      -- source entity id, media xref, GOV/GeoNames/Wikidata id
  label TEXT NOT NULL DEFAULT ''
);
CREATE INDEX usr_fix_evidence_fix ON usr_fix_evidence(fix);

CREATE TABLE usr_review_state (
  finding_key TEXT PRIMARY KEY,     -- deterministic ReviewItem.findingKey
  rule_id TEXT NOT NULL,
  rule_version INTEGER NOT NULL,
  input_fingerprint TEXT NOT NULL,  -- snapshot of the triggering values; changes resurface the finding
  state TEXT NOT NULL,              -- cleared, deferred, rejected
  note TEXT NOT NULL DEFAULT '',
  changed INTEGER NOT NULL
);
CREATE INDEX usr_review_state_rule ON usr_review_state(rule_id, state);

CREATE TABLE usr_rule (
  id TEXT PRIMARY KEY,
  area TEXT NOT NULL,               -- places, names, dates, relations
  kind TEXT NOT NULL,               -- replace, standard_form, alias
  pattern TEXT NOT NULL,
  replacement TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created INTEGER NOT NULL,
  changed INTEGER NOT NULL
);
"#;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_new_database_gets_all_three_groups_of_tables() {
        let c = memory().unwrap();
        let count = |like: &str| -> i64 {
            c.query_row("SELECT count(*) FROM sqlite_master WHERE type = 'table' AND name LIKE ?1 ESCAPE '\\'", [like], |r| r.get(0))
                .unwrap()
        };
        assert_eq!((count("entity%"), count("import_run"), count("imp\\_%") > 15, count("usr\\_%")), (2, 1, true, 13));
        let version: i32 = c.pragma_query_value(None, "user_version", |r| r.get(0)).unwrap();
        assert_eq!(version, SCHEMA);
    }

    #[test]
    fn opening_twice_keeps_what_is_there_and_a_newer_schema_is_turned_away() {
        let d = tempfile::tempdir().unwrap();
        let c = open(d.path()).unwrap();
        c.execute("INSERT INTO usr_tag (id, name, created) VALUES ('t', 'Auswanderer', 0)", []).unwrap();
        drop(c);
        let c = open(d.path()).unwrap();
        let n: i64 = c.query_row("SELECT count(*) FROM usr_tag", [], |r| r.get(0)).unwrap();
        assert_eq!(n, 1);
        c.pragma_update(None, "user_version", SCHEMA + 1).unwrap();
        drop(c);
        assert!(matches!(open(d.path()), Err(Error::Newer)));
    }

    #[test]
    fn user_data_cannot_point_to_an_entity_that_does_not_exist() {
        let c = memory().unwrap();
        let r = c.execute("INSERT INTO usr_research (entity, state, changed) VALUES ('nobody', 'open', 0)", []);
        assert!(r.is_err());
    }
}
