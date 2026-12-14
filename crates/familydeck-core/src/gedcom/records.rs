//! The record layer (docs/gedcom.md, section 2): lines become a tree per `0` line, `CONT` and `CONC`
//! are joined into the value they continue. Nothing here knows what a tag means. The reader never
//! stops (D6): what it cannot place it skips or puts where a forgiving reader would, and the report
//! names every such line.

use super::{Encoding, Text, decode, line_endings, parse_line, raw_lines};
use serde::Serialize;
use std::collections::{BTreeMap, HashMap, HashSet};

/// One line with everything below it.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Node {
    /// 1-based line in the file.
    pub line: usize,
    /// `@I1@` of a record; only `0` lines carry one.
    pub xref: Option<String>,
    /// Upper case, whatever the file wrote.
    pub tag: String,
    /// The value with its `CONC` and `CONT` lines joined (`CONT` as a line break).
    pub value: String,
    pub children: Vec<Node>,
}

impl Node {
    pub fn child(&self, tag: &str) -> Option<&Node> {
        self.children.iter().find(|c| c.tag == tag)
    }

    pub fn all<'a>(&'a self, tag: &'a str) -> impl Iterator<Item = &'a Node> + 'a {
        self.children.iter().filter(move |c| c.tag == tag)
    }

    /// The value of the node at a path of tags below this one, trimmed; `None` if missing or empty.
    pub fn at(&self, path: &[&str]) -> Option<&str> {
        let mut n = self;
        for tag in path {
            n = n.child(tag)?;
        }
        let v = n.value.trim();
        (!v.is_empty()).then_some(v)
    }

    /// This node and everything below it, parents first.
    pub fn walk(&self) -> Walk<'_> {
        Walk { stack: vec![self] }
    }

    /// `@X1@` if the value points to another record.
    pub fn pointer(&self) -> Option<&str> {
        let v = self.value.trim();
        (v.len() > 2 && v.starts_with('@') && v.ends_with('@') && !v.starts_with("@#") && !v[1..v.len() - 1].contains('@')).then_some(v)
    }
}

pub struct Walk<'a> {
    stack: Vec<&'a Node>,
}

impl<'a> Iterator for Walk<'a> {
    type Item = &'a Node;
    fn next(&mut self) -> Option<&'a Node> {
        let n = self.stack.pop()?;
        self.stack.extend(n.children.iter().rev());
        Some(n)
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Problem {
    pub line: usize,
    /// An English key for the interface, e.g. "Line without level or tag skipped".
    pub message: &'static str,
}

/// What the reader met that a strict reader would refuse, and what it noticed besides.
#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Report {
    /// The first problems with their line; `kinds` counts all of them.
    pub problems: Vec<Problem>,
    pub problem_count: usize,
    /// Each kind of problem and how often it occurred.
    pub kinds: BTreeMap<&'static str, usize>,
    pub empty_lines: usize,
    /// Lines longer than the 255 characters GEDCOM 5.5.1 allows; read like any other.
    pub long_lines: usize,
    /// Bytes that mean nothing in the file's character set; they became U+FFFD.
    pub undecodable: usize,
    /// Characters lost before the file came here: U+FFFD written in the file itself.
    pub lost: usize,
}

/// At most this many problems are kept with their line; the rest are only counted.
const PROBLEMS_KEPT: usize = 200;

impl Report {
    fn add(&mut self, line: usize, message: &'static str) {
        self.problem_count += 1;
        *self.kinds.entry(message).or_default() += 1;
        if self.problems.len() < PROBLEMS_KEPT {
            self.problems.push(Problem { line, message });
        }
    }
}

/// A whole file as records.
#[derive(Debug, Clone)]
pub struct Document {
    pub records: Vec<Node>,
    pub report: Report,
    pub encoding: Encoding,
    pub line_endings: &'static str,
    pub lines: usize,
}

impl Document {
    pub fn head(&self) -> Option<&Node> {
        self.records.iter().find(|r| r.tag == "HEAD")
    }

