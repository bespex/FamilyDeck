//! Tags that are no standard but that many programs write alike (Ancestry, RootsMagic, Family Tree
//! Maker, Legacy …). The meaning layer tries these before it asks the dialect, so no dialect has to
//! repeat them.

use crate::gedcom::records::Node;
use crate::model::{Child, Key, MediaLink, Person};

pub fn person(n: &Node, p: &mut Person) -> bool {
    match n.tag.as_str() {
        // A lasting id many programs give a person; the surest key for recognising them again
        "_UID" => p.keys.push(Key { kind: "uid", value: n.value.trim().to_owned() }),
        _ => return false,
    }
    true
}

pub fn media_link(n: &Node, l: &mut MediaLink) -> bool {
    match n.tag.as_str() {
        "_PRIM" => l.primary = n.value.trim().eq_ignore_ascii_case("y"),
        _ => return false,
    }
    true
}

pub fn child(n: &Node, c: &mut Child) -> bool {
    let value = Some(n.value.trim().to_owned()).filter(|v| !v.is_empty());
    match n.tag.as_str() {
        "_FREL" => c.to_father = value,
        "_MREL" => c.to_mother = value,
        _ => return false,
    }
    true
}
