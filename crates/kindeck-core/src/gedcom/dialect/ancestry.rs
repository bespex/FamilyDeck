//! Ancestry.com Family Trees (docs/gedcom.md, section 5): what its export writes beyond the standard,
//! as found in exports of 2025. Everything Ancestry-specific stays in this file.

use super::{Dialect, Owner};
use crate::gedcom::records::Node;
use crate::model::{
    Citation, Crop, Event, EventKind, External, Family, Key, Link, MediaFile, MediaLink, Medium, Person, Source, Tag, Tree,
};

pub struct Ancestry;

/// Addresses are only ever built, never fetched: a browser opens them when the user asks.
const SITE: &str = "https://www.ancestry.com";

/// The collection id Ancestry uses for its members' family trees.
const MEMBER_TREES: &str = "1030";

fn digits(s: &str) -> bool {
    !s.is_empty() && s.bytes().all(|b| b.is_ascii_digit())
}

/// `_APID` names what a citation or source stands for at Ancestry. Two forms occur:
/// `1,<collection>::<record>` is a record in one of Ancestry's collections (a record id of 0 means
/// the collection as a whole); `<person>:1030:<tree>` is a person in another member's tree.
/// Anything else is kept as written.
pub fn apid(raw: &str) -> External {
    let raw = raw.trim();
    let record = raw.split_once(',').and_then(|(_, rest)| rest.split_once("::")).filter(|(c, r)| digits(c) && digits(r));
    let parts: Vec<&str> = raw.split(':').collect();
    if let Some((collection, record)) = record {
        let known = record != "0";
        External {
            kind: "ancestry-record",
            raw: raw.to_owned(),
            collection: Some(collection.to_owned()),
            record: known.then(|| record.to_owned()),
            url: Some(if known {
                format!("{SITE}/discoveryui-content/view/{record}:{collection}")
            } else {
                format!("{SITE}/search/collections/{collection}/")
            }),
        }
    } else if let [person, MEMBER_TREES, tree] = parts.as_slice()
        && digits(tree)
        && digits(person.trim_start_matches('-'))
    {
        // A negative person id occurs; what it means is not known, so no address is built for it
        let url = digits(person).then(|| format!("{SITE}/family-tree/person/tree/{tree}/person/{person}/facts"));
        External {
            kind: "ancestry-tree-person",
            raw: raw.to_owned(),
            collection: Some((*tree).to_owned()),
            record: Some((*person).to_owned()),
            url,
        }
    } else {
        External { kind: "ancestry", raw: raw.to_owned(), collection: None, record: None, url: None }
    }
}

fn text(n: &Node) -> Option<String> {
    Some(n.value.trim().to_owned()).filter(|v| !v.is_empty())
}

fn number<T: std::str::FromStr>(n: &Node) -> Option<T> {
    n.value.trim().parse().ok()
}

/// Facts whose content Ancestry writes into a note below the tag: the occupation, the cause of death.
const VALUE_IN_NOTE: [&str; 2] = ["_EMPLOY", "_DCAUSE"];

impl Dialect for Ancestry {
    fn event(&self, owner: Owner, tag: &str) -> Option<EventKind> {
        if owner != Owner::Person {
            return None;
        }
        Some(match tag {
            "_EMPLOY" => EventKind::Occupation,
            "_DCAUSE" => EventKind::CauseOfDeath,
            "_MILT" => EventKind::Military,
            "_FUN" => EventKind::Funeral,
            "_INIT" => EventKind::Ordinance,
            _ => return None,
        })
    }

    /// The names Ancestry's interface gives to custom events. They are English whatever the
    /// language of the tree.
    fn typed(&self, label: &str) -> Option<EventKind> {
        Some(match label.trim().to_lowercase().as_str() {
            "arrival" => EventKind::Arrival,
            "departure" => EventKind::Departure,
            "military" | "military service" => EventKind::Military,
            "employment" => EventKind::Occupation,
            "funeral" => EventKind::Funeral,
            _ => return None,
        })
    }

    fn finish_event(&self, e: &mut Event) {
        if e.value.is_some() || !VALUE_IN_NOTE.contains(&e.tag.as_str()) {
            return;
        }
        let Some(note) = e.notes.first() else { return };
        // The first line is the occupation or cause; a longer note goes on with remarks and stays
        e.value = note.lines().next().map(|l| l.trim().trim_end_matches(',').to_owned()).filter(|v| !v.is_empty());
        if e.value.is_some() && note.lines().count() == 1 {
            e.notes.remove(0);
        }
    }

    fn begin_person(&self, p: &mut Person) {
        // `@I382019283746@`: the number is Ancestry's id of the person in the tree
        let id = p.xref.trim_matches('@').trim_start_matches('I');
        if p.xref.starts_with("@I") && digits(id) {
            p.keys.push(Key { kind: "ancestry-person", value: id.to_owned() });
        }
    }