    /// Does this look like GEDCOM at all? The only reason to turn a file away (D6).
    pub fn is_gedcom(&self) -> bool {
        self.head().is_some() || self.records.iter().any(|r| r.xref.is_some())
    }
}

/// A line waiting for its children. `level` is where the reader placed it, which after a jump is not
/// what the file wrote.
struct Open {
    node: Node,
    level: usize,
}

pub fn read(bytes: &[u8]) -> Document {
    let Text { text, encoding, undecodable, lost } = decode(bytes);
    let mut report = Report { undecodable, lost, ..Report::default() };
    let mut records: Vec<Node> = Vec::new();
    // The lines from the open record down to the current one
    let mut open: Vec<Open> = Vec::new();
    let mut lines = 0;
    let mut trailer: Option<usize> = None;

    // Hands the deepest open lines to their parents until only `keep` stay open
    fn close(open: &mut Vec<Open>, records: &mut Vec<Node>, keep: usize) {
        while open.len() > keep {
            let done = open.pop().expect("checked by the loop").node;
            match open.last_mut() {
                Some(parent) => parent.node.children.push(done),
                None => records.push(done),
            }
        }
    }

    for (no, raw) in raw_lines(&text) {
        lines = no;
        if raw.trim().is_empty() {
            report.empty_lines += 1;
            continue;
        }
        if raw.chars().count() > 255 {
            report.long_lines += 1;
        }
        let Some(line) = parse_line(no, raw) else {
            report.add(no, "Line without level or tag skipped");
            continue;
        };
        let mut level = line.level as usize;
        let upper = line.tag.to_ascii_uppercase();
        if upper != line.tag {
            report.add(no, "Tag in lower case read as upper case");
        }

        if level == 0 {
            close(&mut open, &mut records, 0);
            if let Some(t) = trailer.take() {
                report.add(t, "Records after the end mark (TRLR) read as well");
            }
            if upper == "TRLR" {
                trailer = Some(no);
            }
            open.push(Open { node: node(no, line.xref, upper, line.value), level: 0 });
            continue;
        }
        if open.is_empty() {
            report.add(no, "Line before the first record skipped");
            continue;
        }

        if upper == "CONC" || upper == "CONT" {
            // A continuation stands one level below the line it continues. Files that write it at
            // another level still mean the line before, so that is where the text goes.
            let target = open.last_mut().expect("not empty, checked above");
            if target.level + 1 != level {
                report.add(no, "Continuation at an unexpected level joined to the line before");
            }
            if upper == "CONT" {
                target.node.value.push('\n');
            }
            target.node.value.push_str(line.value);
            continue;
        }

        // Close what is as deep as this line or deeper; the line becomes a child of what stays
        let keep = open.iter().rposition(|o| o.level < level).map_or(1, |i| i + 1);
        close(&mut open, &mut records, keep);
        let parent = open.last().expect("the record stays open").level;
        if level > parent + 1 {
            report.add(no, "Level jumps; line read as one level deeper");
            level = parent + 1;
        }
        open.push(Open { node: node(no, line.xref, upper, line.value), level });
    }
    close(&mut open, &mut records, 0);

    if !records.iter().any(|r| r.tag == "HEAD") {
        report.add(1, "File has no header (HEAD)");
    } else if records.first().is_some_and(|r| r.tag != "HEAD") {
        report.add(records[0].line, "Header (HEAD) is not the first record");
    }
    if trailer.is_none() && !records.is_empty() {
        report.add(lines, "File has no end mark (TRLR); read to its end");
    }
    check_pointers(&records, &mut report);

    Document { records, report, encoding, line_endings: line_endings(&text), lines }
}

fn node(line: usize, xref: Option<&str>, tag: String, value: &str) -> Node {
    Node { line, xref: xref.map(str::to_owned), tag, value: value.to_owned(), children: Vec::new() }
}

