//! The first import (docs/architektur.md, sections 4 and 5): the model of the GEDCOM file goes into
//! the project's database in one transaction, every person, family, source and place gets an identity
//! of FamilyDeck's own, and the run is recorded with its report. A file that was imported already is the
//! business of the re-import, which matches identities first and shows a preview (E3).

use crate::gedcom::{self, date::Day, dialect};
use crate::model::*;
use crate::project::{self, Project};
use crate::{Error, Result, db};
use rusqlite::{Connection, OptionalExtension, Transaction, params};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use unicode_normalization::UnicodeNormalization;

/// Rows written, per kind.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Counts {
    pub people: usize,
    pub names: usize,
    pub families: usize,
    pub members: usize,
    pub events: usize,
    pub places: usize,
    pub sources: usize,
    pub repositories: usize,
    pub citations: usize,
    pub media: usize,
    pub media_links: usize,
    pub notes: usize,
    pub links: usize,
    pub tags: usize,
    /// Records of the file, kept as written.
    pub records: usize,
    /// Pointers to records the file does not have (partners, children, sources, media, tags).
    pub dangling: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Info {
    pub run: i64,
    /// Seconds since 1970.
    pub at: u64,
    pub millis: u64,
    pub checksum: String,
    pub counts: Counts,
    /// Made just now, not read from an earlier run.
    pub fresh: bool,
}

fn now() -> u64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0)
}

/// An enum as the word the interface gets, e.g. `EventKind::CauseOfDeath` as `cause-of-death`.
fn word<T: Serialize>(value: &T) -> String {
    serde_json::to_value(value).ok().and_then(|v| v.as_str().map(str::to_owned)).unwrap_or_default()
}

fn day(d: Option<Day>) -> Option<i64> {
    d.map(|d| i64::from(d.year) * 10_000 + i64::from(d.month) * 100 + i64::from(d.day))
}

/// Places are the same when their parts are, whatever the spacing and case.
pub fn place_key(text: &str) -> String {
    text.split(',')
        .map(|p| p.split_whitespace().collect::<Vec<_>>().join(" ").nfc().collect::<String>().to_lowercase())
        .collect::<Vec<_>>()
        .join(", ")
}

/// The last import of a project, if there was one.
pub fn last(conn: &Connection) -> Result<Option<Info>> {
    let row = conn
        .query_row("SELECT id, at, millis, checksum, counts FROM import_run ORDER BY id DESC LIMIT 1", [], |r| {
            Ok((r.get::<_, i64>(0)?, r.get::<_, i64>(1)?, r.get::<_, i64>(2)?, r.get::<_, String>(3)?, r.get::<_, String>(4)?))
        })
        .optional()?;
    Ok(row.map(|(run, at, millis, checksum, counts)| Info {
        run,
        at: at as u64,
        millis: millis as u64,
        checksum,
        counts: serde_json::from_str(&counts).unwrap_or_default(),
        fresh: false,
    }))
}

/// Imports a project that has no import yet, and says what the last import was otherwise.
pub fn ensure(project: &mut Project) -> Result<Info> {
    let mut conn = db::open(&project.dir)?;
    if let Some(info) = last(&conn)? {
        return Ok(info);
    }
    let bytes = std::fs::read(project.gedcom_path())?;
    let info =
        first(&mut conn, &bytes, &project.meta.gedcom, project.meta.import_dir.as_deref().map(|d| d.to_string_lossy().into_owned()))?;
    // From now on "changed" means: differs from what is in the database
    if project.meta.checksum != info.checksum {
        project.meta.checksum = info.checksum.clone();
        project.save()?;
    }
    Ok(info)
}

