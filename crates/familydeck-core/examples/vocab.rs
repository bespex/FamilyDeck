//! Values of tags whose content a program sets, not a person: printed only if they are on the list
//! below, otherwise as lengths (`9{4}`, `a{7}`). For real files.
//! `cargo run -p familydeck-core --example vocab -- <file.ged> TAG [TAG …]` (a tag, or `PARENT.TAG`)

use familydeck_core::gedcom::{self, Node};
use std::collections::BTreeMap;

const KNOWN: &[&str] = &[
    "y",
    "n",
    "yes",
    "no",
    "photo",
    "document",
    "story",
    "headstone",
    "certificate",
    "other",
    "image",
    "audio",
    "video",
    "portrait",
    "site",
    "jpeg",
    "jpg",
    "png",
    "pdf",
    "gif",
    "tif",
    "tiff",
    "bmp",
    "htm",
    "html",
    "txt",
    "doc",
    "docx",
    "natural",
    "adopted",
    "step",
    "foster",
    "related",
    "guardian",
    "private",
    "unknown",
    "biological",
    "husband",
    "wife",
    "spouse",
    "partner",
    "friend",
    "single",
    "married",
    "divorced",
    "true",
    "false",
    "face",
    "image/jpeg",
    "image/png",
    "image/gif",
    "application/pdf",
    "text/html",
    "text/plain",
    "arrival",
    "departure",
    "military",
    "immigration",
    "emigration",
    "residence",
    "occupation",
    "census",
    "education",
    "religion",
    "naturalization",
    "medical",
    "property",
    "description",
    "origin",
    "nationality",
    "title",
    "degree",
    "height",
    "weight",
    "ssn",
    "dna",
    "dna match",
    "dna markers",
    "also known as",
    "nickname",
    "civil",
    "mission",
    "ordination",
    "retirement",
    "will",
    "probate",
    "pension",
    "passenger list",
    "obituary",
    "newspaper",
    "0",
    "1",
    "2",
    "3",
    "4",
    "5",
    "birth",
    "death",
    "marriage",
    "burial",
    "baptism",
    "christening",
    "custom",
    "record",
    "ancestry",
    "family tree",
    "tree",
    "ordinance",
    "funeral",
    "employment",
    "cause of death",
    "caste",
    "elected",
    "excommunication",
];

fn mask(v: &str) -> String {
    let mut out = String::new();
    let mut run: Option<(char, usize)> = None;
    let flush = |run: &mut Option<(char, usize)>, out: &mut String| {
        if let Some((c, n)) = run.take() {
            out.push_str(&format!("{c}{{{n}}}"));
        }
    };
    for c in v.chars().take(80) {
        let m = if c.is_ascii_digit() {
            Some('9')
        } else if c.is_alphabetic() {
            Some('a')
        } else {
            None
        };
        match (m, &mut run) {
            (Some(m), Some((r, n))) if *r == m => *n += 1,
            (Some(m), _) => {
                flush(&mut run, &mut out);
                run = Some((m, 1));
            }
            (None, _) => {
                flush(&mut run, &mut out);
                out.push(c);
            }
        }
    }
    flush(&mut run, &mut out);
    out
}

fn visit(n: &Node, parent: &str, want: &[String], out: &mut BTreeMap<(String, String), usize>) {
    let key = format!("{parent}.{}", n.tag);
    if want.iter().any(|w| *w == n.tag || *w == key) && !n.value.trim().is_empty() {
        let v = n.value.trim().to_lowercase();
        let shown = if KNOWN.contains(&v.as_str()) { v } else { mask(&v) };
        *out.entry((key, shown)).or_default() += 1;
    }
    for c in &n.children {
        visit(c, &n.tag, want, out);
    }
}

fn main() {
    let mut args = std::env::args().skip(1);
    let file = args.next().expect("usage: vocab <file.ged> TAG…");
    let want: Vec<String> = args.collect();
    let doc = gedcom::read(&std::fs::read(file).unwrap());
    let mut out = BTreeMap::new();
    for r in &doc.records {
        visit(r, "", &want, &mut out);
    }
    let mut rows: Vec<_> = out.into_iter().collect();
    rows.sort_by(|a, b| a.0.0.cmp(&b.0.0).then(b.1.cmp(&a.1)));
    let mut shown: BTreeMap<String, usize> = BTreeMap::new();
    for ((key, value), n) in rows {
        let k = shown.entry(key.clone()).or_default();
        *k += 1;
        if *k <= 8 {
            println!("{n:>6}  {key:<18} {value}");
        }
    }
}