/// Two records with one id, and pointers to records the file does not have. Both are kept as they
/// are; the layers above decide what a pointer into nothing means.
fn check_pointers(records: &[Node], report: &mut Report) {
    let mut seen: HashMap<&str, usize> = HashMap::new();
    for r in records {
        if let Some(x) = r.xref.as_deref()
            && seen.insert(x, r.line).is_some()
        {
            report.add(r.line, "Record id occurs twice");
        }
    }
    let known: HashSet<&str> = seen.keys().copied().collect();
    for r in records {
        for n in r.walk().skip(1) {
            if let Some(p) = n.pointer()
                // 7.0: says itself that the record is not in the file
                && p != "@VOID@"
                && !known.contains(p)
            {
                report.add(n.line, "Pointer to a record that is not in the file");
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn kinds(d: &Document) -> Vec<(&'static str, usize)> {
        d.report.kinds.iter().map(|(k, v)| (*k, *v)).collect()
    }

    #[test]
    fn a_tree_per_record_with_joined_text() {
        let d = read(b"0 HEAD\n1 SOUR X\n2 VERS 1\n0 @N1@ NOTE Erste\n1 CONC  Zeile\n1 CONT zweite\n1 CONT\n1 CONT vierte\n0 @I1@ INDI\n1 BIRT\n2 DATE 1 JAN 1900\n2 PLAC Dorf\n1 NOTE @N1@\n0 TRLR\n");
        assert_eq!(d.report.problem_count, 0, "{:?}", d.report.problems);
        assert_eq!(d.records.iter().map(|r| r.tag.as_str()).collect::<Vec<_>>(), ["HEAD", "NOTE", "INDI", "TRLR"]);
        assert_eq!(d.head().unwrap().at(&["SOUR", "VERS"]), Some("1"));
        assert_eq!(d.records[1].value, "Erste Zeile\nzweite\n\nvierte");
        assert!(d.records[1].children.is_empty());
        let birth = d.records[2].child("BIRT").unwrap();
        assert_eq!((birth.line, birth.at(&["DATE"]), birth.at(&["PLAC"])), (10, Some("1 JAN 1900"), Some("Dorf")));
        assert_eq!(d.records[2].child("NOTE").unwrap().pointer(), Some("@N1@"));
        assert!(d.is_gedcom());
    }

    #[test]
    fn level_jumps_and_orphans_are_placed_and_reported() {
        let d = read(b"1 SOUR verwaist\n0 HEAD\n0 @I1@ INDI\n3 DATE 1900\n1 birt\n4 PLAC Dorf\n2 CONC f\n0 TRLR\n");
        let i = &d.records[1];
        assert_eq!(i.children.iter().map(|c| c.tag.as_str()).collect::<Vec<_>>(), ["DATE", "BIRT"]);
        assert_eq!(i.child("BIRT").unwrap().at(&["PLAC"]), Some("Dorff"));
        assert_eq!(
            kinds(&d),
            [
                ("Continuation at an unexpected level joined to the line before", 1),
                ("Level jumps; line read as one level deeper", 2),
                ("Line before the first record skipped", 1),
                ("Tag in lower case read as upper case", 1),
            ]
        );
    }

    #[test]
    fn missing_frame_and_bad_pointers() {
        let d = read(b"0 @I1@ INDI\n1 FAMS @F9@\n1 NOTE mail@@example.org\n0 @I1@ INDI\n0 TRLR\n0 @I2@ INDI\n");
        assert_eq!(
            kinds(&d),
            [
                ("File has no end mark (TRLR); read to its end", 1),
                ("File has no header (HEAD)", 1),
                ("Pointer to a record that is not in the file", 1),
                ("Record id occurs twice", 1),
                ("Records after the end mark (TRLR) read as well", 1),
            ]
        );
        assert_eq!(d.records.len(), 4);
        assert!(d.is_gedcom());
        assert!(!read(b"Dies ist ein Brief.\nKein GEDCOM.\n").is_gedcom());
        assert!(!read(b"").is_gedcom());
    }

    #[test]
    fn problems_are_capped_but_counted() {
        let text = "0 HEAD\n".to_owned() + &"kaputt\n".repeat(500) + "0 TRLR\n";
        let d = read(text.as_bytes());
        assert_eq!((d.report.problems.len(), d.report.problem_count), (PROBLEMS_KEPT, 500));
    }
}