/// Writes the first import of `bytes` into an empty database.
pub fn first(conn: &mut Connection, bytes: &[u8], file: &str, source_dir: Option<String>) -> Result<Info> {
    let started = std::time::Instant::now();
    if last(conn)?.is_some() {
        return Err(Error::Imported);
    }
    crate::progress::step("Reading the GEDCOM file …");
    let doc = gedcom::read(bytes);
    if !doc.is_gedcom() {
        return Err(if project::is_web_page(bytes) { Error::WebPage } else { Error::NotGedcom });
    }
    // Letters lost before the file came here are worth knowing at once: names and places lack them
    crate::progress::step_with("Understanding the records …", &[("lost", doc.report.lost), ("undecodable", doc.report.undecodable)]);
    let tree = gedcom::interpret(&doc);
    let head = doc.head();
    let at = now();
    crate::progress::step("Writing the project database …");
    let checksum = project::digest(bytes);

    let tx = conn.transaction()?;
    tx.execute(
        "INSERT INTO import_run (at, file, source_dir, checksum, program, program_name, program_version, gedcom_version, dialect, encoding, lines, millis, counts, report)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, 0, '{}', '{}')",
        params![
            at as i64,
            file,
            source_dir,
            checksum,
            head.and_then(|h| h.at(&["SOUR"])),
            head.and_then(|h| h.at(&["SOUR", "NAME"])),
            head.and_then(|h| h.at(&["SOUR", "VERS"])),
            head.and_then(|h| h.at(&["GEDC", "VERS"])),
            word(&dialect::Id::of(head.and_then(|h| h.at(&["SOUR"])))),
            word(&doc.encoding),
            doc.lines as i64,
        ],
    )?;
    let run = tx.last_insert_rowid();
    let mut w = Writer { tx: &tx, run, counts: Counts::default(), places: HashMap::new(), media: HashMap::new(), inline: HashMap::new() };
    w.tree(&tree)?;
    w.raw(bytes, &doc)?;
    let counts = w.counts;

    let dates = gedcom::scan::of(&doc).dates;
    let report = serde_json::json!({
        "problemCount": doc.report.problem_count,
        "problemKinds": doc.report.kinds,
        "problems": doc.report.problems,
        "longLines": doc.report.long_lines,
        "emptyLines": doc.report.empty_lines,
        "undecodable": doc.report.undecodable,
        "lost": doc.report.lost,
        "dates": dates,
        "kept": tree.reading.kept,
        "unknown": tree.reading.unknown,
        "unknownLines": tree.reading.unknown_lines,
        "dangling": counts.dangling,
    });
    let millis = started.elapsed().as_millis() as u64;
    tx.execute(
        "UPDATE import_run SET millis = ?1, counts = ?2, report = ?3 WHERE id = ?4",
        params![millis as i64, serde_json::to_string(&counts)?, report.to_string(), run],
    )?;
    tx.commit()?;
    Ok(Info { run, at, millis, checksum, counts, fresh: true })
}

struct Writer<'a> {
    tx: &'a Transaction<'a>,
    run: i64,
    counts: Counts,
    /// Place key → row
    places: HashMap<String, i64>,
    /// Media record id → row
    media: HashMap<String, i64>,
    /// Index in `Tree::media` of a medium written in place → row
    inline: HashMap<usize, i64>,
}

