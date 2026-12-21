//! User corrections (`usr_fix`, `usr_fix_evidence`, `usr_rule`) and non-destructive review
//! decisions (`usr_review_state`), kept strictly beside `imp_*` (D2, D31, D56, T71).
//!
//! Why two separate tables: marking a finding as "cleared" (e.g. lived to 103, proven by a record)
//! changes no data and tracks the triggering `input_fingerprint` + `rule_version`; a correction in
//! `usr_fix` changes the "Berichtigt" reading and can resolve several findings at once.

use crate::Result;
use rusqlite::{Connection, params};
use serde::{Deserialize, Serialize};

fn now() -> i64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs() as i64).unwrap_or(0)
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Evidence {
    pub id: String,
    pub kind: String,
    pub ref_id: Option<String>,
    pub label: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EvidenceInput {
    pub kind: String,
    pub ref_id: Option<String>,
    #[serde(default)]
    pub label: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Fix {
    pub id: String,
    pub entity: String,
    pub target_kind: String,
    pub target_key: String,
    pub field: String,
    pub original_value: String,
    pub new_value: String,
    pub certainty: String,
    pub reason_kind: String,
    pub reason_text: String,
    pub status: String,
    pub rule_id: Option<String>,
    pub batch_id: Option<String>,
    pub created: i64,
    pub changed: i64,
    pub evidence: Vec<Evidence>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FixInput {
    pub entity: String,
    pub target_kind: String,
    #[serde(default)]
    pub target_key: String,
    pub field: String,
    pub original_value: String,
    pub new_value: String,
    pub certainty: String,
    pub reason_kind: String,
    #[serde(default)]
    pub reason_text: String,
    /// `active` by default; `tentative` for guesses the user wants flagged separately.
    #[serde(default = "default_status")]
    pub status: String,
    pub rule_id: Option<String>,
    pub batch_id: Option<String>,
    #[serde(default)]
    pub evidence: Vec<EvidenceInput>,
}

fn default_status() -> String {
    "active".into()
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ReviewState {
    pub finding_key: String,
    pub rule_id: String,
    pub rule_version: i32,
    pub input_fingerprint: String,
    pub state: String,
    pub note: String,
    pub changed: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReviewStateInput {
    pub finding_key: String,
    pub rule_id: String,
    pub rule_version: i32,
    pub input_fingerprint: String,
    pub state: String,
    #[serde(default)]
    pub note: String,
}

#[derive(Debug, Clone, Default, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ReimportReport {
    pub still_active: usize,
    pub resolved: usize,
    pub conflicts: usize,
}

/// Result of applying a batch of proven corrections in one transaction (T104, D56).
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BatchResult {
    pub batch_id: String,
    pub applied: Vec<Fix>,
    pub skipped: usize,
}

/// A reusable project rule stored in `usr_rule` (T104, D56).
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Rule {
    pub id: String,
    pub area: String,
    pub kind: String,
    pub pattern: String,
    pub replacement: String,
    pub active: bool,
    pub created: i64,
    pub changed: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RuleInput {
    pub area: String,
    pub kind: String,
    pub pattern: String,
    pub replacement: String,
    #[serde(default = "default_true")]
    pub active: bool,
}

fn default_true() -> bool {
    true
}

/// Saves a user correction and its evidence. Any earlier active/tentative fix for the exact same
/// `(entity, target_kind, target_key, field)` is marked `reverted` so at most one fix holds per field.
pub fn save_fix(conn: &Connection, input: &FixInput) -> Result<Fix> {
    let ts = now();
    let id = uuid::Uuid::new_v4().to_string();
    let status = if input.status.is_empty() { "active" } else { input.status.as_str() };
    let tx = conn.unchecked_transaction()?;
    tx.execute(
        "UPDATE usr_fix SET status = 'reverted', changed = ?1
         WHERE entity = ?2 AND target_kind = ?3 AND target_key = ?4 AND field = ?5 AND status IN ('active', 'tentative')",
        params![ts, input.entity, input.target_kind, input.target_key, input.field],
    )?;
    tx.execute(
        "INSERT INTO usr_fix (id, entity, target_kind, target_key, field, original_value, new_value, certainty, reason_kind, reason_text, status, rule_id, batch_id, created, changed)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?14)",
        params![
            id,
            input.entity,
            input.target_kind,
            input.target_key,
            input.field,
            input.original_value,
            input.new_value,
            input.certainty,
            input.reason_kind,
            input.reason_text,
            status,
            input.rule_id,
            input.batch_id,
            ts,
        ],
    )?;
    let mut evidence = Vec::with_capacity(input.evidence.len());
    for ev in &input.evidence {
        let eid = uuid::Uuid::new_v4().to_string();
        tx.execute(
            "INSERT INTO usr_fix_evidence (id, fix, kind, ref_id, label) VALUES (?1, ?2, ?3, ?4, ?5)",
            params![eid, id, ev.kind, ev.ref_id, ev.label],
        )?;
        evidence.push(Evidence { id: eid, kind: ev.kind.clone(), ref_id: ev.ref_id.clone(), label: ev.label.clone() });
    }
    tx.commit()?;
    Ok(Fix {
        id,
        entity: input.entity.clone(),
        target_kind: input.target_kind.clone(),
        target_key: input.target_key.clone(),
        field: input.field.clone(),
        original_value: input.original_value.clone(),
        new_value: input.new_value.clone(),
        certainty: input.certainty.clone(),
        reason_kind: input.reason_kind.clone(),
        reason_text: input.reason_text.clone(),
        status: status.to_owned(),
        rule_id: input.rule_id.clone(),
        batch_id: input.batch_id.clone(),
        created: ts,
        changed: ts,
        evidence,
    })
}

/// Lists user corrections, newest first. When `active_only` is true, only fixes that apply in the
/// "Berichtigt" reading (`active`) are returned.
pub fn list_fixes(conn: &Connection, active_only: bool) -> Result<Vec<Fix>> {
    let sql = if active_only {
        "SELECT id, entity, target_kind, target_key, field, original_value, new_value, certainty, reason_kind, reason_text, status, rule_id, batch_id, created, changed
         FROM usr_fix WHERE status = 'active' ORDER BY created DESC, rowid DESC"
    } else {
        "SELECT id, entity, target_kind, target_key, field, original_value, new_value, certainty, reason_kind, reason_text, status, rule_id, batch_id, created, changed
         FROM usr_fix ORDER BY created DESC, rowid DESC"
    };
    let mut stmt = conn.prepare(sql)?;
    let mut out = Vec::new();
    let rows = stmt.query_map([], |r| {
        Ok(Fix {
            id: r.get(0)?,
            entity: r.get(1)?,
            target_kind: r.get(2)?,
            target_key: r.get(3)?,
            field: r.get(4)?,
            original_value: r.get(5)?,
            new_value: r.get(6)?,
            certainty: r.get(7)?,
            reason_kind: r.get(8)?,
            reason_text: r.get(9)?,
            status: r.get(10)?,
            rule_id: r.get(11)?,
            batch_id: r.get(12)?,
            created: r.get(13)?,
            changed: r.get(14)?,
            evidence: Vec::new(),
        })
    })?;
    for row in rows {
        out.push(row?);
    }
    if !out.is_empty() {
        let mut ev_stmt = conn.prepare("SELECT id, fix, kind, ref_id, label FROM usr_fix_evidence ORDER BY rowid")?;
        let mut by_fix: std::collections::HashMap<String, Vec<Evidence>> = std::collections::HashMap::new();
        for row in ev_stmt.query_map([], |r| {
            Ok((r.get::<_, String>(1)?, Evidence { id: r.get(0)?, kind: r.get(2)?, ref_id: r.get(3)?, label: r.get(4)? }))
        })? {
            let (fix_id, ev) = row?;
            by_fix.entry(fix_id).or_default().push(ev);
        }
        for f in &mut out {
            if let Some(list) = by_fix.remove(&f.id) {
                f.evidence = list;
            }
        }
    }
    Ok(out)
}

/// Reverts a single correction (keeps the row in the protocol as `reverted`). If it was a recorded
/// `usr_place` decision (`same_as` or `location`), clears that override in `usr_place` too so there
/// is no split-brain between `usr_place` and the protocol (D56).
pub fn revert_fix(conn: &Connection, id: &str) -> Result<bool> {
    let ts = now();
    let tx = conn.unchecked_transaction()?;
    let target: Option<(String, String, String)> = tx
        .query_row(
            "SELECT entity, target_kind, field FROM usr_fix WHERE id = ?1 AND status != 'reverted'",
            [id],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
        )
        .ok();
    let Some((entity, target_kind, field)) = target else {
        return Ok(false);
    };
    tx.execute("UPDATE usr_fix SET status = 'reverted', changed = ?1 WHERE id = ?2", params![ts, id])?;
    if target_kind == "place" || target_kind == "place_text" {
        if field == "same_as" {
            tx.execute("UPDATE usr_place SET same_as = NULL WHERE entity = ?1", [&entity])?;
        } else if field == "location" {
            tx.execute("UPDATE usr_place SET latitude = NULL, longitude = NULL WHERE entity = ?1", [&entity])?;
        }
    }
    tx.commit()?;
    Ok(true)
}

/// Applies a batch of corrections in one transaction under a shared `batch_id` (T104, D56).
/// Enforces the batch safety contract: only `proven` items are applied; uncertain items are
/// explicitly skipped and never silently written.
pub fn apply_fix_batch(conn: &Connection, items: &[FixInput]) -> Result<BatchResult> {
    let ts = now();
    let batch_id = uuid::Uuid::new_v4().to_string();
    let tx = conn.unchecked_transaction()?;
    let mut applied = Vec::new();
    let mut skipped = 0usize;

    for input in items {
        if input.certainty != "proven" || input.new_value.trim().is_empty() {
            skipped += 1;
            continue;
        }
        let id = uuid::Uuid::new_v4().to_string();
        let status = if input.status.is_empty() { "active" } else { input.status.as_str() };
        tx.execute(
            "UPDATE usr_fix SET status = 'reverted', changed = ?1
             WHERE entity = ?2 AND target_kind = ?3 AND target_key = ?4 AND field = ?5 AND status IN ('active', 'tentative')",
            params![ts, input.entity, input.target_kind, input.target_key, input.field],
        )?;
        tx.execute(
            "INSERT INTO usr_fix (id, entity, target_kind, target_key, field, original_value, new_value, certainty, reason_kind, reason_text, status, rule_id, batch_id, created, changed)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?14)",
            params![
                id,
                input.entity,
                input.target_kind,
                input.target_key,
                input.field,
                input.original_value,
                input.new_value,
                input.certainty,
                input.reason_kind,
                input.reason_text,
                status,
                input.rule_id,
                batch_id,
                ts,
            ],
        )?;
        let mut evidence = Vec::with_capacity(input.evidence.len());
        for ev in &input.evidence {
            let eid = uuid::Uuid::new_v4().to_string();
            tx.execute(
                "INSERT INTO usr_fix_evidence (id, fix, kind, ref_id, label) VALUES (?1, ?2, ?3, ?4, ?5)",
                params![eid, id, ev.kind, ev.ref_id, ev.label],
            )?;
            evidence.push(Evidence { id: eid, kind: ev.kind.clone(), ref_id: ev.ref_id.clone(), label: ev.label.clone() });
        }
        applied.push(Fix {
            id,
            entity: input.entity.clone(),
            target_kind: input.target_kind.clone(),
            target_key: input.target_key.clone(),
            field: input.field.clone(),
            original_value: input.original_value.clone(),
            new_value: input.new_value.clone(),
            certainty: input.certainty.clone(),
            reason_kind: input.reason_kind.clone(),
            reason_text: input.reason_text.clone(),
            status: status.to_owned(),
            rule_id: input.rule_id.clone(),
            batch_id: Some(batch_id.clone()),
            created: ts,
            changed: ts,
            evidence,
        });
    }
    tx.commit()?;
    Ok(BatchResult { batch_id, applied, skipped })
}

/// Reverts every active/tentative correction belonging to `batch_id` in one transaction.
pub fn revert_batch(conn: &Connection, batch_id: &str) -> Result<usize> {
    let ts = now();
    let n = conn.execute(
        "UPDATE usr_fix SET status = 'reverted', changed = ?1 WHERE batch_id = ?2 AND status IN ('active', 'tentative')",
        params![ts, batch_id],
    )?;
    Ok(n)
}

/// Lists all reusable project rules (`usr_rule`), newest first (T104).
pub fn list_rules(conn: &Connection) -> Result<Vec<Rule>> {
    let mut stmt = conn.prepare(
        "SELECT id, area, kind, pattern, replacement, active, created, changed
         FROM usr_rule ORDER BY created DESC, rowid DESC",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok(Rule {
            id: r.get(0)?,
            area: r.get(1)?,
            kind: r.get(2)?,
            pattern: r.get(3)?,
            replacement: r.get(4)?,
            active: r.get::<_, i64>(5)? != 0,
            created: r.get(6)?,
            changed: r.get(7)?,
        })
    })?;
    let mut out = Vec::new();
    for row in rows {
        out.push(row?);
    }
    Ok(out)
}

/// Creates a reusable project rule (`usr_rule`, T104).
pub fn save_rule(conn: &Connection, input: &RuleInput) -> Result<Rule> {
    let ts = now();
    let id = uuid::Uuid::new_v4().to_string();
    conn.execute(
        "INSERT INTO usr_rule (id, area, kind, pattern, replacement, active, created, changed)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7)",
        params![id, input.area, input.kind, input.pattern, input.replacement, if input.active { 1 } else { 0 }, ts],
    )?;
    Ok(Rule {
        id,
        area: input.area.clone(),
        kind: input.kind.clone(),
        pattern: input.pattern.clone(),
        replacement: input.replacement.clone(),
        active: input.active,
        created: ts,
        changed: ts,
    })
}

/// Switches a project rule on or off (`usr_rule.active`).
pub fn toggle_rule(conn: &Connection, id: &str, active: bool) -> Result<bool> {
    let ts = now();
    Ok(conn.execute(
        "UPDATE usr_rule SET active = ?1, changed = ?2 WHERE id = ?3",
        params![if active { 1 } else { 0 }, ts, id],
    )? > 0)
}

/// Deletes a project rule (`usr_rule`).
pub fn delete_rule(conn: &Connection, id: &str) -> Result<bool> {
    Ok(conn.execute("DELETE FROM usr_rule WHERE id = ?1", [id])? > 0)
}

/// Records an existing `usr_place` decision (`same_as` or `location`) in `usr_fix` so place actions
/// from Review appear in the same protocol and can be undone (D56).
pub fn record_place_decision(conn: &Connection, entity: &str, field: &str, new_value: &str) -> Result<()> {
    let exists: bool = conn
        .query_row("SELECT 1 FROM entity WHERE id = ?1", [entity], |_| Ok(true))
        .unwrap_or(false);
    if !exists {
        return Ok(());
    }
    let _ = save_fix(
        conn,
        &FixInput {
            entity: entity.to_owned(),
            target_kind: "place".into(),
            target_key: String::new(),
            field: field.to_owned(),
            original_value: String::new(),
            new_value: new_value.to_owned(),
            certainty: "proven".into(),
            reason_kind: "place_choice".into(),
            reason_text: String::new(),
            status: "active".into(),
            rule_id: None,
            batch_id: None,
            evidence: Vec::new(),
        },
    )?;
    Ok(())
}

/// Upserts a non-destructive review decision (`cleared`, `deferred`, `rejected`).
pub fn set_review_state(conn: &Connection, input: &ReviewStateInput) -> Result<ReviewState> {
    let ts = now();
    conn.execute(
        "INSERT INTO usr_review_state (finding_key, rule_id, rule_version, input_fingerprint, state, note, changed)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
         ON CONFLICT(finding_key) DO UPDATE SET
           rule_id = excluded.rule_id,
           rule_version = excluded.rule_version,
           input_fingerprint = excluded.input_fingerprint,
           state = excluded.state,
           note = excluded.note,
           changed = excluded.changed",
        params![
            input.finding_key,
            input.rule_id,
            input.rule_version,
            input.input_fingerprint,
            input.state,
            input.note,
            ts,
        ],
    )?;
    Ok(ReviewState {
        finding_key: input.finding_key.clone(),
        rule_id: input.rule_id.clone(),
        rule_version: input.rule_version,
        input_fingerprint: input.input_fingerprint.clone(),
        state: input.state.clone(),
        note: input.note.clone(),
        changed: ts,
    })
}

/// Removes a review decision so the finding is open again.
pub fn clear_review_state(conn: &Connection, finding_key: &str) -> Result<bool> {
    Ok(conn.execute("DELETE FROM usr_review_state WHERE finding_key = ?1", [finding_key])? > 0)
}

/// Lists all stored review decisions.
pub fn list_review_states(conn: &Connection) -> Result<Vec<ReviewState>> {
    let mut stmt = conn.prepare(
        "SELECT finding_key, rule_id, rule_version, input_fingerprint, state, note, changed
         FROM usr_review_state ORDER BY changed DESC",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok(ReviewState {
            finding_key: r.get(0)?,
            rule_id: r.get(1)?,
            rule_version: r.get(2)?,
            input_fingerprint: r.get(3)?,
            state: r.get(4)?,
            note: r.get(5)?,
            changed: r.get(6)?,
        })
    })?;
    let mut out = Vec::new();
    for row in rows {
        out.push(row?);
    }
    Ok(out)
}

