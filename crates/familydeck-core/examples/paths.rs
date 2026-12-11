//! The structure of a GEDCOM file without its content: every path of tags and how often it occurs,
//! with the share of lines that carry a value or point to a record. For real files.
//! `cargo run -p familydeck-core --example paths -- <file.ged> [depth]`

use familydeck_core::gedcom::{self, Node};
use std::collections::BTreeMap;

#[derive(Default)]
struct Seen {
    n: usize,
    values: usize,
    pointers: usize,
    /// Forms of the values, letters and digits masked
    shapes: BTreeMap<String, usize>,
}

/// `1234:5678::90` → `9+:9+::9+`, `Hello there` → `a+ a+`: what a value looks like, not what it says.
fn shape(v: &str) -> String {
    let mut out = String::new();
    for c in v.chars().take(60) {
        let m = if c.is_ascii_digit() {
            '9'
        } else if c.is_alphabetic() {
            'a'
        } else if c.is_whitespace() {
            ' '
        } else {
            c
        };
        if (m == '9' || m == 'a') && out.ends_with(&format!("{m}+")) {
            continue;
        }
        out.push(m);
        if m == '9' || m == 'a' {
            out.push('+');
        }
    }
    out
}

fn visit<'a>(n: &'a Node, path: &mut Vec<&'a str>, depth: usize, out: &mut BTreeMap<String, Seen>) {
    path.push(&n.tag);
    if path.len() <= depth {
        let s = out.entry(path.join(".")).or_default();
        s.n += 1;
        s.values += usize::from(!n.value.trim().is_empty());
        s.pointers += usize::from(n.pointer().is_some());
        if n.pointer().is_none() && !n.value.trim().is_empty() {
            *s.shapes.entry(shape(n.value.trim())).or_default() += 1;
        }
    }
    for c in &n.children {
        visit(c, path, depth, out);
    }
    path.pop();
}

fn main() {
    let mut args = std::env::args().skip(1);
    let file = args.next().expect("usage: paths <file.ged> [depth]");
    let depth = args.next().and_then(|d| d.parse().ok()).unwrap_or(9);
    // A third argument: only paths that contain it, with the most frequent forms of their values
    let only = args.next();
    let doc = gedcom::read(&std::fs::read(file).unwrap());
    let mut out = BTreeMap::new();
    for r in &doc.records {
        visit(r, &mut Vec::new(), depth, &mut out);
    }
    for (path, s) in out {
        if only.as_deref().is_some_and(|o| !path.contains(o)) {
            continue;
        }
        let what = if s.pointers == s.n {
            "pointer"
        } else if s.values == 0 {
            ""
        } else if s.values == s.n {
            "value"
        } else {
            "some values"
        };
        println!("{:>6}  {path}  {what}", s.n);
        if only.is_some() {
            let mut shapes: Vec<_> = s.shapes.into_iter().collect();
            shapes.sort_by_key(|s| std::cmp::Reverse(s.1));
            for (form, n) in shapes.into_iter().take(4) {
                println!("          {n:>5} × {form}");
            }
        }
    }
}