impl Writer<'_> {
    fn insert(&self, sql: &str, values: &[&dyn rusqlite::ToSql]) -> Result<i64> {
        self.tx.prepare_cached(sql)?.execute(values)?;
        Ok(self.tx.last_insert_rowid())
    }

    /// A new identity with the keys it will be recognised by.
    fn entity(&self, kind: &str, keys: &[(&str, &str)]) -> Result<String> {
        let id = uuid::Uuid::new_v4().to_string();
        self.insert("INSERT INTO entity (id, kind, first_run, last_run) VALUES (?1, ?2, ?3, ?3)", params![id, kind, self.run])?;
        for (k, v) in keys.iter().filter(|(_, v)| !v.is_empty()) {
            self.insert(
                "INSERT OR IGNORE INTO entity_key (entity, kind, value, run) VALUES (?1, ?2, ?3, ?4)",
                params![id, k, v, self.run],
            )?;
        }
        Ok(id)
    }

    fn place(&mut self, text: &str) -> Result<i64> {
        let key = place_key(text);
        if let Some(id) = self.places.get(&key) {
            return Ok(*id);
        }
        let entity = self.entity("place", &[("place", &key)])?;
        let parts: Vec<&str> = text.split(',').map(str::trim).collect();
        let id = self.insert(
            "INSERT INTO imp_place (entity, text, key, parts) VALUES (?1, ?2, ?3, ?4)",
            params![entity, text, key, serde_json::to_string(&parts)?],
        )?;
        self.places.insert(key, id);
        self.counts.places += 1;
        Ok(id)
    }

    fn notes(&mut self, owner_kind: &str, owner: i64, kind: &str, texts: &[String]) -> Result<()> {
        for (seq, text) in texts.iter().enumerate() {
            self.insert(
                "INSERT INTO imp_note (owner_kind, owner, seq, kind, text) VALUES (?1, ?2, ?3, ?4, ?5)",
                params![owner_kind, owner, seq as i64, kind, text],
            )?;
            self.counts.notes += 1;
        }
        Ok(())
    }

    fn links(&mut self, owner_kind: &str, owner: i64, links: impl Iterator<Item = (Option<String>, String)>) -> Result<()> {
        for (seq, (title, url)) in links.enumerate() {
            self.insert(
                "INSERT INTO imp_link (owner_kind, owner, seq, title, url) VALUES (?1, ?2, ?3, ?4, ?5)",
                params![owner_kind, owner, seq as i64, title, url],
            )?;
            self.counts.links += 1;
        }
        Ok(())
    }

    fn external(&self, owner_kind: &str, owner: i64, list: &[External]) -> Result<()> {
        for (seq, x) in list.iter().enumerate() {
            self.insert(
                "INSERT INTO imp_external (owner_kind, owner, seq, kind, raw, collection, record, url) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
                params![owner_kind, owner, seq as i64, x.kind, x.raw, x.collection, x.record, x.url],
            )?;
        }
        Ok(())
    }

    fn media_links(&mut self, owner_kind: &str, owner: i64, list: &[MediaLink]) -> Result<()> {
        for (seq, l) in list.iter().enumerate() {
            let media = match (&l.xref, l.inline) {
                (Some(x), _) => self.media.get(x).copied(),
                (None, Some(i)) => self.inline.get(&i).copied(),
                (None, None) => None,
            };
            if media.is_none() {
                self.counts.dangling += 1;
            }
            let c = l.crop;
            self.insert(
                "INSERT INTO imp_media_ref (owner_kind, owner, seq, media, media_xref, is_primary, crop_left, crop_top, crop_width, crop_height, line) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
                params![owner_kind, owner, seq as i64, media, l.xref, l.primary, c.map(|c| c.left), c.map(|c| c.top), c.map(|c| c.width), c.map(|c| c.height), l.line as i64],
            )?;
            self.counts.media_links += 1;
        }
        Ok(())
    }

    fn citations(&mut self, owner_kind: &str, owner: i64, list: &[Citation], sources: &HashMap<&str, i64>) -> Result<()> {
        for (seq, c) in list.iter().enumerate() {
            let source = c.source.as_deref().and_then(|x| sources.get(x)).copied();
            if c.source.is_some() && source.is_none() {
                self.counts.dangling += 1;
            }
            let d = c.date.as_ref();
            let id = self.insert(
                "INSERT INTO imp_citation (owner_kind, owner, seq, source, source_xref, text, name, page, quality, date_text, date_from, date_to, line) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)",
                params![owner_kind, owner, seq as i64, source, c.source, c.text, c.name, c.page, c.quality, d.map(|d| &d.text), d.and_then(|d| day(d.date.earliest)), d.and_then(|d| day(d.date.latest)), c.line as i64],
            )?;
            self.counts.citations += 1;
            self.notes("citation", id, "note", &c.notes)?;
            self.notes("citation", id, "quote", &c.quotes)?;
            self.links("citation", id, c.urls.iter().map(|u| (None, u.clone())))?;
            self.external("citation", id, &c.external)?;
            self.media_links("citation", id, &c.media)?;
        }
        Ok(())
    }

    fn events(&mut self, person: Option<i64>, family: Option<i64>, list: &[Event], sources: &HashMap<&str, i64>) -> Result<()> {
        for (seq, e) in list.iter().enumerate() {
            let place = match e.place.as_deref() {
                Some(text) => Some(self.place(text)?),
                None => None,
            };
            let (d, s) = (e.date.as_ref(), e.sort_date.as_ref());
            let id = self.insert(
                "INSERT INTO imp_event (person, family, seq, kind, tag, label, date_text, date_kind, date_reading, calendar, date_from, date_to, sort_text, sort_day, place, address, value, cause, age, proof, is_primary, line)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21, ?22)",
                params![
                    person,
                    family,
                    seq as i64,
                    word(&e.kind),
                    e.tag,
                    e.label,
                    d.map(|d| &d.text),
                    d.map(|d| word(&d.date.kind)),
                    d.map(|d| word(&d.date.reading)),
                    d.map(|d| word(&d.date.calendar)),
                    d.and_then(|d| day(d.date.earliest)),
                    d.and_then(|d| day(d.date.latest)),
                    s.map(|d| &d.text),
                    s.and_then(|d| day(d.date.earliest)),
                    place,
                    e.address,
                    e.value,
                    e.cause,
                    e.age,
                    e.proof,
                    e.primary,
                    e.line as i64,
                ],
            )?;
            self.counts.events += 1;
            self.notes("event", id, "note", &e.notes)?;
            self.citations("event", id, &e.citations, sources)?;
            self.media_links("event", id, &e.media)?;
        }
        Ok(())
    }

    fn tree(&mut self, t: &Tree) -> Result<()> {
        // Media first: everything else may point to them
        for (i, m) in t.media.iter().enumerate() {
            let d = m.date.as_ref();
            let id = self.insert(
                "INSERT INTO imp_media (xref, line, title, kind, description, date_text, date_from, date_to, place, url) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
                params![m.xref, m.line as i64, m.title, m.kind, m.description, d.map(|d| &d.text), d.and_then(|d| day(d.date.earliest)), d.and_then(|d| day(d.date.latest)), m.place, m.url],
            )?;
            for (seq, f) in m.files.iter().enumerate() {
                self.insert(
                    "INSERT INTO imp_media_file (media, seq, file, form, title, kind, width, height, size, line) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
                    params![id, seq as i64, f.file, f.form, f.title, f.kind, f.width, f.height, f.size.map(|s| s as i64), f.line as i64],
                )?;
            }
            self.notes("media", id, "note", &m.notes)?;
            self.external("media", id, &m.external)?;
            match &m.xref {
                Some(x) => self.media.insert(x.clone(), id),
                None => self.inline.insert(i, id),
            };
            self.counts.media += 1;
        }

        let mut repos: HashMap<&str, i64> = HashMap::new();
        for r in &t.repositories {
            let id = self.insert(
                "INSERT INTO imp_repo (xref, line, name, address) VALUES (?1, ?2, ?3, ?4)",
                params![r.xref, r.line as i64, r.name, r.address],
            )?;
            self.notes("repo", id, "note", &r.notes)?;
            repos.insert(&r.xref, id);
            self.counts.repositories += 1;
        }

        let mut sources: HashMap<&str, i64> = HashMap::new();
        for s in &t.sources {
            let entity = self.entity("source", &[("xref", &s.xref)])?;
            let repo = s.repository.as_deref().and_then(|x| repos.get(x)).copied();
            if s.repository.is_some() && repo.is_none() {
                self.counts.dangling += 1;
            }
            let id = self.insert(
                "INSERT INTO imp_source (entity, xref, line, title, author, publication, abbreviation, short_citation, bibliography, text, repo, repo_xref, call_number) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)",
                params![entity, s.xref, s.line as i64, s.title, s.author, s.publication, s.abbreviation, s.short_citation, s.bibliography, s.text, repo, s.repository, s.call_number],
            )?;
            self.notes("source", id, "note", &s.notes)?;
            self.external("source", id, &s.external)?;
            self.media_links("source", id, &s.media)?;
            sources.insert(&s.xref, id);
            self.counts.sources += 1;
        }

        let mut tags: HashMap<&str, i64> = HashMap::new();
        for g in &t.tags {
            let id = self.insert(
                "INSERT INTO imp_tag (xref, name, category, note) VALUES (?1, ?2, ?3, ?4)",
                params![g.xref, g.name, g.category, g.note],
            )?;
            tags.insert(&g.xref, id);
            self.counts.tags += 1;
        }

        let mut people: HashMap<&str, i64> = HashMap::new();
        for p in &t.people {
            // The keys the dialect found (Ancestry's id, a UID) are the sure ones; the record id only
            // counts together with plausibility, because some programs renumber
            let mut keys: Vec<(&str, &str)> = p.keys.iter().map(|k| (k.kind, k.value.as_str())).collect();
            keys.push(("xref", &p.xref));
            let entity = self.entity("person", &keys)?;
            let id = self.insert(
                "INSERT INTO imp_person (entity, xref, line, sex) VALUES (?1, ?2, ?3, ?4)",
                params![entity, p.xref, p.line as i64, word(&p.sex)],
            )?;
            people.insert(&p.xref, id);
            self.counts.people += 1;
            for (seq, n) in p.names.iter().enumerate() {
                let name = self.insert(
                    "INSERT INTO imp_name (person, seq, full, given, surname, prefix, suffix, nickname, kind) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
                    params![id, seq as i64, n.full, n.given, n.surname, n.prefix, n.suffix, n.nickname, n.kind],
                )?;
                self.counts.names += 1;
                self.notes("name", name, "note", &n.notes)?;
                self.citations("name", name, &n.citations, &sources)?;
                self.media_links("name", name, &n.media)?;
            }
            self.events(Some(id), None, &p.events, &sources)?;
            self.citations("person", id, &p.citations, &sources)?;
            self.media_links("person", id, &p.media)?;
            self.notes("person", id, "note", &p.notes)?;
            self.links("person", id, p.links.iter().map(|l| (l.title.clone(), l.url.clone())))?;
            for x in &p.tags {
                let tag = tags.get(x.as_str()).copied();
                if tag.is_none() {
                    self.counts.dangling += 1;
                }
                self.insert("INSERT INTO imp_tagging (person, tag, tag_xref) VALUES (?1, ?2, ?3)", params![id, tag, x])?;
            }
        }

        // What each child's own record says about the family it comes from
        let pedigree: HashMap<(&str, &str), &str> = t
            .people
            .iter()
            .flat_map(|p| p.child_of.iter().filter_map(move |c| Some(((p.xref.as_str(), c.family.as_str()), c.pedigree.as_deref()?))))
            .collect();
        for f in &t.families {
            let entity = self.entity("family", &[("xref", &f.xref)])?;
            let id = self.insert(
                "INSERT INTO imp_family (entity, xref, line, relation) VALUES (?1, ?2, ?3, ?4)",
                params![entity, f.xref, f.line as i64, f.relation],
            )?;
            self.counts.families += 1;
            let partners = f.partners.iter().map(|p| (p.person.as_str(), word(&p.role), None, None));
            let children =
                f.children.iter().map(|c| (c.person.as_str(), "child".to_owned(), c.to_father.as_deref(), c.to_mother.as_deref()));
            for (seq, (xref, role, to_father, to_mother)) in partners.chain(children).enumerate() {
                let person = people.get(xref).copied();
                if person.is_none() {
                    self.counts.dangling += 1;
                }
                self.insert(
                    "INSERT INTO imp_member (family, person, person_xref, role, seq, to_father, to_mother, pedigree) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
                    params![id, person, xref, role, seq as i64, to_father, to_mother, pedigree.get(&(xref, f.xref.as_str()))],
                )?;
                self.counts.members += 1;
            }
            self.events(None, Some(id), &f.events, &sources)?;
            self.citations("family", id, &f.citations, &sources)?;
            self.media_links("family", id, &f.media)?;
            self.notes("family", id, "note", &f.notes)?;
        }
        Ok(())
    }

    /// Every record with the lines the file wrote for it, whatever the model made of them.
    fn raw(&mut self, bytes: &[u8], doc: &gedcom::Document) -> Result<()> {
        let text = gedcom::decode(bytes).text;
        let lines: Vec<&str> = gedcom::raw_lines(&text).map(|(_, l)| l).collect();
        for (i, r) in doc.records.iter().enumerate() {
            let end = doc.records.get(i + 1).map_or(lines.len(), |n| n.line.saturating_sub(1)).min(lines.len());
            let start = r.line.saturating_sub(1).min(end);
            self.insert(
                "INSERT INTO imp_raw (xref, tag, line, text) VALUES (?1, ?2, ?3, ?4)",
                params![r.xref, r.tag, r.line as i64, lines[start..end].join("\n")],
            )?;
            self.counts.records += 1;
        }
        Ok(())
    }
}