/// Re-import reconciliation (docs/pruefen-konsolidieren.md section 11, T71): checks every active or
/// tentative fix against the newly imported value of its anchor.
/// - Same as `new_value` → `resolved` (stays in protocol)
/// - Same as `original_value` → stays active
/// - Third value or missing anchor (`None`) → `conflict` (surfaces in Review)
pub fn reconcile_reimport<F>(conn: &Connection, current_value: F) -> Result<ReimportReport>
where
    F: Fn(&Fix) -> Option<String>,
{
    let ts = now();
    let fixes = list_fixes(conn, false)?;
    let mut report = ReimportReport::default();
    let tx = conn.unchecked_transaction()?;
    for f in fixes.iter().filter(|f| f.status == "active" || f.status == "tentative") {
        match current_value(f) {
            Some(cur) if cur == f.new_value => {
                tx.execute("UPDATE usr_fix SET status = 'resolved', changed = ?1 WHERE id = ?2", params![ts, f.id])?;
                report.resolved += 1;
            }
            Some(cur) if cur == f.original_value => {
                report.still_active += 1;
            }
            _ => {
                tx.execute("UPDATE usr_fix SET status = 'conflict', changed = ?1 WHERE id = ?2", params![ts, f.id])?;
                report.conflicts += 1;
            }
        }
    }
    tx.commit()?;
    Ok(report)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db;

    fn seed_entity(conn: &Connection, id: &str, kind: &str) {
        conn.execute(
            "INSERT OR IGNORE INTO import_run (id, at, file, checksum, dialect, encoding, lines, millis, counts, report)
             VALUES (1, 0, 'test.ged', 'abc', 'standard', 'utf-8', 1, 1, '{}', '{}')",
            [],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO entity (id, kind, first_run, last_run) VALUES (?1, ?2, 1, 1)",
            params![id, kind],
        )
        .unwrap();
    }

    fn sample_fix(entity: &str, field: &str, orig: &str, next: &str, batch: Option<&str>) -> FixInput {
        FixInput {
            entity: entity.into(),
            target_kind: "event".into(),
            target_key: "birth:0".into(),
            field: field.into(),
            original_value: orig.into(),
            new_value: next.into(),
            certainty: "proven".into(),
            reason_kind: "typo".into(),
            reason_text: "Digits swapped".into(),
            status: "active".into(),
            rule_id: Some("death-before-birth".into()),
            batch_id: batch.map(str::to_owned),
            evidence: vec![EvidenceInput { kind: "note".into(), ref_id: None, label: "Church register 1774".into() }],
        }
    }

    #[test]
    fn save_supersede_and_revert_fixes() {
        let c = db::memory().unwrap();
        seed_entity(&c, "p1", "person");
        let f1 = save_fix(&c, &sample_fix("p1", "date", "1784", "1774", None)).unwrap();
        assert_eq!(f1.evidence.len(), 1);
        assert_eq!(list_fixes(&c, true).unwrap().len(), 1);

        // A second fix on the exact same anchor supersedes the first
        let f2 = save_fix(&c, &sample_fix("p1", "date", "1784", "1775", None)).unwrap();
        let active = list_fixes(&c, true).unwrap();
        assert_eq!(active.len(), 1);
        assert_eq!(active[0].id, f2.id);
        assert_eq!(list_fixes(&c, false).unwrap().len(), 2);

        // Reverting keeps the protocol row but deactivates the fix
        assert!(revert_fix(&c, &f2.id).unwrap());
        assert!(list_fixes(&c, true).unwrap().is_empty());
    }

    #[test]
    fn batch_undo_reverts_only_that_batch() {
        let c = db::memory().unwrap();
        seed_entity(&c, "p1", "person");
        seed_entity(&c, "p2", "person");
        save_fix(&c, &sample_fix("p1", "date", "1800", "1801", Some("b1"))).unwrap();
        save_fix(&c, &sample_fix("p2", "date", "1810", "1811", Some("b1"))).unwrap();
        save_fix(&c, &sample_fix("p2", "place", "Alt", "Neu", None)).unwrap();

        assert_eq!(revert_batch(&c, "b1").unwrap(), 2);
        let active = list_fixes(&c, true).unwrap();
        assert_eq!(active.len(), 1);
        assert_eq!(active[0].field, "place");
    }

    #[test]
    fn review_states_upsert_and_clear() {
        let c = db::memory().unwrap();
        let s = set_review_state(
            &c,
            &ReviewStateInput {
                finding_key: "older-than-100:p1".into(),
                rule_id: "older-than-100".into(),
                rule_version: 1,
                input_fingerprint: "1801-1904".into(),
                state: "cleared".into(),
                note: "Confirmed by death record".into(),
            },
        )
        .unwrap();
        assert_eq!(s.state, "cleared");
        assert_eq!(list_review_states(&c).unwrap().len(), 1);
        assert!(clear_review_state(&c, "older-than-100:p1").unwrap());
        assert!(list_review_states(&c).unwrap().is_empty());
    }

    #[test]
    fn reimport_reconciliation_distinguishes_resolved_active_and_conflict() {
        let c = db::memory().unwrap();
        seed_entity(&c, "p1", "person");
        seed_entity(&c, "p2", "person");
        seed_entity(&c, "p3", "person");
        seed_entity(&c, "p4", "person");
        save_fix(&c, &sample_fix("p1", "date", "1784", "1774", None)).unwrap(); // file now says 1774 -> resolved
        save_fix(&c, &sample_fix("p2", "date", "1800", "1801", None)).unwrap(); // file still says 1800 -> active
        save_fix(&c, &sample_fix("p3", "date", "1820", "1821", None)).unwrap(); // file says 1825 -> conflict
        save_fix(&c, &sample_fix("p4", "date", "1830", "1831", None)).unwrap(); // anchor missing -> conflict

        let rep = reconcile_reimport(&c, |f| match f.entity.as_str() {
            "p1" => Some("1774".into()),
            "p2" => Some("1800".into()),
            "p3" => Some("1825".into()),
            _ => None,
        })
        .unwrap();
        assert_eq!(rep, ReimportReport { still_active: 1, resolved: 1, conflicts: 2 });
    }

    #[test]
    fn apply_fix_batch_applies_proven_only_and_reverts_together() {
        let c = db::memory().unwrap();
        seed_entity(&c, "pl1", "place");
        seed_entity(&c, "pl2", "place");
        seed_entity(&c, "pl3", "place");
        let mut uncertain = sample_fix("pl3", "corrected", "Alt", "Neu", None);
        uncertain.certainty = "guess".into();
        let res = apply_fix_batch(
            &c,
            &[
                sample_fix("pl1", "corrected", "A", "A-Std", None),
                sample_fix("pl2", "corrected", "B", "B-Std", None),
                uncertain,
            ],
        )
        .unwrap();
        assert_eq!(res.applied.len(), 2);
        assert_eq!(res.skipped, 1);
        assert!(res.applied.iter().all(|f| f.batch_id.as_deref() == Some(res.batch_id.as_str())));
        assert_eq!(list_fixes(&c, true).unwrap().len(), 2);

        let reverted = revert_batch(&c, &res.batch_id).unwrap();
        assert_eq!(reverted, 2);
        assert!(list_fixes(&c, true).unwrap().is_empty());
    }

    #[test]
    fn project_rules_round_trip() {
        let c = db::memory().unwrap();
        let r = save_rule(
            &c,
            &RuleInput {
                area: "places".into(),
                kind: "replace".into(),
                pattern: "Allemagne".into(),
                replacement: "Deutschland".into(),
                active: true,
            },
        )
        .unwrap();
        assert_eq!(list_rules(&c).unwrap().len(), 1);
        assert!(toggle_rule(&c, &r.id, false).unwrap());
        assert!(!list_rules(&c).unwrap()[0].active);
        assert!(delete_rule(&c, &r.id).unwrap());
        assert!(list_rules(&c).unwrap().is_empty());
    }
}
