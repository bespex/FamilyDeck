//! Prints only counts for a GEDCOM file and its media (no names, no paths), so real files can be
//! checked without their content leaving the terminal: `cargo run --example survey -- <file.ged>`.

use familydeck_core::{gedcom, media};
use std::collections::BTreeMap;
use std::path::Path;

fn main() {
    let file = std::env::args().nth(1).expect("usage: survey <file.ged>");
    let file = Path::new(&file);
    let dir = file.parent().unwrap();
    let doc = gedcom::read(&std::fs::read(file).unwrap());
    let scan = gedcom::scan::of(&doc);
    let r = media::Resolver::new(dir, dir, BTreeMap::new());
    let (items, sum) = media::collect(&scan, &r);
    let mut found: BTreeMap<String, usize> = BTreeMap::new();
    let mut kinds: BTreeMap<String, usize> = BTreeMap::new();
    for i in &items {
        *found.entry(format!("{:?}", i.found)).or_default() += 1;
        *kinds.entry(format!("{:?}/{:?}", i.ref_kind, i.kind)).or_default() += 1;
    }
    println!(
        "dialect {:?}, encoding {:?}, line ends {}, lines {}",
        scan.dialect, scan.header.encoding, scan.header.line_endings, scan.lines
    );
    println!("people {}, families {}, sources {}, media records {}", scan.people.len(), scan.families, scan.sources, scan.media_records);
    println!("problems {} {:?}", scan.problem_count, scan.problem_kinds);
    println!("long lines {}, empty lines {}, undecodable bytes {}", doc.report.long_lines, doc.report.empty_lines, doc.report.undecodable);
    // The shape of the tree: record kinds, deepest level, joined continuations show as longer values
    let mut records: BTreeMap<&str, usize> = BTreeMap::new();
    let (mut nodes, mut multiline, mut longest) = (0usize, 0usize, 0usize);
    for r in &doc.records {
        *records.entry(r.tag.as_str()).or_default() += 1;
        for n in r.walk() {
            nodes += 1;
            multiline += usize::from(n.value.contains('\n'));
            longest = longest.max(n.value.chars().count());
        }
    }
    println!("records {records:?}");
    println!("nodes {nodes}, values with line breaks {multiline}, longest value {longest} characters");
    println!("custom tags {}", scan.custom_tags.len());
    // Dates: how they were read, and the forms (digits and words masked) of what is not standard
    let mut readings: BTreeMap<String, usize> = BTreeMap::new();
    let mut forms: BTreeMap<(String, String), usize> = BTreeMap::new();
    for r in doc.records.iter().filter(|r| r.tag != "HEAD") {
        for n in r.walk().filter(|n| n.tag == "DATE" && !n.value.trim().is_empty()) {
            let d = gedcom::date::parse(&n.value);
            *readings.entry(format!("{:?}/{:?}", d.reading, d.kind)).or_default() += 1;
            if d.reading != gedcom::date::Reading::Standard {
                let year = if d.kind == gedcom::date::Kind::Text { format!(" year:{}", d.first.is_some()) } else { String::new() };
                *forms.entry((format!("{:?}{year}", d.reading), gedcom::date::shape(&n.value))).or_default() += 1;
            }
        }
    }
    let d = &scan.dates;
    println!(
        "dates total {}, standard {}, tolerant {}, text with year {}, text {}, years {:?}",
        d.total, d.standard, d.tolerant, d.text_with_year, d.text, d.years
    );
    println!("date kinds {readings:?}");
    let mut forms: Vec<_> = forms.into_iter().collect();
    forms.sort_by(|a, b| a.0.0.cmp(&b.0.0).then(b.1.cmp(&a.1)));
    for ((reading, form), n) in forms {
        println!("  {reading:<16} {n:>5}  {form}");
    }
    println!("media {sum:?}");
    println!("found {found:?}");
    println!("kinds {kinds:?}");
    println!("with owners {}", items.iter().filter(|i| !i.owners.is_empty()).count());
}
