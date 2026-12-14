//! Tags that are no standard but that many programs write alike (Ancestry, RootsMagic, Family Tree
//! Maker, Legacy …). The meaning layer tries these before it asks the dialect, so no dialect has to
//! repeat them.

use crate::gedcom::records::Node;
use crate::model::{Child, Crop, Key, MediaLink, Person};

pub fn person(n: &Node, p: &mut Person) -> bool {
    match n.tag.as_str() {
        // A lasting id many programs give a person; the surest key for recognising them again
        // (5.5.1 programs write `_UID`, the standard has `UID` since 7.0)
        "_UID" | "UID" => p.keys.push(Key { kind: "uid", value: n.value.trim().to_owned() }),
        _ => return false,
    }
    true
}

pub fn media_link(n: &Node, l: &mut MediaLink) -> bool {
    match n.tag.as_str() {
        "_PRIM" => l.primary = n.value.trim().eq_ignore_ascii_case("y"),
        // The standard's own since 7.0. Left and top not given mean the edge of the picture
        "CROP" => {
            let side = |tag: &str| n.at(&[tag]).and_then(|v| v.parse::<u32>().ok());
            l.crop = side("WIDTH").zip(side("HEIGHT")).map(|(width, height)| Crop {
                left: side("LEFT").unwrap_or(0),
                top: side("TOP").unwrap_or(0),
                width,
                height,
            });
        }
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