    fn person(&self, n: &Node, p: &mut Person) -> bool {
        match n.tag.as_str() {
            "_MTTAG" => match n.pointer() {
                Some(tag) => p.tags.push(tag.to_owned()),
                None => return false,
            },
            // A web link: the address stands in the note
            "_WLNK" => match n.at(&["NOTE"]) {
                Some(url) => p.links.push(Link { title: n.at(&["TITL"]).map(str::to_owned), url: url.to_owned() }),
                None => return false,
            },
            _ => return false,
        }
        true
    }

    fn family(&self, n: &Node, f: &mut Family) -> bool {
        match n.tag.as_str() {
            "_SREL" => f.relation = text(n),
            _ => return false,
        }
        true
    }

    fn citation(&self, n: &Node, c: &mut Citation) -> bool {
        match n.tag.as_str() {
            "_APID" => c.external.push(apid(&n.value)),
            // Under DATA: the page of the record
            "WWW" => c.urls.extend(text(n)),
            _ => return false,
        }
        true
    }

    fn source(&self, n: &Node, s: &mut Source) -> bool {
        match n.tag.as_str() {
            "_APID" => s.external.push(apid(&n.value)),
            _ => return false,
        }
        true
    }

    fn medium(&self, n: &Node, m: &mut Medium) -> bool {
        match n.tag.as_str() {
            "_OID" => m.external.push(External {
                kind: "ancestry-media",
                raw: n.value.trim().to_owned(),
                collection: None,
                record: text(n),
                url: None,
            }),
            "_DSCR" => m.description = text(n),
            "_ORIG" => m.url = n.at(&["_URL"]).map(str::to_owned),
            _ => return false,
        }
        true
    }

    fn media_file(&self, n: &Node, f: &mut MediaFile) -> bool {
        match n.tag.as_str() {
            // Finer than TYPE (image, story): portrait, document, headstone …
            "_MTYPE" => f.kind = text(n).or(f.kind.take()),
            // The format when FORM itself is empty
            "_STYPE" => f.form = f.form.take().or(text(n).map(|v| v.to_lowercase())),
            "_WDTH" => f.width = number(n),
            "_HGHT" => f.height = number(n),
            "_SIZE" => f.size = number(n),
            _ => return false,
        }
        true
    }

    fn media_link(&self, n: &Node, l: &mut MediaLink) -> bool {
        if n.tag != "_CROP" {
            return false;
        }
        let side = |tag: &str| n.child(tag).and_then(number::<u32>);
        l.crop = (|| Some(Crop { left: side("_LEFT")?, top: side("_TOP")?, width: side("_WDTH")?, height: side("_HGHT")? }))();
        true
    }

    fn record(&self, n: &Node, tree: &mut Tree) -> bool {
        let Some(xref) = n.xref.clone() else { return false };
        match n.tag.as_str() {
            // A tag of the tree ("DNA Match", or one the user made). Its category is a record too
            "_MTTAG" => tree.tags.push(Tag {
                xref,
                name: n.at(&["NAME"]).unwrap_or_default().to_owned(),
                category: n.child("_MTCAT").and_then(Node::pointer).map(str::to_owned),
                note: n.at(&["NOTE"]).map(str::to_owned),
            }),
            "_MTCAT" => {
                tree.tag_categories.insert(xref, n.at(&["NAME"]).unwrap_or_default().to_owned());
            }
            _ => return false,
        }
        true
    }

    fn keeps(&self, path: &str) -> bool {
        let tag = path.rsplit('.').next().unwrap_or(path);
        // Housekeeping of media (who uploaded what and when, copies, albums, transcription snippets)
        // and of tags; nothing a view shows yet
        matches!(tag, "_META" | "_CREA" | "_USER" | "_ATL" | "_CLON" | "_MSER" | "_ALBU")
            // At the evidence of a marriage: which partner's record it was taken from
            || matches!(tag, "_HPID" | "_WPID")
            // Year and place of publication below PUBL, which the standard writes as one text
            || matches!(path, "SOUR.PUBL.DATE" | "SOUR.PUBL.PLAC")
    }

    fn finish(&self, tree: &mut Tree) {
        for t in &mut tree.tags {
            t.category = t.category.take().and_then(|id| tree.tag_categories.get(&id).cloned());
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_two_forms_of_apid() {
        let a = apid("1,7884::12345678");
        assert_eq!((a.kind, a.collection.as_deref(), a.record.as_deref()), ("ancestry-record", Some("7884"), Some("12345678")));
        assert_eq!(a.url.as_deref(), Some("https://www.ancestry.com/discoveryui-content/view/12345678:7884"));
        let a = apid("1,61596::0");
        assert_eq!((a.record, a.url.as_deref()), (None, Some("https://www.ancestry.com/search/collections/61596/")));
        let a = apid("382019283746:1030:123456789");
        assert_eq!(
            (a.kind, a.collection.as_deref(), a.record.as_deref()),
            ("ancestry-tree-person", Some("123456789"), Some("382019283746"))
        );
        assert_eq!(a.url.as_deref(), Some("https://www.ancestry.com/family-tree/person/tree/123456789/person/382019283746/facts"));
        assert_eq!(apid("-382019283:1030:123456789").url, None);
        let a = apid("etwas anderes");
        assert_eq!((a.kind, a.raw.as_str(), a.url), ("ancestry", "etwas anderes", None));
    }
}
